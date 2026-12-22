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
  productionJobOrderItems,
  productionJobOrders,
} from "@/modules/06-production-cmt/schema";
import {
  garmentTypes,
  parties,
  processes,
  productionLines,
} from "@/modules/02-masters/schema";
import { orders } from "@/modules/03-merchandising/schema";

const orderBuyerAlias = alias(parties, "job_order_buyer");

export async function GET() {
  try {
    await requirePermission("06-production-cmt", "job_orders", "view");
    const rows = await db
      .select({
        id: productionJobOrders.id,
        jobNo: productionJobOrders.jobNo,
        jobDate: productionJobOrders.jobDate,
        agreedDeliveryDate: productionJobOrders.agreedDeliveryDate,
        jobType: productionJobOrders.jobType,
        isInside: productionJobOrders.isInside,
        partyName: parties.name,
        lineName: productionLines.name,
        orderNo: orders.orderNo,
        styleNo: orders.styleNo,
        buyerCode: orderBuyerAlias.code,
        buyerName: orderBuyerAlias.name,
        garmentName: garmentTypes.name,
        processName: processes.name,
        ratePerPc: productionJobOrders.ratePerPc,
        status: productionJobOrders.status,
        version: productionJobOrders.version,
      })
      .from(productionJobOrders)
      .leftJoin(parties, eq(productionJobOrders.partyId, parties.id))
      .leftJoin(productionLines, eq(productionJobOrders.productionLineId, productionLines.id))
      .leftJoin(orders, eq(productionJobOrders.orderId, orders.id))
      .leftJoin(orderBuyerAlias, eq(orders.buyerId, orderBuyerAlias.id))
      .leftJoin(garmentTypes, eq(productionJobOrders.garmentTypeId, garmentTypes.id))
      .leftJoin(processes, eq(productionJobOrders.processId, processes.id))
      .orderBy(desc(productionJobOrders.createdAt));

    const items = await db.select().from(productionJobOrderItems);
    return NextResponse.json({
      jobOrders: rows.map((j) => ({
        ...j,
        items: items.filter((i) => i.jobOrderId === j.id),
      })),
    });
  } catch (err) {
    return handleApiError(err);
  }
}

const createJobSchema = z.object({
  jobDate: z.string(),
  agreedDeliveryDate: z.string().optional().nullable(),
  jobType: z
    .enum(["CUTTING", "STITCHING_CMT", "PRINTING", "EMBROIDERY", "FINISHING"])
    .default("STITCHING_CMT"),
  isInside: z.boolean().default(true),
  partyId: z.number().int().optional().nullable(),
  productionLineId: z.number().int().optional().nullable(),
  orderId: z.number().int(),
  garmentTypeId: z.number().int().optional().nullable(),
  processId: z.number().int(),
  ratePerPc: z.union([z.string(), z.number()]).default("0"),
  paymentTerms: z.string().optional().nullable(),
  deliveryTerms: z.string().optional().nullable(),
  remarks: z.string().optional().nullable(),
  items: z
    .array(
      z.object({
        colorComboId: z.number().int().optional().nullable(),
        portionId: z.number().int().optional().nullable(),
        sizeId: z.number().int().optional().nullable(),
        qtyPcs: z.number().int().min(1),
        ratePerPc: z.union([z.string(), z.number()]).default("0"),
      })
    )
    .min(1),
});

export async function POST(req: Request) {
  try {
    const user = await requirePermission("06-production-cmt", "job_orders", "create");
    const body = createJobSchema.parse(await req.json());

    const created = await db.transaction(async (tx) => {
      const fy = await getActiveFinancialYear(tx);
      const jobNo = await generateDocumentNumber(tx, {
        unitId: user.unitId,
        financialYearId: fy.id,
        docType: "JOB_ORDER",
      });

      const [job] = await tx
        .insert(productionJobOrders)
        .values({
          unitId: user.unitId,
          financialYearId: fy.id,
          jobNo,
          jobDate: body.jobDate,
          agreedDeliveryDate: body.agreedDeliveryDate || null,
          jobType: body.jobType,
          isInside: body.isInside,
          partyId: body.partyId || null,
          productionLineId: body.productionLineId || null,
          orderId: body.orderId,
          garmentTypeId: body.garmentTypeId || null,
          processId: body.processId,
          ratePerPc: String(body.ratePerPc),
          paymentTerms: body.paymentTerms || null,
          deliveryTerms: body.deliveryTerms || null,
          remarks: body.remarks || null,
          createdBy: user.id,
          updatedBy: user.id,
        })
        .returning();

      for (const item of body.items) {
        await tx.insert(productionJobOrderItems).values({
          jobOrderId: job.id,
          colorComboId: item.colorComboId || null,
          portionId: item.portionId || null,
          sizeId: item.sizeId || null,
          qtyPcs: item.qtyPcs,
          ratePerPc: String(item.ratePerPc || body.ratePerPc || 0),
        });
      }

      await recordAuditLog(
        {
          userId: user.id,
          username: user.username,
          action: "CREATE",
          moduleCode: "06-production-cmt",
          entityType: "production_job_orders",
          entityId: job.id,
          documentNo: job.jobNo,
          afterJson: job,
          summary: `Created production job order ${job.jobNo} (${job.jobType})`,
        },
        tx
      );
      return job;
    });

    return NextResponse.json({ jobOrder: created }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(req: Request) {
  try {
    const user = await requirePermission("06-production-cmt", "job_orders", "edit");
    const body = z
      .object({
        id: z.number().int(),
        version: z.number().int(),
        status: z.enum(["OPEN", "IN_PROGRESS", "COMPLETED", "CLOSED"]),
      })
      .parse(await req.json());

    const [existing] = await db
      .select()
      .from(productionJobOrders)
      .where(eq(productionJobOrders.id, body.id))
      .limit(1);
    if (!existing) throw new Error("Job order not found");

    const updated = assertUpdatedRow(
      await db
        .update(productionJobOrders)
        .set({
          status: body.status,
          version: existing.version + 1,
          updatedAt: new Date(),
          updatedBy: user.id,
        })
        .where(
          and(
            eq(productionJobOrders.id, body.id),
            eq(productionJobOrders.version, body.version)
          )
        )
        .returning()
    );

    await recordAuditLog({
      userId: user.id,
      username: user.username,
      action: body.status === "CLOSED" ? "CLOSE" : "UPDATE",
      moduleCode: "06-production-cmt",
      entityType: "production_job_orders",
      entityId: updated.id,
      documentNo: updated.jobNo,
      beforeJson: existing,
      afterJson: updated,
      summary: `Job Order ${updated.jobNo} -> ${body.status}`,
    });

    return NextResponse.json({ jobOrder: updated });
  } catch (err) {
    return handleApiError(err);
  }
}
