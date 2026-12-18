"use client";

import { useEffect, useState } from "react";
import { Plus, Save, ShieldCheck, X } from "lucide-react";
import { formatDate } from "@/lib/utils";

interface Lookup {
  id: number;
  name: string;
}

interface QcRow {
  id: number;
  inspectionNo: string;
  inspectionDate: string;
  inspectionType: string;
  orderNo: string | null;
  processName: string | null;
  lineName: string | null;
  checkedQty: number;
  passedQty: number;
  reworkQty: number;
  rejectedQty: number;
  defectSummary: string | null;
  result: string;
}

interface HourlyRow {
  id: number;
  logDate: string;
  hourSlot: string;
  lineName: string | null;
  shiftName: string | null;
  orderNo: string | null;
  targetPcs: number;
  actualPcs: number;
  reworkPcs: number;
}

export default function QualityAndPmsPage() {
  const [tab, setTab] = useState<"QC" | "HOURLY">("QC");
  const [inspections, setInspections] = useState<QcRow[]>([]);
  const [hourlyLogs, setHourlyLogs] = useState<HourlyRow[]>([]);

  const [orders, setOrders] = useState<{ id: number; orderNo: string }[]>([]);
  const [processes, setProcesses] = useState<Lookup[]>([]);
  const [lines, setLines] = useState<Lookup[]>([]);
  const [shifts, setShifts] = useState<Lookup[]>([]);

  const [creatingQc, setCreatingQc] = useState(false);
  const [creatingHourly, setCreatingHourly] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const [qcForm, setQcForm] = useState({
    inspectionDate: new Date().toISOString().slice(0, 10),
    inspectionType: "INLINE_QC",
    orderId: 0,
    processId: 0,
    productionLineId: 0,
    checkedQty: "",
    passedQty: "",
    reworkQty: "",
    rejectedQty: "",
    defectSummary: "",
    result: "PASS",
    remarks: "",
  });

  const [hourlyForm, setHourlyForm] = useState({
    logDate: new Date().toISOString().slice(0, 10),
    hourSlot: "09:00-10:00",
    productionLineId: 0,
    shiftId: 0,
    orderId: 0,
    processId: 0,
    operatorCount: "",
    targetPcs: "",
    actualPcs: "",
    reworkPcs: "",
    bundleCode: "",
  });

  async function reload() {
    const res = await fetch("/api/v1/production/quality");
    if (res.ok) {
      const data = await res.json();
      setInspections(data.inspections);
      setHourlyLogs(data.hourlyLogs);
    }
  }

  useEffect(() => {
    Promise.all([
      fetch("/api/v1/production/quality").then((r) => (r.ok ? r.json() : null)),
      fetch("/api/v1/masters/bootstrap").then((r) => (r.ok ? r.json() : null)),
      fetch("/api/v1/merchandising/orders").then((r) => (r.ok ? r.json() : null)),
    ]).then(([qData, bData, oData]) => {
      if (qData) {
        setInspections(qData.inspections);
        setHourlyLogs(qData.hourlyLogs);
      }
      if (bData) {
        setProcesses(bData.processes ?? []);
        setLines(bData.productionLines ?? []);
        setShifts(bData.shifts ?? []);
      }
      if (oData) setOrders(oData.orders ?? []);
    });
  }, []);

  async function handleQcSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErr(null);
    setMsg(null);
    const res = await fetch("/api/v1/production/quality", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        kind: "QC",
        ...qcForm,
        checkedQty: Number(qcForm.checkedQty),
        passedQty: Number(qcForm.passedQty || 0),
        reworkQty: Number(qcForm.reworkQty || 0),
        rejectedQty: Number(qcForm.rejectedQty || 0),
        processId: qcForm.processId || null,
        productionLineId: qcForm.productionLineId || null,
        defectSummary: qcForm.defectSummary || null,
        remarks: qcForm.remarks || null,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setErr(data.error ?? "Failed to record QC");
      return;
    }
    setMsg(`Quality Inspection ${data.inspection.inspectionNo} recorded`);
    setCreatingQc(false);
    await reload();
  }

  async function handleHourlySubmit(e: React.FormEvent) {
    e.preventDefault();
    setErr(null);
    setMsg(null);
    const res = await fetch("/api/v1/production/quality", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        kind: "HOURLY",
        ...hourlyForm,
        operatorCount: Number(hourlyForm.operatorCount || 0),
        targetPcs: Number(hourlyForm.targetPcs || 0),
        actualPcs: Number(hourlyForm.actualPcs || 0),
        reworkPcs: Number(hourlyForm.reworkPcs || 0),
        shiftId: hourlyForm.shiftId || null,
        processId: hourlyForm.processId || null,
        bundleCode: hourlyForm.bundleCode || null,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setErr(data.error ?? "Failed to log hourly output");
      return;
    }
    setMsg(`Hourly output logged for slot ${data.hourlyLog.hourSlot}`);
    setCreatingHourly(false);
    await reload();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Quality Inspections & Line Output (PMS Hook)</h1>
          <p className="text-sm text-slate-500">
            Lab fabric checks, inline/AQL audits, defect tracking, and hourly floor production metrics
          </p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => {
              setTab("QC");
              setCreatingQc(true);
              setCreatingHourly(false);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-medium"
          >
            <ShieldCheck className="w-4 h-4" /> Log QC Check
          </button>
          <button
            onClick={() => {
              setTab("HOURLY");
              setCreatingHourly(true);
              setCreatingQc(false);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2 bg-slate-800 hover:bg-slate-900 text-white rounded-lg text-sm font-medium"
          >
            <Plus className="w-4 h-4" /> Hourly Output
          </button>
        </div>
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

      {creatingQc && (
        <form onSubmit={handleQcSubmit} className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold">Record Quality / Lab Inspection</h2>
            <button type="button" onClick={() => setCreatingQc(false)} className="text-slate-400">
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Inspection Date</label>
              <input
                type="date"
                value={qcForm.inspectionDate}
                onChange={(e) => setQcForm({ ...qcForm, inspectionDate: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Type</label>
              <select
                value={qcForm.inspectionType}
                onChange={(e) => setQcForm({ ...qcForm, inspectionType: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
              >
                <option value="FABRIC_LAB">FABRIC_LAB</option>
                <option value="INLINE_QC">INLINE_QC</option>
                <option value="FINAL_AQL">FINAL_AQL</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Order *</label>
              <select
                value={qcForm.orderId}
                onChange={(e) => setQcForm({ ...qcForm, orderId: Number(e.target.value) })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                required
              >
                <option value={0}>Select Order...</option>
                {orders.map((o) => <option key={o.id} value={o.id}>{o.orderNo}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Result</label>
              <select
                value={qcForm.result}
                onChange={(e) => setQcForm({ ...qcForm, result: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
              >
                <option value="PASS">PASS</option>
                <option value="HOLD">HOLD</option>
                <option value="FAIL">FAIL</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Process</label>
              <select
                value={qcForm.processId}
                onChange={(e) => setQcForm({ ...qcForm, processId: Number(e.target.value) })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
              >
                <option value={0}>Optional</option>
                {processes.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Line</label>
              <select
                value={qcForm.productionLineId}
                onChange={(e) => setQcForm({ ...qcForm, productionLineId: Number(e.target.value) })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
              >
                <option value={0}>Optional</option>
                {lines.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Checked Qty *</label>
              <input
                type="number"
                min={1}
                placeholder="e.g. 100"
                value={qcForm.checkedQty}
                onChange={(e) => setQcForm({ ...qcForm, checkedQty: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Passed Qty *</label>
              <input
                type="number"
                min={0}
                required
                placeholder="e.g. 96"
                value={qcForm.passedQty}
                onChange={(e) => setQcForm({ ...qcForm, passedQty: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Rework Qty</label>
              <input
                type="number"
                min={0}
                placeholder="e.g. 3"
                value={qcForm.reworkQty}
                onChange={(e) => setQcForm({ ...qcForm, reworkQty: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Rejected Qty</label>
              <input
                type="number"
                min={0}
                placeholder="e.g. 1"
                value={qcForm.rejectedQty}
                onChange={(e) => setQcForm({ ...qcForm, rejectedQty: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-600 mb-1">Defect Summary</label>
              <input
                value={qcForm.defectSummary}
                onChange={(e) => setQcForm({ ...qcForm, defectSummary: e.target.value })}
                placeholder="e.g. Skip stitch / Shade variation"
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
              />
            </div>
          </div>
          <button type="submit" className="inline-flex items-center gap-1.5 px-4 py-2 bg-blue-600 text-white rounded-lg text-sm font-medium">
            <Save className="w-4 h-4" /> Save Inspection
          </button>
        </form>
      )}

      {creatingHourly && (
        <form onSubmit={handleHourlySubmit} className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold">Log Hourly Line Production (PMS Hook)</h2>
            <button type="button" onClick={() => setCreatingHourly(false)} className="text-slate-400">
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Log Date</label>
              <input
                type="date"
                value={hourlyForm.logDate}
                onChange={(e) => setHourlyForm({ ...hourlyForm, logDate: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Hour Slot *</label>
              <input
                value={hourlyForm.hourSlot}
                onChange={(e) => setHourlyForm({ ...hourlyForm, hourSlot: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Line *</label>
              <select
                value={hourlyForm.productionLineId}
                onChange={(e) => setHourlyForm({ ...hourlyForm, productionLineId: Number(e.target.value) })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                required
              >
                <option value={0}>Select Line...</option>
                {lines.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Order *</label>
              <select
                value={hourlyForm.orderId}
                onChange={(e) => setHourlyForm({ ...hourlyForm, orderId: Number(e.target.value) })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                required
              >
                <option value={0}>Select Order...</option>
                {orders.map((o) => <option key={o.id} value={o.id}>{o.orderNo}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Shift</label>
              <select
                value={hourlyForm.shiftId}
                onChange={(e) => setHourlyForm({ ...hourlyForm, shiftId: Number(e.target.value) })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
              >
                <option value={0}>Optional</option>
                {shifts.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Target Pcs *</label>
              <input
                type="number"
                min={0}
                required
                placeholder="e.g. 120"
                value={hourlyForm.targetPcs}
                onChange={(e) => setHourlyForm({ ...hourlyForm, targetPcs: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Actual Pcs *</label>
              <input
                type="number"
                min={0}
                required
                placeholder="e.g. 115"
                value={hourlyForm.actualPcs}
                onChange={(e) => setHourlyForm({ ...hourlyForm, actualPcs: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Rework Pcs</label>
              <input
                type="number"
                min={0}
                placeholder="e.g. 2"
                value={hourlyForm.reworkPcs}
                onChange={(e) => setHourlyForm({ ...hourlyForm, reworkPcs: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
              />
            </div>
          </div>
          <button type="submit" className="inline-flex items-center gap-1.5 px-4 py-2 bg-slate-800 text-white rounded-lg text-sm font-medium">
            <Save className="w-4 h-4" /> Save Hourly Log
          </button>
        </form>
      )}

      <div className="flex gap-2 border-b border-slate-200">
        <button
          onClick={() => setTab("QC")}
          className={`px-4 py-2 text-sm font-medium border-b-2 ${
            tab === "QC" ? "border-blue-600 text-blue-700" : "border-transparent text-slate-500"
          }`}
        >
          QC Inspections ({inspections.length})
        </button>
        <button
          onClick={() => setTab("HOURLY")}
          className={`px-4 py-2 text-sm font-medium border-b-2 ${
            tab === "HOURLY" ? "border-blue-600 text-blue-700" : "border-transparent text-slate-500"
          }`}
        >
          Hourly Floor Logs ({hourlyLogs.length})
        </button>
      </div>

      {tab === "QC" ? (
        <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-slate-600">
              <tr>
                <th className="px-4 py-2.5 text-left">QC No</th>
                <th className="px-4 py-2.5 text-left">Date</th>
                <th className="px-4 py-2.5 text-left">Type</th>
                <th className="px-4 py-2.5 text-left">Order</th>
                <th className="px-4 py-2.5 text-left">Line / Process</th>
                <th className="px-4 py-2.5 text-right">Checked</th>
                <th className="px-4 py-2.5 text-right">Passed</th>
                <th className="px-4 py-2.5 text-right">Rework / Rej</th>
                <th className="px-4 py-2.5 text-left">Result</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {inspections.map((q) => (
                <tr key={q.id} className="hover:bg-slate-50">
                  <td className="px-4 py-2.5 font-mono font-medium text-blue-700">{q.inspectionNo}</td>
                  <td className="px-4 py-2.5">{formatDate(q.inspectionDate)}</td>
                  <td className="px-4 py-2.5">{q.inspectionType}</td>
                  <td className="px-4 py-2.5 font-mono">{q.orderNo}</td>
                  <td className="px-4 py-2.5">{[q.lineName, q.processName].filter(Boolean).join(" / ") || "—"}</td>
                  <td className="px-4 py-2.5 text-right">{q.checkedQty}</td>
                  <td className="px-4 py-2.5 text-right font-semibold">{q.passedQty}</td>
                  <td className="px-4 py-2.5 text-right">{q.reworkQty} / {q.rejectedQty}</td>
                  <td className="px-4 py-2.5 font-semibold">{q.result}</td>
                </tr>
              ))}
              {inspections.length === 0 && (
                <tr>
                  <td colSpan={9} className="px-4 py-8 text-center text-slate-400">
                    No quality inspections logged yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-slate-600">
              <tr>
                <th className="px-4 py-2.5 text-left">Date</th>
                <th className="px-4 py-2.5 text-left">Hour Slot</th>
                <th className="px-4 py-2.5 text-left">Line</th>
                <th className="px-4 py-2.5 text-left">Shift</th>
                <th className="px-4 py-2.5 text-left">Order</th>
                <th className="px-4 py-2.5 text-right">Target</th>
                <th className="px-4 py-2.5 text-right">Actual</th>
                <th className="px-4 py-2.5 text-right">Rework</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {hourlyLogs.map((h) => (
                <tr key={h.id} className="hover:bg-slate-50">
                  <td className="px-4 py-2.5">{formatDate(h.logDate)}</td>
                  <td className="px-4 py-2.5 font-mono">{h.hourSlot}</td>
                  <td className="px-4 py-2.5">{h.lineName}</td>
                  <td className="px-4 py-2.5">{h.shiftName ?? "—"}</td>
                  <td className="px-4 py-2.5 font-mono">{h.orderNo}</td>
                  <td className="px-4 py-2.5 text-right">{h.targetPcs}</td>
                  <td className="px-4 py-2.5 text-right font-semibold">{h.actualPcs}</td>
                  <td className="px-4 py-2.5 text-right">{h.reworkPcs}</td>
                </tr>
              ))}
              {hourlyLogs.length === 0 && (
                <tr>
                  <td colSpan={8} className="px-4 py-8 text-center text-slate-400">
                    No hourly line production logs yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
