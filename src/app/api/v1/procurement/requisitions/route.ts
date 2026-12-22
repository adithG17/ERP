import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/core/db";
import { requirePermission } from "@/core/auth";
import { recordAuditLog } from "@/core/audit";
import { generateDocumentNumber, getActiveFinancialYear } from "@/core/numbering";
import { handleApiError } from "@/core/http/apiResponse";
import {
  materialRequisitionItems,
  materialRequisitions,
} from "@/modules/05-procurement-stores/schema";
import { parties } from "@/modules/02-masters/schema";
import { orders } from "@/modules/03-merchandising/schema";

export async function GET() {
  try {
    await requirePermission("05-procurement-stores", "requisitions", "view");
    const rows = await db
      .select({
        id: materialRequisitions.id,
        reqNo: materialRequisitions.reqNo,
        reqDate: materialRequisitions.reqDate,
        reqDomain: materialRequisitions.reqDomain,
        orderId: materialRequisitions.orderId,
        orderNo: orders.orderNo,
        styleNo: orders.styleNo,
        buyerCode: parties.code,
        buyerName: parties.name,
        isSpecialReq: materialRequisitions.isSpecialReq,
        status: materialRequisitions.status,
        remarks: materialRequisitions.remarks,
      })
      .from(materialRequisitions)
      .leftJoin(orders, eq(materialRequisitions.orderId, orders.id))
      .leftJoin(parties, eq(orders.buyerId, parties.id))
      .orderBy(desc(materialRequisitions.createdAt));

    const items = await db.select().from(materialRequisitionItems);
    return NextResponse.json({
      requisitions: rows.map((r) => ({
        ...r,
        items: items.filter((i) => i.requisitionId === r.id),
      })),
    });
  } catch (err) {
    return handleApiError(err);
  }
}

const createReqSchema = z.object({
  reqDate: z.string(),
  reqDomain: z.enum(["YARN_FABRIC", "ACCESSORY", "GENERAL"]).default("ACCESSORY"),
  orderId: z.number().int().optional().nullable(),
  isSpecialReq: z.boolean().default(false),
  purposeId: z.number().int().optional().nullable(),
  remarks: z.string().optional().nullable(),
  items: z
    .array(
      z.object({
        accessoryId: z.number().int().optional().nullable(),
        fabricId: z.number().int().optional().nullable(),
        yarnCountId: z.number().int().optional().nullable(),
        colorId: z.number().int().optional().nullable(),
        sizeId: z.number().int().optional().nullable(),
        itemDescription: z.string().optional().nullable(),
        uomId: z.number().int().optional().nullable(),
        reqQty: z.union([z.string(), z.number()]).default("0"),
      })
    )
    .min(1),
});

export async function POST(req: Request) {
  try {
    const user = await requirePermission("05-procurement-stores", "requisitions", "create");
    const body = createReqSchema.parse(await req.json());

    const created = await db.transaction(async (tx) => {
      const fy = await getActiveFinancialYear(tx);
      const reqNo = await generateDocumentNumber(tx, {
        unitId: user.unitId,
        financialYearId: fy.id,
        docType: "REQ",
      });

      const [r] = await tx
        .insert(materialRequisitions)
        .values({
          unitId: user.unitId,
          financialYearId: fy.id,
          reqNo,
          reqDate: body.reqDate,
          reqDomain: body.reqDomain,
          orderId: body.orderId || null,
          isSpecialReq: body.isSpecialReq,
          purposeId: body.purposeId || null,
          status: "OPEN",
          remarks: body.remarks || null,
          createdBy: user.id,
          updatedBy: user.id,
        })
        .returning();

      for (const item of body.items) {
        await tx.insert(materialRequisitionItems).values({
          requisitionId: r.id,
          orderId: body.orderId || null,
          accessoryId: item.accessoryId || null,
          fabricId: item.fabricId || null,
          yarnCountId: item.yarnCountId || null,
          colorId: item.colorId || null,
          sizeId: item.sizeId || null,
          itemDescription: item.itemDescription || null,
          uomId: item.uomId || null,
          reqQty: String(item.reqQty),
        });
      }

      await recordAuditLog(
        {
          userId: user.id,
          username: user.username,
          action: "CREATE",
          moduleCode: "05-procurement-stores",
          entityType: "material_requisitions",
          entityId: r.id,
          documentNo: r.reqNo,
          afterJson: r,
          summary: `Created requisition ${r.reqNo}`,
        },
        tx
      );
      return r;
    });

    return NextResponse.json({ requisition: created }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
