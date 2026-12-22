import { NextResponse } from "next/server";
import { and, desc, eq, ilike, ne, or } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/core/db";
import { requirePermission } from "@/core/auth";
import { recordAuditLog } from "@/core/audit";
import { generateDocumentNumber, getActiveFinancialYear } from "@/core/numbering";
import { resolveOrCreateMasterByName } from "@/core/db/resolveMaster";
import { handleApiError } from "@/core/http/apiResponse";
import { orders, orderGarments, orderSizes, orderCountries, orderFabricConsumption } from "@/modules/03-merchandising/schema";
import { currencies, merchandisers, parties, styles } from "@/modules/02-masters/schema";

export async function GET(req: Request) {
  try {
    await requirePermission("03-merchandising", "orders", "view");
    const { searchParams } = new URL(req.url);
    const status = searchParams.get("status")?.trim();
    const q = searchParams.get("q")?.trim();
    const includeArchived = searchParams.get("includeArchived") === "true";

    const conditions = [];
    if (status) {
      conditions.push(eq(orders.status, status));
    } else if (!includeArchived) {
      conditions.push(ne(orders.status, "ARCHIVED"));
    }
    if (q) {
      conditions.push(
        or(ilike(orders.orderNo, `%${q}%`), ilike(orders.styleNo, `%${q}%`))
      );
    }

    const [rows, consRows] = await Promise.all([
      db
        .select({
          id: orders.id,
          orderNo: orders.orderNo,
          buyerRefNo: orders.buyerRefNo,
          styleNo: orders.styleNo,
          orderDate: orders.orderDate,
          deliveryDate: orders.deliveryDate,
          buyerId: orders.buyerId,
          buyerCode: parties.code,
          buyerName: parties.name,
          merchandiserName: merchandisers.name,
          styleName: styles.name,
          currencyCode: currencies.code,
          currencySymbol: currencies.symbol,
          saleRate: orders.saleRate,
          totalOrderQty: orders.totalOrderQty,
          totalProdQty: orders.totalProdQty,
          status: orders.status,
          budgetStatus: orders.budgetStatus,
          version: orders.version,
          createdAt: orders.createdAt,
        })
        .from(orders)
        .leftJoin(parties, eq(orders.buyerId, parties.id))
        .leftJoin(merchandisers, eq(orders.merchandiserId, merchandisers.id))
        .leftJoin(styles, eq(orders.styleId, styles.id))
        .leftJoin(currencies, eq(orders.currencyId, currencies.id))
        .where(conditions.length > 0 ? and(...conditions) : undefined)
        .orderBy(desc(orders.createdAt)),
      db
        .select({
          orderId: orderFabricConsumption.orderId,
          fabricId: orderFabricConsumption.fabricId,
          pieceWeightGm: orderFabricConsumption.pieceWeightGm,
        })
        .from(orderFabricConsumption),
    ]);

    const enriched = rows.map((o) => {
      const orderCons = consRows.filter((c) => c.orderId === o.id);
      const consumptionFabricIds = Array.from(new Set(orderCons.map((c) => c.fabricId)));
      const basePcs = o.totalProdQty || o.totalOrderQty || 0;
      const totalEstFabricKg = orderCons.reduce(
        (s, c) => s + (Number(c.pieceWeightGm || 0) * basePcs) / 1000,
        0
      );
      return {
        ...o,
        consumptionFabricIds,
        totalEstFabricKg: Number(totalEstFabricKg.toFixed(2)),
      };
    });

    return NextResponse.json({ orders: enriched });
  } catch (err) {
    return handleApiError(err);
  }
}

