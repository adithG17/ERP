import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { z } from "zod";
import { db } from "@/core/db";
import { requirePermission } from "@/core/auth";
import { recordAuditLog } from "@/core/audit";
import { generateDocumentNumber, getActiveFinancialYear } from "@/core/numbering";
import { handleApiError } from "@/core/http/apiResponse";
import { rateQuotationItems, rateQuotations } from "@/modules/04-yarn-fabric/schema";
import { parties, processes } from "@/modules/02-masters/schema";
import { orders } from "@/modules/03-merchandising/schema";

const orderBuyerAlias = alias(parties, "qtn_order_buyer");

export async function GET() {
  try {
    await requirePermission("04-yarn-fabric", "quotations", "view");
    const rows = await db
      .select({
        id: rateQuotations.id,
        quoteNo: rateQuotations.quoteNo,
        quoteDate: rateQuotations.quoteDate,
        partyId: rateQuotations.partyId,
        partyName: parties.name,
        processId: rateQuotations.processId,
        processName: processes.name,
        orderId: rateQuotations.orderId,
        orderNo: orders.orderNo,
        styleNo: orders.styleNo,
        buyerCode: orderBuyerAlias.code,
        buyerName: orderBuyerAlias.name,
        partyQuoteRef: rateQuotations.partyQuoteRef,
        quoteDomain: rateQuotations.quoteDomain,
        status: rateQuotations.status,
        remarks: rateQuotations.remarks,
        version: rateQuotations.version,
      })
      .from(rateQuotations)
      .leftJoin(parties, eq(rateQuotations.partyId, parties.id))
      .leftJoin(processes, eq(rateQuotations.processId, processes.id))
      .leftJoin(orders, eq(rateQuotations.orderId, orders.id))
      .leftJoin(orderBuyerAlias, eq(orders.buyerId, orderBuyerAlias.id))
      .orderBy(desc(rateQuotations.createdAt));

    const items = await db.select().from(rateQuotationItems);
    return NextResponse.json({
      quotations: rows.map((q) => ({
        ...q,
        items: items.filter((i) => i.quotationId === q.id),
      })),
    });
  } catch (err) {
    return handleApiError(err);
  }
}

const createQuotationSchema = z.object({
  quoteDate: z.string(),
  partyId: z.number().int(),
  processId: z.number().int().optional().nullable(),
  orderId: z.number().int().optional().nullable(),
  partyQuoteRef: z.string().optional().nullable(),
  quoteDomain: z.enum(["YARN_FABRIC", "ACCESSORY"]).default("YARN_FABRIC"),
  remarks: z.string().optional().nullable(),
  items: z
    .array(
      z.object({
        fabricId: z.number().int().optional().nullable(),
        yarnCountId: z.number().int().optional().nullable(),
        yarnMillId: z.number().int().optional().nullable(),
        colorId: z.number().int().optional().nullable(),
        diaId: z.number().int().optional().nullable(),
        accessoryId: z.number().int().optional().nullable(),
        sizeId: z.number().int().optional().nullable(),
        gsm: z.number().int().optional().nullable(),
        rate: z.union([z.string(), z.number()]).default("0"),
        provRate: z.union([z.string(), z.number()]).default("0"),
        perUnit: z.number().int().default(1),
      })
    )
    .min(1),
});

export async function POST(req: Request) {
  try {
    const user = await requirePermission("04-yarn-fabric", "quotations", "create");
    const body = createQuotationSchema.parse(await req.json());

    const created = await db.transaction(async (tx) => {
      const fy = await getActiveFinancialYear(tx);
      const quoteNo = await generateDocumentNumber(tx, {
        unitId: user.unitId,
        financialYearId: fy.id,
        docType: "QUOTATION",
      });

      const [q] = await tx
        .insert(rateQuotations)
        .values({
          unitId: user.unitId,
          financialYearId: fy.id,
          quoteNo,
          quoteDate: body.quoteDate,
          partyId: body.partyId,
          processId: body.processId || null,
          orderId: body.orderId || null,
          partyQuoteRef: body.partyQuoteRef || null,
          quoteDomain: body.quoteDomain,
          status: "ACTIVE",
          remarks: body.remarks || null,
          createdBy: user.id,
          updatedBy: user.id,
        })
        .returning();

      for (const item of body.items) {
        await tx.insert(rateQuotationItems).values({
          quotationId: q.id,
          fabricId: item.fabricId || null,
          yarnCountId: item.yarnCountId || null,
          yarnMillId: item.yarnMillId || null,
          colorId: item.colorId || null,
          diaId: item.diaId || null,
          accessoryId: item.accessoryId || null,
          sizeId: item.sizeId || null,
          gsm: item.gsm ?? null,
          rate: String(item.rate),
          provRate: String(item.provRate),
          perUnit: item.perUnit,
        });
      }

      await recordAuditLog(
        {
          userId: user.id,
          username: user.username,
          action: "CREATE",
          moduleCode: "04-yarn-fabric",
          entityType: "rate_quotations",
          entityId: q.id,
          documentNo: q.quoteNo,
          afterJson: q,
          summary: `Created rate quotation ${q.quoteNo}`,
        },
        tx
      );
      return q;
    });

    return NextResponse.json({ quotation: created }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(req: Request) {
  try {
    const user = await requirePermission("04-yarn-fabric", "quotations", "approve");
    const body = z
      .object({
        id: z.number().int(),
        status: z.enum(["ACTIVE", "APPROVED", "EXPIRED"]),
      })
      .parse(await req.json());

    const [updated] = await db
      .update(rateQuotations)
      .set({ status: body.status, updatedAt: new Date(), updatedBy: user.id })
      .where(eq(rateQuotations.id, body.id))
      .returning();

    await recordAuditLog({
      userId: user.id,
      username: user.username,
      action: body.status === "APPROVED" ? "APPROVE" : "UPDATE",
      moduleCode: "04-yarn-fabric",
      entityType: "rate_quotations",
      entityId: updated.id,
      documentNo: updated.quoteNo,
      afterJson: updated,
      summary: `Rate quotation ${updated.quoteNo} -> ${body.status}`,
    });

    return NextResponse.json({ quotation: updated });
  } catch (err) {
    return handleApiError(err);
  }
}
