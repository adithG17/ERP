import { NextResponse } from "next/server";
import { asc, eq, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/core/db";
import { requirePermission } from "@/core/auth";
import { recordAuditLog } from "@/core/audit";
import { handleApiError } from "@/core/http/apiResponse";
import { partyRoleAssignments, partyRoles } from "@/modules/02-masters/schema";
import { ensureSystemPartyRoles } from "@/modules/02-masters/partyRolesService";

function toRoleCode(name: string): string {
  const cleaned = name
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
  return cleaned || `ROLE_${Date.now()}`;
}

export async function GET() {
  try {
    await requirePermission("02-masters", "parties", "view");
    await ensureSystemPartyRoles();

    const [roles, counts] = await Promise.all([
      db
        .select()
        .from(partyRoles)
        .orderBy(asc(partyRoles.id)),
      db
        .select({
          roleId: partyRoleAssignments.roleId,
          partyCount: sql<number>`count(*)::int`,
        })
        .from(partyRoleAssignments)
        .groupBy(partyRoleAssignments.roleId),
    ]);

    const countMap = new Map(counts.map((c) => [c.roleId, c.partyCount]));

    return NextResponse.json({
      roles: roles.map((r) => ({
        ...r,
        partyCount: countMap.get(r.id) ?? 0,
      })),
    });
  } catch (err) {
    return handleApiError(err);
  }
}

const createRoleSchema = z.object({
  name: z.string().trim().min(1, "Role name is required"),
  code: z.string().trim().optional().nullable(),
  description: z.string().trim().optional().nullable(),
  isActive: z.boolean().default(true),
});

export async function POST(req: Request) {
  try {
    const user = await requirePermission("02-masters", "parties", "create");
    const body = createRoleSchema.parse(await req.json());
    await ensureSystemPartyRoles();

    const code = body.code?.trim() ? toRoleCode(body.code) : toRoleCode(body.name);

    const [created] = await db
      .insert(partyRoles)
      .values({
        code,
        name: body.name,
        description: body.description || null,
        isSystem: false,
        isActive: body.isActive,
      })
      .returning();

    await recordAuditLog({
      userId: user.id,
      username: user.username,
      action: "CREATE",
      moduleCode: "02-masters",
      entityType: "party_roles",
      entityId: created.id,
      afterJson: created,
      summary: `Created party role ${created.name} (${created.code})`,
    });

    return NextResponse.json({ role: created }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}

const updateRoleSchema = z.object({
  id: z.number().int(),
  name: z.string().trim().min(1, "Role name is required"),
  description: z.string().trim().optional().nullable(),
  isActive: z.boolean().optional(),
});

export async function PUT(req: Request) {
  try {
    const user = await requirePermission("02-masters", "parties", "edit");
    const body = updateRoleSchema.parse(await req.json());

    const [existing] = await db
      .select()
      .from(partyRoles)
      .where(eq(partyRoles.id, body.id))
      .limit(1);
    if (!existing) {
      return NextResponse.json({ error: "Party role not found" }, { status: 404 });
    }

    const [updated] = await db
      .update(partyRoles)
      .set({
        name: body.name,
        description:
          body.description !== undefined ? body.description || null : existing.description,
        isActive:
          existing.isSystem
            ? true
            : body.isActive !== undefined
              ? body.isActive
              : existing.isActive,
        updatedAt: new Date(),
      })
      .where(eq(partyRoles.id, body.id))
      .returning();

    await recordAuditLog({
      userId: user.id,
      username: user.username,
      action: "UPDATE",
      moduleCode: "02-masters",
      entityType: "party_roles",
      entityId: updated.id,
      beforeJson: existing,
      afterJson: updated,
      summary: `Updated party role ${updated.name}`,
    });

    return NextResponse.json({ role: updated });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(req: Request) {
  try {
    const user = await requirePermission("02-masters", "parties", "delete");
    const { searchParams } = new URL(req.url);
    const id = Number(searchParams.get("id"));
    if (!id) {
      return NextResponse.json({ error: "Missing role id" }, { status: 400 });
    }

    const [existing] = await db
      .select()
      .from(partyRoles)
      .where(eq(partyRoles.id, id))
      .limit(1);
    if (!existing) {
      return NextResponse.json({ error: "Party role not found" }, { status: 404 });
    }
    if (existing.isSystem) {
      return NextResponse.json(
        { error: "Built-in system party roles cannot be deleted." },
        { status: 400 }
      );
    }

    await db.delete(partyRoles).where(eq(partyRoles.id, id));

    await recordAuditLog({
      userId: user.id,
      username: user.username,
      action: "DELETE",
      moduleCode: "02-masters",
      entityType: "party_roles",
      entityId: existing.id,
      beforeJson: existing,
      summary: `Deleted custom party role ${existing.name}`,
    });

    return NextResponse.json({ deleted: true });
  } catch (err) {
    return handleApiError(err);
  }
}
