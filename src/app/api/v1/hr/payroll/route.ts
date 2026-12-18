import { NextResponse } from "next/server";
import { and, desc, eq, gte, lte } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/core/db";
import { requirePermission } from "@/core/auth";
import { recordAuditLog } from "@/core/audit";
import { assertUpdatedRow } from "@/core/db/concurrency";
import { generateDocumentNumber, getActiveFinancialYear } from "@/core/numbering";
import { handleApiError } from "@/core/http/apiResponse";
import {
  attendanceLogs,
  employees,
  payrollLines,
  payrollRuns,
} from "@/modules/10-hr-payroll/schema";

export async function GET() {
  try {
    await requirePermission("10-hr-payroll", "payroll", "view");
    const [runs, lines] = await Promise.all([
      db.select().from(payrollRuns).orderBy(desc(payrollRuns.createdAt)),
      db
        .select({
          id: payrollLines.id,
          payrollRunId: payrollLines.payrollRunId,
          empCode: employees.empCode,
          tokenNo: employees.tokenNo,
          fullName: employees.fullName,
          designation: employees.designation,
          daysOrShifts: payrollLines.daysOrShifts,
          otHours: payrollLines.otHours,
          pieceQty: payrollLines.pieceQty,
          grossEarned: payrollLines.grossEarned,
          pfDeduction: payrollLines.pfDeduction,
          esiDeduction: payrollLines.esiDeduction,
          netPayable: payrollLines.netPayable,
        })
        .from(payrollLines)
        .innerJoin(employees, eq(payrollLines.employeeId, employees.id)),
    ]);

    return NextResponse.json({
      runs: runs.map((r) => ({
        ...r,
        lines: lines.filter((l) => l.payrollRunId === r.id),
      })),
    });
  } catch (err) {
    return handleApiError(err);
  }
}

const generatePayrollSchema = z.object({
  runType: z.enum(["WEEKLY_WAGES", "MONTHLY_SALARY", "BONUS"]).default("WEEKLY_WAGES"),
  department: z.string().default("ALL"),
  periodStart: z.string(),
  periodEnd: z.string(),
  monthLabel: z.string().optional().nullable(),
});

