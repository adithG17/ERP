import type { DbTransaction } from "@/core/db";
import { stockLedger } from "@/modules/05-procurement-stores/schema";

export type StockDomain =
  | "YARN"
  | "GREY_FABRIC"
  | "DYED_FABRIC"
  | "ACCESSORY"
  | "GENERAL";

export type StockTxnType =
  | "OPENING"
  | "PURCHASE_GRN"
  | "JOB_ISSUE_DC"
  | "JOB_RECEIPT_GRN"
  | "INTER_PROCESS_OUT"
  | "INTER_PROCESS_IN"
  | "PURCHASE_RETURN"
  | "JOB_RETURN"
  | "STORE_ISSUE"
  | "SUBCONTRACTOR_ISSUE"
  | "STORE_RETURN"
  | "ADJUSTMENT";

export interface StockLedgerEntryInput {
  unitId: number;
  financialYearId: number;
  txnDate: string;
  stockDomain: StockDomain;
  txnType: StockTxnType;
  orderId?: number | null;
  locationId?: number | null;
  partyId?: number | null;
  processId?: number | null;
  yarnCountId?: number | null;
  yarnMillId?: number | null;
  fabricId?: number | null;
  accessoryId?: number | null;
  colorId?: number | null;
  sizeId?: number | null;
  diaId?: number | null;
  lotNo?: string | null;
  gsm?: number | null;
  itemDescription?: string | null;
  uomId?: number | null;
  qtyDelta: number;
  bagsRollsDelta?: number;
  rate?: number;
  amount?: number;
  refDocType: string;
  refDocId: number;
  refDocNo: string;
  remarks?: string | null;
  createdBy: number;
}

export async function postStockLedgerEntries(
  tx: DbTransaction,
  entries: StockLedgerEntryInput[]
) {
  if (entries.length === 0) return;

  await tx.insert(stockLedger).values(
    entries.map((e) => ({
      unitId: e.unitId,
      financialYearId: e.financialYearId,
      txnDate: e.txnDate,
      stockDomain: e.stockDomain,
      txnType: e.txnType,
      orderId: e.orderId ?? null,
      locationId: e.locationId ?? null,
      partyId: e.partyId ?? null,
      processId: e.processId ?? null,
      yarnCountId: e.yarnCountId ?? null,
      yarnMillId: e.yarnMillId ?? null,
      fabricId: e.fabricId ?? null,
      accessoryId: e.accessoryId ?? null,
      colorId: e.colorId ?? null,
      sizeId: e.sizeId ?? null,
      diaId: e.diaId ?? null,
      lotNo: e.lotNo ?? null,
      gsm: e.gsm ?? null,
      itemDescription: e.itemDescription ?? null,
      uomId: e.uomId ?? null,
      qtyDelta: e.qtyDelta.toFixed(3),
      bagsRollsDelta: e.bagsRollsDelta ?? 0,
      rate: (e.rate ?? 0).toFixed(4),
      amount: (e.amount ?? 0).toFixed(2),
      refDocType: e.refDocType,
      refDocId: e.refDocId,
      refDocNo: e.refDocNo,
      remarks: e.remarks ?? null,
      createdBy: e.createdBy,
    }))
  );
}
