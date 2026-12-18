import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/core/db";
import { users } from "@/modules/01-admin/schema";
import {
  setSessionCookie,
  signSessionToken,
  verifyPassword,
} from "@/core/auth";
import { recordAuditLog } from "@/core/audit";
import { handleApiError } from "@/core/http/apiResponse";

const loginSchema = z.object({
  username: z.string().trim().min(1),
  password: z.string().min(1),
});

export async function POST(req: Request) {
  try {
    const body = loginSchema.parse(await req.json());
    const [user] = await db
      .select()
      .from(users)
      .where(eq(users.username, body.username))
      .limit(1);

    if (!user || !user.isActive) {
      await recordAuditLog({
        userId: user?.id ?? null,
        username: body.username,
        action: "LOGIN_FAILED",
        moduleCode: "01-admin",
        entityType: "users",
        summary: "Login failed: user not found or inactive",
      });
      return NextResponse.json(
        { error: "Invalid username or password." },
        { status: 401 }
      );
    }

    const valid = await verifyPassword(body.password, user.passwordHash);
    if (!valid) {
      await recordAuditLog({
        userId: user.id,
        username: user.username,
        action: "LOGIN_FAILED",
        moduleCode: "01-admin",
        entityType: "users",
        entityId: user.id,
        summary: "Login failed: incorrect password",
      });
      return NextResponse.json(
        { error: "Invalid username or password." },
        { status: 401 }
      );
    }

    const token = await signSessionToken({
      userId: user.id,
      username: user.username,
    });
    await setSessionCookie(token);

    await db
      .update(users)
      .set({ lastLoginAt: new Date() })
      .where(eq(users.id, user.id));

    await recordAuditLog({
      userId: user.id,
      username: user.username,
      action: "LOGIN",
      moduleCode: "01-admin",
      entityType: "users",
      entityId: user.id,
      summary: "User signed in",
    });

    return NextResponse.json({
      user: {
        id: user.id,
        username: user.username,
        fullName: user.fullName,
        isSuperAdmin: user.isSuperAdmin,
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}
