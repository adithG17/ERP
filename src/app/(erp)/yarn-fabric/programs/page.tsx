"use client";

import { useEffect, useState } from "react";
import { Plus, Save, Trash2, X } from "lucide-react";
import { formatDate, formatNumber, sanitizeNumericInput } from "@/lib/utils";
import {
  filterPartiesByRole,
  filterProcessesByCategory,
  type PartyLookup,
  type ProcessLookup,
} from "@/lib/masterFilters";
import { SmartSelect } from "@/components/ui/SmartSelect";
import { useToast } from "@/components/ui/ToastProvider";
import {
  filterFabricsForOrder,
  orderToSmartOption,
  type OrderOptionItem,
} from "@/lib/orderOptions";

interface Lookup {
  id: number;
  name: string;
}

interface ProgramRow {
  id: number;
  programNo: string;
  programDate: string;
  orderNo: string | null;
  processName: string | null;
  partyName: string | null;
  isSpecialReq: boolean;
  status: string;
  items: { progKgs: string; progPcs: number }[];
}

export default function ProgramsPage() {
  const [programs, setPrograms] = useState<ProgramRow[]>([]);
  const [orders, setOrders] = useState<OrderOptionItem[]>([]);
  const [processes, setProcesses] = useState<ProcessLookup[]>([]);
  const [parties, setParties] = useState<PartyLookup[]>([]);
  const [fabrics, setFabrics] = useState<Lookup[]>([]);
  const [yarnCounts, setYarnCounts] = useState<Lookup[]>([]);
  const [colors, setColors] = useState<Lookup[]>([]);
  const [dias, setDias] = useState<Lookup[]>([]);
  const [creating, setCreating] = useState(false);
  const toast = useToast();

  const [form, setForm] = useState({
    programDate: new Date().toISOString().slice(0, 10),
    orderId: 0,
    processId: 0,
    partyId: 0,
    isSpecialReq: false,
    reason: "",
    items: [{ fabricId: 0, yarnCountId: 0, colorId: 0, diaId: 0, gsm: 180, progKgs: "", rate: "" }],
  });

  async function reload() {
    const res = await fetch("/api/v1/yarn-fabric/programs");
    if (res.ok) setPrograms((await res.json()).programs);
  }

  useEffect(() => {
    Promise.all([
      fetch("/api/v1/yarn-fabric/programs").then((r) => (r.ok ? r.json() : null)),
      fetch("/api/v1/masters/bootstrap").then((r) => (r.ok ? r.json() : null)),
      fetch("/api/v1/merchandising/orders").then((r) => (r.ok ? r.json() : null)),
    ]).then(([pData, bData, oData]) => {
      if (pData) setPrograms(pData.programs);
      if (bData) {
        setProcesses(filterProcessesByCategory(bData.processes ?? [], "YARN_FABRIC"));
        setParties(bData.parties ?? []);
        setFabrics(bData.fabrics);
        setYarnCounts(bData.yarnCounts);
        setColors(bData.colors);
        setDias(bData.diameters);
      }
      if (oData) setOrders(oData.orders);
    });
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/v1/yarn-fabric/programs", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...form,
        orderId: form.orderId || null,
        partyId: form.partyId || null,
        items: form.items.map((i) => ({
          ...i,
          fabricId: i.fabricId || null,
          yarnCountId: i.yarnCountId || null,
          colorId: i.colorId || null,
          diaId: i.diaId || null,
        })),
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      toast.error(data.error ?? "Failed to create program");
      return;
    }
    toast.success(`Created program ${data.program.programNo}`);
    setCreating(false);
    await reload();
  }

  const orderFabrics = filterFabricsForOrder(fabrics, orders, form.orderId);

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Knitting &amp; Dyeing Programs</h1>
          <p className="text-sm text-slate-500">
            Schedule yarn dyeing, knitting, fabric dyeing, and special process programs against buyer orders.
          </p>
        </div>
        <button
          onClick={() => setCreating(true)}
          className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-sm font-semibold text-white cursor-pointer"
        >
          <Plus className="h-4 w-4" /> New Program
        </button>
      </div>

      {creating && (
        <form onSubmit={handleSubmit} className="rounded-xl border border-blue-200 bg-white p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-200 pb-2">
            <h2 className="text-sm font-semibold text-slate-900">New Yarn-to-Fabric Program</h2>
            <button type="button" onClick={() => setCreating(false)}><X className="h-4 w-4" /></button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Process *</label>
              <SmartSelect
                value={form.processId}
                allowEmpty={false}
                placeholder="Select Process..."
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
              <label className="block text-xs font-medium text-slate-600 mb-1">Buyer Order</label>
              <SmartSelect
                value={form.orderId}
                emptyOptionLabel="General / Stock"
                placeholder="General / Stock"
                options={orders.map(orderToSmartOption)}
                onChange={(val) => setForm({ ...form, orderId: Number(val) || 0 })}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Job Worker</label>
              <SmartSelect
                value={form.partyId}
                emptyOptionLabel="Assign later..."
                placeholder="Assign later..."
                options={filterPartiesByRole(parties, "JOB_WORKER", form.processId).map((p) => ({
                  value: p.id,
                  label: p.name,
                }))}
                onChange={(val) => setForm({ ...form, partyId: Number(val) || 0 })}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Date</label>
              <input type="date" required value={form.programDate} onChange={(e) => setForm({ ...form, programDate: e.target.value })} className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-sm" />
            </div>
            <label className="flex items-center gap-2 text-xs font-medium text-slate-700 pt-5">
              <input type="checkbox" checked={form.isSpecialReq} onChange={(e) => setForm({ ...form, isSpecialReq: e.target.checked })} />
              Special / Excess Req
            </label>
          </div>

          <div className="space-y-2">
            <div className="flex justify-between items-center">
              <span className="text-xs font-semibold text-slate-700">
                Program Specifications
                {form.orderId > 0 && orderFabrics.length < fabrics.length && (
                  <span className="ml-2 text-[11px] font-normal text-blue-600">
                    (Showing {orderFabrics.length} fabrics from order consumption)
                  </span>
                )}
              </span>
              <button type="button" onClick={() => setForm({ ...form, items: [...form.items, { fabricId: 0, yarnCountId: 0, colorId: 0, diaId: 0, gsm: 180, progKgs: "", rate: "" }] })} className="text-xs font-medium text-blue-700">+ Add Line</button>
            </div>
            {form.items.map((item, idx) => (
              <div key={idx} className="grid grid-cols-2 sm:grid-cols-[1fr_1fr_1fr_1fr_0.8fr_0.8fr_auto] gap-2 items-end">
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-0.5">Fabric</label>
                  <SmartSelect
                    compact
                    value={item.fabricId}
                    emptyOptionLabel="None"
                    placeholder="Select Fabric..."
                    options={orderFabrics.map((f) => ({ value: f.id, label: f.name }))}
                    onChange={(val) => {
                      const n = [...form.items];
                      n[idx] = { ...item, fabricId: Number(val) || 0 };
                      setForm({ ...form, items: n });
                    }}
                    quickAdd={{
                      catalogType: "fabrics",
                      placeholderLabel: "fabric",
                      onCreated: (c) => {
                        setFabrics((prev) => (prev.some((x) => x.id === c.id) ? prev : [...prev, c]));
                        const n = [...form.items];
                        n[idx] = { ...item, fabricId: c.id };
                        setForm({ ...form, items: n });
                      },
                    }}
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-0.5">Yarn Count</label>
                  <SmartSelect
                    compact
                    value={item.yarnCountId}
                    emptyOptionLabel="None"
                    placeholder="Select Count..."
                    options={yarnCounts.map((y) => ({ value: y.id, label: y.name }))}
                    onChange={(val) => {
                      const n = [...form.items];
                      n[idx] = { ...item, yarnCountId: Number(val) || 0 };
                      setForm({ ...form, items: n });
                    }}
                    quickAdd={{
                      catalogType: "yarn_counts",
                      placeholderLabel: "yarn count",
                      onCreated: (c) => {
                        setYarnCounts((prev) => (prev.some((x) => x.id === c.id) ? prev : [...prev, c]));
                        const n = [...form.items];
                        n[idx] = { ...item, yarnCountId: c.id };
                        setForm({ ...form, items: n });
                      },
                    }}
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-0.5">Color</label>
                  <SmartSelect
                    compact
                    value={item.colorId}
                    emptyOptionLabel="Grey"
                    placeholder="Grey"
                    options={colors.map((c) => ({ value: c.id, label: c.name }))}
                    onChange={(val) => {
                      const n = [...form.items];
                      n[idx] = { ...item, colorId: Number(val) || 0 };
                      setForm({ ...form, items: n });
                    }}
                    quickAdd={{
                      catalogType: "colors",
                      placeholderLabel: "color",
                      onCreated: (c) => {
                        setColors((prev) => (prev.some((x) => x.id === c.id) ? prev : [...prev, c]));
                        const n = [...form.items];
                        n[idx] = { ...item, colorId: c.id };
                        setForm({ ...form, items: n });
                      },
                    }}
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-0.5">Dia</label>
                  <SmartSelect
                    compact
                    value={item.diaId}
                    emptyOptionLabel="None"
                    placeholder="Select Dia..."
                    options={dias.map((d) => ({ value: d.id, label: d.name }))}
                    onChange={(val) => {
                      const n = [...form.items];
                      n[idx] = { ...item, diaId: Number(val) || 0 };
                      setForm({ ...form, items: n });
                    }}
                    quickAdd={{
                      catalogType: "diameters",
                      placeholderLabel: "dia",
                      onCreated: (c) => {
                        setDias((prev) => (prev.some((x) => x.id === c.id) ? prev : [...prev, c]));
                        const n = [...form.items];
                        n[idx] = { ...item, diaId: c.id };
                        setForm({ ...form, items: n });
                      },
                    }}
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-0.5">Prog Qty (Kgs) *</label>
                  <input type="number" step="0.001" required placeholder="e.g. 500.000" value={item.progKgs} onChange={(e) => { const n = [...form.items]; n[idx] = { ...item, progKgs: sanitizeNumericInput(e.target.value, true) }; setForm({ ...form, items: n }); }} className="w-full rounded border border-slate-300 px-2 py-1.5 text-xs" />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-0.5">Rate (₹)</label>
                  <input type="number" step="0.01" placeholder="e.g. 28.00" value={item.rate} onChange={(e) => { const n = [...form.items]; n[idx] = { ...item, rate: sanitizeNumericInput(e.target.value, true) }; setForm({ ...form, items: n }); }} className="w-full rounded border border-slate-300 px-2 py-1.5 text-xs" />
                </div>
                <div className="pb-1">
                  <button
                    type="button"
                    title="Delete Line"
                    onClick={() => setForm({ ...form, items: form.items.filter((_, i) => i !== idx) })}
                    className="text-slate-400 hover:text-red-600 cursor-pointer p-1"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setCreating(false)} className="rounded-lg border border-slate-300 px-4 py-2 text-sm">Cancel</button>
            <button type="submit" className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white cursor-pointer"><Save className="h-4 w-4" /> Create Program</button>
          </div>
        </form>
      )}

      <div className="rounded-xl border border-slate-200 bg-white overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50 text-left text-xs text-slate-500">
              <th className="py-2.5 px-4">Program No</th>
              <th className="py-2.5 px-4">Date</th>
              <th className="py-2.5 px-4">Process</th>
              <th className="py-2.5 px-4">Order / Party</th>
              <th className="py-2.5 px-4 text-right">Total Kgs</th>
              <th className="py-2.5 px-4">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {programs.map((p) => {
              const totalKg = p.items.reduce((s, i) => s + Number(i.progKgs || 0), 0);
              return (
                <tr key={p.id} className="hover:bg-slate-50">
                  <td className="py-2.5 px-4 font-semibold text-slate-900">{p.programNo}</td>
                  <td className="py-2.5 px-4 text-slate-600">{formatDate(p.programDate)}</td>
                  <td className="py-2.5 px-4">{p.processName ?? "—"}</td>
                  <td className="py-2.5 px-4 text-xs text-slate-600">{p.orderNo ?? "General"} • {p.partyName ?? "Unassigned"}</td>
                  <td className="py-2.5 px-4 text-right font-semibold">{formatNumber(totalKg, 3)}</td>
                  <td className="py-2.5 px-4"><span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold">{p.status}</span></td>
                </tr>
              );
            })}
            {programs.length === 0 && (
              <tr><td colSpan={6} className="py-8 text-center text-slate-500">No programs created yet.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
