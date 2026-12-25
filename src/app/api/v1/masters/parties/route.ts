import { NextResponse } from "next/server";
import { asc, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/core/db";
import { requirePermission } from "@/core/auth";
import { recordAuditLog } from "@/core/audit";
import { handleApiError } from "@/core/http/apiResponse";
import { parties, partyProcesses, partyRoleAssignments } from "@/modules/02-masters/schema";
import {
  derivePartyFlagsFromRoleIds,
  deriveRoleIdsFromFlags,
  ensureSystemPartyRoles,
  syncPartyRoleAssignments,
} from "@/modules/02-masters/partyRolesService";

export async function GET(req: Request) {
  try {
    await requirePermission("02-masters", "parties", "view");
    const { searchParams } = new URL(req.url);
    const role = searchParams.get("role"); // all | buyer | yarn_fab | acc | job_worker | transporter | role:<id>

    const [allRoles, rows, procLinks, roleLinks] = await Promise.all([
      ensureSystemPartyRoles(),
      db.select().from(parties).orderBy(asc(parties.name)),
      db.select().from(partyProcesses),
      db.select().from(partyRoleAssignments),
    ]);

    const roleById = new Map(allRoles.map((r) => [r.id, r]));
    const partyRoleMap = new Map<number, number[]>();
    for (const rl of roleLinks) {
      const list = partyRoleMap.get(rl.partyId) ?? [];
      list.push(rl.roleId);
      partyRoleMap.set(rl.partyId, list);
    }

    const enriched = rows.map((p) => {
      const roleIds = partyRoleMap.get(p.id) ?? deriveRoleIdsFromFlags(p, allRoles);
      const assignedRoles = roleIds
        .map((rid) => roleById.get(rid))
        .filter((r): r is NonNullable<typeof r> => Boolean(r));
      return {
        ...p,
        processIds: procLinks.filter((l) => l.partyId === p.id).map((l) => l.processId),
        roleIds,
        roleCodes: assignedRoles.map((r) => r.code),
        roles: assignedRoles.map((r) => ({ id: r.id, code: r.code, name: r.name, isSystem: r.isSystem })),
      };
    });

    const filtered = enriched.filter((p) => {
      if (!role || role === "all") return true;
      if (role.startsWith("role:")) {
        const targetId = Number(role.slice(5));
        return p.roleIds.includes(targetId);
      }
      if (role === "buyer") return p.isBuyer;
      if (role === "yarn_fab") return p.isYarnFabSupplier;
      if (role === "acc") return p.isAccSupplier;
      if (role === "job_worker") return p.isJobWorker;
      if (role === "transporter") return p.isTransporter;
      return p.roleCodes.includes(role.toUpperCase());
    });

    return NextResponse.json({ parties: filtered, partyRoles: allRoles });
  } catch (err) {
    return handleApiError(err);
  }
}

const partySchema = z.object({
  id: z.number().int().optional(),
  code: z.string().trim().optional().nullable(),
  name: z.string().trim().min(1),
  isBuyer: z.boolean().default(false),
  isYarnFabSupplier: z.boolean().default(false),
  isAccSupplier: z.boolean().default(false),
  isJobWorker: z.boolean().default(false),
  isTransporter: z.boolean().default(false),
  addressLine1: z.string().trim().optional().nullable(),
  addressLine2: z.string().trim().optional().nullable(),
  city: z.string().trim().optional().nullable(),
  state: z.string().trim().optional().nullable(),
  pincode: z.string().trim().optional().nullable(),
  phone: z.string().trim().optional().nullable(),
  email: z.string().trim().optional().nullable(),
  contactPerson: z.string().trim().optional().nullable(),
  gstin: z.string().trim().optional().nullable(),
  pan: z.string().trim().optional().nullable(),
  firmType: z.string().trim().optional().nullable(),
  tdsApplicable: z.boolean().default(false),
  tdsPct: z.union([z.string(), z.number()]).default("0"),
  paymentTerms: z.string().trim().optional().nullable(),
  isActive: z.boolean().default(true),
  processIds: z.array(z.number().int()).default([]),
  roleIds: z.array(z.number().int()).default([]),
});

export async function POST(req: Request) {
  try {
    const user = await requirePermission("02-masters", "parties", "create");
    const body = partySchema.parse(await req.json());

    const created = await db.transaction(async (tx) => {
      const allRoles = await ensureSystemPartyRoles(tx);
      const flags = derivePartyFlagsFromRoleIds(body.roleIds, allRoles, body);
      const finalRoleIds =
        body.roleIds.length > 0 ? body.roleIds : deriveRoleIdsFromFlags(flags, allRoles);

      const [row] = await tx
        .insert(parties)
        .values({
          code: body.code || null,
          name: body.name,
          isBuyer: flags.isBuyer,
          isYarnFabSupplier: flags.isYarnFabSupplier,
          isAccSupplier: flags.isAccSupplier,
          isJobWorker: flags.isJobWorker,
          isTransporter: flags.isTransporter,
          addressLine1: body.addressLine1 || null,
          addressLine2: body.addressLine2 || null,
          city: body.city || null,
          state: body.state || null,
          pincode: body.pincode || null,
          phone: body.phone || null,
          email: body.email || null,
          contactPerson: body.contactPerson || null,
          gstin: body.gstin || null,
          pan: body.pan || null,
          firmType: body.firmType || null,
          tdsApplicable: body.tdsApplicable,
          tdsPct: String(body.tdsPct ?? "0"),
          paymentTerms: body.paymentTerms || null,
          isActive: body.isActive,
          createdBy: user.id,
          updatedBy: user.id,
        })
        .returning();

      for (const pid of body.processIds) {
        await tx.insert(partyProcesses).values({ partyId: row.id, processId: pid });
      }
      await syncPartyRoleAssignments(tx, row.id, finalRoleIds);

      await recordAuditLog(
        {
          userId: user.id,
          username: user.username,
          action: "CREATE",
          moduleCode: "02-masters",
          entityType: "parties",
          entityId: row.id,
          afterJson: row,
          summary: `Created party ${row.name}`,
        },
        tx
      );
      return row;
    });

    return NextResponse.json({ party: created }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PUT(req: Request) {
  try {
    const user = await requirePermission("02-masters", "parties", "edit");
    const body = partySchema.extend({ id: z.number().int() }).parse(await req.json());

    const updated = await db.transaction(async (tx) => {
      const [existing] = await tx
        .select()
        .from(parties)
        .where(eq(parties.id, body.id))
        .limit(1);
      if (!existing) throw new Error("Party not found");

      const allRoles = await ensureSystemPartyRoles(tx);
      const flags = derivePartyFlagsFromRoleIds(body.roleIds, allRoles, body);
      const finalRoleIds =
        body.roleIds.length > 0 ? body.roleIds : deriveRoleIdsFromFlags(flags, allRoles);

      const [row] = await tx
        .update(parties)
        .set({
          code: body.code || null,
          name: body.name,
          isBuyer: flags.isBuyer,
          isYarnFabSupplier: flags.isYarnFabSupplier,
          isAccSupplier: flags.isAccSupplier,
          isJobWorker: flags.isJobWorker,
          isTransporter: flags.isTransporter,
          addressLine1: body.addressLine1 || null,
          addressLine2: body.addressLine2 || null,
          city: body.city || null,
          state: body.state || null,
          pincode: body.pincode || null,
          phone: body.phone || null,
          email: body.email || null,
          contactPerson: body.contactPerson || null,
          gstin: body.gstin || null,
          pan: body.pan || null,
          firmType: body.firmType || null,
          tdsApplicable: body.tdsApplicable,
          tdsPct: String(body.tdsPct ?? "0"),
          paymentTerms: body.paymentTerms || null,
          isActive: body.isActive,
          updatedAt: new Date(),
          updatedBy: user.id,
        })
        .where(eq(parties.id, body.id))
        .returning();

      await tx.delete(partyProcesses).where(eq(partyProcesses.partyId, row.id));
      for (const pid of body.processIds) {
        await tx.insert(partyProcesses).values({ partyId: row.id, processId: pid });
      }
      await syncPartyRoleAssignments(tx, row.id, finalRoleIds);

      await recordAuditLog(
        {
          userId: user.id,
          username: user.username,
          action: "UPDATE",
          moduleCode: "02-masters",
          entityType: "parties",
          entityId: row.id,
          beforeJson: existing,
          afterJson: row,
          summary: `Updated party ${row.name}`,
        },
        tx
      );
      return row;
    });

    return NextResponse.json({ party: updated });
  } catch (err) {
    return handleApiError(err);
  }
}
