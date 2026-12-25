import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { db } from "@/core/db";
import { requireAuth } from "@/core/auth";
import { handleApiError } from "@/core/http/apiResponse";
import { jobWorkDcItems, jobWorkDcs } from "@/modules/04-yarn-fabric/schema";
import { storeIssueItems, storeIssues } from "@/modules/05-procurement-stores/schema";
import { pieceMovementItems, pieceMovements } from "@/modules/06-production-cmt/schema";
import { shipments, shipmentReturns, shipmentReturnItems } from "@/modules/07-dispatch/schema";
import { parties, processes, productionLines } from "@/modules/02-masters/schema";
import { orders } from "@/modules/03-merchandising/schema";
import { formatErpLabel } from "@/lib/utils";

const STORE_ISSUE_LABELS: Record<string, string> = {
  STORE_ISSUE: "Store Issue (Outward)",
  SUBCONTRACTOR_ISSUE: "Subcontractor Issue (Outward)",
  STORE_RETURN: "Store Return (Inward)",
  PURCHASE_RETURN: "Purchase Return (Outward)",
  JOB_RETURN: "Job Work Return (Outward)",
  OPENING: "Opening Stock",
  ADJUSTMENT: "Stock Adjustment",
};

const PIECE_MOVEMENT_LABELS: Record<string, string> = {
  PIECE_DELIVERY: "Garment Piece Delivery (Outward)",
  BIT_DELIVERY: "Cut Panel Delivery (Outward)",
  PIECE_RECEIPT: "Garment Piece Receipt (Inward)",
  BIT_RECEIPT: "Cut Panel Receipt (Inward)",
  INTER_PROCESS_TRANSFER: "Inter-Process Transfer",
};

const buyerAlias = alias(parties, "dc_buyer_parties");
const orderBuyerAlias = alias(parties, "dc_order_buyer_parties");
const yfFromPartyAlias = alias(parties, "dc_yf_from_party");
const yfFromProcessAlias = alias(processes, "dc_yf_from_process");
const pcsFromPartyAlias = alias(parties, "dc_pcs_from_party");
const pcsFromProcessAlias = alias(processes, "dc_pcs_from_process");

