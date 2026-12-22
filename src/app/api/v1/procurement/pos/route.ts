import { NextResponse } from "next/server";
import { and, desc, eq } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { z } from "zod";
import { db } from "@/core/db";
import { requirePermission } from "@/core/auth";
import { recordAuditLog } from "@/core/audit";
import { assertUpdatedRow } from "@/core/db/concurrency";
import { generateDocumentNumber, getActiveFinancialYear } from "@/core/numbering";
import { handleApiError } from "@/core/http/apiResponse";
import {
  materialRequisitions,
  purchaseOrderItems,
  purchaseOrders,
} from "@/modules/05-procurement-stores/schema";
import { currencies, parties, taxTypes } from "@/modules/02-masters/schema";
import { orders } from "@/modules/03-merchandising/schema";

const orderBuyerAlias = alias(parties, "po_order_buyer");

export async function GET(req: Request) {
  try {
    await requirePermission("05-procurement-stores", "pos", "view");
    const { searchParams } = new URL(req.url);
    const domain = searchParams.get("domain");

    const rows = await db
      .select({
        id: purchaseOrders.id,
        poNo: purchaseOrders.poNo,
        poDate: purchaseOrders.poDate,
        poDomain: purchaseOrders.poDomain,
        supplierId: purchaseOrders.supplierId,
        supplierName: parties.name,
        orderId: purchaseOrders.orderId,
        orderNo: orders.orderNo,
        styleNo: orders.styleNo,
        buyerCode: orderBuyerAlias.code,
        buyerName: orderBuyerAlias.name,
        deliveryDate: purchaseOrders.deliveryDate,
        currencyCode: currencies.code,
        currencySymbol: currencies.symbol,
        grossAmount: purchaseOrders.grossAmount,
        taxAmount: purchaseOrders.taxAmount,
        netAmount: purchaseOrders.netAmount,
        status: purchaseOrders.status,
        version: purchaseOrders.version,
      })
      .from(purchaseOrders)
      .leftJoin(parties, eq(purchaseOrders.supplierId, parties.id))
      .leftJoin(orders, eq(purchaseOrders.orderId, orders.id))
      .leftJoin(orderBuyerAlias, eq(orders.buyerId, orderBuyerAlias.id))
      .leftJoin(currencies, eq(purchaseOrders.currencyId, currencies.id))
      .where(domain ? eq(purchaseOrders.poDomain, domain) : undefined)
      .orderBy(desc(purchaseOrders.createdAt));

    const items = await db.select().from(purchaseOrderItems);
    return NextResponse.json({
      pos: rows.map((po) => ({
        ...po,
        items: items.filter((i) => i.poId === po.id),
      })),
    });
  } catch (err) {
    return handleApiError(err);
  }
}

const createPoSchema = z.object({
  poDate: z.string(),
  poDomain: z.enum(["YARN_FABRIC", "ACCESSORY", "GENERAL"]).default("YARN_FABRIC"),
  supplierId: z.number().int(),
  orderId: z.number().int().optional().nullable(),
  requisitionId: z.number().int().optional().nullable(),
  deliveryDate: z.string().optional().nullable(),
  deliveryAt: z.string().optional().nullable(),
  paymentTerms: z.string().optional().nullable(),
  currencyId: z.number().int().optional().nullable(),
  taxTypeId: z.number().int().optional().nullable(),
  discountPct: z.union([z.string(), z.number()]).default("0"),
  freightAmount: z.union([z.string(), z.number()]).default("0"),
  packingAmount: z.union([z.string(), z.number()]).default("0"),
  remarks: z.string().optional().nullable(),
  items: z
    .array(
      z.object({
        yarnCountId: z.number().int().optional().nullable(),
        yarnMillId: z.number().int().optional().nullable(),
        fabricId: z.number().int().optional().nullable(),
        accessoryId: z.number().int().optional().nullable(),
        colorId: z.number().int().optional().nullable(),
        sizeId: z.number().int().optional().nullable(),
        diaId: z.number().int().optional().nullable(),
        gsm: z.number().int().optional().nullable(),
        itemDescription: z.string().optional().nullable(),
        uomId: z.number().int().optional().nullable(),
        poQty: z.union([z.string(), z.number()]),
        rate: z.union([z.string(), z.number()]),
        perUnit: z.number().int().default(1),
      })
    )
    .min(1),
});

