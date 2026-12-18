import { NextResponse } from "next/server";
import { asc, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/core/db";
import { hashPassword, requirePermission } from "@/core/auth";
import { recordAuditLog } from "@/core/audit";
import { handleApiError } from "@/core/http/apiResponse";
import { roles, userRoles, users } from "@/modules/01-admin/schema";

export async function GET() {
  try {
    await requirePermission("01-admin", "users", "view");
    const userRows = await db
      .select({
        id: users.id,
        username: users.username,
        fullName: users.fullName,
        email: users.email,
        phone: users.phone,
        isSuperAdmin: users.isSuperAdmin,
        isActive: users.isActive,
        lastLoginAt: users.lastLoginAt,
        createdAt: users.createdAt,
      })
      .from(users)
      .orderBy(asc(users.username));

    const urRows = await db
      .select({
        userId: userRoles.userId,
        roleId: roles.id,
        roleCode: roles.code,
        roleName: roles.name,
      })
      .from(userRoles)
      .innerJoin(roles, eq(userRoles.roleId, roles.id));

    const result = userRows.map((u) => ({
      ...u,
      roles: urRows.filter((r) => r.userId === u.id),
    }));

    return NextResponse.json({ users: result });
  } catch (err) {
    return handleApiError(err);
  }
}

const createUserSchema = z.object({
  username: z.string().trim().min(2).max(40),
  fullName: z.string().trim().min(2),
  email: z.string().trim().email().optional().or(z.literal("")),
  phone: z.string().trim().optional(),
  password: z.string().min(6),
  isSuperAdmin: z.boolean().default(false),
  roleIds: z.array(z.number().int()).default([]),
});

export async function POST(req: Request) {
  try {
    const actor = await requirePermission("01-admin", "users", "create");
    const body = createUserSchema.parse(await req.json());
    const passwordHash = await hashPassword(body.password);

    const created = await db.transaction(async (tx) => {
      const [u] = await tx
        .insert(users)
        .values({
          username: body.username,
          fullName: body.fullName,
          email: body.email || null,
          phone: body.phone || null,
          passwordHash,
          isSuperAdmin: body.isSuperAdmin,
          defaultUnitId: actor.unitId,
          isActive: true,
          createdBy: actor.id,
          updatedBy: actor.id,
        })
        .returning({
          id: users.id,
          username: users.username,
          fullName: users.fullName,
          email: users.email,
          isSuperAdmin: users.isSuperAdmin,
          isActive: users.isActive,
        });

      for (const roleId of body.roleIds) {
        await tx.insert(userRoles).values({ userId: u.id, roleId });
      }

      await recordAuditLog(
        {
          userId: actor.id,
          username: actor.username,
          action: "CREATE",
          moduleCode: "01-admin",
          entityType: "users",
          entityId: u.id,
          afterJson: { ...u, roleIds: body.roleIds },
          summary: `Created user ${u.username}`,
        },
        tx
      );
      return u;
    });

    return NextResponse.json({ user: created }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}

const patchUserSchema = z.object({
  id: z.number().int(),
  fullName: z.string().trim().min(2).optional(),
  email: z.string().trim().optional().nullable(),
  phone: z.string().trim().optional().nullable(),
  isActive: z.boolean().optional(),
  isSuperAdmin: z.boolean().optional(),
  newPassword: z.string().min(6).optional(),
  roleIds: z.array(z.number().int()).optional(),
});

export async function PATCH(req: Request) {
  try {
    const actor = await requirePermission("01-admin", "users", "edit");
    const body = patchUserSchema.parse(await req.json());

    const updated = await db.transaction(async (tx) => {
      const [existing] = await tx
        .select({
          id: users.id,
          username: users.username,
          fullName: users.fullName,
          email: users.email,
          isActive: users.isActive,
          isSuperAdmin: users.isSuperAdmin,
        })
        .from(users)
        .where(eq(users.id, body.id))
        .limit(1);

      if (!existing) throw new Error("User not found");

      const updateValues: Partial<typeof users.$inferInsert> = {
        updatedAt: new Date(),
        updatedBy: actor.id,
      };
      if (body.fullName !== undefined) updateValues.fullName = body.fullName;
      if (body.email !== undefined) updateValues.email = body.email || null;
      if (body.phone !== undefined) updateValues.phone = body.phone || null;
      if (body.isActive !== undefined) updateValues.isActive = body.isActive;
      if (body.isSuperAdmin !== undefined)
        updateValues.isSuperAdmin = body.isSuperAdmin;
      if (body.newPassword) {
        updateValues.passwordHash = await hashPassword(body.newPassword);
      }

      const [u] = await tx
        .update(users)
        .set(updateValues)
        .where(eq(users.id, body.id))
        .returning({
          id: users.id,
          username: users.username,
          fullName: users.fullName,
          email: users.email,
          isActive: users.isActive,
          isSuperAdmin: users.isSuperAdmin,
        });

      if (body.roleIds) {
        await tx.delete(userRoles).where(eq(userRoles.userId, body.id));
        for (const roleId of body.roleIds) {
          await tx.insert(userRoles).values({ userId: body.id, roleId });
        }
      }

      await recordAuditLog(
        {
          userId: actor.id,
          username: actor.username,
          action: "UPDATE",
          moduleCode: "01-admin",
          entityType: "users",
          entityId: u.id,
          beforeJson: existing,
          afterJson: { ...u, passwordReset: Boolean(body.newPassword), roleIds: body.roleIds },
          summary: `Updated user ${u.username}`,
        },
        tx
      );
      return u;
    });

    return NextResponse.json({ user: updated });
  } catch (err) {
    return handleApiError(err);
  }
}
