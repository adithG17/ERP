import { NextResponse } from "next/server";
import { and, desc, eq, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { db } from "@/core/db";
import { requirePermission } from "@/core/auth";
import { handleApiError } from "@/core/http/apiResponse";
import { stockLedger } from "@/modules/05-procurement-stores/schema";
import {
  accessories,
  colors,
  diameters,
  fabrics,
  locations,
  parties,
  sizes,
  yarnCounts,
} from "@/modules/02-masters/schema";
import { orders } from "@/modules/03-merchandising/schema";

const orderBuyerAlias = alias(parties, "stk_order_buyer");

export async function GET(req: Request) {
  try {
    await requirePermission("05-procurement-stores", "stock", "view");
    const { searchParams } = new URL(req.url);
    const domain = searchParams.get("domain");

    const whereCond = domain ? eq(stockLedger.stockDomain, domain) : undefined;

    // 1. Live aggregated balances computed directly from immutable ledger
    const balances = await db
      .select({
        stockDomain: stockLedger.stockDomain,
        orderNo: orders.orderNo,
        styleNo: orders.styleNo,
        buyerCode: orderBuyerAlias.code,
        buyerName: orderBuyerAlias.name,
        locationName: locations.name,
        yarnCountName: yarnCounts.name,
        fabricName: fabrics.name,
        accessoryName: accessories.name,
        colorName: colors.name,
        sizeName: sizes.name,
        diaName: diameters.name,
        lotNo: stockLedger.lotNo,
        itemDescription: stockLedger.itemDescription,
        balanceQty: sql<string>`coalesce(sum(${stockLedger.qtyDelta}), 0)::text`,
        balanceBagsRolls: sql<number>`coalesce(sum(${stockLedger.bagsRollsDelta}), 0)::int`,
      })
      .from(stockLedger)
      .leftJoin(orders, eq(stockLedger.orderId, orders.id))
      .leftJoin(orderBuyerAlias, eq(orders.buyerId, orderBuyerAlias.id))
      .leftJoin(locations, eq(stockLedger.locationId, locations.id))
      .leftJoin(yarnCounts, eq(stockLedger.yarnCountId, yarnCounts.id))
      .leftJoin(fabrics, eq(stockLedger.fabricId, fabrics.id))
      .leftJoin(accessories, eq(stockLedger.accessoryId, accessories.id))
      .leftJoin(colors, eq(stockLedger.colorId, colors.id))
      .leftJoin(sizes, eq(stockLedger.sizeId, sizes.id))
      .leftJoin(diameters, eq(stockLedger.diaId, diameters.id))
      .where(whereCond)
      .groupBy(
        stockLedger.stockDomain,
        orders.orderNo,
        orders.styleNo,
        orderBuyerAlias.code,
        orderBuyerAlias.name,
        locations.name,
        yarnCounts.name,
        fabrics.name,
        accessories.name,
        colors.name,
        sizes.name,
        diameters.name,
        stockLedger.lotNo,
        stockLedger.itemDescription
      )
      .having(sql`sum(${stockLedger.qtyDelta}) <> 0`);

    // 2. Recent passbook ledger movements
    const movements = await db
      .select({
        id: stockLedger.id,
        txnDate: stockLedger.txnDate,
        stockDomain: stockLedger.stockDomain,
        txnType: stockLedger.txnType,
        refDocNo: stockLedger.refDocNo,
        partyName: parties.name,
        orderNo: orders.orderNo,
        styleNo: orders.styleNo,
        buyerCode: orderBuyerAlias.code,
        buyerName: orderBuyerAlias.name,
        yarnCountName: yarnCounts.name,
        fabricName: fabrics.name,
        accessoryName: accessories.name,
        colorName: colors.name,
        lotNo: stockLedger.lotNo,
        itemDescription: stockLedger.itemDescription,
        qtyDelta: stockLedger.qtyDelta,
        bagsRollsDelta: stockLedger.bagsRollsDelta,
        remarks: stockLedger.remarks,
        createdAt: stockLedger.createdAt,
      })
      .from(stockLedger)
      .leftJoin(parties, eq(stockLedger.partyId, parties.id))
      .leftJoin(orders, eq(stockLedger.orderId, orders.id))
      .leftJoin(orderBuyerAlias, eq(orders.buyerId, orderBuyerAlias.id))
      .leftJoin(yarnCounts, eq(stockLedger.yarnCountId, yarnCounts.id))
      .leftJoin(fabrics, eq(stockLedger.fabricId, fabrics.id))
      .leftJoin(accessories, eq(stockLedger.accessoryId, accessories.id))
      .leftJoin(colors, eq(stockLedger.colorId, colors.id))
      .where(whereCond ? and(whereCond) : undefined)
      .orderBy(desc(stockLedger.id))
      .limit(150);

    return NextResponse.json({ balances, movements });
  } catch (err) {
    return handleApiError(err);
  }
}
