import type { DbTransaction } from "@/core/db";
import { pieceLedger } from "@/modules/06-production-cmt/schema";

export type PieceTxnType =
  | "CUTTING_PROD"
  | "PIECE_DELIVERY"
  | "PIECE_RECEIPT"
  | "INTER_PROCESS_OUT"
  | "INTER_PROCESS_IN"
  | "SHIPMENT_DISPATCH"
  | "SHIPMENT_RETURN";

export interface PieceLedgerInput {
  unitId: number;
  financialYearId: number;
  txnDate: string;
  txnType: PieceTxnType;
  orderId: number;
  garmentTypeId?: number | null;
  processId?: number | null;
  partyId?: number | null;
  colorComboId?: number | null;
  portionId?: number | null;
  sizeId?: number | null;
  isBitPcs?: boolean;
  isRejected?: boolean;
  qtyDelta: number;
  refDocType: string;
  refDocId: number;
  refDocNo: string;
  createdBy: number;
}

export async function postPieceLedgerEntries(
  tx: DbTransaction,
  entries: PieceLedgerInput[]
) {
  if (entries.length === 0) return;

  await tx.insert(pieceLedger).values(
    entries.map((e) => ({
      unitId: e.unitId,
      financialYearId: e.financialYearId,
      txnDate: e.txnDate,
      txnType: e.txnType,
      orderId: e.orderId,
      garmentTypeId: e.garmentTypeId ?? null,
      processId: e.processId ?? null,
      partyId: e.partyId ?? null,
      colorComboId: e.colorComboId ?? null,
      portionId: e.portionId ?? null,
      sizeId: e.sizeId ?? null,
      isBitPcs: e.isBitPcs ?? false,
      isRejected: e.isRejected ?? false,
      qtyDelta: e.qtyDelta,
      refDocType: e.refDocType,
      refDocId: e.refDocId,
      refDocNo: e.refDocNo,
      createdBy: e.createdBy,
    }))
  );
}
