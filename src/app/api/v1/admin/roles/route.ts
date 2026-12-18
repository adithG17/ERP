import { NextResponse } from "next/server";
import { asc, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/core/db";
import { requirePermission } from "@/core/auth";
import { recordAuditLog } from "@/core/audit";
import { handleApiError } from "@/core/http/apiResponse";
import { rolePermissions, roles } from "@/modules/01-admin/schema";

export async function GET() {
  try {
    await requirePermission("01-admin", "users", "view");
    const roleRows = await db.select().from(roles).orderBy(asc(roles.id));
    const permRows = await db.select().from(rolePermissions);

    const result = roleRows.map((r) => ({
      ...r,
      permissions: permRows.filter((p) => p.roleId === r.id),
    }));
    return NextResponse.json({ roles: result });
  } catch (err) {
    return handleApiError(err);
  }
}

const createRoleSchema = z.object({
  code: z.string().trim().min(2).toUpperCase(),
  name: z.string().trim().min(2),
  description: z.string().trim().optional(),
});

export async function POST(req: Request) {
  try {
    const actor = await requirePermission("01-admin", "users", "create");
    const body = createRoleSchema.parse(await req.json());
    const [created] = await db
      .insert(roles)
      .values({
        code: body.code,
        name: body.name,
        description: body.description ?? null,
        isSystem: false,
      })
      .returning();

    await recordAuditLog({
      userId: actor.id,
      username: actor.username,
      action: "CREATE",
      moduleCode: "01-admin",
      entityType: "roles",
      entityId: created.id,
      afterJson: created,
      summary: `Created role ${created.code}`,
    });
    return NextResponse.json({ role: created }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}

const updateRolePermissionsSchema = z.object({
  roleId: z.number().int(),
  permissions: z.array(
    z.object({
      moduleCode: z.string().min(1),
      resourceCode: z.string().min(1),
      canView: z.boolean(),
      canCreate: z.boolean(),
      canEdit: z.boolean(),
      canDelete: z.boolean(),
      canApprove: z.boolean(),
      canPrintExport: z.boolean(),
    })
  ),
});

export async function PUT(req: Request) {
  try {
    const actor = await requirePermission("01-admin", "users", "edit");
    const body = updateRolePermissionsSchema.parse(await req.json());

    await db.transaction(async (tx) => {
      const before = await tx
        .select()
        .from(rolePermissions)
        .where(eq(rolePermissions.roleId, body.roleId));

      await tx
        .delete(rolePermissions)
        .where(eq(rolePermissions.roleId, body.roleId));

      for (const p of body.permissions) {
        await tx.insert(rolePermissions).values({
          roleId: body.roleId,
          ...p,
        });
      }

      await recordAuditLog(
        {
          userId: actor.id,
          username: actor.username,
          action: "UPDATE",
          moduleCode: "01-admin",
          entityType: "role_permissions",
          entityId: body.roleId,
          beforeJson: before,
          afterJson: body.permissions,
          summary: `Updated RBAC permissions for role #${body.roleId}`,
        },
        tx
      );
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
