import { NextResponse } from "next/server";
import { asc, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/core/db";
import { requirePermission } from "@/core/auth";
import { recordAuditLog } from "@/core/audit";
import { handleApiError } from "@/core/http/apiResponse";
import { employees } from "@/modules/10-hr-payroll/schema";
import { productionLines, shifts } from "@/modules/02-masters/schema";

export async function GET() {
  try {
    await requirePermission("10-hr-payroll", "employees", "view");
    const rows = await db
      .select({
        id: employees.id,
        empCode: employees.empCode,
        tokenNo: employees.tokenNo,
        fullName: employees.fullName,
        empCategory: employees.empCategory,
        department: employees.department,
        designation: employees.designation,
        shiftName: shifts.name,
        lineName: productionLines.name,
        wageType: employees.wageType,
        basicRate: employees.basicRate,
        hraAmount: employees.hraAmount,
        pfNumber: employees.pfNumber,
        esiNumber: employees.esiNumber,
        isActive: employees.isActive,
      })
      .from(employees)
      .leftJoin(shifts, eq(employees.shiftId, shifts.id))
      .leftJoin(productionLines, eq(employees.productionLineId, productionLines.id))
      .orderBy(asc(employees.empCode));

    return NextResponse.json({ employees: rows });
  } catch (err) {
    return handleApiError(err);
  }
}

const createEmployeeSchema = z.object({
  empCode: z.string().min(2),
  tokenNo: z.string().optional().nullable(),
  fullName: z.string().min(2),
  empCategory: z.enum(["WORKER", "STAFF"]).default("WORKER"),
  department: z.string().default("PRODUCTION"),
  designation: z.string().min(2),
  shiftId: z.number().int().optional().nullable(),
  productionLineId: z.number().int().optional().nullable(),
  wageType: z.enum(["SHIFT_DAILY", "PIECE_RATE", "MONTHLY"]).default("SHIFT_DAILY"),
  basicRate: z.union([z.string(), z.number()]).default("500"),
  hraAmount: z.union([z.string(), z.number()]).default("0"),
  pfNumber: z.string().optional().nullable(),
  esiNumber: z.string().optional().nullable(),
  bankAccountNo: z.string().optional().nullable(),
  joinDate: z.string().optional().nullable(),
});

export async function POST(req: Request) {
  try {
    const user = await requirePermission("10-hr-payroll", "employees", "create");
    const body = createEmployeeSchema.parse(await req.json());

    const [created] = await db
      .insert(employees)
      .values({
        unitId: user.unitId,
        empCode: body.empCode.toUpperCase(),
        tokenNo: body.tokenNo || null,
        fullName: body.fullName,
        empCategory: body.empCategory,
        department: body.department.toUpperCase(),
        designation: body.designation,
        shiftId: body.shiftId || null,
        productionLineId: body.productionLineId || null,
        wageType: body.wageType,
        basicRate: String(body.basicRate),
        hraAmount: String(body.hraAmount),
        pfNumber: body.pfNumber || null,
        esiNumber: body.esiNumber || null,
        bankAccountNo: body.bankAccountNo || null,
        joinDate: body.joinDate || null,
      })
      .returning();

    await recordAuditLog({
      userId: user.id,
      username: user.username,
      action: "CREATE",
      moduleCode: "10-hr-payroll",
      entityType: "employees",
      entityId: created.id,
      documentNo: created.empCode,
      afterJson: created,
      summary: `Registered ${created.empCategory} ${created.empCode} (${created.fullName})`,
    });

    return NextResponse.json({ employee: created }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
