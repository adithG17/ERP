import { headers } from "next/headers";
import { db, type DbClient, type DbTransaction } from "@/core/db";
import { auditLogs } from "@/modules/01-admin/schema";

export type AuditAction =
  | "LOGIN"
  | "LOGOUT"
  | "LOGIN_FAILED"
  | "CREATE"
  | "UPDATE"
  | "DELETE"
  | "APPROVE"
  | "REJECT"
  | "CLOSE"
  | "REOPEN"
  | "PRINT"
  | "EXPORT"
  | "BACKUP"
  | "YEAR_ROLLOVER";

export interface AuditInput {
  userId?: number | null;
  username: string;
  action: AuditAction;
  moduleCode: string;
  entityType: string;
  entityId?: string | number | null;
  documentNo?: string | null;
  summary?: string | null;
  beforeJson?: unknown;
  afterJson?: unknown;
  ipAddress?: string | null;
  userAgent?: string | null;
}

export async function recordAuditLog(
  input: AuditInput,
  executor: DbClient | DbTransaction = db
): Promise<void> {
  let ipAddress = input.ipAddress ?? null;
  let userAgent = input.userAgent ?? null;

  if (ipAddress === null || userAgent === null) {
    try {
      const reqHeaders = await headers();
      if (ipAddress === null) {
        ipAddress =
          reqHeaders.get("x-forwarded-for")?.split(",")[0]?.trim() ??
          reqHeaders.get("x-real-ip") ??
          null;
      }
      if (userAgent === null) {
        userAgent = reqHeaders.get("user-agent") ?? null;
      }
    } catch {
      // Called outside an HTTP request context (e.g., seed or CLI script)
    }
  }

  await executor.insert(auditLogs).values({
    userId: input.userId ?? null,
    username: input.username,
    action: input.action,
    moduleCode: input.moduleCode,
    entityType: input.entityType,
    entityId:
      input.entityId !== undefined && input.entityId !== null
        ? String(input.entityId)
        : null,
    documentNo: input.documentNo ?? null,
    summary: input.summary ?? null,
    beforeJson: input.beforeJson ?? null,
    afterJson: input.afterJson ?? null,
    ipAddress,
    userAgent,
  });
}
