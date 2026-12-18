"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Plus, Printer, Save, X } from "lucide-react";
import { formatDate, formatNumber } from "@/lib/utils";

interface Lookup {
  id: number;
  name: string;
}

interface IssueRow {
  id: number;
  issueNo: string;
  issueDate: string;
  issueType: string;
  stockDomain: string;
  partyName: string | null;
  orderNo: string | null;
  items: { qty: string }[];
}

export default function StoreIssuesPage() {
  const [issues, setIssues] = useState<IssueRow[]>([]);
  const [parties, setParties] = useState<Lookup[]>([]);
  const [orders, setOrders] = useState<{ id: number; orderNo: string }[]>([]);
  const [locations, setLocations] = useState<Lookup[]>([]);
  const [yarnCounts, setYarnCounts] = useState<Lookup[]>([]);
  const [fabrics, setFabrics] = useState<Lookup[]>([]);
  const [accessories, setAccessories] = useState<Lookup[]>([]);
  const [colors, setColors] = useState<Lookup[]>([]);
  const [creating, setCreating] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const [form, setForm] = useState({
    issueDate: new Date().toISOString().slice(0, 10),
    issueType: "STORE_ISSUE",
    stockDomain: "ACCESSORY",
    partyId: 0,
    orderId: 0,
    locationId: 0,
    remarks: "",
    items: [{ yarnCountId: 0, fabricId: 0, accessoryId: 0, colorId: 0, lotNo: "", itemDescription: "", qty: "" }],
  });

  async function reload() {
    const res = await fetch("/api/v1/procurement/issues");
    if (res.ok) setIssues((await res.json()).issues);
  }

  useEffect(() => {
    Promise.all([
      fetch("/api/v1/procurement/issues").then((r) => (r.ok ? r.json() : null)),
      fetch("/api/v1/masters/bootstrap").then((r) => (r.ok ? r.json() : null)),
      fetch("/api/v1/merchandising/orders").then((r) => (r.ok ? r.json() : null)),
    ]).then(([iData, bData, oData]) => {
      if (iData) setIssues(iData.issues);
      if (bData) {
        setParties(bData.parties);
        setLocations(bData.locations ?? []);
        setYarnCounts(bData.yarnCounts);
        setFabrics(bData.fabrics);
        setAccessories(bData.accessories);
        setColors(bData.colors);
      }
      if (oData) setOrders(oData.orders);
    });
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErr(null);
    setMsg(null);
    const res = await fetch("/api/v1/procurement/issues", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...form,
        partyId: form.partyId || null,
        orderId: form.orderId || null,
        locationId: form.locationId || null,
        items: form.items.map((i) => ({
          ...i,
          yarnCountId: i.yarnCountId || null,
          fabricId: i.fabricId || null,
          accessoryId: i.accessoryId || null,
          colorId: i.colorId || null,
        })),
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setErr(data.error ?? "Failed to post entry");
      return;
    }
    setMsg(`Posted ${data.issue.issueType} (${data.issue.issueNo}) to Stock Ledger.`);
    setCreating(false);
    await reload();
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Store Issues, Returns &amp; Opening Stock</h1>
          <p className="text-sm text-slate-500">
            Issue Accessories/Fabric/Consumables to production, record Purchase Returns, or enter Opening Stock.
          </p>
        </div>
        <button
          onClick={() => setCreating(true)}
          className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-sm font-semibold text-white cursor-pointer"
        >
          <Plus className="h-4 w-4" /> New Issue / Opening
        </button>
      </div>

      {msg && <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2 text-sm text-emerald-800">{msg}</div>}
      {err && <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-2 text-sm text-red-700">{err}</div>}

      {creating && (
        <form onSubmit={handleSubmit} className="rounded-xl border border-blue-200 bg-white p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-200 pb-2">
            <h2 className="text-sm font-semibold text-slate-900">Store Issue / Return / Opening Entry</h2>
            <button type="button" onClick={() => setCreating(false)}><X className="h-4 w-4" /></button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-5 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Transaction Type</label>
              <select value={form.issueType} onChange={(e) => setForm({ ...form, issueType: e.target.value })} className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-sm">
                <option value="STORE_ISSUE">Store Issue (Out)</option>
                <option value="PURCHASE_RETURN">Purchase Return (Out)</option>
                <option value="JOB_RETURN">Job Return (Out)</option>
                <option value="OPENING">Opening Stock (In +)</option>
                <option value="ADJUSTMENT">Stock Adjustment (+/-)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Store Domain</label>
              <select value={form.stockDomain} onChange={(e) => setForm({ ...form, stockDomain: e.target.value })} className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-sm">
                <option value="ACCESSORY">Accessory Store</option>
                <option value="YARN">Yarn Store</option>
                <option value="GREY_FABRIC">Grey Fabric Store</option>
                <option value="DYED_FABRIC">Dyed Fabric Store</option>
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
              <label className="block text-xs font-medium text-slate-600 mb-1">Party (if Return/Job)</label>
              <select value={form.partyId} onChange={(e) => setForm({ ...form, partyId: Number(e.target.value) })} className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-sm">
                <option value={0}>Internal / None</option>
                {parties.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Store Location</label>
              <select value={form.locationId} onChange={(e) => setForm({ ...form, locationId: Number(e.target.value) })} className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-sm">
                <option value={0}>Default Store</option>
                {locations.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Date</label>
              <input type="date" required value={form.issueDate} onChange={(e) => setForm({ ...form, issueDate: e.target.value })} className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-sm" />
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex justify-between items-center">
              <span className="text-xs font-semibold text-slate-700">Line Items</span>
              <button type="button" onClick={() => setForm({ ...form, items: [...form.items, { yarnCountId: 0, fabricId: 0, accessoryId: 0, colorId: 0, lotNo: "", itemDescription: "", qty: "" }] })} className="text-xs font-medium text-blue-700">+ Add Line</button>
            </div>
            {form.items.map((item, idx) => (
              <div key={idx} className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                {form.stockDomain === "ACCESSORY" ? (
                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 mb-0.5">Accessory</label>
                    <select value={item.accessoryId} onChange={(e) => { const n = [...form.items]; n[idx] = { ...item, accessoryId: Number(e.target.value) }; setForm({ ...form, items: n }); }} className="w-full rounded border border-slate-300 px-2 py-1.5 text-xs">
                      <option value={0}>Select Accessory...</option>
                      {accessories.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
                    </select>
                  </div>
                ) : form.stockDomain === "YARN" ? (
                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 mb-0.5">Yarn Count</label>
                    <select value={item.yarnCountId} onChange={(e) => { const n = [...form.items]; n[idx] = { ...item, yarnCountId: Number(e.target.value) }; setForm({ ...form, items: n }); }} className="w-full rounded border border-slate-300 px-2 py-1.5 text-xs">
                      <option value={0}>Select Count...</option>
                      {yarnCounts.map((y) => <option key={y.id} value={y.id}>{y.name}</option>)}
                    </select>
                  </div>
                ) : (
                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 mb-0.5">Fabric</label>
                    <select value={item.fabricId} onChange={(e) => { const n = [...form.items]; n[idx] = { ...item, fabricId: Number(e.target.value) }; setForm({ ...form, items: n }); }} className="w-full rounded border border-slate-300 px-2 py-1.5 text-xs">
                      <option value={0}>Select Fabric...</option>
                      {fabrics.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
                    </select>
                  </div>
                )}
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-0.5">Color</label>
                  <select value={item.colorId} onChange={(e) => { const n = [...form.items]; n[idx] = { ...item, colorId: Number(e.target.value) }; setForm({ ...form, items: n }); }} className="w-full rounded border border-slate-300 px-2 py-1.5 text-xs">
                    <option value={0}>Select Color...</option>
                    {colors.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-0.5">Lot No</label>
                  <input placeholder="e.g. LOT-12" value={item.lotNo} onChange={(e) => { const n = [...form.items]; n[idx] = { ...item, lotNo: e.target.value }; setForm({ ...form, items: n }); }} className="w-full rounded border border-slate-300 px-2 py-1.5 text-xs" />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-0.5">Description</label>
                  <input placeholder="e.g. Poly Thread" value={item.itemDescription} onChange={(e) => { const n = [...form.items]; n[idx] = { ...item, itemDescription: e.target.value }; setForm({ ...form, items: n }); }} className="w-full rounded border border-slate-300 px-2 py-1.5 text-xs" />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-0.5">Issue / Return Qty *</label>
                  <input type="number" step="0.001" required placeholder="e.g. 50.000" value={item.qty} onChange={(e) => { const n = [...form.items]; n[idx] = { ...item, qty: e.target.value }; setForm({ ...form, items: n }); }} className="w-full rounded border border-slate-300 px-2 py-1.5 text-xs" />
                </div>
              </div>
            ))}
          </div>

          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setCreating(false)} className="rounded-lg border border-slate-300 px-4 py-2 text-sm">Cancel</button>
            <button type="submit" className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white cursor-pointer"><Save className="h-4 w-4" /> Post Entry</button>
          </div>
        </form>
      )}

      <div className="rounded-xl border border-slate-200 bg-white overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50 text-left text-xs text-slate-500">
              <th className="py-2.5 px-4">Doc No</th>
              <th className="py-2.5 px-4">Date</th>
              <th className="py-2.5 px-4">Type / Domain</th>
              <th className="py-2.5 px-4">Party / Order</th>
              <th className="py-2.5 px-4 text-right">Qty</th>
              <th className="py-2.5 px-4 text-right">Print</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {issues.map((r) => {
              const total = r.items.reduce((s, i) => s + Number(i.qty || 0), 0);
              return (
                <tr key={r.id} className="hover:bg-slate-50">
                  <td className="py-2.5 px-4 font-semibold text-slate-900">{r.issueNo}</td>
                  <td className="py-2.5 px-4 text-slate-600">{formatDate(r.issueDate)}</td>
                  <td className="py-2.5 px-4 text-xs">{r.issueType} ({r.stockDomain})</td>
                  <td className="py-2.5 px-4 text-xs text-slate-600">{r.partyName ?? "Internal"} {r.orderNo ? `• ${r.orderNo}` : ""}</td>
                  <td className="py-2.5 px-4 text-right font-semibold">{formatNumber(total, 3)}</td>
                  <td className="py-2.5 px-4 text-right">
                    <Link
                      href={`/procurement/issues/${r.id}/print`}
                      className="inline-flex items-center gap-1 text-xs text-blue-700 hover:underline"
                    >
                      <Printer className="w-3.5 h-3.5" /> A4 DC
                    </Link>
                  </td>
                </tr>
              );
            })}
            {issues.length === 0 && (
              <tr><td colSpan={6} className="py-8 text-center text-slate-500">No store issues or returns posted yet.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
