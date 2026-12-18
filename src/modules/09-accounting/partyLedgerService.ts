import type { DbTransaction } from "@/core/db";
import { partyLedger } from "./schema";

export interface PartyLedgerInput {
  unitId: number;
  financialYearId: number;
  txnDate: string;
  txnType:
    | "BILL_PAYABLE"
    | "BILL_RECEIVABLE"
    | "DEBIT_NOTE"
    | "PAYMENT"
    | "RECEIPT"
    | "OPENING";
  partyId: number;
  orderId?: number | null;
  debitAmount: string | number;
  creditAmount: string | number;
  refDocType: string;
  refDocId: number;
  refDocNo: string;
  remarks?: string | null;
  createdBy: number;
}

export async function postPartyLedgerEntries(
  tx: DbTransaction,
  entries: PartyLedgerInput[]
) {
  if (entries.length === 0) return;
  await tx.insert(partyLedger).values(
    entries.map((e) => ({
      unitId: e.unitId,
      financialYearId: e.financialYearId,
      txnDate: e.txnDate,
      txnType: e.txnType,
      partyId: e.partyId,
      orderId: e.orderId ?? null,
      debitAmount: String(e.debitAmount),
      creditAmount: String(e.creditAmount),
      refDocType: e.refDocType,
      refDocId: e.refDocId,
      refDocNo: e.refDocNo,
      remarks: e.remarks ?? null,
      createdBy: e.createdBy,
    }))
  );
}