export async function POST(req: Request) {
  try {
    const user = await requirePermission("05-procurement-stores", "pos", "create");
    const body = createPoSchema.parse(await req.json());

    const created = await db.transaction(async (tx) => {
      const fy = await getActiveFinancialYear(tx);
      const poNo = await generateDocumentNumber(tx, {
        unitId: user.unitId,
        financialYearId: fy.id,
        docType: "PO",
      });

      let taxPct = 0;
      if (body.taxTypeId) {
        const [tax] = await tx
          .select()
          .from(taxTypes)
          .where(eq(taxTypes.id, body.taxTypeId))
          .limit(1);
        taxPct = Number(tax?.taxPct ?? 0);
      }

      let gross = 0;
      const computedItems = body.items.map((item) => {
        const qty = Number(item.poQty || 0);
        const rate = Number(item.rate || 0);
        const per = item.perUnit || 1;
        const amt = (qty * rate) / per;
        gross += amt;
        return { ...item, qty, rate, per, amt };
      });

      const discPct = Number(body.discountPct || 0);
      const discAmt = (gross * discPct) / 100;
      const freight = Number(body.freightAmount || 0);
      const packing = Number(body.packingAmount || 0);
      const taxable = gross - discAmt + freight + packing;
      const taxAmt = (taxable * taxPct) / 100;
      const rawNet = taxable + taxAmt;
      const roundedNet = Math.round(rawNet);
      const rounding = roundedNet - rawNet;

      const [po] = await tx
        .insert(purchaseOrders)
        .values({
          unitId: user.unitId,
          financialYearId: fy.id,
          poNo,
          poDate: body.poDate,
          poDomain: body.poDomain,
          supplierId: body.supplierId,
          orderId: body.orderId || null,
          requisitionId: body.requisitionId || null,
          deliveryDate: body.deliveryDate || null,
          deliveryAt: body.deliveryAt || null,
          paymentTerms: body.paymentTerms || null,
          currencyId: body.currencyId || null,
          taxTypeId: body.taxTypeId || null,
          includeTax: taxPct > 0,
          grossAmount: gross.toFixed(2),
          discountPct: discPct.toFixed(2),
          discountAmount: discAmt.toFixed(2),
          freightAmount: freight.toFixed(2),
          packingAmount: packing.toFixed(2),
          taxPct: taxPct.toFixed(2),
          taxAmount: taxAmt.toFixed(2),
          roundingAmount: rounding.toFixed(2),
          netAmount: roundedNet.toFixed(2),
          status: "DRAFT",
          remarks: body.remarks || null,
          createdBy: user.id,
          updatedBy: user.id,
        })
        .returning();

      for (const item of computedItems) {
        await tx.insert(purchaseOrderItems).values({
          poId: po.id,
          orderId: body.orderId || null,
          yarnCountId: item.yarnCountId || null,
          yarnMillId: item.yarnMillId || null,
          fabricId: item.fabricId || null,
          accessoryId: item.accessoryId || null,
          colorId: item.colorId || null,
          sizeId: item.sizeId || null,
          diaId: item.diaId || null,
          gsm: item.gsm ?? null,
          itemDescription: item.itemDescription || null,
          uomId: item.uomId || null,
          poQty: item.qty.toFixed(3),
          rate: item.rate.toFixed(4),
          perUnit: item.per,
          amount: item.amt.toFixed(2),
        });
      }

      if (body.requisitionId) {
        await tx
          .update(materialRequisitions)
          .set({ status: "PO_CREATED", updatedAt: new Date(), updatedBy: user.id })
          .where(eq(materialRequisitions.id, body.requisitionId));
      }

      await recordAuditLog(
        {
          userId: user.id,
          username: user.username,
          action: "CREATE",
          moduleCode: "05-procurement-stores",
          entityType: "purchase_orders",
          entityId: po.id,
          documentNo: po.poNo,
          afterJson: po,
          summary: `Created PO ${po.poNo} (Net ₹${po.netAmount})`,
        },
        tx
      );
      return po;
    });

    return NextResponse.json({ po: created }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}

const poWorkflowSchema = z.object({
  id: z.number().int(),
  version: z.number().int(),
  action: z.enum(["SUBMIT", "APPROVE", "REJECT", "CLOSE", "CANCEL"]),
  reason: z.string().optional(),
});

export async function PATCH(req: Request) {
  try {
    const body = poWorkflowSchema.parse(await req.json());
    const perm =
      body.action === "APPROVE" || body.action === "REJECT"
        ? "approve"
        : "edit";
    const user = await requirePermission("05-procurement-stores", "pos", perm);

    const updated = await db.transaction(async (tx) => {
      const [existing] = await tx
        .select()
        .from(purchaseOrders)
        .where(eq(purchaseOrders.id, body.id))
        .limit(1);
      if (!existing) throw new Error("PO not found");

      const nextStatus =
        body.action === "SUBMIT"
          ? "SUBMITTED"
          : body.action === "APPROVE"
          ? "APPROVED"
          : body.action === "REJECT"
          ? "REJECTED"
          : body.action === "CLOSE"
          ? "CLOSED"
          : "CANCELLED";

      const saved = assertUpdatedRow(
        await tx
          .update(purchaseOrders)
          .set({
            status: nextStatus,
            approvedBy: body.action === "APPROVE" ? user.id : existing.approvedBy,
            approvedAt: body.action === "APPROVE" ? new Date() : existing.approvedAt,
            rejectionReason: body.action === "REJECT" ? body.reason ?? "Rejected" : existing.rejectionReason,
            version: existing.version + 1,
            updatedAt: new Date(),
            updatedBy: user.id,
          })
          .where(
            and(
              eq(purchaseOrders.id, body.id),
              eq(purchaseOrders.version, body.version)
            )
          )
          .returning()
      );

      await recordAuditLog(
        {
          userId: user.id,
          username: user.username,
          action:
            body.action === "APPROVE"
              ? "APPROVE"
              : body.action === "REJECT"
              ? "REJECT"
              : body.action === "CLOSE"
              ? "CLOSE"
              : "UPDATE",
          moduleCode: "05-procurement-stores",
          entityType: "purchase_orders",
          entityId: saved.id,
          documentNo: saved.poNo,
          beforeJson: existing,
          afterJson: saved,
          summary: `PO ${saved.poNo} -> ${nextStatus}`,
        },
        tx
      );
      return saved;
    });

    return NextResponse.json({ po: updated });
  } catch (err) {
    return handleApiError(err);
  }
}
