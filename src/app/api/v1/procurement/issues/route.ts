import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { z } from "zod";
import { db } from "@/core/db";
import { requirePermission } from "@/core/auth";
import { recordAuditLog } from "@/core/audit";
import { generateDocumentNumber, getActiveFinancialYear } from "@/core/numbering";
import { handleApiError } from "@/core/http/apiResponse";
import {
  storeIssueItems,
  storeIssues,
} from "@/modules/05-procurement-stores/schema";
import { postStockLedgerEntries } from "@/modules/05-procurement-stores/stockLedgerService";
import { parties } from "@/modules/02-masters/schema";
import { orders } from "@/modules/03-merchandising/schema";

const orderBuyerAlias = alias(parties, "iss_order_buyer");

export async function GET() {
  try {
    await requirePermission("05-procurement-stores", "issues", "view");
    const rows = await db
      .select({
        id: storeIssues.id,
        issueNo: storeIssues.issueNo,
        issueDate: storeIssues.issueDate,
        issueType: storeIssues.issueType,
        stockDomain: storeIssues.stockDomain,
        partyName: parties.name,
        orderNo: orders.orderNo,
        styleNo: orders.styleNo,
        buyerCode: orderBuyerAlias.code,
        buyerName: orderBuyerAlias.name,
        remarks: storeIssues.remarks,
      })
      .from(storeIssues)
      .leftJoin(parties, eq(storeIssues.partyId, parties.id))
      .leftJoin(orders, eq(storeIssues.orderId, orders.id))
      .leftJoin(orderBuyerAlias, eq(orders.buyerId, orderBuyerAlias.id))
      .orderBy(desc(storeIssues.createdAt));

    const items = await db.select().from(storeIssueItems);
    return NextResponse.json({
      issues: rows.map((r) => ({
        ...r,
        items: items.filter((i) => i.issueId === r.id),
      })),
    });
  } catch (err) {
    return handleApiError(err);
  }
}

const createIssueSchema = z.object({
  issueDate: z.string(),
  issueType: z
    .enum([
      "STORE_ISSUE",
      "SUBCONTRACTOR_ISSUE",
      "STORE_RETURN",
      "PURCHASE_RETURN",
      "JOB_RETURN",
      "OPENING",
      "ADJUSTMENT",
    ])
    .default("STORE_ISSUE"),
  stockDomain: z
    .enum(["YARN", "GREY_FABRIC", "DYED_FABRIC", "ACCESSORY", "GENERAL"])
    .default("ACCESSORY"),
  partyId: z.number().int().optional().nullable(),
  orderId: z.number().int().optional().nullable(),
  locationId: z.number().int().optional().nullable(),
  vehicleNo: z.string().optional().nullable(),
  deliveredBy: z.string().optional().nullable(),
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
        lotNo: z.string().optional().nullable(),
        itemDescription: z.string().optional().nullable(),
        uomId: z.number().int().optional().nullable(),
        bagsOrRolls: z.number().int().default(0),
        qty: z.union([z.string(), z.number()]),
        rate: z.union([z.string(), z.number()]).default("0"),
      })
    )
    .min(1),
});

export async function POST(req: Request) {
  try {
    const user = await requirePermission("05-procurement-stores", "issues", "create");
    const body = createIssueSchema.parse(await req.json());

    const created = await db.transaction(async (tx) => {
      const fy = await getActiveFinancialYear(tx);
      const issueNo = await generateDocumentNumber(tx, {
        unitId: user.unitId,
        financialYearId: fy.id,
        docType: "ISSUE",
      });

      const [iss] = await tx
        .insert(storeIssues)
        .values({
          unitId: user.unitId,
          financialYearId: fy.id,
          issueNo,
          issueDate: body.issueDate,
          issueType: body.issueType,
          stockDomain: body.stockDomain,
          partyId: body.partyId || null,
          orderId: body.orderId || null,
          locationId: body.locationId || null,
          vehicleNo: body.vehicleNo || null,
          deliveredBy: body.deliveredBy || null,
          remarks: body.remarks || null,
          createdBy: user.id,
        })
        .returning();

      const isInward = body.issueType === "OPENING" || body.issueType === "STORE_RETURN";
      const ledgerEntries = [];

      for (const item of body.items) {
        const q = Number(item.qty || 0);
        const rate = Number(item.rate || 0);
        await tx.insert(storeIssueItems).values({
          issueId: iss.id,
          orderId: body.orderId || null,
          yarnCountId: item.yarnCountId || null,
          yarnMillId: item.yarnMillId || null,
          fabricId: item.fabricId || null,
          accessoryId: item.accessoryId || null,
          colorId: item.colorId || null,
          sizeId: item.sizeId || null,
          diaId: item.diaId || null,
          lotNo: item.lotNo || null,
          itemDescription: item.itemDescription || null,
          uomId: item.uomId || null,
          bagsOrRolls: item.bagsOrRolls,
          qty: q.toFixed(3),
          rate: rate.toFixed(4),
        });

        const signedDelta =
          body.issueType === "ADJUSTMENT"
            ? q
            : isInward
            ? Math.abs(q)
            : -Math.abs(q);

        if (signedDelta !== 0) {
          ledgerEntries.push({
            unitId: user.unitId,
            financialYearId: fy.id,
            txnDate: body.issueDate,
            stockDomain: body.stockDomain,
            txnType: body.issueType,
            orderId: body.orderId || null,
            locationId: body.locationId || null,
            partyId: body.partyId || null,
            yarnCountId: item.yarnCountId || null,
            yarnMillId: item.yarnMillId || null,
            fabricId: item.fabricId || null,
            accessoryId: item.accessoryId || null,
            colorId: item.colorId || null,
            sizeId: item.sizeId || null,
            diaId: item.diaId || null,
            lotNo: item.lotNo || null,
            itemDescription: item.itemDescription || null,
            uomId: item.uomId || null,
            qtyDelta: signedDelta,
            bagsRollsDelta: signedDelta >= 0 ? item.bagsOrRolls : -Math.abs(item.bagsOrRolls),
            rate,
            amount: Math.abs(signedDelta) * rate,
            refDocType: "ISSUE",
            refDocId: iss.id,
            refDocNo: iss.issueNo,
            remarks: body.remarks || `${body.issueType} via ${iss.issueNo}`,
            createdBy: user.id,
          });
        }
      }

      await postStockLedgerEntries(tx, ledgerEntries);

      await recordAuditLog(
        {
          userId: user.id,
          username: user.username,
          action: "CREATE",
          moduleCode: "05-procurement-stores",
          entityType: "store_issues",
          entityId: iss.id,
          documentNo: iss.issueNo,
          afterJson: iss,
          summary: `Posted ${body.issueType} ${iss.issueNo}`,
        },
        tx
      );
      return iss;
    });

    return NextResponse.json({ issue: created }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