export async function POST(req: Request) {
  try {
    const user = await requirePermission("10-hr-payroll", "payroll", "create");
    const body = generatePayrollSchema.parse(await req.json());

    const created = await db.transaction(async (tx) => {
      const fy = await getActiveFinancialYear(tx);
      const runNo = await generateDocumentNumber(tx, {
        unitId: user.unitId,
        financialYearId: fy.id,
        docType: "PAYROLL",
      });

      const targetCategory = body.runType === "WEEKLY_WAGES" ? "WORKER" : "STAFF";
      const allEmployees = await tx
        .select()
        .from(employees)
        .where(
          body.department === "ALL"
            ? eq(employees.isActive, true)
            : and(
                eq(employees.isActive, true),
                eq(employees.department, body.department.toUpperCase())
              )
        );

      const eligible =
        body.runType === "BONUS"
          ? allEmployees
          : allEmployees.filter((e) => e.empCategory === targetCategory);

      const logs = await tx
        .select()
        .from(attendanceLogs)
        .where(
          and(
            gte(attendanceLogs.attDate, body.periodStart),
            lte(attendanceLogs.attDate, body.periodEnd)
          )
        );

      let totalGross = 0;
      let totalDeductions = 0;
      let totalNet = 0;

      const [run] = await tx
        .insert(payrollRuns)
        .values({
          unitId: user.unitId,
          financialYearId: fy.id,
          runNo,
          runType: body.runType,
          department: body.department.toUpperCase(),
          periodStart: body.periodStart,
          periodEnd: body.periodEnd,
          monthLabel: body.monthLabel || null,
          createdBy: user.id,
        })
        .returning();

      for (const emp of eligible) {
        const empLogs = logs.filter((l) => l.employeeId === emp.id);
        const daysOrShifts = empLogs.reduce((s, l) => s + Number(l.shiftsWorked), 0);
        const otHours = empLogs.reduce((s, l) => s + Number(l.otHours), 0);
        const pieceQty = empLogs.reduce((s, l) => s + l.piecesDone, 0);

        const rate = Number(emp.basicRate || 0);
        const hra = Number(emp.hraAmount || 0);

        let basicEarned = 0;
        let hraOrOtEarned = 0;

        if (body.runType === "BONUS") {
          basicEarned = emp.wageType === "MONTHLY" ? rate : rate * 26;
        } else if (emp.wageType === "PIECE_RATE") {
          basicEarned = pieceQty * rate;
        } else if (emp.wageType === "MONTHLY") {
          const paidRatio = daysOrShifts > 0 ? Math.min(1, daysOrShifts / 26) : 1;
          basicEarned = rate * paidRatio;
          hraOrOtEarned = hra * paidRatio + otHours * (rate / 208);
        } else {
          // SHIFT_DAILY
          basicEarned = daysOrShifts * rate;
          hraOrOtEarned = otHours * (rate / 8);
        }

        const grossEarned = basicEarned + hraOrOtEarned;
        const pfDeduction =
          emp.pfNumber && grossEarned > 0 ? Math.min(1800, Math.round(basicEarned * 0.12)) : 0;
        const esiDeduction =
          emp.esiNumber && grossEarned > 0 ? Math.round(grossEarned * 0.0075) : 0;
        const netPayable = Math.max(0, grossEarned - pfDeduction - esiDeduction);

        totalGross += grossEarned;
        totalDeductions += pfDeduction + esiDeduction;
        totalNet += netPayable;

        await tx.insert(payrollLines).values({
          payrollRunId: run.id,
          employeeId: emp.id,
          daysOrShifts: daysOrShifts.toFixed(2),
          otHours: otHours.toFixed(2),
          pieceQty,
          basicEarned: basicEarned.toFixed(2),
          hraOrOtEarned: hraOrOtEarned.toFixed(2),
          grossEarned: grossEarned.toFixed(2),
          pfDeduction: pfDeduction.toFixed(2),
          esiDeduction: esiDeduction.toFixed(2),
          advanceDeduction: "0",
          netPayable: netPayable.toFixed(2),
        });
      }

      const [updatedRun] = await tx
        .update(payrollRuns)
        .set({
          totalGross: totalGross.toFixed(2),
          totalDeductions: totalDeductions.toFixed(2),
          totalNet: totalNet.toFixed(2),
        })
        .where(eq(payrollRuns.id, run.id))
        .returning();

      await recordAuditLog(
        {
          userId: user.id,
          username: user.username,
          action: "CREATE",
          moduleCode: "10-hr-payroll",
          entityType: "payroll_runs",
          entityId: updatedRun.id,
          documentNo: updatedRun.runNo,
          afterJson: updatedRun,
          summary: `Generated ${updatedRun.runType} run ${updatedRun.runNo} (${eligible.length} emp, Net ₹${updatedRun.totalNet})`,
        },
        tx
      );
      return updatedRun;
    });

    return NextResponse.json({ run: created }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(req: Request) {
  try {
    const user = await requirePermission("10-hr-payroll", "payroll", "approve");
    const body = z
      .object({
        id: z.number().int(),
        version: z.number().int(),
        status: z.enum(["APPROVED", "PAID"]),
      })
      .parse(await req.json());

    const [existing] = await db
      .select()
      .from(payrollRuns)
      .where(eq(payrollRuns.id, body.id))
      .limit(1);
    if (!existing) throw new Error("Payroll run not found");

    const updated = assertUpdatedRow(
      await db
        .update(payrollRuns)
        .set({
          status: body.status,
          version: existing.version + 1,
        })
        .where(
          and(
            eq(payrollRuns.id, body.id),
            eq(payrollRuns.version, body.version)
          )
        )
        .returning()
    );

    await recordAuditLog({
      userId: user.id,
      username: user.username,
      action: body.status === "APPROVED" ? "APPROVE" : "UPDATE",
      moduleCode: "10-hr-payroll",
      entityType: "payroll_runs",
      entityId: updated.id,
      documentNo: updated.runNo,
      beforeJson: existing,
      afterJson: updated,
      summary: `Payroll Run ${updated.runNo} -> ${body.status}`,
    });

    return NextResponse.json({ run: updated });
  } catch (err) {
    return handleApiError(err);
  }
}
