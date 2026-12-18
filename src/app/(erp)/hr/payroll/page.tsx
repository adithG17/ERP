"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { CheckCircle2, Download, Plus, Printer, Save, X } from "lucide-react";
import * as XLSX from "xlsx";
import { formatDate, formatNumber } from "@/lib/utils";

interface PayrollLineRow {
  id: number;
  empCode: string;
  tokenNo: string | null;
  fullName: string;
  designation: string;
  daysOrShifts: string;
  otHours: string;
  pieceQty: number;
  grossEarned: string;
  pfDeduction: string;
  esiDeduction: string;
  netPayable: string;
}

interface PayrollRunRow {
  id: number;
  runNo: string;
  runType: string;
  department: string;
  periodStart: string;
  periodEnd: string;
  monthLabel: string | null;
  totalGross: string;
  totalDeductions: string;
  totalNet: string;
  status: string;
  version: number;
  lines: PayrollLineRow[];
}

export default function PayrollPage() {
  const [runs, setRuns] = useState<PayrollRunRow[]>([]);
  const [creating, setCreating] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const [form, setForm] = useState(() => {
    const end = new Date();
    const start = new Date(end.getTime() - 6 * 86400000);
    return {
      runType: "WEEKLY_WAGES",
      department: "ALL",
      periodStart: start.toISOString().slice(0, 10),
      periodEnd: end.toISOString().slice(0, 10),
      monthLabel: "",
    };
  });

  async function reload() {
    const res = await fetch("/api/v1/hr/payroll");
    if (res.ok) setRuns((await res.json()).runs);
  }

  useEffect(() => {
    fetch("/api/v1/hr/payroll")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data) setRuns(data.runs);
      });
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErr(null);
    setMsg(null);
    const res = await fetch("/api/v1/hr/payroll", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...form,
        monthLabel: form.monthLabel || null,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setErr(data.error ?? "Failed to generate payroll");
      return;
    }
    setMsg(`Payroll Run ${data.run.runNo} generated`);
    setCreating(false);
    await reload();
  }

  async function updateStatus(run: PayrollRunRow, status: "APPROVED" | "PAID") {
    setErr(null);
    setMsg(null);
    const res = await fetch("/api/v1/hr/payroll", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: run.id, version: run.version, status }),
    });
    const data = await res.json();
    if (!res.ok) {
      setErr(data.error ?? "Failed to update payroll run");
      return;
    }
    setMsg(`${run.runNo} marked ${status}`);
    await reload();
  }

  function exportRunExcel(run: PayrollRunRow) {
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(run.lines), run.runNo.replace(/\//g, "_"));
    XLSX.writeFile(wb, `${run.runNo.replace(/\//g, "_")}.xlsx`);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Weekly Wages, Staff Payroll & Bonus</h1>
          <p className="text-sm text-slate-500">
            Generate weekly worker muster rolls (Form 12 & 25), monthly staff salary, PF/ESI deductions, and payslips
          </p>
        </div>
        <button
          onClick={() => setCreating(true)}
          className="inline-flex items-center gap-1.5 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-medium"
        >
          <Plus className="w-4 h-4" /> Generate Payroll Run
        </button>
      </div>

      {msg && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-700 px-4 py-2 rounded-lg text-sm">
          {msg}
        </div>
      )}
      {err && (
        <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-2 rounded-lg text-sm">
          {err}
        </div>
      )}

      {creating && (
        <form onSubmit={handleSubmit} className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold">Generate Payroll / Wage Sheet</h2>
            <button type="button" onClick={() => setCreating(false)} className="text-slate-400">
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-5 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Run Type</label>
              <select
                value={form.runType}
                onChange={(e) => setForm({ ...form, runType: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
              >
                <option value="WEEKLY_WAGES">WEEKLY_WAGES (Workers)</option>
                <option value="MONTHLY_SALARY">MONTHLY_SALARY (Staff)</option>
                <option value="BONUS">BONUS (All)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Department</label>
              <select
                value={form.department}
                onChange={(e) => setForm({ ...form, department: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
              >
                <option value="ALL">ALL</option>
                <option value="CUTTING">CUTTING</option>
                <option value="STITCHING">STITCHING</option>
                <option value="CHECKING">CHECKING</option>
                <option value="PACKING">PACKING</option>
                <option value="ADMIN">ADMIN</option>
                <option value="ACCOUNTS">ACCOUNTS</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Period Start</label>
              <input
                type="date"
                value={form.periodStart}
                onChange={(e) => setForm({ ...form, periodStart: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Period End</label>
              <input
                type="date"
                value={form.periodEnd}
                onChange={(e) => setForm({ ...form, periodEnd: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Month Label</label>
              <input
                value={form.monthLabel}
                onChange={(e) => setForm({ ...form, monthLabel: e.target.value })}
                placeholder="e.g. DEC 2026"
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
              />
            </div>
          </div>
          <button type="submit" className="inline-flex items-center gap-1.5 px-4 py-2 bg-blue-600 text-white rounded-lg text-sm font-medium">
            <Save className="w-4 h-4" /> Compute & Generate
          </button>
        </form>
      )}

      <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-slate-600">
            <tr>
              <th className="px-4 py-2.5 text-left">Run No</th>
              <th className="px-4 py-2.5 text-left">Type</th>
              <th className="px-4 py-2.5 text-left">Dept</th>
              <th className="px-4 py-2.5 text-left">Period</th>
              <th className="px-4 py-2.5 text-right">Employees</th>
              <th className="px-4 py-2.5 text-right">Gross (₹)</th>
              <th className="px-4 py-2.5 text-right">PF+ESI (₹)</th>
              <th className="px-4 py-2.5 text-right">Net Payable (₹)</th>
              <th className="px-4 py-2.5 text-left">Status</th>
              <th className="px-4 py-2.5 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {runs.map((r) => (
              <tr key={r.id} className="hover:bg-slate-50">
                <td className="px-4 py-2.5 font-mono font-medium text-blue-700">{r.runNo}</td>
                <td className="px-4 py-2.5 text-xs">{r.runType}</td>
                <td className="px-4 py-2.5">{r.department}</td>
                <td className="px-4 py-2.5 text-xs">
                  {formatDate(r.periodStart)} – {formatDate(r.periodEnd)}
                </td>
                <td className="px-4 py-2.5 text-right">{r.lines.length}</td>
                <td className="px-4 py-2.5 text-right">{formatNumber(r.totalGross, 2)}</td>
                <td className="px-4 py-2.5 text-right">{formatNumber(r.totalDeductions, 2)}</td>
                <td className="px-4 py-2.5 text-right font-semibold">{formatNumber(r.totalNet, 2)}</td>
                <td className="px-4 py-2.5 font-medium">{r.status}</td>
                <td className="px-4 py-2.5 text-right space-x-2 whitespace-nowrap">
                  {r.status === "DRAFT" && (
                    <button
                      onClick={() => updateStatus(r, "APPROVED")}
                      className="inline-flex items-center gap-1 text-xs text-emerald-700 hover:underline"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" /> Approve
                    </button>
                  )}
                  {r.status === "APPROVED" && (
                    <button
                      onClick={() => updateStatus(r, "PAID")}
                      className="inline-flex items-center gap-1 text-xs text-blue-700 hover:underline"
                    >
                      Mark Paid
                    </button>
                  )}
                  <button
                    onClick={() => exportRunExcel(r)}
                    className="inline-flex items-center gap-1 text-xs text-slate-700 hover:text-emerald-700"
                  >
                    <Download className="w-3.5 h-3.5" /> Excel
                  </button>
                  <Link
                    href={`/hr/payroll/${r.id}/print`}
                    className="inline-flex items-center gap-1 text-xs text-slate-700 hover:text-blue-700"
                  >
                    <Printer className="w-3.5 h-3.5" /> A4 Sheet
                  </Link>
                </td>
              </tr>
            ))}
            {runs.length === 0 && (
              <tr>
                <td colSpan={10} className="px-4 py-8 text-center text-slate-400">
                  No payroll runs generated yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
