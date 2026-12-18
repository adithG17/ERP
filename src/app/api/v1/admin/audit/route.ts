import { NextResponse } from "next/server";
import { and, desc, eq, ilike, or } from "drizzle-orm";
import { db } from "@/core/db";
import { requirePermission } from "@/core/auth";
import { handleApiError } from "@/core/http/apiResponse";
import { auditLogs } from "@/modules/01-admin/schema";

export async function GET(req: Request) {
  try {
    await requirePermission("01-admin", "audit", "view");
    const { searchParams } = new URL(req.url);
    const action = searchParams.get("action")?.trim();
    const moduleCode = searchParams.get("module")?.trim();
    const q = searchParams.get("q")?.trim();
    const limit = Math.min(Number(searchParams.get("limit") ?? 100), 300);

    const conditions = [];
    if (action) conditions.push(eq(auditLogs.action, action));
    if (moduleCode) conditions.push(eq(auditLogs.moduleCode, moduleCode));
    if (q) {
      conditions.push(
        or(
          ilike(auditLogs.username, `%${q}%`),
          ilike(auditLogs.entityType, `%${q}%`),
          ilike(auditLogs.documentNo, `%${q}%`),
          ilike(auditLogs.summary, `%${q}%`)
        )
      );
    }

    const rows = await db
      .select()
      .from(auditLogs)
      .where(conditions.length > 0 ? and(...conditions) : undefined)
      .orderBy(desc(auditLogs.createdAt))
      .limit(limit);

    return NextResponse.json({ logs: rows });
  } catch (err) {
    return handleApiError(err);
  }
}
