import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { db } from "@/core/db";
import { requirePermission } from "@/core/auth";
import { handleApiError } from "@/core/http/apiResponse";
import { parties, processes } from "@/modules/02-masters/schema";
import { orders } from "@/modules/03-merchandising/schema";
import {
  pieceMovementItems,
  pieceMovements,
  productionJobOrderItems,
  productionJobOrders,
} from "@/modules/06-production-cmt/schema";
import { billItems, bills } from "@/modules/08-billing/schema";

const orderBuyerAlias = alias(parties, "cp_order_buyer");

interface OrderProcessAgg {
  key: string;
  orderId: number | null;
  orderNo: string;
  styleNo: string | null;
  buyerCode: string | null;
  buyerName: string | null;
  processId: number | null;
  processName: string;
  jobOrderQty: number;
  issuedPcs: number;
  producedGoodPcs: number;
  mistakePcs: number;
  billedPcs: number;
  paidPcs: number;
  billedAmount: number;
  paidAmount: number;
}

export async function GET() {
  try {
    await requirePermission("08-billing", "bills", "view");

    const [
      allParties,
      jobOrders,
      jobOrderItems,
      movements,
      movementItems,
      allBills,
      allBillItems,
    ] = await Promise.all([
      db.select().from(parties),
      db
        .select({
          id: productionJobOrders.id,
          jobNo: productionJobOrders.jobNo,
          partyId: productionJobOrders.partyId,
          orderId: productionJobOrders.orderId,
          processId: productionJobOrders.processId,
          ratePerPc: productionJobOrders.ratePerPc,
          status: productionJobOrders.status,
          orderNo: orders.orderNo,
          styleNo: orders.styleNo,
          buyerCode: orderBuyerAlias.code,
          buyerName: orderBuyerAlias.name,
          processName: processes.name,
        })
        .from(productionJobOrders)
        .leftJoin(orders, eq(productionJobOrders.orderId, orders.id))
        .leftJoin(orderBuyerAlias, eq(orders.buyerId, orderBuyerAlias.id))
        .leftJoin(processes, eq(productionJobOrders.processId, processes.id))
        .orderBy(desc(productionJobOrders.jobDate)),
      db.select().from(productionJobOrderItems),
      db
        .select({
          id: pieceMovements.id,
          docNo: pieceMovements.docNo,
          docDate: pieceMovements.docDate,
          movementType: pieceMovements.movementType,
          isInside: pieceMovements.isInside,
          fromPartyId: pieceMovements.fromPartyId,
          partyId: pieceMovements.partyId,
          orderId: pieceMovements.orderId,
          fromProcessId: pieceMovements.fromProcessId,
          toProcessId: pieceMovements.toProcessId,
          orderNo: orders.orderNo,
          styleNo: orders.styleNo,
          buyerCode: orderBuyerAlias.code,
          buyerName: orderBuyerAlias.name,
          processName: processes.name,
        })
        .from(pieceMovements)
        .leftJoin(orders, eq(pieceMovements.orderId, orders.id))
        .leftJoin(orderBuyerAlias, eq(orders.buyerId, orderBuyerAlias.id))
        .leftJoin(processes, eq(pieceMovements.toProcessId, processes.id)),
      db.select().from(pieceMovementItems),
      db
        .select({
          id: bills.id,
          billNo: bills.billNo,
          billDate: bills.billDate,
          billType: bills.billType,
          partyId: bills.partyId,
          orderId: bills.orderId,
          processId: bills.processId,
          netAmount: bills.netAmount,
          paidAmount: bills.paidAmount,
          status: bills.status,
          orderNo: orders.orderNo,
          styleNo: orders.styleNo,
          buyerCode: orderBuyerAlias.code,
          buyerName: orderBuyerAlias.name,
          processName: processes.name,
        })
        .from(bills)
        .leftJoin(orders, eq(bills.orderId, orders.id))
        .leftJoin(orderBuyerAlias, eq(orders.buyerId, orderBuyerAlias.id))
        .leftJoin(processes, eq(bills.processId, processes.id))
        .orderBy(desc(bills.billDate)),
      db.select().from(billItems),
    ]);

    const partyById = new Map(allParties.map((p) => [p.id, p]));
    const procById = new Map(
      (await db.select().from(processes)).map((p) => [p.id, p.name])
    );

    const movementTotals = new Map<number, { good: number; mistake: number }>();
    for (const mi of movementItems) {
      const curr = movementTotals.get(mi.movementId) ?? { good: 0, mistake: 0 };
      curr.good += mi.goodQty;
      curr.mistake += mi.mistakeQty;
      movementTotals.set(mi.movementId, curr);
    }

    const jobOrderQtyMap = new Map<number, number>();
    for (const ji of jobOrderItems) {
      jobOrderQtyMap.set(ji.jobOrderId, (jobOrderQtyMap.get(ji.jobOrderId) ?? 0) + ji.qtyPcs);
    }

    const contractorMap = new Map<
      number,
      {
        partyId: number;
        partyCode: string | null;
        partyName: string;
        breakdown: Map<string, OrderProcessAgg>;
        bills: {
          id: number;
          billNo: string;
          billDate: string;
          billType: string;
          orderNo: string | null;
          processName: string | null;
          billedPcs: number;
          paidPcs: number;
          netAmount: number;
          paidAmount: number;
          status: string;
        }[];
      }
    >();

    function getContractor(partyId: number) {
      let c = contractorMap.get(partyId);
      if (!c) {
        const p = partyById.get(partyId);
        c = {
          partyId,
          partyCode: p?.code ?? null,
          partyName: p?.name ?? `Party #${partyId}`,
          breakdown: new Map(),
          bills: [],
        };
        contractorMap.set(partyId, c);
      }
      return c;
    }

    function getAgg(
      partyId: number,
      meta: {
        orderId: number | null;
        orderNo?: string | null;
        styleNo?: string | null;
        buyerCode?: string | null;
        buyerName?: string | null;
        processId: number | null;
        processName?: string | null;
      }
    ): OrderProcessAgg {
      const c = getContractor(partyId);
      const key = `${meta.orderId ?? 0}:${meta.processId ?? 0}`;
      let agg = c.breakdown.get(key);
      if (!agg) {
        agg = {
          key,
          orderId: meta.orderId,
          orderNo: meta.orderNo ?? "General",
          styleNo: meta.styleNo ?? null,
          buyerCode: meta.buyerCode ?? null,
          buyerName: meta.buyerName ?? null,
          processId: meta.processId,
          processName:
            meta.processName ??
            (meta.processId ? procById.get(meta.processId) ?? "Process" : "General"),
          jobOrderQty: 0,
          issuedPcs: 0,
          producedGoodPcs: 0,
          mistakePcs: 0,
          billedPcs: 0,
          paidPcs: 0,
          billedAmount: 0,
          paidAmount: 0,
        };
        c.breakdown.set(key, agg);
      }
      return agg;
    }

    // Seed all Job Workers so active contractors show even before receipts
    for (const p of allParties) {
      if (p.isJobWorker) getContractor(p.id);
    }

    // 1. Job Orders
    for (const jo of jobOrders) {
      if (!jo.partyId) continue;
      const agg = getAgg(jo.partyId, {
        orderId: jo.orderId,
        orderNo: jo.orderNo,
        styleNo: jo.styleNo,
        buyerCode: jo.buyerCode,
        buyerName: jo.buyerName,
        processId: jo.processId,
        processName: jo.processName,
      });
      agg.jobOrderQty += jobOrderQtyMap.get(jo.id) ?? 0;
    }

    // 2. Piece Movements (Outward Issued, Inward Produced/Received, Inter-Process)
    for (const m of movements) {
      const totals = movementTotals.get(m.id) ?? { good: 0, mistake: 0 };
      if (m.movementType === "INTER_PROCESS_TRANSFER") {
        // From Contractor produced & passed on
        if (m.fromPartyId) {
          const fromAgg = getAgg(m.fromPartyId, {
            orderId: m.orderId,
            orderNo: m.orderNo,
            styleNo: m.styleNo,
            buyerCode: m.buyerCode,
            buyerName: m.buyerName,
            processId: m.fromProcessId,
          });
          fromAgg.producedGoodPcs += totals.good;
          fromAgg.mistakePcs += totals.mistake;
        }
        // To Contractor received as issued WIP
        if (m.partyId) {
          const toAgg = getAgg(m.partyId, {
            orderId: m.orderId,
            orderNo: m.orderNo,
            styleNo: m.styleNo,
            buyerCode: m.buyerCode,
            buyerName: m.buyerName,
            processId: m.toProcessId,
            processName: m.processName,
          });
          toAgg.issuedPcs += totals.good;
        }
        continue;
      }

      if (!m.partyId) continue;
      const agg = getAgg(m.partyId, {
        orderId: m.orderId,
        orderNo: m.orderNo,
        styleNo: m.styleNo,
        buyerCode: m.buyerCode,
        buyerName: m.buyerName,
        processId: m.toProcessId,
        processName: m.processName,
      });

      if (m.movementType.endsWith("_RECEIPT")) {
        agg.producedGoodPcs += totals.good;
        agg.mistakePcs += totals.mistake;
      } else if (m.movementType.endsWith("_DELIVERY")) {
        agg.issuedPcs += totals.good;
      }
    }

    // 3. Contractor Bills (CMT_BILL & JOB_WORK_BILL)
    const billItemsByBill = new Map<number, typeof allBillItems>();
    for (const bi of allBillItems) {
      const list = billItemsByBill.get(bi.billId) ?? [];
      list.push(bi);
      billItemsByBill.set(bi.billId, list);
    }

    for (const b of allBills) {
      if (b.billType !== "CMT_BILL" && b.billType !== "JOB_WORK_BILL") continue;
      const c = getContractor(b.partyId);
      const items = billItemsByBill.get(b.id) ?? [];
      const net = Number(b.netAmount || 0);
      const paid = Number(b.paidAmount || 0);
      const paidRatio =
        b.status === "PAID"
          ? 1
          : net > 0
            ? Math.min(1, Math.max(0, paid / net))
            : 0;

      let billBilledPcs = 0;
      let billPaidPcs = 0;

      for (const bi of items) {
        const qty = Number(bi.qty || 0);
        const linePaidPcs = Math.round(qty * paidRatio * 100) / 100;
        const lineAmt = Number(bi.amount || 0);
        billBilledPcs += qty;
        billPaidPcs += linePaidPcs;

        const agg = getAgg(b.partyId, {
          orderId: bi.orderId ?? b.orderId,
          orderNo: b.orderNo,
          styleNo: b.styleNo,
          buyerCode: b.buyerCode,
          buyerName: b.buyerName,
          processId: b.processId,
          processName: b.processName,
        });
        agg.billedPcs += qty;
        agg.paidPcs += linePaidPcs;
        agg.billedAmount += lineAmt;
        agg.paidAmount += lineAmt * paidRatio;
      }

      c.bills.push({
        id: b.id,
        billNo: b.billNo,
        billDate: b.billDate,
        billType: b.billType,
        orderNo: b.orderNo,
        processName: b.processName,
        billedPcs: Math.round(billBilledPcs * 100) / 100,
        paidPcs: Math.round(billPaidPcs * 100) / 100,
        netAmount: net,
        paidAmount: paid,
        status: b.status,
      });
    }

    const contractors = [...contractorMap.values()]
      .map((c) => {
        const rows = [...c.breakdown.values()];
        const jobOrderQty = rows.reduce((s, r) => s + r.jobOrderQty, 0);
        const issuedPcs = rows.reduce((s, r) => s + r.issuedPcs, 0);
        const producedGoodPcs = rows.reduce((s, r) => s + r.producedGoodPcs, 0);
        const mistakePcs = rows.reduce((s, r) => s + r.mistakePcs, 0);
        const billedPcs = Math.round(rows.reduce((s, r) => s + r.billedPcs, 0) * 100) / 100;
        const paidPcs = Math.round(rows.reduce((s, r) => s + r.paidPcs, 0) * 100) / 100;
        const totalBilledAmount = c.bills.reduce((s, b) => s + b.netAmount, 0);
        const totalPaidAmount = c.bills.reduce((s, b) => s + b.paidAmount, 0);

        return {
          partyId: c.partyId,
          partyCode: c.partyCode,
          partyName: c.partyName,
          jobOrderQty,
          issuedPcs,
          producedGoodPcs,
          mistakePcs,
          billedPcs,
          paidPcs,
          unbilledGoodPcs: Math.max(0, producedGoodPcs - billedPcs),
          overBilledPcs: Math.max(0, billedPcs - producedGoodPcs),
          totalBilledAmount,
          totalPaidAmount,
          balancePayable: Math.max(0, totalBilledAmount - totalPaidAmount),
          breakdown: rows.map((r) => ({
            ...r,
            billedPcs: Math.round(r.billedPcs * 100) / 100,
            paidPcs: Math.round(r.paidPcs * 100) / 100,
            unbilledGoodPcs: Math.max(0, r.producedGoodPcs - r.billedPcs),
            overBilledPcs: Math.max(0, r.billedPcs - r.producedGoodPcs),
          })),
          bills: c.bills,
        };
      })
      .filter(
        (c) =>
          c.jobOrderQty > 0 ||
          c.issuedPcs > 0 ||
          c.producedGoodPcs > 0 ||
          c.billedPcs > 0 ||
          c.totalBilledAmount > 0
      )
      .sort((a, b) => b.producedGoodPcs - a.producedGoodPcs || a.partyName.localeCompare(b.partyName));

    return NextResponse.json({ contractors });
  } catch (err) {
    return handleApiError(err);
  }
}
