"use client";

import { useEffect, useState } from "react";
import { Plus, Save, X } from "lucide-react";
import { formatDate } from "@/lib/utils";

interface EmpOption {
  id: number;
  empCode: string;
  fullName: string;
  department: string;
}

interface AttRow {
  id: number;
  attDate: string;
  empCode: string;
  tokenNo: string | null;
  fullName: string;
  department: string;
  shiftName: string | null;
  status: string;
  shiftsWorked: string;
  otHours: string;
  piecesDone: number;
}

export default function AttendancePage() {
  const [attendance, setAttendance] = useState<AttRow[]>([]);
  const [employees, setEmployees] = useState<EmpOption[]>([]);
  const [shifts, setShifts] = useState<{ id: number; name: string }[]>([]);
  const [creating, setCreating] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const [form, setForm] = useState({
    attDate: new Date().toISOString().slice(0, 10),
    shiftId: 0,
    employeeId: 0,
    status: "PRESENT",
    shiftsWorked: "",
    otHours: "",
    piecesDone: "",
    remarks: "",
  });

  async function reload() {
    const res = await fetch("/api/v1/hr/attendance");
    if (res.ok) setAttendance((await res.json()).attendance);
  }

  useEffect(() => {
    Promise.all([
      fetch("/api/v1/hr/attendance").then((r) => (r.ok ? r.json() : null)),
      fetch("/api/v1/hr/employees").then((r) => (r.ok ? r.json() : null)),
      fetch("/api/v1/masters/bootstrap").then((r) => (r.ok ? r.json() : null)),
    ]).then(([aData, eData, bData]) => {
      if (aData) setAttendance(aData.attendance);
      if (eData) setEmployees(eData.employees ?? []);
      if (bData) setShifts(bData.shifts ?? []);
    });
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErr(null);
    setMsg(null);
    const res = await fetch("/api/v1/hr/attendance", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        attDate: form.attDate,
        shiftId: form.shiftId || null,
        entries: [
          {
            employeeId: form.employeeId,
            status: form.status,
            shiftsWorked: form.shiftsWorked || "0",
            otHours: form.otHours || "0",
            piecesDone: Number(form.piecesDone || 0),
            remarks: form.remarks || null,
          },
        ],
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setErr(data.error ?? "Failed to record attendance");
      return;
    }
    setMsg(`Attendance saved for ${form.attDate}`);
    setCreating(false);
    await reload();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Daily Attendance & Piece-Work Log</h1>
          <p className="text-sm text-slate-500">
            Log worker shifts, overtime hours, staff attendance, and daily piece-rate counts
          </p>
        </div>
        <button
          onClick={() => setCreating(true)}
          className="inline-flex items-center gap-1.5 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-medium"
        >
          <Plus className="w-4 h-4" /> Log Attendance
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
            <h2 className="text-base font-semibold">Record Attendance</h2>
            <button type="button" onClick={() => setCreating(false)} className="text-slate-400">
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Date</label>
              <input
                type="date"
                value={form.attDate}
                onChange={(e) => setForm({ ...form, attDate: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Employee *</label>
              <select
                value={form.employeeId}
                onChange={(e) => setForm({ ...form, employeeId: Number(e.target.value) })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                required
              >
                <option value={0}>Select Employee...</option>
                {employees.map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.empCode} - {e.fullName} ({e.department})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Shift</label>
              <select
                value={form.shiftId}
                onChange={(e) => setForm({ ...form, shiftId: Number(e.target.value) })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
              >
                <option value={0}>Default Shift</option>
                {shifts.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Status</label>
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
              >
                <option value="PRESENT">PRESENT</option>
                <option value="HALF_DAY">HALF_DAY</option>
                <option value="ABSENT">ABSENT</option>
                <option value="LEAVE">LEAVE</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Shifts Worked</label>
              <input
                type="number"
                step="0.5"
                placeholder="e.g. 1.0"
                value={form.shiftsWorked}
                onChange={(e) => setForm({ ...form, shiftsWorked: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">OT Hours</label>
              <input
                type="number"
                step="0.5"
                placeholder="e.g. 2.0"
                value={form.otHours}
                onChange={(e) => setForm({ ...form, otHours: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Pieces Completed</label>
              <input
                type="number"
                min={0}
                placeholder="e.g. 85"
                value={form.piecesDone}
                onChange={(e) => setForm({ ...form, piecesDone: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
              />
            </div>
          </div>
          <button type="submit" className="inline-flex items-center gap-1.5 px-4 py-2 bg-blue-600 text-white rounded-lg text-sm font-medium">
            <Save className="w-4 h-4" /> Save Attendance
          </button>
        </form>
      )}

      <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-slate-600">
            <tr>
              <th className="px-4 py-2.5 text-left">Date</th>
              <th className="px-4 py-2.5 text-left">Emp Code</th>
              <th className="px-4 py-2.5 text-left">Name</th>
              <th className="px-4 py-2.5 text-left">Dept</th>
              <th className="px-4 py-2.5 text-left">Shift</th>
              <th className="px-4 py-2.5 text-left">Status</th>
              <th className="px-4 py-2.5 text-right">Shifts</th>
              <th className="px-4 py-2.5 text-right">OT Hrs</th>
              <th className="px-4 py-2.5 text-right">Pieces</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {attendance.map((a) => (
              <tr key={a.id} className="hover:bg-slate-50">
                <td className="px-4 py-2.5">{formatDate(a.attDate)}</td>
                <td className="px-4 py-2.5 font-mono text-blue-700">{a.empCode}</td>
                <td className="px-4 py-2.5 font-medium">{a.fullName}</td>
                <td className="px-4 py-2.5">{a.department}</td>
                <td className="px-4 py-2.5">{a.shiftName ?? "—"}</td>
                <td className="px-4 py-2.5 font-medium">{a.status}</td>
                <td className="px-4 py-2.5 text-right">{a.shiftsWorked}</td>
                <td className="px-4 py-2.5 text-right">{a.otHours}</td>
                <td className="px-4 py-2.5 text-right">{a.piecesDone}</td>
              </tr>
            ))}
            {attendance.length === 0 && (
              <tr>
                <td colSpan={9} className="px-4 py-8 text-center text-slate-400">
                  No attendance entries recorded yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
