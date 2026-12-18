import { NextResponse } from "next/server";
import { desc, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/core/db";
import { requirePermission } from "@/core/auth";
import { recordAuditLog } from "@/core/audit";
import { handleApiError } from "@/core/http/apiResponse";
import { attendanceLogs, employees } from "@/modules/10-hr-payroll/schema";
import { shifts } from "@/modules/02-masters/schema";

export async function GET() {
  try {
    await requirePermission("10-hr-payroll", "attendance", "view");
    const rows = await db
      .select({
        id: attendanceLogs.id,
        attDate: attendanceLogs.attDate,
        empCode: employees.empCode,
        tokenNo: employees.tokenNo,
        fullName: employees.fullName,
        department: employees.department,
        shiftName: shifts.name,
        status: attendanceLogs.status,
        shiftsWorked: attendanceLogs.shiftsWorked,
        otHours: attendanceLogs.otHours,
        piecesDone: attendanceLogs.piecesDone,
        remarks: attendanceLogs.remarks,
      })
      .from(attendanceLogs)
      .innerJoin(employees, eq(attendanceLogs.employeeId, employees.id))
      .leftJoin(shifts, eq(attendanceLogs.shiftId, shifts.id))
      .orderBy(desc(attendanceLogs.attDate), desc(attendanceLogs.id))
      .limit(200);

    return NextResponse.json({ attendance: rows });
  } catch (err) {
    return handleApiError(err);
  }
}

const createAttendanceSchema = z.object({
  attDate: z.string(),
  shiftId: z.number().int().optional().nullable(),
  entries: z
    .array(
      z.object({
        employeeId: z.number().int(),
        status: z.enum(["PRESENT", "HALF_DAY", "ABSENT", "LEAVE"]).default("PRESENT"),
        shiftsWorked: z.union([z.string(), z.number()]).default("1"),
        otHours: z.union([z.string(), z.number()]).default("0"),
        piecesDone: z.number().int().min(0).default(0),
        remarks: z.string().optional().nullable(),
      })
    )
    .min(1),
});

export async function POST(req: Request) {
  try {
    const user = await requirePermission("10-hr-payroll", "attendance", "create");
    const body = createAttendanceSchema.parse(await req.json());

    const inserted = await db.transaction(async (tx) => {
      const rows = await tx
        .insert(attendanceLogs)
        .values(
          body.entries.map((e) => ({
            unitId: user.unitId,
            attDate: body.attDate,
            employeeId: e.employeeId,
            shiftId: body.shiftId || null,
            status: e.status,
            shiftsWorked: String(e.shiftsWorked),
            otHours: String(e.otHours),
            piecesDone: e.piecesDone,
            remarks: e.remarks || null,
            createdBy: user.id,
          }))
        )
        .returning();

      await recordAuditLog(
        {
          userId: user.id,
          username: user.username,
          action: "CREATE",
          moduleCode: "10-hr-payroll",
          entityType: "attendance_logs",
          documentNo: body.attDate,
          summary: `Recorded attendance for ${rows.length} employee(s) on ${body.attDate}`,
        },
        tx
      );
      return rows;
    });

    return NextResponse.json({ count: inserted.length }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
