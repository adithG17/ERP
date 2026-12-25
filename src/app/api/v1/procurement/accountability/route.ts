import { NextResponse } from "next/server";
import { asc, desc, eq, ne } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { db } from "@/core/db";
import { requirePermission } from "@/core/auth";
import { handleApiError } from "@/core/http/apiResponse";
import {
  accessories,
  colors,
  diameters,
  fabrics,
  parties,
  sizes,
  uoms,
  yarnCounts,
} from "@/modules/02-masters/schema";
import { orderAccessoryRequirements, orders } from "@/modules/03-merchandising/schema";
import { storeIssueItems, storeIssues } from "@/modules/05-procurement-stores/schema";
import { pieceMovementItems, pieceMovements } from "@/modules/06-production-cmt/schema";

const orderBuyerAlias = alias(parties, "acc_order_buyer");

export async function GET(req: Request) {
  try {
    await requirePermission("05-procurement-stores", "stock", "view");
    const { searchParams } = new URL(req.url);
    const filterPartyId = Number(searchParams.get("partyId") || 0);
    const filterOrderId = Number(searchParams.get("orderId") || 0);
    const filterDomain = searchParams.get("domain") || "";

    const [
      issueHeaders,
      issueLines,
      accReqs,
      movements,
      movementLines,
      allParties,
      allOrders,
    ] = await Promise.all([
      db
        .select({
          id: storeIssues.id,
          issueNo: storeIssues.issueNo,
          issueDate: storeIssues.issueDate,
          issueType: storeIssues.issueType,
          stockDomain: storeIssues.stockDomain,
          partyId: storeIssues.partyId,
          partyName: parties.name,
          orderId: storeIssues.orderId,
          orderNo: orders.orderNo,
          styleNo: orders.styleNo,
          buyerCode: orderBuyerAlias.code,
          buyerName: orderBuyerAlias.name,
        })
        .from(storeIssues)
        .leftJoin(parties, eq(storeIssues.partyId, parties.id))
        .leftJoin(orders, eq(storeIssues.orderId, orders.id))
        .leftJoin(orderBuyerAlias, eq(orders.buyerId, orderBuyerAlias.id))
        .orderBy(desc(storeIssues.issueDate)),
      db
        .select({
          id: storeIssueItems.id,
          issueId: storeIssueItems.issueId,
          orderId: storeIssueItems.orderId,
          stockDomain: storeIssues.stockDomain,
          accessoryId: storeIssueItems.accessoryId,
          accessoryName: accessories.name,
          fabricId: storeIssueItems.fabricId,
          fabricName: fabrics.name,
          yarnCountId: storeIssueItems.yarnCountId,
          yarnCountName: yarnCounts.name,
          colorId: storeIssueItems.colorId,
          colorName: colors.name,
          sizeId: storeIssueItems.sizeId,
          sizeName: sizes.name,
          diaId: storeIssueItems.diaId,
          diaName: diameters.name,
          lotNo: storeIssueItems.lotNo,
          itemDescription: storeIssueItems.itemDescription,
          uomCode: uoms.code,
          qty: storeIssueItems.qty,
          rate: storeIssueItems.rate,
        })
        .from(storeIssueItems)
        .innerJoin(storeIssues, eq(storeIssueItems.issueId, storeIssues.id))
        .leftJoin(accessories, eq(storeIssueItems.accessoryId, accessories.id))
        .leftJoin(fabrics, eq(storeIssueItems.fabricId, fabrics.id))
        .leftJoin(yarnCounts, eq(storeIssueItems.yarnCountId, yarnCounts.id))
        .leftJoin(colors, eq(storeIssueItems.colorId, colors.id))
        .leftJoin(sizes, eq(storeIssueItems.sizeId, sizes.id))
        .leftJoin(diameters, eq(storeIssueItems.diaId, diameters.id))
        .leftJoin(uoms, eq(storeIssueItems.uomId, uoms.id)),
      db.select().from(orderAccessoryRequirements),
      db.select().from(pieceMovements),
      db.select().from(pieceMovementItems),
      db
        .select({ id: parties.id, name: parties.name, isJobWorker: parties.isJobWorker })
        .from(parties)
        .where(eq(parties.isJobWorker, true))
        .orderBy(asc(parties.name)),
      db
        .select({
          id: orders.id,
          orderNo: orders.orderNo,
          styleNo: orders.styleNo,
          buyerCode: orderBuyerAlias.code,
          buyerName: orderBuyerAlias.name,
        })
        .from(orders)
        .leftJoin(orderBuyerAlias, eq(orders.buyerId, orderBuyerAlias.id))
        .where(ne(orders.status, "ARCHIVED")),
    ]);

    const issueById = new Map(issueHeaders.map((h) => [h.id, h]));

    // Map expected consumption per (orderId, accessoryId) -> per garment pc
    const normByOrderAcc = new Map<string, number>();
    for (const r of accReqs) {
      const perPc =
        (Number(r.consumption || 0) / Math.max(1, r.perPcs || 1)) *
        (1 + Number(r.excessPct || 0) / 100);
      const key = `${r.orderId}:${r.accessoryId}`;
      normByOrderAcc.set(key, (normByOrderAcc.get(key) ?? 0) + perPc);
    }

    // Received good pcs per (partyId, orderId)
    const movGoodTotals = new Map<number, number>();
    for (const mi of movementLines) {
      movGoodTotals.set(mi.movementId, (movGoodTotals.get(mi.movementId) ?? 0) + mi.goodQty);
    }
    const receivedByPartyOrder = new Map<string, number>();
    for (const m of movements) {
      const pcs = movGoodTotals.get(m.id) ?? 0;
      if (pcs <= 0) continue;
      if (m.movementType.endsWith("_RECEIPT") && m.partyId) {
        const key = `${m.partyId}:${m.orderId}`;
        receivedByPartyOrder.set(key, (receivedByPartyOrder.get(key) ?? 0) + pcs);
      } else if (m.movementType === "INTER_PROCESS_TRANSFER" && m.fromPartyId) {
        const key = `${m.fromPartyId}:${m.orderId}`;
        receivedByPartyOrder.set(key, (receivedByPartyOrder.get(key) ?? 0) + pcs);
      }
    }

    interface AggRow {
      key: string;
      partyId: number | null;
      partyName: string;
      orderId: number | null;
      orderNo: string;
      styleNo: string | null;
      buyerCode: string | null;
      buyerName: string | null;
      stockDomain: string;
      accessoryId: number | null;
      itemName: string;
      uomCode: string | null;
      issuedQty: number;
      returnedQty: number;
      issuedValue: number;
      receivedGoodPcs: number;
      expectedConsumedQty: number;
      netHeldQty: number;
      unaccountedQty: number;
      lastTxnDate: string;
    }

    const rowMap = new Map<string, AggRow>();

    for (const item of issueLines) {
      const hdr = issueById.get(item.issueId);
      if (!hdr) continue;

      // Include SUBCONTRACTOR_ISSUE, STORE_ISSUE, STORE_RETURN, JOB_RETURN
      const isOut =
        hdr.issueType === "SUBCONTRACTOR_ISSUE" || hdr.issueType === "STORE_ISSUE";
      const isRet =
        hdr.issueType === "STORE_RETURN" || hdr.issueType === "JOB_RETURN";
      if (!isOut && !isRet) continue;

      const effPartyId = hdr.partyId ?? null;
      const effOrderId = item.orderId ?? hdr.orderId ?? null;

      if (filterPartyId && effPartyId !== filterPartyId) continue;
      if (filterOrderId && effOrderId !== filterOrderId) continue;
      if (filterDomain && hdr.stockDomain !== filterDomain) continue;

      const baseName =
        item.accessoryName ||
        item.fabricName ||
        item.yarnCountName ||
        item.itemDescription ||
        "Item";
      const attrs = [item.colorName, item.sizeName, item.diaName, item.lotNo]
        .filter(Boolean)
        .join(" · ");
      const itemName = attrs ? `${baseName} (${attrs})` : baseName;
      const itemIdentity = `${item.accessoryId ?? 0}:${item.fabricId ?? 0}:${item.yarnCountId ?? 0}:${item.colorId ?? 0}:${item.sizeId ?? 0}:${item.itemDescription ?? ""}`;

      const key = `${effPartyId ?? 0}:${effOrderId ?? 0}:${hdr.stockDomain}:${itemIdentity}`;
      let agg = rowMap.get(key);
      if (!agg) {
        agg = {
          key,
          partyId: effPartyId,
          partyName: hdr.partyName ?? "Internal Floor / General",
          orderId: effOrderId,
          orderNo: hdr.orderNo ?? "General",
          styleNo: hdr.styleNo ?? null,
          buyerCode: hdr.buyerCode ?? null,
          buyerName: hdr.buyerName ?? null,
          stockDomain: hdr.stockDomain,
          accessoryId: item.accessoryId,
          itemName,
          uomCode: item.uomCode ?? null,
          issuedQty: 0,
          returnedQty: 0,
          issuedValue: 0,
          receivedGoodPcs: 0,
          expectedConsumedQty: 0,
          netHeldQty: 0,
          unaccountedQty: 0,
          lastTxnDate: hdr.issueDate,
        };
        rowMap.set(key, agg);
      }

      const qty = Number(item.qty || 0);
      const rate = Number(item.rate || 0);
      if (isOut) {
        agg.issuedQty += qty;
        agg.issuedValue += qty * rate;
      } else {
        agg.returnedQty += qty;
      }
      if (hdr.issueDate > agg.lastTxnDate) {
        agg.lastTxnDate = hdr.issueDate;
      }
    }

    const rows = [...rowMap.values()].map((r) => {
      const netHeld = Math.max(0, r.issuedQty - r.returnedQty);
      const recPcs =
        r.partyId && r.orderId
          ? receivedByPartyOrder.get(`${r.partyId}:${r.orderId}`) ?? 0
          : 0;
      const normPerPc =
        r.orderId && r.accessoryId
          ? normByOrderAcc.get(`${r.orderId}:${r.accessoryId}`) ?? 0
          : 0;
      const expectedConsumed = recPcs > 0 && normPerPc > 0 ? recPcs * normPerPc : 0;
      const unaccounted = Math.max(0, netHeld - expectedConsumed);

      return {
        ...r,
        issuedQty: Math.round(r.issuedQty * 1000) / 1000,
        returnedQty: Math.round(r.returnedQty * 1000) / 1000,
        netHeldQty: Math.round(netHeld * 1000) / 1000,
        receivedGoodPcs: recPcs,
        expectedConsumedQty: Math.round(expectedConsumed * 1000) / 1000,
        unaccountedQty: Math.round(unaccounted * 1000) / 1000,
      };
    });

    return NextResponse.json({
      rows,
      parties: allParties,
      orders: allOrders,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
