"use client";

import { useEffect, useState } from "react";
import { Plus, Save, Users, X } from "lucide-react";
import { formatNumber, sanitizeNumericInput } from "@/lib/utils";
import { SmartSelect } from "@/components/ui/SmartSelect";
import { useToast } from "@/components/ui/ToastProvider";

interface Lookup {
  id: number;
  name: string;
}

interface EmployeeRow {
  id: number;
  empCode: string;
  tokenNo: string | null;
  fullName: string;
  empCategory: string;
  department: string;
  designation: string;
  shiftName: string | null;
  lineName: string | null;
  wageType: string;
  basicRate: string;
  hraAmount: string;
  pfNumber: string | null;
  esiNumber: string | null;
}

export default function EmployeesPage() {
  const [employees, setEmployees] = useState<EmployeeRow[]>([]);
  const [shifts, setShifts] = useState<Lookup[]>([]);
  const [lines, setLines] = useState<Lookup[]>([]);
  const [creating, setCreating] = useState(false);
  const toast = useToast();

  const [form, setForm] = useState({
    empCode: "",
    tokenNo: "",
    fullName: "",
    empCategory: "WORKER",
    department: "STITCHING",
    designation: "",
    shiftId: 0,
    productionLineId: 0,
    wageType: "SHIFT_DAILY",
    basicRate: "",
    hraAmount: "",
    pfNumber: "",
    esiNumber: "",
  });

  async function reload() {
    const res = await fetch("/api/v1/hr/employees");
    if (res.ok) setEmployees((await res.json()).employees);
  }

  useEffect(() => {
    Promise.all([
      fetch("/api/v1/hr/employees").then((r) => (r.ok ? r.json() : null)),
      fetch("/api/v1/masters/bootstrap").then((r) => (r.ok ? r.json() : null)),
    ]).then(([eData, bData]) => {
      if (eData) setEmployees(eData.employees);
      if (bData) {
        setShifts(bData.shifts ?? []);
        setLines(bData.productionLines ?? []);
      }
    });
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/v1/hr/employees", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...form,
        tokenNo: form.tokenNo || null,
        shiftId: form.shiftId || null,
        productionLineId: form.productionLineId || null,
        basicRate: form.basicRate || "0",
        hraAmount: form.hraAmount || "0",
        pfNumber: form.pfNumber || null,
        esiNumber: form.esiNumber || null,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      toast.error(data.error ?? "Failed to save employee");
      return;
    }
    toast.success(`Employee ${data.employee.empCode} registered`);
    setCreating(false);
    await reload();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Workers & Staff Master</h1>
          <p className="text-sm text-slate-500">
            Maintain factory token workers, monthly salaried staff, PF/ESI numbers, and shift/piece rates
          </p>
        </div>
        <button
          onClick={() => setCreating(true)}
          className="inline-flex items-center gap-1.5 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-medium"
        >
          <Plus className="w-4 h-4" /> Register Employee
        </button>
      </div>

      {creating && (
        <form onSubmit={handleSubmit} className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold flex items-center gap-2">
              <Users className="w-4 h-4 text-blue-600" /> New Employee / Worker
            </h2>
            <button type="button" onClick={() => setCreating(false)} className="text-slate-400">
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Emp Code *</label>
              <input
                value={form.empCode}
                onChange={(e) => setForm({ ...form, empCode: e.target.value })}
                placeholder="e.g. EMP-001"
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Token No</label>
              <input
                value={form.tokenNo}
                onChange={(e) => setForm({ ...form, tokenNo: e.target.value })}
                placeholder="e.g. T-001"
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Full Name *</label>
              <input
                value={form.fullName}
                onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                placeholder="e.g. S. Velmurugan"
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Category</label>
              <SmartSelect
                value={form.empCategory}
                allowEmpty={false}
                options={[
                  { value: "WORKER", label: "WORKER (Weekly Wages)" },
                  { value: "STAFF", label: "STAFF (Monthly Salary)" },
                ]}
                onChange={(val) => setForm({ ...form, empCategory: String(val) })}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Department</label>
              <SmartSelect
                value={form.department}
                allowEmpty={false}
                options={[
                  "CUTTING",
                  "STITCHING",
                  "CHECKING",
                  "PACKING",
                  "STORES",
                  "MERCHANDISING",
                  "ACCOUNTS",
                  "ADMIN",
                ].map((d) => ({ value: d, label: d }))}
                onChange={(val) => setForm({ ...form, department: String(val) })}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Designation *</label>
              <input
                value={form.designation}
                onChange={(e) => setForm({ ...form, designation: e.target.value })}
                placeholder="e.g. Tailor / Cutter"
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Wage Type</label>
              <SmartSelect
                value={form.wageType}
                allowEmpty={false}
                options={[
                  { value: "SHIFT_DAILY", label: "SHIFT_DAILY" },
                  { value: "PIECE_RATE", label: "PIECE_RATE" },
                  { value: "MONTHLY", label: "MONTHLY" },
                ]}
                onChange={(val) => setForm({ ...form, wageType: String(val) })}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Basic Rate / Salary (₹) *</label>
              <input
                type="number"
                step="0.01"
                value={form.basicRate}
                onChange={(e) =>
                  setForm({ ...form, basicRate: sanitizeNumericInput(e.target.value, true) })
                }
                placeholder="e.g. 550.00"
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">HRA / Allowance (₹)</label>
              <input
                type="number"
                step="0.01"
                value={form.hraAmount}
                onChange={(e) =>
                  setForm({ ...form, hraAmount: sanitizeNumericInput(e.target.value, true) })
                }
                placeholder="e.g. 1500.00"
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Default Shift</label>
              <SmartSelect
                value={form.shiftId}
                emptyOptionLabel="Default Shift"
                placeholder="Default Shift"
                options={shifts.map((s) => ({ value: s.id, label: s.name }))}
                onChange={(val) => setForm({ ...form, shiftId: Number(val) || 0 })}
                quickAdd={{
                  catalogType: "shifts",
                  placeholderLabel: "shift",
                  onCreated: (c) => {
                    setShifts((prev) => (prev.some((x) => x.id === c.id) ? prev : [...prev, c]));
                    setForm((prev) => ({ ...prev, shiftId: c.id }));
                  },
                }}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Production Line</label>
              <SmartSelect
                value={form.productionLineId}
                emptyOptionLabel="No Line"
                placeholder="No Line"
                options={lines.map((l) => ({ value: l.id, label: l.name }))}
                onChange={(val) => setForm({ ...form, productionLineId: Number(val) || 0 })}
                quickAdd={{
                  catalogType: "production_lines",
                  placeholderLabel: "line",
                  onCreated: (c) => {
                    setLines((prev) => (prev.some((x) => x.id === c.id) ? prev : [...prev, c]));
                    setForm((prev) => ({ ...prev, productionLineId: c.id }));
                  },
                }}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">PF / UAN No</label>
              <input
                value={form.pfNumber}
                onChange={(e) => setForm({ ...form, pfNumber: e.target.value })}
                placeholder="e.g. TN-11842"
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">ESI No</label>
              <input
                value={form.esiNumber}
                onChange={(e) => setForm({ ...form, esiNumber: e.target.value })}
                placeholder="e.g. 99210"
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
              />
            </div>
          </div>
          <button type="submit" className="inline-flex items-center gap-1.5 px-4 py-2 bg-blue-600 text-white rounded-lg text-sm font-medium">
            <Save className="w-4 h-4" /> Save Employee
          </button>
        </form>
      )}

      <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-slate-600">
            <tr>
              <th className="px-4 py-2.5 text-left">Emp Code</th>
              <th className="px-4 py-2.5 text-left">Token</th>
              <th className="px-4 py-2.5 text-left">Full Name</th>
              <th className="px-4 py-2.5 text-left">Category</th>
              <th className="px-4 py-2.5 text-left">Department</th>
              <th className="px-4 py-2.5 text-left">Designation</th>
              <th className="px-4 py-2.5 text-left">Wage Type</th>
              <th className="px-4 py-2.5 text-right">Basic Rate (₹)</th>
              <th className="px-4 py-2.5 text-left">PF / ESI</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {employees.map((e) => (
              <tr key={e.id} className="hover:bg-slate-50">
                <td className="px-4 py-2.5 font-mono font-medium text-blue-700">{e.empCode}</td>
                <td className="px-4 py-2.5">{e.tokenNo ?? "—"}</td>
                <td className="px-4 py-2.5 font-medium">{e.fullName}</td>
                <td className="px-4 py-2.5">{e.empCategory}</td>
                <td className="px-4 py-2.5">{e.department}</td>
                <td className="px-4 py-2.5">{e.designation}</td>
                <td className="px-4 py-2.5 text-xs">{e.wageType}</td>
                <td className="px-4 py-2.5 text-right font-semibold">{formatNumber(e.basicRate, 2)}</td>
                <td className="px-4 py-2.5 text-xs">{[e.pfNumber, e.esiNumber].filter(Boolean).join(" / ") || "—"}</td>
              </tr>
            ))}
            {employees.length === 0 && (
              <tr>
                <td colSpan={9} className="px-4 py-8 text-center text-slate-400">
                  No employees registered yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