const createOrderSchema = z.object({
  orderNo: z.string().trim().optional(),
  buyerRefNo: z.string().trim().optional().nullable(),
  styleNo: z.string().trim().min(1),
  orderDate: z.string().min(1),
  deliveryDate: z.string().min(1),
  buyerId: z.number().int(),
  merchandiserId: z.number().int().optional().nullable(),
  styleId: z.number().int().optional().nullable(),
  styleDescription: z.string().trim().optional().nullable(),
  orderType: z.enum(["CONFIRMED", "PROJECTION", "REPEAT"]).default("CONFIRMED"),
  classification: z.enum(["EXPORT", "DOMESTIC"]).default("EXPORT"),
  deliveryTerms: z.string().trim().optional().nullable(),
  prodExcessPct: z.union([z.string(), z.number()]).default("5"),
  cuffCollarExcessPct: z.union([z.string(), z.number()]).default("0"),
  cmtLossPct: z.union([z.string(), z.number()]).default("0"),
  saleRate: z.union([z.string(), z.number()]).default("0"),
  currencyId: z.number().int().optional().nullable(),
  conversionRate: z.union([z.string(), z.number()]).default("1"),
  remarks: z.string().optional().nullable(),
  garmentTypeIds: z.array(z.number().int()).default([]),
  sizeIds: z.array(z.number().int()).default([]),
  countryIds: z.array(z.number().int()).default([]),
});

export async function POST(req: Request) {
  try {
    const user = await requirePermission("03-merchandising", "orders", "create");
    const body = createOrderSchema.parse(await req.json());

    const created = await db.transaction(async (tx) => {
      const fy = await getActiveFinancialYear(tx);
      if (fy.isLocked) {
        throw new Error(`Active financial year ${fy.label} is locked.`);
      }

      const orderNo =
        body.orderNo && body.orderNo.length > 0
          ? body.orderNo
          : await generateDocumentNumber(tx, {
              unitId: user.unitId,
              financialYearId: fy.id,
              docType: "ORDER",
            });

      const resolvedStyleId = await resolveOrCreateMasterByName(
        tx,
        styles,
        body.styleId,
        body.styleDescription
      );

      const [order] = await tx
        .insert(orders)
        .values({
          unitId: user.unitId,
          financialYearId: fy.id,
          orderNo,
          buyerRefNo: body.buyerRefNo || null,
          styleNo: body.styleNo,
          orderDate: body.orderDate,
          deliveryDate: body.deliveryDate,
          buyerId: body.buyerId,
          merchandiserId: body.merchandiserId || null,
          styleId: resolvedStyleId,
          orderType: body.orderType,
          classification: body.classification,
          isExporter: body.classification === "EXPORT",
          deliveryTerms: body.deliveryTerms || null,
          prodExcessPct: String(body.prodExcessPct ?? "0"),
          cuffCollarExcessPct: String(body.cuffCollarExcessPct ?? "0"),
          cmtLossPct: String(body.cmtLossPct ?? "0"),
          saleRate: String(body.saleRate ?? "0"),
          currencyId: body.currencyId || null,
          conversionRate: String(body.conversionRate ?? "1"),
          remarks: body.remarks || null,
          status: "DRAFT",
          createdBy: user.id,
          updatedBy: user.id,
        })
        .returning();

      for (let i = 0; i < body.garmentTypeIds.length; i++) {
        await tx.insert(orderGarments).values({
          orderId: order.id,
          sortOrder: i + 1,
          garmentTypeId: body.garmentTypeIds[i],
        });
      }

      for (let i = 0; i < body.sizeIds.length; i++) {
        await tx.insert(orderSizes).values({
          orderId: order.id,
          sortOrder: i + 1,
          sizeId: body.sizeIds[i],
        });
      }

      for (const countryId of body.countryIds) {
        await tx.insert(orderCountries).values({
          orderId: order.id,
          countryId,
        });
      }

      await recordAuditLog(
        {
          userId: user.id,
          username: user.username,
          action: "CREATE",
          moduleCode: "03-merchandising",
          entityType: "orders",
          entityId: order.id,
          documentNo: order.orderNo,
          afterJson: order,
          summary: `Created buyer order ${order.orderNo} (${order.styleNo})`,
        },
        tx
      );

      return order;
    });

    return NextResponse.json({ order: created }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
