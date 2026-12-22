"use client";

import { useEffect, useState } from "react";
import { Plus, Save, X } from "lucide-react";
import { formatDate, formatNumber, sanitizeNumericInput } from "@/lib/utils";
import {
  filterPartiesByRole,
  filterProcessesByCategory,
  type PartyLookup,
  type ProcessLookup,
} from "@/lib/masterFilters";
import { SmartSelect } from "@/components/ui/SmartSelect";
import { useToast } from "@/components/ui/ToastProvider";
import { orderToSmartOption, type OrderOptionItem } from "@/lib/orderOptions";

interface ClosureRow {
  id: number;
  closureNo: string;
  closureDate: string;
  partyName: string | null;
  processName: string | null;
  orderNo: string | null;
  sentKgs: string;
  receivedKgs: string;
  returnedKgs: string;
  processLossKgs: string;
  lossPct: string;
}

export default function JobWorkClosuresPage() {
  const [closures, setClosures] = useState<ClosureRow[]>([]);
  const [parties, setParties] = useState<PartyLookup[]>([]);
  const [processes, setProcesses] = useState<ProcessLookup[]>([]);
  const [programs, setPrograms] = useState<{ id: number; programNo: string }[]>([]);
  const [dcs, setDcs] = useState<{ id: number; dcNo: string }[]>([]);
  const [orders, setOrders] = useState<OrderOptionItem[]>([]);
  const [creating, setCreating] = useState(false);
  const toast = useToast();

  const [form, setForm] = useState({
    closureDate: new Date().toISOString().slice(0, 10),
    partyId: 0,
    processId: 0,
    programId: 0,
    dcId: 0,
    orderId: 0,
    sentKgs: "",
    receivedKgs: "",
    returnedKgs: "",
    remarks: "",
  });

  async function reload() {
    const res = await fetch("/api/v1/yarn-fabric/closures");
    if (res.ok) setClosures((await res.json()).closures);
  }

  useEffect(() => {
    Promise.all([
      fetch("/api/v1/yarn-fabric/closures").then((r) => (r.ok ? r.json() : null)),
      fetch("/api/v1/masters/bootstrap").then((r) => (r.ok ? r.json() : null)),
      fetch("/api/v1/yarn-fabric/programs").then((r) => (r.ok ? r.json() : null)),
      fetch("/api/v1/yarn-fabric/dcs").then((r) => (r.ok ? r.json() : null)),
      fetch("/api/v1/merchandising/orders").then((r) => (r.ok ? r.json() : null)),
    ]).then(([cData, bData, pData, dcData, oData]) => {
      if (cData) setClosures(cData.closures);
      if (bData) {
        setParties(bData.parties ?? []);
        setProcesses(filterProcessesByCategory(bData.processes ?? [], "YARN_FABRIC"));
      }
      if (pData) setPrograms(pData.programs);
      if (dcData) setDcs(dcData.dcs);
      if (oData) setOrders(oData.orders);
    });
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/v1/yarn-fabric/closures", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...form,
        programId: form.programId || null,
        dcId: form.dcId || null,
        orderId: form.orderId || null,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      toast.error(data.error ?? "Failed to close job work");
      return;
    }
    toast.success(`Closed job work ${data.closure.closureNo}`);
    setCreating(false);
    await reload();
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Job-Work Closures &amp; Process Loss</h1>
          <p className="text-sm text-slate-500">
            Reconcile sent vs. received vs. returned weights and close knitting/dyeing job orders.
          </p>
        </div>
        <button
          onClick={() => setCreating(true)}
          className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-sm font-semibold text-white cursor-pointer"
        >
          <Plus className="h-4 w-4" /> Close Job Work
        </button>
      </div>

      {creating && (
        <form onSubmit={handleSubmit} className="rounded-xl border border-blue-200 bg-white p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-200 pb-2">
            <h2 className="text-sm font-semibold text-slate-900">Close Job-Work Program / DC</h2>
            <button type="button" onClick={() => setCreating(false)}><X className="h-4 w-4" /></button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Process *</label>
              <SmartSelect
                value={form.processId}
                allowEmpty={false}
                placeholder="Select..."
                options={processes.map((p) => ({ value: p.id, label: p.name }))}
                onChange={(val) => {
                  const nextProcessId = Number(val);
                  const validParties = filterPartiesByRole(parties, "JOB_WORKER", nextProcessId);
                  const partyValid = validParties.some((p) => p.id === form.partyId);
                  setForm({
                    ...form,
                    processId: nextProcessId,
                    partyId: partyValid ? form.partyId : 0,
                  });
                }}
                quickAdd={{
                  catalogType: "processes",
                  extraPayload: { category: "YARN_FABRIC" },
                  placeholderLabel: "process",
                  onCreated: (c) => {
                    setProcesses((prev) =>
                      prev.some((x) => x.id === c.id)
                        ? prev
                        : [...prev, { ...c, category: "YARN_FABRIC" }]
                    );
                    setForm((prev) => ({ ...prev, processId: c.id }));
                  },
                }}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Job Worker *</label>
              <SmartSelect
                value={form.partyId}
                allowEmpty={false}
                placeholder="Select..."
                options={filterPartiesByRole(parties, "JOB_WORKER", form.processId).map((p) => ({
                  value: p.id,
                  label: p.name,
                }))}
                onChange={(val) => setForm({ ...form, partyId: Number(val) })}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Date</label>
              <input type="date" required value={form.closureDate} onChange={(e) => setForm({ ...form, closureDate: e.target.value })} className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Program</label>
              <SmartSelect
                value={form.programId}
                emptyOptionLabel="None"
                placeholder="Optional..."
                options={programs.map((p) => ({ value: p.id, label: p.programNo }))}
                onChange={(val) => setForm({ ...form, programId: Number(val) || 0 })}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">DC Ref</label>
              <SmartSelect
                value={form.dcId}
                emptyOptionLabel="None"
                placeholder="Optional..."
                options={dcs.map((d) => ({ value: d.id, label: d.dcNo }))}
                onChange={(val) => setForm({ ...form, dcId: Number(val) || 0 })}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Order</label>
              <SmartSelect
                value={form.orderId}
                emptyOptionLabel="None"
                placeholder="Optional..."
                options={orders.map(orderToSmartOption)}
                onChange={(val) => setForm({ ...form, orderId: Number(val) || 0 })}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Sent Kgs *</label>
              <input type="number" step="0.001" required placeholder="e.g. 500.000" value={form.sentKgs} onChange={(e) => setForm({ ...form, sentKgs: sanitizeNumericInput(e.target.value, true) })} className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Received Kgs *</label>
              <input type="number" step="0.001" required placeholder="e.g. 485.000" value={form.receivedKgs} onChange={(e) => setForm({ ...form, receivedKgs: sanitizeNumericInput(e.target.value, true) })} className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Returned Kgs</label>
              <input type="number" step="0.001" placeholder="e.g. 0.000" value={form.returnedKgs} onChange={(e) => setForm({ ...form, returnedKgs: sanitizeNumericInput(e.target.value, true) })} className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-sm" />
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setCreating(false)} className="rounded-lg border border-slate-300 px-4 py-2 text-sm">Cancel</button>
            <button type="submit" className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white cursor-pointer"><Save className="h-4 w-4" /> Save Closure</button>
          </div>
        </form>
      )}

      <div className="rounded-xl border border-slate-200 bg-white overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50 text-left text-xs text-slate-500">
              <th className="py-2.5 px-4">Closure No</th>
              <th className="py-2.5 px-4">Date</th>
              <th className="py-2.5 px-4">Party / Process</th>
              <th className="py-2.5 px-4 text-right">Sent Kgs</th>
              <th className="py-2.5 px-4 text-right">Recd Kgs</th>
              <th className="py-2.5 px-4 text-right">Loss Kgs (%)</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {closures.map((c) => (
              <tr key={c.id} className="hover:bg-slate-50">
                <td className="py-2.5 px-4 font-semibold text-slate-900">{c.closureNo}</td>
                <td className="py-2.5 px-4 text-slate-600">{formatDate(c.closureDate)}</td>
                <td className="py-2.5 px-4 text-xs">{c.partyName} • {c.processName}</td>
                <td className="py-2.5 px-4 text-right">{formatNumber(c.sentKgs, 3)}</td>
                <td className="py-2.5 px-4 text-right">{formatNumber(c.receivedKgs, 3)}</td>
                <td className="py-2.5 px-4 text-right font-semibold text-amber-700">
                  {formatNumber(c.processLossKgs, 3)} ({formatNumber(c.lossPct, 2)}%)
                </td>
              </tr>
            ))}
            {closures.length === 0 && (
              <tr><td colSpan={6} className="py-8 text-center text-slate-500">No closures recorded yet.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
