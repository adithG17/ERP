import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/core/db";
import { requirePermission } from "@/core/auth";
import { recordAuditLog } from "@/core/audit";
import { generateDocumentNumber, getActiveFinancialYear } from "@/core/numbering";
import { handleApiError } from "@/core/http/apiResponse";
import {
  hourlyProductionLogs,
  qualityInspections,
} from "@/modules/06-production-cmt/schema";
import {
  parties,
  processes,
  productionLines,
  shifts,
} from "@/modules/02-masters/schema";
import { orders } from "@/modules/03-merchandising/schema";

export async function GET() {
  try {
    await requirePermission("06-production-cmt", "quality", "view");
    const [inspections, hourlyLogs] = await Promise.all([
      db
        .select({
          id: qualityInspections.id,
          inspectionNo: qualityInspections.inspectionNo,
          inspectionDate: qualityInspections.inspectionDate,
          inspectionType: qualityInspections.inspectionType,
          orderNo: orders.orderNo,
          styleNo: orders.styleNo,
          buyerCode: parties.code,
          buyerName: parties.name,
          processName: processes.name,
          lineName: productionLines.name,
          checkedQty: qualityInspections.checkedQty,
          passedQty: qualityInspections.passedQty,
          reworkQty: qualityInspections.reworkQty,
          rejectedQty: qualityInspections.rejectedQty,
          defectSummary: qualityInspections.defectSummary,
          result: qualityInspections.result,
        })
        .from(qualityInspections)
        .leftJoin(orders, eq(qualityInspections.orderId, orders.id))
        .leftJoin(parties, eq(orders.buyerId, parties.id))
        .leftJoin(processes, eq(qualityInspections.processId, processes.id))
        .leftJoin(productionLines, eq(qualityInspections.productionLineId, productionLines.id))
        .orderBy(desc(qualityInspections.createdAt)),
      db
        .select({
          id: hourlyProductionLogs.id,
          logDate: hourlyProductionLogs.logDate,
          hourSlot: hourlyProductionLogs.hourSlot,
          lineName: productionLines.name,
          shiftName: shifts.name,
          orderNo: orders.orderNo,
          styleNo: orders.styleNo,
          buyerCode: parties.code,
          buyerName: parties.name,
          targetPcs: hourlyProductionLogs.targetPcs,
          actualPcs: hourlyProductionLogs.actualPcs,
          reworkPcs: hourlyProductionLogs.reworkPcs,
        })
        .from(hourlyProductionLogs)
        .leftJoin(productionLines, eq(hourlyProductionLogs.productionLineId, productionLines.id))
        .leftJoin(shifts, eq(hourlyProductionLogs.shiftId, shifts.id))
        .leftJoin(orders, eq(hourlyProductionLogs.orderId, orders.id))
        .leftJoin(parties, eq(orders.buyerId, parties.id))
        .orderBy(desc(hourlyProductionLogs.id))
        .limit(100),
    ]);

    return NextResponse.json({ inspections, hourlyLogs });
  } catch (err) {
    return handleApiError(err);
  }
}

const qcOrHourlySchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("QC"),
    inspectionDate: z.string(),
    inspectionType: z.enum(["FABRIC_LAB", "INLINE_QC", "FINAL_AQL"]).default("INLINE_QC"),
    orderId: z.number().int(),
    processId: z.number().int().optional().nullable(),
    productionLineId: z.number().int().optional().nullable(),
    partyId: z.number().int().optional().nullable(),
    checkedQty: z.number().int().min(1),
    passedQty: z.number().int().min(0),
    reworkQty: z.number().int().min(0).default(0),
    rejectedQty: z.number().int().min(0).default(0),
    defectSummary: z.string().optional().nullable(),
    result: z.enum(["PASS", "HOLD", "FAIL"]).default("PASS"),
    remarks: z.string().optional().nullable(),
  }),
  z.object({
    kind: z.literal("HOURLY"),
    logDate: z.string(),
    hourSlot: z.string().min(1),
    productionLineId: z.number().int(),
    shiftId: z.number().int().optional().nullable(),
    orderId: z.number().int(),
    processId: z.number().int().optional().nullable(),
    operatorCount: z.number().int().default(0),
    targetPcs: z.number().int().default(0),
    actualPcs: z.number().int().default(0),
    reworkPcs: z.number().int().default(0),
    bundleCode: z.string().optional().nullable(),
  }),
]);

export async function POST(req: Request) {
  try {
    const user = await requirePermission("06-production-cmt", "quality", "create");
    const body = qcOrHourlySchema.parse(await req.json());

    if (body.kind === "QC") {
      const created = await db.transaction(async (tx) => {
        const fy = await getActiveFinancialYear(tx);
        const inspectionNo = await generateDocumentNumber(tx, {
          unitId: user.unitId,
          financialYearId: fy.id,
          docType: "QC",
        });

        const [qc] = await tx
          .insert(qualityInspections)
          .values({
            unitId: user.unitId,
            financialYearId: fy.id,
            inspectionNo,
            inspectionDate: body.inspectionDate,
            inspectionType: body.inspectionType,
            orderId: body.orderId,
            processId: body.processId || null,
            productionLineId: body.productionLineId || null,
            partyId: body.partyId || null,
            checkedQty: body.checkedQty,
            passedQty: body.passedQty,
            reworkQty: body.reworkQty,
            rejectedQty: body.rejectedQty,
            defectSummary: body.defectSummary || null,
            result: body.result,
            remarks: body.remarks || null,
            createdBy: user.id,
          })
          .returning();

        await recordAuditLog(
          {
            userId: user.id,
            username: user.username,
            action: "CREATE",
            moduleCode: "06-production-cmt",
            entityType: "quality_inspections",
            entityId: qc.id,
            documentNo: qc.inspectionNo,
            afterJson: qc,
            summary: `Logged ${qc.inspectionType} ${qc.inspectionNo} (${qc.result})`,
          },
          tx
        );
        return qc;
      });
      return NextResponse.json({ inspection: created }, { status: 201 });
    }

    const [log] = await db
      .insert(hourlyProductionLogs)
      .values({
        unitId: user.unitId,
        logDate: body.logDate,
        hourSlot: body.hourSlot,
        productionLineId: body.productionLineId,
        shiftId: body.shiftId || null,
        orderId: body.orderId,
        processId: body.processId || null,
        operatorCount: body.operatorCount,
        targetPcs: body.targetPcs,
        actualPcs: body.actualPcs,
        reworkPcs: body.reworkPcs,
        bundleCode: body.bundleCode || null,
        createdBy: user.id,
      })
      .returning();

    await recordAuditLog({
      userId: user.id,
      username: user.username,
      action: "CREATE",
      moduleCode: "06-production-cmt",
      entityType: "hourly_production_logs",
      entityId: log.id,
      afterJson: log,
      summary: `Logged hourly output ${log.actualPcs} pcs (${log.hourSlot})`,
    });

    return NextResponse.json({ hourlyLog: log }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
