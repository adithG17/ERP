import { NextResponse } from "next/server";
import { desc, eq, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { z } from "zod";
import { db } from "@/core/db";
import { requirePermission } from "@/core/auth";
import { recordAuditLog } from "@/core/audit";
import { generateDocumentNumber, getActiveFinancialYear } from "@/core/numbering";
import { handleApiError } from "@/core/http/apiResponse";
import {
  goodsReceiptItems,
  goodsReceipts,
  purchaseOrderItems,
  purchaseOrders,
} from "@/modules/05-procurement-stores/schema";
import { postStockLedgerEntries } from "@/modules/05-procurement-stores/stockLedgerService";
import { jobWorkDcs } from "@/modules/04-yarn-fabric/schema";
import { parties } from "@/modules/02-masters/schema";
import { orders } from "@/modules/03-merchandising/schema";

const orderBuyerAlias = alias(parties, "grn_order_buyer");

export async function GET() {
  try {
    await requirePermission("05-procurement-stores", "grns", "view");
    const rows = await db
      .select({
        id: goodsReceipts.id,
        grnNo: goodsReceipts.grnNo,
        grnDate: goodsReceipts.grnDate,
        grnType: goodsReceipts.grnType,
        stockDomain: goodsReceipts.stockDomain,
        partyName: parties.name,
        poNo: purchaseOrders.poNo,
        orderNo: orders.orderNo,
        styleNo: orders.styleNo,
        buyerCode: orderBuyerAlias.code,
        buyerName: orderBuyerAlias.name,
        partyDcNo: goodsReceipts.partyDcNo,
        vehicleNo: goodsReceipts.vehicleNo,
      })
      .from(goodsReceipts)
      .leftJoin(parties, eq(goodsReceipts.partyId, parties.id))
      .leftJoin(purchaseOrders, eq(goodsReceipts.poId, purchaseOrders.id))
      .leftJoin(orders, eq(goodsReceipts.orderId, orders.id))
      .leftJoin(orderBuyerAlias, eq(orders.buyerId, orderBuyerAlias.id))
      .orderBy(desc(goodsReceipts.createdAt));

    const items = await db.select().from(goodsReceiptItems);
    return NextResponse.json({
      grns: rows.map((g) => ({
        ...g,
        items: items.filter((i) => i.grnId === g.id),
      })),
    });
  } catch (err) {
    return handleApiError(err);
  }
}

const createGrnSchema = z.object({
  grnDate: z.string(),
  grnType: z
    .enum(["PURCHASE_GRN", "JOB_RECEIPT_GRN", "GENERAL_RECEIPT"])
    .default("PURCHASE_GRN"),
  stockDomain: z
    .enum(["YARN", "GREY_FABRIC", "DYED_FABRIC", "ACCESSORY", "GENERAL"])
    .default("YARN"),
  partyId: z.number().int(),
  poId: z.number().int().optional().nullable(),
  dcId: z.number().int().optional().nullable(),
  processId: z.number().int().optional().nullable(),
  orderId: z.number().int().optional().nullable(),
  locationId: z.number().int().optional().nullable(),
  partyDcNo: z.string().optional().nullable(),
  vehicleNo: z.string().optional().nullable(),
  receivedBy: z.string().optional().nullable(),
  remarks: z.string().optional().nullable(),
  items: z
    .array(
      z.object({
        poItemId: z.number().int().optional().nullable(),
        yarnCountId: z.number().int().optional().nullable(),
        yarnMillId: z.number().int().optional().nullable(),
        fabricId: z.number().int().optional().nullable(),
        accessoryId: z.number().int().optional().nullable(),
        colorId: z.number().int().optional().nullable(),
        sizeId: z.number().int().optional().nullable(),
        diaId: z.number().int().optional().nullable(),
        lotNo: z.string().optional().nullable(),
        gsm: z.number().int().optional().nullable(),
        itemDescription: z.string().optional().nullable(),
        uomId: z.number().int().optional().nullable(),
        bagsOrRolls: z.number().int().default(0),
        docQty: z.union([z.string(), z.number()]).default("0"),
        physicalQty: z.union([z.string(), z.number()]).default("0"),
        rate: z.union([z.string(), z.number()]).default("0"),
      })
    )
    .min(1),
});

export async function POST(req: Request) {
  try {
    const user = await requirePermission("05-procurement-stores", "grns", "create");
    const body = createGrnSchema.parse(await req.json());

    const created = await db.transaction(async (tx) => {
      const fy = await getActiveFinancialYear(tx);
      const grnNo = await generateDocumentNumber(tx, {
        unitId: user.unitId,
        financialYearId: fy.id,
        docType: "GRN",
      });

      const [grn] = await tx
        .insert(goodsReceipts)
        .values({
          unitId: user.unitId,
          financialYearId: fy.id,
          grnNo,
          grnDate: body.grnDate,
          grnType: body.grnType,
          stockDomain: body.stockDomain,
          partyId: body.partyId,
          poId: body.poId || null,
          dcId: body.dcId || null,
          processId: body.processId || null,
          orderId: body.orderId || null,
          locationId: body.locationId || null,
          partyDcNo: body.partyDcNo || null,
          vehicleNo: body.vehicleNo || null,
          receivedBy: body.receivedBy || null,
          remarks: body.remarks || null,
          createdBy: user.id,
          updatedBy: user.id,
        })
        .returning();

      const ledgerEntries = [];
      for (const item of body.items) {
        const phy = Number(item.physicalQty || 0);
        const doc = Number(item.docQty || phy);
        const rate = Number(item.rate || 0);
        const amt = phy * rate;

        await tx.insert(goodsReceiptItems).values({
          grnId: grn.id,
          poItemId: item.poItemId || null,
          orderId: body.orderId || null,
          yarnCountId: item.yarnCountId || null,
          yarnMillId: item.yarnMillId || null,
          fabricId: item.fabricId || null,
          accessoryId: item.accessoryId || null,
          colorId: item.colorId || null,
          sizeId: item.sizeId || null,
          diaId: item.diaId || null,
          lotNo: item.lotNo || null,
          gsm: item.gsm ?? null,
          itemDescription: item.itemDescription || null,
          uomId: item.uomId || null,
          bagsOrRolls: item.bagsOrRolls,
          docQty: doc.toFixed(3),
          physicalQty: phy.toFixed(3),
          rate: rate.toFixed(4),
          amount: amt.toFixed(2),
        });

        if (item.poItemId && phy > 0) {
          await tx
            .update(purchaseOrderItems)
            .set({
              receivedQty: sql`${purchaseOrderItems.receivedQty} + ${phy.toFixed(3)}::numeric`,
            })
            .where(eq(purchaseOrderItems.id, item.poItemId));
        }

        if (phy > 0) {
          ledgerEntries.push({
            unitId: user.unitId,
            financialYearId: fy.id,
            txnDate: body.grnDate,
            stockDomain: body.stockDomain,
            txnType:
              body.grnType === "JOB_RECEIPT_GRN"
                ? ("JOB_RECEIPT_GRN" as const)
                : ("PURCHASE_GRN" as const),
            orderId: body.orderId || null,
            locationId: body.locationId || null,
            partyId: body.partyId,
            processId: body.processId || null,
            yarnCountId: item.yarnCountId || null,
            yarnMillId: item.yarnMillId || null,
            fabricId: item.fabricId || null,
            accessoryId: item.accessoryId || null,
            colorId: item.colorId || null,
            sizeId: item.sizeId || null,
            diaId: item.diaId || null,
            lotNo: item.lotNo || null,
            gsm: item.gsm ?? null,
            itemDescription: item.itemDescription || null,
            uomId: item.uomId || null,
            qtyDelta: Math.abs(phy),
            bagsRollsDelta: Math.abs(item.bagsOrRolls),
            rate,
            amount: amt,
            refDocType: "GRN",
            refDocId: grn.id,
            refDocNo: grn.grnNo,
            remarks: `Inward via ${grn.grnNo}`,
            createdBy: user.id,
          });
        }
      }

      await postStockLedgerEntries(tx, ledgerEntries);

      if (body.poId) {
        await tx
          .update(purchaseOrders)
          .set({ status: "PARTIAL", updatedAt: new Date(), updatedBy: user.id })
          .where(eq(purchaseOrders.id, body.poId));
      }
      if (body.dcId) {
        await tx
          .update(jobWorkDcs)
          .set({ status: "PARTIAL_REC", updatedAt: new Date(), updatedBy: user.id })
          .where(eq(jobWorkDcs.id, body.dcId));
      }

      await recordAuditLog(
        {
          userId: user.id,
          username: user.username,
          action: "CREATE",
          moduleCode: "05-procurement-stores",
          entityType: "goods_receipts",
          entityId: grn.id,
          documentNo: grn.grnNo,
          afterJson: grn,
          summary: `Posted GRN ${grn.grnNo} (+${ledgerEntries.length} stock ledger entries)`,
        },
        tx
      );
      return grn;
    });

    return NextResponse.json({ grn: created }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
