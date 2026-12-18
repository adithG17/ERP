import { NextResponse } from "next/server";
import { clearSessionCookie, getSessionUser } from "@/core/auth";
import { recordAuditLog } from "@/core/audit";

export async function POST() {
  const user = await getSessionUser();
  if (user) {
    await recordAuditLog({
      userId: user.id,
      username: user.username,
      action: "LOGOUT",
      moduleCode: "01-admin",
      entityType: "users",
      entityId: user.id,
      summary: "User signed out",
    });
  }
  await clearSessionCookie();
  return NextResponse.json({ ok: true });
}