export async function GET() {
  try {
    await requireAuth();

    const [yfRows, yfItems, storeRows, storeItems, pcsRows, pcsItems, shipRows, shipRetRows, shipRetItems] =
      await Promise.all([
        db
          .select({
            id: jobWorkDcs.id,
            docNo: jobWorkDcs.dcNo,
            docDate: jobWorkDcs.dcDate,
            direction: jobWorkDcs.direction,
            stockDomain: jobWorkDcs.stockDomain,
            fromProcessName: yfFromProcessAlias.name,
            fromPartyName: yfFromPartyAlias.name,
            processName: processes.name,
            partyName: parties.name,
            orderNo: orders.orderNo,
            styleNo: orders.styleNo,
            buyerCode: orderBuyerAlias.code,
            buyerName: orderBuyerAlias.name,
            status: jobWorkDcs.status,
          })
          .from(jobWorkDcs)
          .leftJoin(yfFromProcessAlias, eq(jobWorkDcs.fromProcessId, yfFromProcessAlias.id))
          .leftJoin(yfFromPartyAlias, eq(jobWorkDcs.fromPartyId, yfFromPartyAlias.id))
          .leftJoin(processes, eq(jobWorkDcs.processId, processes.id))
          .leftJoin(parties, eq(jobWorkDcs.partyId, parties.id))
          .leftJoin(orders, eq(jobWorkDcs.orderId, orders.id))
          .leftJoin(orderBuyerAlias, eq(orders.buyerId, orderBuyerAlias.id))
          .orderBy(desc(jobWorkDcs.createdAt))
          .limit(100),
        db.select().from(jobWorkDcItems),
        db
          .select({
            id: storeIssues.id,
            docNo: storeIssues.issueNo,
            docDate: storeIssues.issueDate,
            issueType: storeIssues.issueType,
            stockDomain: storeIssues.stockDomain,
            partyName: parties.name,
            orderNo: orders.orderNo,
            styleNo: orders.styleNo,
            buyerCode: orderBuyerAlias.code,
            buyerName: orderBuyerAlias.name,
          })
          .from(storeIssues)
          .leftJoin(parties, eq(storeIssues.partyId, parties.id))
          .leftJoin(orders, eq(storeIssues.orderId, orders.id))
          .leftJoin(orderBuyerAlias, eq(orders.buyerId, orderBuyerAlias.id))
          .orderBy(desc(storeIssues.createdAt))
          .limit(100),
        db.select().from(storeIssueItems),
        db
          .select({
            id: pieceMovements.id,
            docNo: pieceMovements.docNo,
            docDate: pieceMovements.docDate,
            movementType: pieceMovements.movementType,
            isInside: pieceMovements.isInside,
            fromPartyName: pcsFromPartyAlias.name,
            partyName: parties.name,
            lineName: productionLines.name,
            fromProcessName: pcsFromProcessAlias.name,
            toProcessName: processes.name,
            orderNo: orders.orderNo,
            styleNo: orders.styleNo,
            buyerCode: orderBuyerAlias.code,
            buyerName: orderBuyerAlias.name,
          })
          .from(pieceMovements)
          .leftJoin(pcsFromPartyAlias, eq(pieceMovements.fromPartyId, pcsFromPartyAlias.id))
          .leftJoin(parties, eq(pieceMovements.partyId, parties.id))
          .leftJoin(productionLines, eq(pieceMovements.productionLineId, productionLines.id))
          .leftJoin(pcsFromProcessAlias, eq(pieceMovements.fromProcessId, pcsFromProcessAlias.id))
          .leftJoin(processes, eq(pieceMovements.toProcessId, processes.id))
          .leftJoin(orders, eq(pieceMovements.orderId, orders.id))
          .leftJoin(orderBuyerAlias, eq(orders.buyerId, orderBuyerAlias.id))
          .orderBy(desc(pieceMovements.createdAt))
          .limit(100),
        db.select().from(pieceMovementItems),
        db
          .select({
            id: shipments.id,
            docNo: shipments.dispatchNo,
            docDate: shipments.dispatchDate,
            buyerName: buyerAlias.name,
            orderNo: orders.orderNo,
            styleNo: orders.styleNo,
            buyerCode: orderBuyerAlias.code,
            orderBuyerName: orderBuyerAlias.name,
            totalCartons: shipments.totalCartons,
            totalPcs: shipments.totalPcs,
            status: shipments.status,
          })
          .from(shipments)
          .leftJoin(buyerAlias, eq(shipments.buyerId, buyerAlias.id))
          .leftJoin(orders, eq(shipments.orderId, orders.id))
          .leftJoin(orderBuyerAlias, eq(orders.buyerId, orderBuyerAlias.id))
          .orderBy(desc(shipments.createdAt))
          .limit(100),
        db
          .select({
            id: shipmentReturns.id,
            docNo: shipmentReturns.returnNo,
            docDate: shipmentReturns.returnDate,
            orderNo: orders.orderNo,
            styleNo: orders.styleNo,
            buyerCode: orderBuyerAlias.code,
            orderBuyerName: orderBuyerAlias.name,
            reason: shipmentReturns.reason,
          })
          .from(shipmentReturns)
          .leftJoin(orders, eq(shipmentReturns.orderId, orders.id))
          .leftJoin(orderBuyerAlias, eq(orders.buyerId, orderBuyerAlias.id))
          .orderBy(desc(shipmentReturns.createdAt))
          .limit(100),
        db.select().from(shipmentReturnItems),
      ]);

    const unified = [
      ...yfRows.map((d) => {
        const totalKgs = yfItems
          .filter((i) => i.dcId === d.id)
          .reduce((s, i) => s + Number(i.netWeightKgs || 0), 0);
        const isInter = d.direction === "INTER_PROCESS";
        const dirLabel = isInter ? "Inter-Process" : d.direction === "INWARD" ? "Inward" : "Outward";
        const procText = isInter
          ? `${d.fromProcessName ?? "Stage 1"} → ${d.processName ?? "Stage 2"}`
          : (d.processName ?? "Job Work");
        const partyText = isInter
          ? `${d.fromPartyName ?? "Party 1"} → ${d.partyName ?? "Party 2"}`
          : (d.partyName ?? "—");
        return {
          key: `YF-${d.id}`,
          category: "YARN_FABRIC" as const,
          id: d.id,
          docNo: d.docNo,
          docDate: d.docDate,
          subType: `${dirLabel} · ${procText} (${formatErpLabel(d.stockDomain)})`,
          partyOrLine: partyText,
          orderNo: d.orderNo ?? "General",
          styleNo: d.styleNo ?? null,
          buyerCode: d.buyerCode ?? null,
          buyerName: d.buyerName ?? null,
          qtyDisplay: `${totalKgs.toFixed(3)} Kg`,
          status: d.status,
          printHref: `/yarn-fabric/dcs/${d.id}/print`,
          secondaryPrintHref: `/yarn-fabric/dcs/${d.id}/form-jj`,
          secondaryLabel: "Form JJ",
        };
      }),
      ...storeRows.map((r) => {
        const totalQty = storeItems
          .filter((i) => i.issueId === r.id)
          .reduce((s, i) => s + Number(i.qty || 0), 0);
        return {
          key: `STR-${r.id}`,
          category: "ACCESSORY_STORES" as const,
          id: r.id,
          docNo: r.docNo,
          docDate: r.docDate,
          subType: `${STORE_ISSUE_LABELS[r.issueType] ?? formatErpLabel(r.issueType)} · ${formatErpLabel(r.stockDomain)}`,
          partyOrLine: r.partyName ?? "Internal Floor",
          orderNo: r.orderNo ?? "General",
          styleNo: r.styleNo ?? null,
          buyerCode: r.buyerCode ?? null,
          buyerName: r.buyerName ?? null,
          qtyDisplay: `${totalQty.toFixed(2)}`,
          status: r.issueType === "STORE_RETURN" ? "RECEIVED" : "POSTED",
          printHref: `/procurement/issues/${r.id}/print`,
          secondaryPrintHref: null,
          secondaryLabel: null,
        };
      }),
      ...pcsRows.map((p) => {
        const items = pcsItems.filter((i) => i.movementId === p.id);
        const pcs = items.reduce((s, i) => s + i.goodQty + i.mistakeQty, 0);
        const isInter = p.movementType === "INTER_PROCESS_TRANSFER";
        return {
          key: `PCS-${p.id}`,
          category: "GARMENT_PIECES" as const,
          id: p.id,
          docNo: p.docNo,
          docDate: p.docDate,
          subType: isInter
            ? `Inter-Process · ${p.fromProcessName ?? "Stage 1"} → ${p.toProcessName ?? "Stage 2"}`
            : `${PIECE_MOVEMENT_LABELS[p.movementType] ?? formatErpLabel(p.movementType)} · ${p.toProcessName ?? "Dept"}`,
          partyOrLine: isInter
            ? `${p.fromPartyName ?? "Contractor A"} → ${p.partyName ?? "Contractor B"}`
            : p.isInside
              ? p.lineName ?? "In-House Floor"
              : p.partyName ?? "Job Worker",
          orderNo: p.orderNo ?? "—",
          styleNo: p.styleNo ?? null,
          buyerCode: p.buyerCode ?? null,
          buyerName: p.buyerName ?? null,
          qtyDisplay: `${pcs} Pcs`,
          status: p.movementType.endsWith("_RECEIPT") ? "RECEIVED" : "POSTED",
          printHref: `/production/pieces/${p.id}/print`,
          secondaryPrintHref: null,
          secondaryLabel: null,
        };
      }),
      ...shipRows.map((s) => ({
        key: `SHP-${s.id}`,
        category: "SHIPMENT" as const,
        id: s.id,
        docNo: s.docNo,
        docDate: s.docDate,
        subType: "Buyer Dispatch (Outward)",
        partyOrLine: s.buyerName ?? "Buyer",
        orderNo: s.orderNo ?? "—",
        styleNo: s.styleNo ?? null,
        buyerCode: s.buyerCode ?? null,
        buyerName: s.orderBuyerName ?? s.buyerName ?? null,
        qtyDisplay: `${s.totalPcs} Pcs (${s.totalCartons} Ctns)`,
        status: s.status,
        printHref: `/dispatch/shipments/${s.id}/print`,
        secondaryPrintHref: null,
        secondaryLabel: null,
      })),
      ...shipRetRows.map((r) => {
        const pcs = shipRetItems
          .filter((i) => i.returnId === r.id)
          .reduce((s, i) => s + Number(i.pcs || 0), 0);
        return {
          key: `SHPR-${r.id}`,
          category: "SHIPMENT" as const,
          id: r.id,
          docNo: r.docNo,
          docDate: r.docDate,
          subType: "Buyer Return (Inward)",
          partyOrLine: r.orderBuyerName ?? "Buyer",
          orderNo: r.orderNo ?? "—",
          styleNo: r.styleNo ?? null,
          buyerCode: r.buyerCode ?? null,
          buyerName: r.orderBuyerName ?? null,
          qtyDisplay: `${pcs} Pcs`,
          status: "RETURNED",
          printHref: `/dispatch/shipments`,
          secondaryPrintHref: null,
          secondaryLabel: null,
        };
      }),
    ].sort((a, b) => b.docDate.localeCompare(a.docDate));

    return NextResponse.json({ dcs: unified });
  } catch (err) {
    return handleApiError(err);
  }
}
