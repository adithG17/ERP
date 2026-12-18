"use client";

import { useEffect, useState } from "react";
import { Plus, Save, X } from "lucide-react";
import { formatDate, formatNumber } from "@/lib/utils";

interface Lookup {
  id: number;
  name: string;
  code?: string;
}

interface ReqRow {
  id: number;
  reqNo: string;
  reqDate: string;
  reqDomain: string;
  orderNo: string | null;
  isSpecialReq: boolean;
  status: string;
  items: { reqQty: string }[];
}

export default function RequisitionsPage() {
  const [reqs, setReqs] = useState<ReqRow[]>([]);
  const [orders, setOrders] = useState<{ id: number; orderNo: string }[]>([]);
  const [accessories, setAccessories] = useState<Lookup[]>([]);
  const [fabrics, setFabrics] = useState<Lookup[]>([]);
  const [yarnCounts, setYarnCounts] = useState<Lookup[]>([]);
  const [uoms, setUoms] = useState<Lookup[]>([]);
  const [creating, setCreating] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const [form, setForm] = useState({
    reqDate: new Date().toISOString().slice(0, 10),
    reqDomain: "ACCESSORY",
    orderId: 0,
    isSpecialReq: false,
    remarks: "",
    items: [{ accessoryId: 0, fabricId: 0, yarnCountId: 0, itemDescription: "", uomId: 0, reqQty: "" }],
  });

  async function reload() {
    const res = await fetch("/api/v1/procurement/requisitions");
    if (res.ok) setReqs((await res.json()).requisitions);
  }

  useEffect(() => {
    Promise.all([
      fetch("/api/v1/procurement/requisitions").then((r) => (r.ok ? r.json() : null)),
      fetch("/api/v1/masters/bootstrap").then((r) => (r.ok ? r.json() : null)),
      fetch("/api/v1/merchandising/orders").then((r) => (r.ok ? r.json() : null)),
    ]).then(([rData, bData, oData]) => {
      if (rData) setReqs(rData.requisitions);
      if (bData) {
        setAccessories(bData.accessories);
        setFabrics(bData.fabrics);
        setYarnCounts(bData.yarnCounts);
        setUoms(bData.uoms);
      }
      if (oData) setOrders(oData.orders);
    });
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErr(null);
    setMsg(null);
    const res = await fetch("/api/v1/procurement/requisitions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...form,
        orderId: form.orderId || null,
        items: form.items.map((i) => ({
          ...i,
          accessoryId: i.accessoryId || null,
          fabricId: i.fabricId || null,
          yarnCountId: i.yarnCountId || null,
          uomId: i.uomId || null,
        })),
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setErr(data.error ?? "Failed to create requisition");
      return;
    }
    setMsg(`Created requisition ${data.requisition.reqNo}`);
    setCreating(false);
    await reload();
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Material Requisitions</h1>
          <p className="text-sm text-slate-500">
            Internal purchase requisitions for Accessories, Yarn/Fabric, and General Consumables.
          </p>
        </div>
        <button
          onClick={() => setCreating(true)}
          className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-sm font-semibold text-white cursor-pointer"
        >
          <Plus className="h-4 w-4" /> New Requisition
        </button>
      </div>

      {msg && <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2 text-sm text-emerald-800">{msg}</div>}
      {err && <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-2 text-sm text-red-700">{err}</div>}

      {creating && (
        <form onSubmit={handleSubmit} className="rounded-xl border border-blue-200 bg-white p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-200 pb-2">
            <h2 className="text-sm font-semibold text-slate-900">New Material Requisition</h2>
            <button type="button" onClick={() => setCreating(false)}><X className="h-4 w-4" /></button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Domain</label>
              <select value={form.reqDomain} onChange={(e) => setForm({ ...form, reqDomain: e.target.value })} className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-sm">
                <option value="ACCESSORY">Accessory</option>
                <option value="YARN_FABRIC">Yarn / Fabric</option>
                <option value="GENERAL">General Store</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Buyer Order</label>
              <select value={form.orderId} onChange={(e) => setForm({ ...form, orderId: Number(e.target.value) })} className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-sm">
                <option value={0}>General</option>
                {orders.map((o) => <option key={o.id} value={o.id}>{o.orderNo}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Date</label>
              <input type="date" required value={form.reqDate} onChange={(e) => setForm({ ...form, reqDate: e.target.value })} className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-sm" />
            </div>
            <label className="flex items-center gap-2 text-xs font-medium text-slate-700 pt-5">
              <input type="checkbox" checked={form.isSpecialReq} onChange={(e) => setForm({ ...form, isSpecialReq: e.target.checked })} />
              Special / Excess Req
            </label>
          </div>

          <div className="space-y-2">
            <div className="flex justify-between items-center">
              <span className="text-xs font-semibold text-slate-700">Requested Items</span>
              <button type="button" onClick={() => setForm({ ...form, items: [...form.items, { accessoryId: 0, fabricId: 0, yarnCountId: 0, itemDescription: "", uomId: 0, reqQty: "" }] })} className="text-xs font-medium text-blue-700">+ Add Row</button>
            </div>
            {form.items.map((item, idx) => (
              <div key={idx} className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                {form.reqDomain === "ACCESSORY" ? (
                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 mb-0.5">Accessory</label>
                    <select value={item.accessoryId} onChange={(e) => { const n = [...form.items]; n[idx] = { ...item, accessoryId: Number(e.target.value) }; setForm({ ...form, items: n }); }} className="w-full rounded border border-slate-300 px-2 py-1.5 text-xs">
                      <option value={0}>Select Accessory...</option>
                      {accessories.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
                    </select>
                  </div>
                ) : form.reqDomain === "YARN_FABRIC" ? (
                  <>
                    <div>
                      <label className="block text-[11px] font-medium text-slate-600 mb-0.5">Yarn Count</label>
                      <select value={item.yarnCountId} onChange={(e) => { const n = [...form.items]; n[idx] = { ...item, yarnCountId: Number(e.target.value) }; setForm({ ...form, items: n }); }} className="w-full rounded border border-slate-300 px-2 py-1.5 text-xs">
                        <option value={0}>Select Count...</option>
                        {yarnCounts.map((y) => <option key={y.id} value={y.id}>{y.name}</option>)}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-slate-600 mb-0.5">Fabric</label>
                      <select value={item.fabricId} onChange={(e) => { const n = [...form.items]; n[idx] = { ...item, fabricId: Number(e.target.value) }; setForm({ ...form, items: n }); }} className="w-full rounded border border-slate-300 px-2 py-1.5 text-xs">
                        <option value={0}>Select Fabric...</option>
                        {fabrics.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
                      </select>
                    </div>
                  </>
                ) : null}
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-0.5">Description / Spec</label>
                  <input placeholder="e.g. 30s Combed" value={item.itemDescription} onChange={(e) => { const n = [...form.items]; n[idx] = { ...item, itemDescription: e.target.value }; setForm({ ...form, items: n }); }} className="w-full rounded border border-slate-300 px-2 py-1.5 text-xs" />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-0.5">UOM</label>
                  <select value={item.uomId} onChange={(e) => { const n = [...form.items]; n[idx] = { ...item, uomId: Number(e.target.value) }; setForm({ ...form, items: n }); }} className="w-full rounded border border-slate-300 px-2 py-1.5 text-xs">
                    <option value={0}>Select UOM...</option>
                    {uoms.map((u) => <option key={u.id} value={u.id}>{u.code}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-0.5">Required Qty *</label>
                  <input type="number" step="0.001" required placeholder="e.g. 100.000" value={item.reqQty} onChange={(e) => { const n = [...form.items]; n[idx] = { ...item, reqQty: e.target.value }; setForm({ ...form, items: n }); }} className="w-full rounded border border-slate-300 px-2 py-1.5 text-xs" />
                </div>
              </div>
            ))}
          </div>

          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setCreating(false)} className="rounded-lg border border-slate-300 px-4 py-2 text-sm">Cancel</button>
            <button type="submit" className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white cursor-pointer"><Save className="h-4 w-4" /> Save Requisition</button>
          </div>
        </form>
      )}

      <div className="rounded-xl border border-slate-200 bg-white overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50 text-left text-xs text-slate-500">
              <th className="py-2.5 px-4">Req No</th>
              <th className="py-2.5 px-4">Date</th>
              <th className="py-2.5 px-4">Domain</th>
              <th className="py-2.5 px-4">Order</th>
              <th className="py-2.5 px-4 text-right">Total Qty</th>
              <th className="py-2.5 px-4">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {reqs.map((r) => {
              const total = r.items.reduce((s, i) => s + Number(i.reqQty || 0), 0);
              return (
                <tr key={r.id} className="hover:bg-slate-50">
                  <td className="py-2.5 px-4 font-semibold text-slate-900">{r.reqNo}</td>
                  <td className="py-2.5 px-4 text-slate-600">{formatDate(r.reqDate)}</td>
                  <td className="py-2.5 px-4 text-xs">{r.reqDomain}</td>
                  <td className="py-2.5 px-4 text-xs">{r.orderNo ?? "General"}</td>
                  <td className="py-2.5 px-4 text-right font-semibold">{formatNumber(total, 2)}</td>
                  <td className="py-2.5 px-4"><span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold">{r.status}</span></td>
                </tr>
              );
            })}
            {reqs.length === 0 && (
              <tr><td colSpan={6} className="py-8 text-center text-slate-500">No requisitions created yet.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
