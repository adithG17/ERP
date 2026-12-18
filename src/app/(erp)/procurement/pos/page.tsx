"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Plus, Check, X, Printer, Save } from "lucide-react";
import { formatDate, formatNumber } from "@/lib/utils";

interface Lookup {
  id: number;
  name: string;
  code?: string;
  isYarnFabSupplier?: boolean;
  isAccSupplier?: boolean;
}

interface PoRow {
  id: number;
  poNo: string;
  poDate: string;
  poDomain: string;
  supplierName: string | null;
  orderNo: string | null;
  netAmount: string;
  status: string;
  version: number;
}

export default function PurchaseOrdersPage() {
  const [pos, setPos] = useState<PoRow[]>([]);
  const [domainFilter, setDomainFilter] = useState("");
  const [suppliers, setSuppliers] = useState<Lookup[]>([]);
  const [orders, setOrders] = useState<{ id: number; orderNo: string }[]>([]);
  const [yarnCounts, setYarnCounts] = useState<Lookup[]>([]);
  const [fabrics, setFabrics] = useState<Lookup[]>([]);
  const [accessories, setAccessories] = useState<Lookup[]>([]);
  const [taxTypes, setTaxTypes] = useState<Lookup[]>([]);
  const [uoms, setUoms] = useState<Lookup[]>([]);
  const [creating, setCreating] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const [form, setForm] = useState({
    poDate: new Date().toISOString().slice(0, 10),
    poDomain: "YARN_FABRIC",
    supplierId: 0,
    orderId: 0,
    deliveryDate: "",
    paymentTerms: "30 Days",
    taxTypeId: 0,
    freightAmount: "",
    items: [{ yarnCountId: 0, fabricId: 0, accessoryId: 0, itemDescription: "", uomId: 0, poQty: "", rate: "", perUnit: 1 }],
  });

  async function reload(dom = domainFilter) {
    const q = dom ? `?domain=${dom}` : "";
    const res = await fetch(`/api/v1/procurement/pos${q}`);
    if (res.ok) setPos((await res.json()).pos);
  }

  useEffect(() => {
    Promise.all([
      fetch(`/api/v1/procurement/pos${domainFilter ? `?domain=${domainFilter}` : ""}`).then((r) => (r.ok ? r.json() : null)),
      fetch("/api/v1/masters/bootstrap").then((r) => (r.ok ? r.json() : null)),
      fetch("/api/v1/merchandising/orders").then((r) => (r.ok ? r.json() : null)),
    ]).then(([pData, bData, oData]) => {
      if (pData) setPos(pData.pos);
      if (bData) {
        setSuppliers(bData.parties.filter((p: Lookup) => p.isYarnFabSupplier || p.isAccSupplier));
        setYarnCounts(bData.yarnCounts);
        setFabrics(bData.fabrics);
        setAccessories(bData.accessories);
        setTaxTypes(bData.taxTypes ?? []);
        setUoms(bData.uoms);
      }
      if (oData) setOrders(oData.orders);
    });
  }, [domainFilter]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErr(null);
    setMsg(null);
    const res = await fetch("/api/v1/procurement/pos", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...form,
        orderId: form.orderId || null,
        taxTypeId: form.taxTypeId || null,
        deliveryDate: form.deliveryDate || null,
        freightAmount: form.freightAmount || "0",
        items: form.items.map((i) => ({
          ...i,
          poQty: i.poQty || "0",
          rate: i.rate || "0",
          yarnCountId: i.yarnCountId || null,
          fabricId: i.fabricId || null,
          accessoryId: i.accessoryId || null,
          uomId: i.uomId || null,
        })),
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setErr(data.error ?? "Failed to create PO");
      return;
    }
    setMsg(`Created PO ${data.po.poNo}`);
    setCreating(false);
    await reload();
  }

  async function act(po: PoRow, action: "SUBMIT" | "APPROVE" | "REJECT" | "CLOSE") {
    setErr(null);
    setMsg(null);
    const res = await fetch("/api/v1/procurement/pos", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: po.id, version: po.version, action }),
    });
    const data = await res.json();
    if (!res.ok) {
      setErr(data.error ?? "PO action failed");
      return;
    }
    setMsg(`PO ${data.po.poNo} → ${data.po.status}`);
    await reload();
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Purchase Orders (Yarn, Fabric, Accessories)</h1>
          <p className="text-sm text-slate-500">
            Unified PO entry, GST calculation, management approval workflow, and A4 PDF printing.
          </p>
        </div>
        <button
          onClick={() => setCreating(true)}
          className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-sm font-semibold text-white cursor-pointer"
        >
          <Plus className="h-4 w-4" /> New Purchase Order
        </button>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {[
          { key: "", label: "All POs" },
          { key: "YARN_FABRIC", label: "Yarn & Fabric" },
          { key: "ACCESSORY", label: "Accessories" },
          { key: "GENERAL", label: "General" },
        ].map((t) => (
          <button
            key={t.key}
            onClick={() => setDomainFilter(t.key)}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer ${
              domainFilter === t.key ? "bg-slate-900 text-white" : "bg-white border border-slate-200 text-slate-700"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {msg && <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2 text-sm text-emerald-800">{msg}</div>}
      {err && <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-2 text-sm text-red-700">{err}</div>}

      {creating && (
        <form onSubmit={handleSubmit} className="rounded-xl border border-blue-200 bg-white p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-200 pb-2">
            <h2 className="text-sm font-semibold text-slate-900">New Purchase Order</h2>
            <button type="button" onClick={() => setCreating(false)}><X className="h-4 w-4" /></button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Domain</label>
              <select value={form.poDomain} onChange={(e) => setForm({ ...form, poDomain: e.target.value })} className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-sm">
                <option value="YARN_FABRIC">Yarn / Fabric</option>
                <option value="ACCESSORY">Accessory</option>
                <option value="GENERAL">General</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Supplier *</label>
              <select required value={form.supplierId} onChange={(e) => setForm({ ...form, supplierId: Number(e.target.value) })} className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-sm">
                <option value={0}>Select Supplier...</option>
                {suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Order Ref</label>
              <select value={form.orderId} onChange={(e) => setForm({ ...form, orderId: Number(e.target.value) })} className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-sm">
                <option value={0}>General</option>
                {orders.map((o) => <option key={o.id} value={o.id}>{o.orderNo}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">PO Date</label>
              <input type="date" required value={form.poDate} onChange={(e) => setForm({ ...form, poDate: e.target.value })} className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">GST Slab</label>
              <select value={form.taxTypeId} onChange={(e) => setForm({ ...form, taxTypeId: Number(e.target.value) })} className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-sm">
                <option value={0}>No Tax / 0%</option>
                {taxTypes.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Freight ₹</label>
              <input type="number" step="0.01" placeholder="e.g. 500.00" value={form.freightAmount} onChange={(e) => setForm({ ...form, freightAmount: e.target.value })} className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-sm" />
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex justify-between items-center">
              <span className="text-xs font-semibold text-slate-700">PO Items</span>
              <button type="button" onClick={() => setForm({ ...form, items: [...form.items, { yarnCountId: 0, fabricId: 0, accessoryId: 0, itemDescription: "", uomId: 0, poQty: "", rate: "", perUnit: 1 }] })} className="text-xs font-medium text-blue-700">+ Add Item</button>
            </div>
            {form.items.map((item, idx) => (
              <div key={idx} className="grid grid-cols-2 sm:grid-cols-6 gap-2">
                {form.poDomain === "ACCESSORY" ? (
                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 mb-0.5">Accessory</label>
                    <select value={item.accessoryId} onChange={(e) => { const n = [...form.items]; n[idx] = { ...item, accessoryId: Number(e.target.value) }; setForm({ ...form, items: n }); }} className="w-full rounded border border-slate-300 px-2 py-1.5 text-xs">
                      <option value={0}>Select Accessory...</option>
                      {accessories.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
                    </select>
                  </div>
                ) : form.poDomain === "YARN_FABRIC" ? (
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
                  <label className="block text-[11px] font-medium text-slate-600 mb-0.5">Item Spec</label>
                  <input placeholder="e.g. Spec / Shade" value={item.itemDescription} onChange={(e) => { const n = [...form.items]; n[idx] = { ...item, itemDescription: e.target.value }; setForm({ ...form, items: n }); }} className="w-full rounded border border-slate-300 px-2 py-1.5 text-xs" />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-0.5">UOM</label>
                  <select value={item.uomId} onChange={(e) => { const n = [...form.items]; n[idx] = { ...item, uomId: Number(e.target.value) }; setForm({ ...form, items: n }); }} className="w-full rounded border border-slate-300 px-2 py-1.5 text-xs">
                    <option value={0}>Select UOM...</option>
                    {uoms.map((u) => <option key={u.id} value={u.id}>{u.code}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-0.5">PO Qty *</label>
                  <input type="number" step="0.001" required placeholder="e.g. 500.000" value={item.poQty} onChange={(e) => { const n = [...form.items]; n[idx] = { ...item, poQty: e.target.value }; setForm({ ...form, items: n }); }} className="w-full rounded border border-slate-300 px-2 py-1.5 text-xs" />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-0.5">Rate (₹) *</label>
                  <input type="number" step="0.01" required placeholder="e.g. 295.00" value={item.rate} onChange={(e) => { const n = [...form.items]; n[idx] = { ...item, rate: e.target.value }; setForm({ ...form, items: n }); }} className="w-full rounded border border-slate-300 px-2 py-1.5 text-xs" />
                </div>
              </div>
            ))}
          </div>

          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setCreating(false)} className="rounded-lg border border-slate-300 px-4 py-2 text-sm">Cancel</button>
            <button type="submit" className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white cursor-pointer"><Save className="h-4 w-4" /> Create PO</button>
          </div>
        </form>
      )}

      <div className="rounded-xl border border-slate-200 bg-white overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50 text-left text-xs text-slate-500">
              <th className="py-2.5 px-4">PO No</th>
              <th className="py-2.5 px-4">Date</th>
              <th className="py-2.5 px-4">Supplier</th>
              <th className="py-2.5 px-4">Domain / Order</th>
              <th className="py-2.5 px-4 text-right">Net Amount</th>
              <th className="py-2.5 px-4">Status</th>
              <th className="py-2.5 px-4">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {pos.map((p) => (
              <tr key={p.id} className="hover:bg-slate-50">
                <td className="py-2.5 px-4 font-semibold text-slate-900">{p.poNo}</td>
                <td className="py-2.5 px-4 text-slate-600">{formatDate(p.poDate)}</td>
                <td className="py-2.5 px-4">{p.supplierName ?? "—"}</td>
                <td className="py-2.5 px-4 text-xs text-slate-600">{p.poDomain} {p.orderNo ? `• ${p.orderNo}` : ""}</td>
                <td className="py-2.5 px-4 text-right font-semibold">₹{formatNumber(p.netAmount)}</td>
                <td className="py-2.5 px-4"><span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold">{p.status}</span></td>
                <td className="py-2.5 px-4">
                  <div className="flex items-center gap-1.5">
                    {p.status === "DRAFT" && (
                      <button onClick={() => act(p, "SUBMIT")} className="rounded bg-blue-700 px-2 py-1 text-[11px] font-semibold text-white cursor-pointer">Submit</button>
                    )}
                    {p.status === "SUBMITTED" && (
                      <>
                        <button onClick={() => act(p, "APPROVE")} className="inline-flex items-center gap-0.5 rounded bg-emerald-700 px-2 py-1 text-[11px] font-semibold text-white cursor-pointer"><Check className="h-3 w-3" /> Approve</button>
                        <button onClick={() => act(p, "REJECT")} className="rounded bg-red-600 px-2 py-1 text-[11px] font-semibold text-white cursor-pointer">Reject</button>
                      </>
                    )}
                    <Link href={`/procurement/pos/${p.id}/print`} className="inline-flex items-center gap-1 rounded border border-slate-300 px-2 py-1 text-[11px] hover:bg-slate-50">
                      <Printer className="h-3 w-3" /> A4 PO
                    </Link>
                  </div>
                </td>
              </tr>
            ))}
            {pos.length === 0 && (
              <tr><td colSpan={7} className="py-8 text-center text-slate-500">No purchase orders yet.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
