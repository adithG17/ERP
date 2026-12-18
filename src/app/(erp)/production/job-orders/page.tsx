"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Plus, Printer, Save, X } from "lucide-react";
import { formatDate, formatNumber } from "@/lib/utils";

interface Lookup {
  id: number;
  name: string;
}

interface JobOrderRow {
  id: number;
  jobNo: string;
  jobDate: string;
  agreedDeliveryDate: string | null;
  jobType: string;
  isInside: boolean;
  partyName: string | null;
  lineName: string | null;
  orderNo: string | null;
  processName: string | null;
  ratePerPc: string;
  status: string;
  version: number;
  items: { qtyPcs: number }[];
}

export default function ProductionJobOrdersPage() {
  const [jobOrders, setJobOrders] = useState<JobOrderRow[]>([]);
  const [orders, setOrders] = useState<{ id: number; orderNo: string }[]>([]);
  const [parties, setParties] = useState<Lookup[]>([]);
  const [lines, setLines] = useState<Lookup[]>([]);
  const [processes, setProcesses] = useState<Lookup[]>([]);
  const [garmentTypes, setGarmentTypes] = useState<Lookup[]>([]);
  const [colorCombos, setColorCombos] = useState<Lookup[]>([]);
  const [sizes, setSizes] = useState<Lookup[]>([]);

  const [creating, setCreating] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const [form, setForm] = useState({
    jobDate: new Date().toISOString().slice(0, 10),
    agreedDeliveryDate: "",
    jobType: "STITCHING_CMT",
    isInside: true,
    partyId: 0,
    productionLineId: 0,
    orderId: 0,
    garmentTypeId: 0,
    processId: 0,
    ratePerPc: "",
    paymentTerms: "15 Days After Receipt",
    deliveryTerms: "Door Delivery",
    remarks: "",
    items: [{ colorComboId: 0, sizeId: 0, qtyPcs: "", ratePerPc: "" }],
  });

  async function reload() {
    const res = await fetch("/api/v1/production/job-orders");
    if (res.ok) setJobOrders((await res.json()).jobOrders);
  }

  useEffect(() => {
    Promise.all([
      fetch("/api/v1/production/job-orders").then((r) => (r.ok ? r.json() : null)),
      fetch("/api/v1/masters/bootstrap").then((r) => (r.ok ? r.json() : null)),
      fetch("/api/v1/merchandising/orders").then((r) => (r.ok ? r.json() : null)),
    ]).then(([jData, bData, oData]) => {
      if (jData) setJobOrders(jData.jobOrders);
      if (bData) {
        setParties(bData.parties ?? []);
        setLines(bData.productionLines ?? []);
        setProcesses(bData.processes ?? []);
        setGarmentTypes(bData.garmentTypes ?? []);
        setColorCombos(bData.colorCombos ?? []);
        setSizes(bData.sizes ?? []);
      }
      if (oData) setOrders(oData.orders ?? []);
    });
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErr(null);
    setMsg(null);
    const res = await fetch("/api/v1/production/job-orders", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...form,
        agreedDeliveryDate: form.agreedDeliveryDate || null,
        partyId: form.partyId || null,
        productionLineId: form.productionLineId || null,
        garmentTypeId: form.garmentTypeId || null,
        ratePerPc: form.ratePerPc || "0",
        items: form.items.map((i) => ({
          colorComboId: i.colorComboId || null,
          sizeId: i.sizeId || null,
          qtyPcs: Number(i.qtyPcs),
          ratePerPc: i.ratePerPc || form.ratePerPc || "0",
        })),
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setErr(data.error ?? "Failed to create job order");
      return;
    }
    setMsg(`Production Work Order ${data.jobOrder.jobNo} created`);
    setCreating(false);
    await reload();
  }

  async function updateStatus(job: JobOrderRow, status: string) {
    setErr(null);
    setMsg(null);
    const res = await fetch("/api/v1/production/job-orders", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: job.id, version: job.version, status }),
    });
    const data = await res.json();
    if (!res.ok) {
      setErr(data.error ?? "Failed to update status");
      return;
    }
    setMsg(`${job.jobNo} updated to ${status}`);
    await reload();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Cutting & CMT Work Orders</h1>
          <p className="text-sm text-slate-500">
            Inside line targets & outside job-work stitching/printing/embroidery contracts
          </p>
        </div>
        <button
          onClick={() => setCreating(true)}
          className="inline-flex items-center gap-1.5 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-medium"
        >
          <Plus className="w-4 h-4" /> New Work Order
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
            <h2 className="text-base font-semibold">Issue Production Work Order</h2>
            <button type="button" onClick={() => setCreating(false)} className="text-slate-400">
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Job Date</label>
              <input
                type="date"
                value={form.jobDate}
                onChange={(e) => setForm({ ...form, jobDate: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Job Type</label>
              <select
                value={form.jobType}
                onChange={(e) => setForm({ ...form, jobType: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
              >
                <option value="CUTTING">CUTTING</option>
                <option value="STITCHING_CMT">STITCHING_CMT</option>
                <option value="PRINTING">PRINTING</option>
                <option value="EMBROIDERY">EMBROIDERY</option>
                <option value="FINISHING">FINISHING</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Order *</label>
              <select
                value={form.orderId}
                onChange={(e) => setForm({ ...form, orderId: Number(e.target.value) })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                required
              >
                <option value={0}>Select Order...</option>
                {orders.map((o) => <option key={o.id} value={o.id}>{o.orderNo}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Process *</label>
              <select
                value={form.processId}
                onChange={(e) => setForm({ ...form, processId: Number(e.target.value) })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                required
              >
                <option value={0}>Select Process...</option>
                {processes.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Execution Mode</label>
              <select
                value={form.isInside ? "IN" : "OUT"}
                onChange={(e) => setForm({ ...form, isInside: e.target.value === "IN" })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
              >
                <option value="IN">Inside Production Line</option>
                <option value="OUT">Outside Job-Work Party</option>
              </select>
            </div>
            {form.isInside ? (
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Production Line</label>
                <select
                  value={form.productionLineId}
                  onChange={(e) => setForm({ ...form, productionLineId: Number(e.target.value) })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                >
                  <option value={0}>Select Line...</option>
                  {lines.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
                </select>
              </div>
            ) : (
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">CMT Contractor</label>
                <select
                  value={form.partyId}
                  onChange={(e) => setForm({ ...form, partyId: Number(e.target.value) })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                >
                  <option value={0}>Select Party...</option>
                  {parties.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                </select>
              </div>
            )}
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Garment Type</label>
              <select
                value={form.garmentTypeId}
                onChange={(e) => setForm({ ...form, garmentTypeId: Number(e.target.value) })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
              >
                <option value={0}>Optional</option>
                {garmentTypes.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Default Rate/Pc (₹)</label>
              <input
                type="number"
                step="0.01"
                placeholder="e.g. 25.00"
                value={form.ratePerPc}
                onChange={(e) => setForm({ ...form, ratePerPc: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
              />
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex justify-between items-center">
              <span className="text-xs font-semibold text-slate-600">Quantity Breakdown</span>
              <button
                type="button"
                onClick={() =>
                  setForm({
                    ...form,
                    items: [...form.items, { colorComboId: 0, sizeId: 0, qtyPcs: "", ratePerPc: form.ratePerPc }],
                  })
                }
                className="text-xs text-blue-600 hover:underline"
              >
                + Add Line
              </button>
            </div>
            {form.items.map((item, idx) => (
              <div key={idx} className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-0.5">Color Combo</label>
                  <select
                    value={item.colorComboId}
                    onChange={(e) => {
                      const next = [...form.items];
                      next[idx].colorComboId = Number(e.target.value);
                      setForm({ ...form, items: next });
                    }}
                    className="w-full px-2 py-1.5 border border-slate-300 rounded text-xs"
                  >
                    <option value={0}>Select Combo...</option>
                    {colorCombos.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-0.5">Size</label>
                  <select
                    value={item.sizeId}
                    onChange={(e) => {
                      const next = [...form.items];
                      next[idx].sizeId = Number(e.target.value);
                      setForm({ ...form, items: next });
                    }}
                    className="w-full px-2 py-1.5 border border-slate-300 rounded text-xs"
                  >
                    <option value={0}>Select Size...</option>
                    {sizes.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-0.5">Order Qty (Pcs) *</label>
                  <input
                    type="number"
                    min={1}
                    value={item.qtyPcs}
                    onChange={(e) => {
                      const next = [...form.items];
                      next[idx].qtyPcs = e.target.value;
                      setForm({ ...form, items: next });
                    }}
                    placeholder="e.g. 250"
                    className="w-full px-2 py-1.5 border border-slate-300 rounded text-xs"
                    required
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-0.5">Rate / Pc (₹)</label>
                  <input
                    type="number"
                    step="0.01"
                    value={item.ratePerPc}
                    onChange={(e) => {
                      const next = [...form.items];
                      next[idx].ratePerPc = e.target.value;
                      setForm({ ...form, items: next });
                    }}
                    placeholder="e.g. 25.00"
                    className="w-full px-2 py-1.5 border border-slate-300 rounded text-xs"
                  />
                </div>
              </div>
            ))}
          </div>

          <button type="submit" className="inline-flex items-center gap-1.5 px-4 py-2 bg-blue-600 text-white rounded-lg text-sm font-medium">
            <Save className="w-4 h-4" /> Issue Work Order
          </button>
        </form>
      )}

      <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-slate-600">
            <tr>
              <th className="px-4 py-2.5 text-left">Job No</th>
              <th className="px-4 py-2.5 text-left">Date</th>
              <th className="px-4 py-2.5 text-left">Type</th>
              <th className="px-4 py-2.5 text-left">Line / Party</th>
              <th className="px-4 py-2.5 text-left">Order</th>
              <th className="px-4 py-2.5 text-left">Process</th>
              <th className="px-4 py-2.5 text-right">Qty Pcs</th>
              <th className="px-4 py-2.5 text-right">Rate/Pc</th>
              <th className="px-4 py-2.5 text-left">Status</th>
              <th className="px-4 py-2.5 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {jobOrders.map((j) => {
              const totalPcs = j.items.reduce((s, i) => s + i.qtyPcs, 0);
              return (
                <tr key={j.id} className="hover:bg-slate-50">
                  <td className="px-4 py-2.5 font-mono font-medium text-blue-700">{j.jobNo}</td>
                  <td className="px-4 py-2.5">{formatDate(j.jobDate)}</td>
                  <td className="px-4 py-2.5">{j.jobType}</td>
                  <td className="px-4 py-2.5">{j.isInside ? j.lineName ?? "In-House" : j.partyName ?? "—"}</td>
                  <td className="px-4 py-2.5 font-mono">{j.orderNo}</td>
                  <td className="px-4 py-2.5">{j.processName}</td>
                  <td className="px-4 py-2.5 text-right font-semibold">{totalPcs}</td>
                  <td className="px-4 py-2.5 text-right">₹{formatNumber(j.ratePerPc, 2)}</td>
                  <td className="px-4 py-2.5">
                    <select
                      value={j.status}
                      onChange={(e) => updateStatus(j, e.target.value)}
                      className="px-2 py-1 border border-slate-200 rounded text-xs bg-white"
                    >
                      <option value="OPEN">OPEN</option>
                      <option value="IN_PROGRESS">IN_PROGRESS</option>
                      <option value="COMPLETED">COMPLETED</option>
                      <option value="CLOSED">CLOSED</option>
                    </select>
                  </td>
                  <td className="px-4 py-2.5 text-right">
                    <Link
                      href={`/production/job-orders/${j.id}/print`}
                      className="inline-flex items-center gap-1 text-xs text-slate-700 hover:text-blue-700"
                    >
                      <Printer className="w-3.5 h-3.5" /> A4 Order
                    </Link>
                  </td>
                </tr>
              );
            })}
            {jobOrders.length === 0 && (
              <tr>
                <td colSpan={10} className="px-4 py-8 text-center text-slate-400">
                  No production work orders issued yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
