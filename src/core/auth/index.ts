import bcrypt from "bcryptjs";
import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { eq } from "drizzle-orm";
import { db } from "@/core/db";
import {
  rolePermissions,
  roles,
  units,
  userRoles,
  users,
} from "@/modules/01-admin/schema";

export const SESSION_COOKIE_NAME = "erp_session";
const SESSION_DURATION = "12h";

export type PermissionAction =
  | "view"
  | "create"
  | "edit"
  | "delete"
  | "approve"
  | "print_export";

export interface ResourcePermission {
  moduleCode: string;
  resourceCode: string;
  canView: boolean;
  canCreate: boolean;
  canEdit: boolean;
  canDelete: boolean;
  canApprove: boolean;
  canPrintExport: boolean;
}

export interface SessionUser {
  id: number;
  username: string;
  fullName: string;
  email: string | null;
  isSuperAdmin: boolean;
  unitId: number;
  roles: string[];
  permissions: ResourcePermission[];
}

function getSecretKey(): Uint8Array {
  const secret =
    process.env.AUTH_SECRET ??
    "garment-erp-dev-secret-change-in-production-32chars";
  return new TextEncoder().encode(secret);
}

export async function hashPassword(plain: string): Promise<string> {
  return bcrypt.hash(plain, 10);
}

export async function verifyPassword(
  plain: string,
  hash: string
): Promise<boolean> {
  return bcrypt.compare(plain, hash);
}

export async function signSessionToken(payload: {
  userId: number;
  username: string;
}): Promise<string> {
  return new SignJWT({
    sub: String(payload.userId),
    username: payload.username,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(SESSION_DURATION)
    .sign(getSecretKey());
}

export async function verifySessionToken(
  token: string
): Promise<{ userId: number; username: string } | null> {
  try {
    const { payload } = await jwtVerify(token, getSecretKey());
    if (!payload.sub) return null;
    return {
      userId: Number(payload.sub),
      username: String(payload.username ?? ""),
    };
  } catch {
    return null;
  }
}

export async function setSessionCookie(token: string): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    // Tailscale Serve uses HTTPS, while local factory LAN HTTP may not.
    // Leaving secure auto-detected via env avoids breaking LAN HTTP logins.
    secure: process.env.COOKIE_SECURE === "true",
    path: "/",
    maxAge: 60 * 60 * 12,
  });
}

export async function clearSessionCookie(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE_NAME);
}

export async function getSessionUser(): Promise<SessionUser | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!token) return null;

  const parsed = await verifySessionToken(token);
  if (!parsed) return null;

  const [user] = await db
    .select()
    .from(users)
    .where(eq(users.id, parsed.userId))
    .limit(1);

  if (!user || !user.isActive) return null;

  let unitId = user.defaultUnitId;
  if (!unitId) {
    const [defaultUnit] = await db
      .select()
      .from(units)
      .where(eq(units.isDefault, true))
      .limit(1);
    unitId = defaultUnit?.id ?? 1;
  }

  const assignedRoles = await db
    .select({
      roleId: roles.id,
      roleCode: roles.code,
    })
    .from(userRoles)
    .innerJoin(roles, eq(userRoles.roleId, roles.id))
    .where(eq(userRoles.userId, user.id));

  const permRows: ResourcePermission[] = [];
  for (const r of assignedRoles) {
    const rows = await db
      .select()
      .from(rolePermissions)
      .where(eq(rolePermissions.roleId, r.roleId));
    for (const p of rows) {
      permRows.push({
        moduleCode: p.moduleCode,
        resourceCode: p.resourceCode,
        canView: p.canView,
        canCreate: p.canCreate,
        canEdit: p.canEdit,
        canDelete: p.canDelete,
        canApprove: p.canApprove,
        canPrintExport: p.canPrintExport,
      });
    }
  }

  return {
    id: user.id,
    username: user.username,
    fullName: user.fullName,
    email: user.email,
    isSuperAdmin: user.isSuperAdmin,
    unitId,
    roles: assignedRoles.map((r) => r.roleCode),
    permissions: permRows,
  };
}

export function hasPermission(
  user: SessionUser | null,
  moduleCode: string,
  resourceCode: string,
  action: PermissionAction
): boolean {
  if (!user) return false;
  if (user.isSuperAdmin || user.roles.includes("ADMIN")) return true;

  return user.permissions.some((p) => {
    if (p.moduleCode !== moduleCode) return false;
    if (p.resourceCode !== resourceCode && p.resourceCode !== "*") return false;
    switch (action) {
      case "view":
        return p.canView;
      case "create":
        return p.canCreate;
      case "edit":
        return p.canEdit;
      case "delete":
        return p.canDelete;
      case "approve":
        return p.canApprove;
      case "print_export":
        return p.canPrintExport;
    }
  });
}

export async function requireAuth(): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) {
    throw new Error("UNAUTHORIZED");
  }
  return user;
}

export async function requirePermission(
  moduleCode: string,
  resourceCode: string,
  action: PermissionAction
): Promise<SessionUser> {
  const user = await requireAuth();
  if (!hasPermission(user, moduleCode, resourceCode, action)) {
    throw new Error("FORBIDDEN");
  }
  return user;
}
