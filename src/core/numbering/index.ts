import { and, eq, sql } from "drizzle-orm";
import type { DbClient, DbTransaction } from "@/core/db";
import { documentSequences, financialYears } from "@/modules/01-admin/schema";

export type DocumentType =
  | "SAMPLE"
  | "ORDER"
  | "QUOTATION"
  | "PROGRAM"
  | "CLOSURE"
  | "REQ"
  | "PO"
  | "GRN"
  | "DC"
  | "ISSUE"
  | "CUT_PLAN"
  | "CUT_ENTRY"
  | "JOB_ORDER"
  | "PCS_DOC"
  | "QC"
  | "SHIP_SCHED"
  | "SHIPMENT"
  | "SHIP_RETURN"
  | "BILL"
  | "DEBIT_NOTE"
  | "VOUCHER"
  | "PAYROLL";

export async function getActiveFinancialYear(executor: DbClient | DbTransaction) {
  const [fy] = await executor
    .select()
    .from(financialYears)
    .where(eq(financialYears.isActive, true))
    .limit(1);
  if (!fy) {
    throw new Error("No active financial year configured.");
  }
  return fy;
}

/**
 * Generates the next sequential financial-year prefixed document number atomically
 * inside the caller's database transaction.
 */
export async function generateDocumentNumber(
  tx: DbTransaction,
  params: {
    unitId: number;
    financialYearId: number;
    docType: DocumentType;
  }
): Promise<string> {
  const [seq] = await tx
    .update(documentSequences)
    .set({
      nextNumber: sql`${documentSequences.nextNumber} + 1`,
    })
    .where(
      and(
        eq(documentSequences.unitId, params.unitId),
        eq(documentSequences.financialYearId, params.financialYearId),
        eq(documentSequences.docType, params.docType)
      )
    )
    .returning();

  if (!seq) {
    const [fy] = await tx
      .select()
      .from(financialYears)
      .where(eq(financialYears.id, params.financialYearId))
      .limit(1);
    const shortCode = fy?.shortCode ?? "FY";
    const defaultPrefix = `${params.docType.slice(0, 3)}/${shortCode}/`;
    const [created] = await tx
      .insert(documentSequences)
      .values({
        unitId: params.unitId,
        financialYearId: params.financialYearId,
        docType: params.docType,
        prefix: defaultPrefix,
        nextNumber: 2,
        padding: 4,
      })
      .returning();
    return `${created.prefix}${String(1).padStart(created.padding, "0")}`;
  }

  const allocated = seq.nextNumber - 1;
  return `${seq.prefix}${String(allocated).padStart(seq.padding, "0")}`;
}
