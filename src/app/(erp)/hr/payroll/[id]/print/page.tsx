import { eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { db } from "@/core/db";
import { requirePermission } from "@/core/auth";
import { recordAuditLog } from "@/core/audit";
import { companyProfile } from "@/modules/01-admin/schema";
import { employees, payrollLines, payrollRuns } from "@/modules/10-hr-payroll/schema";
import { formatDate, formatNumber } from "@/lib/utils";
import { LegacyPrintShell } from "@/components/printing/LegacyPrintShell";

export const dynamic = "force-dynamic";

export default async function PrintPayrollPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requirePermission("10-hr-payroll", "payroll", "print_export");
  const { id } = await params;
  const runId = Number(id);

  const [company] = await db.select().from(companyProfile).limit(1);
  const [run] = await db
    .select()
    .from(payrollRuns)
    .where(eq(payrollRuns.id, runId))
    .limit(1);

  if (!run) notFound();

  const lines = await db
    .select({
      empCode: employees.empCode,
      tokenNo: employees.tokenNo,
      fullName: employees.fullName,
      designation: employees.designation,
      department: employees.department,
      basicRate: employees.basicRate,
      daysOrShifts: payrollLines.daysOrShifts,
      otHours: payrollLines.otHours,
      pieceQty: payrollLines.pieceQty,
      basicEarned: payrollLines.basicEarned,
      hraOrOtEarned: payrollLines.hraOrOtEarned,
      grossEarned: payrollLines.grossEarned,
      pfDeduction: payrollLines.pfDeduction,
      esiDeduction: payrollLines.esiDeduction,
      advanceDeduction: payrollLines.advanceDeduction,
      netPayable: payrollLines.netPayable,
    })
    .from(payrollLines)
    .innerJoin(employees, eq(payrollLines.employeeId, employees.id))
    .where(eq(payrollLines.payrollRunId, runId));

  await recordAuditLog({
    userId: user.id,
    username: user.username,
    action: "PRINT",
    moduleCode: "10-hr-payroll",
    entityType: "payroll_runs",
    entityId: run.id,
    documentNo: run.runNo,
    summary: `Opened Legacy A4 Payroll print view for ${run.runNo}`,
  });

  const isWeekly = run.runType === "WEEKLY_WAGES";

  return (
    <LegacyPrintShell
      backHref="/hr/payroll"
      backLabel="Back to Payroll"
      title={
        isWeekly
          ? "REGISTER OF ADULT WORKERS & WEEKLY WAGES (FORM 12 & 25)"
          : `${run.runType.replace("_", " ")} REGISTER & PAY SLIP`
      }
    >
      <div className="border border-black p-2 mb-2 text-[10px] font-bold">
        FACTORY: {company?.name?.toUpperCase() ?? "GARMENT ERP"} &nbsp;|&nbsp;
        RUN NO: {run.runNo} &nbsp;|&nbsp;
        DEPT: {run.department} &nbsp;|&nbsp;
        PERIOD: {formatDate(run.periodStart)} to {formatDate(run.periodEnd)}
        {run.monthLabel ? ` (${run.monthLabel})` : ""}
      </div>

      <table className="w-full border-collapse border border-black mb-3 text-[10px]">
        <thead>
          <tr className="bg-slate-100">
            <th className="border border-black px-1.5 py-1 text-left">SNo</th>
            <th className="border border-black px-1.5 py-1 text-left">Code/Token</th>
            <th className="border border-black px-1.5 py-1 text-left">Name</th>
            <th className="border border-black px-1.5 py-1 text-left">Work / Desig</th>
            <th className="border border-black px-1.5 py-1 text-right">Shifts/Days</th>
            <th className="border border-black px-1.5 py-1 text-right">OT/Pcs</th>
            <th className="border border-black px-1.5 py-1 text-right">Basic</th>
            <th className="border border-black px-1.5 py-1 text-right">HRA/OT</th>
            <th className="border border-black px-1.5 py-1 text-right">Gross</th>
            <th className="border border-black px-1.5 py-1 text-right">PF</th>
            <th className="border border-black px-1.5 py-1 text-right">ESI</th>
            <th className="border border-black px-1.5 py-1 text-right">Net Paid</th>
            <th className="border border-black px-1.5 py-1 text-center">Sign</th>
          </tr>
        </thead>
        <tbody>
          {lines.map((l, idx) => (
            <tr key={idx}>
              <td className="border border-black px-1.5 py-1">{idx + 1}</td>
              <td className="border border-black px-1.5 py-1">{l.tokenNo ?? l.empCode}</td>
              <td className="border border-black px-1.5 py-1 font-medium">{l.fullName}</td>
              <td className="border border-black px-1.5 py-1">{l.designation}</td>
              <td className="border border-black px-1.5 py-1 text-right">{l.daysOrShifts}</td>
              <td className="border border-black px-1.5 py-1 text-right">
                {l.pieceQty > 0 ? `${l.pieceQty}p` : l.otHours}
              </td>
              <td className="border border-black px-1.5 py-1 text-right">{formatNumber(l.basicEarned, 2)}</td>
              <td className="border border-black px-1.5 py-1 text-right">{formatNumber(l.hraOrOtEarned, 2)}</td>
              <td className="border border-black px-1.5 py-1 text-right">{formatNumber(l.grossEarned, 2)}</td>
              <td className="border border-black px-1.5 py-1 text-right">{formatNumber(l.pfDeduction, 2)}</td>
              <td className="border border-black px-1.5 py-1 text-right">{formatNumber(l.esiDeduction, 2)}</td>
              <td className="border border-black px-1.5 py-1 text-right font-bold">{formatNumber(l.netPayable, 2)}</td>
              <td className="border border-black px-1.5 py-1 w-16"></td>
            </tr>
          ))}
          <tr className="font-bold bg-slate-50">
            <td colSpan={8} className="border border-black px-1.5 py-1 text-right">TOTAL :</td>
            <td className="border border-black px-1.5 py-1 text-right">{formatNumber(run.totalGross, 2)}</td>
            <td colSpan={2} className="border border-black px-1.5 py-1 text-right">-{formatNumber(run.totalDeductions, 2)}</td>
            <td className="border border-black px-1.5 py-1 text-right">{formatNumber(run.totalNet, 2)}</td>
            <td className="border border-black px-1.5 py-1"></td>
          </tr>
        </tbody>
      </table>

      <div className="grid grid-cols-4 text-center pt-8 text-[10px]">
        <div>Timekeeper</div>
        <div>Floor Supervisor</div>
        <div>HR Officer</div>
        <div>For {company?.shortName ?? company?.name ?? "Authorised Signatory"}</div>
      </div>
    </LegacyPrintShell>
  );
}
