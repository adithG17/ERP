"use client";

import { useEffect, useState } from "react";
import { Plus, Save, X, Printer } from "lucide-react";
import Link from "next/link";
import { formatDate, formatNumber } from "@/lib/utils";

interface Lookup {
  id: number;
  name: string;
  isYarnFabSupplier?: boolean;
  isAccSupplier?: boolean;
  isJobWorker?: boolean;
}

interface GrnRow {
  id: number;
  grnNo: string;
  grnDate: string;
  grnType: string;
  stockDomain: string;
  partyName: string | null;
  poNo: string | null;
  partyDcNo: string | null;
  items: { physicalQty: string }[];
}

export default function GrnsPage() {
  const [grns, setGrns] = useState<GrnRow[]>([]);
  const [parties, setParties] = useState<Lookup[]>([]);
  const [pos, setPos] = useState<{ id: number; poNo: string }[]>([]);
  const [dcs, setDcs] = useState<{ id: number; dcNo: string }[]>([]);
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
    grnDate: new Date().toISOString().slice(0, 10),
    grnType: "PURCHASE_GRN",
    stockDomain: "YARN",
    partyId: 0,
    poId: 0,
    dcId: 0,
    orderId: 0,
    locationId: 0,
    partyDcNo: "",
    vehicleNo: "",
    items: [
      {
        yarnCountId: 0,
        fabricId: 0,
        accessoryId: 0,
        colorId: 0,
        lotNo: "",
        itemDescription: "",
        bagsOrRolls: "",
        docQty: "",
        physicalQty: "",
        rate: "",
      },
    ],
  });

  async function reload() {
    const res = await fetch("/api/v1/procurement/grns");
    if (res.ok) setGrns((await res.json()).grns);
  }

  useEffect(() => {
    Promise.all([
      fetch("/api/v1/procurement/grns").then((r) => (r.ok ? r.json() : null)),
      fetch("/api/v1/masters/bootstrap").then((r) => (r.ok ? r.json() : null)),
      fetch("/api/v1/procurement/pos").then((r) => (r.ok ? r.json() : null)),
      fetch("/api/v1/yarn-fabric/dcs").then((r) => (r.ok ? r.json() : null)),
      fetch("/api/v1/merchandising/orders").then((r) => (r.ok ? r.json() : null)),
    ]).then(([gData, bData, poData, dcData, oData]) => {
      if (gData) setGrns(gData.grns);
      if (bData) {
        setParties(bData.parties.filter((p: Lookup) => p.isYarnFabSupplier || p.isAccSupplier || p.isJobWorker));
        setLocations(bData.locations ?? []);
        setYarnCounts(bData.yarnCounts);
        setFabrics(bData.fabrics);
        setAccessories(bData.accessories);
        setColors(bData.colors);
      }
      if (poData) setPos(poData.pos);
      if (dcData) setDcs(dcData.dcs);
      if (oData) setOrders(oData.orders);
    });
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErr(null);
    setMsg(null);
    const res = await fetch("/api/v1/procurement/grns", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...form,
        poId: form.poId || null,
        dcId: form.dcId || null,
        orderId: form.orderId || null,
        locationId: form.locationId || null,
        items: form.items.map((i) => ({
          ...i,
          bagsOrRolls: Number(i.bagsOrRolls || 0),
          docQty: i.docQty || "0",
          rate: i.rate || "0",
          yarnCountId: i.yarnCountId || null,
          fabricId: i.fabricId || null,
          accessoryId: i.accessoryId || null,
          colorId: i.colorId || null,
        })),
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setErr(data.error ?? "Failed to post GRN");
      return;
    }
    setMsg(`Posted GRN ${data.grn.grnNo} to Stock Ledger.`);
    setCreating(false);
    await reload();
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Goods Receipt Notes (GRN)</h1>
          <p className="text-sm text-slate-500">
            Receive PO purchases or Job-Work returns (Knitting/Dyeing), automatically crediting the append-only Stock Ledger.
          </p>
        </div>
        <button
          onClick={() => setCreating(true)}
          className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-sm font-semibold text-white cursor-pointer"
        >
          <Plus className="h-4 w-4" /> New GRN
        </button>
      </div>

      {msg && <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2 text-sm text-emerald-800">{msg}</div>}
      {err && <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-2 text-sm text-red-700">{err}</div>}

      {creating && (
        <form onSubmit={handleSubmit} className="rounded-xl border border-blue-200 bg-white p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-200 pb-2">
            <h2 className="text-sm font-semibold text-slate-900">Post Goods Receipt Note</h2>
            <button type="button" onClick={() => setCreating(false)}><X className="h-4 w-4" /></button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Receipt Type</label>
              <select value={form.grnType} onChange={(e) => setForm({ ...form, grnType: e.target.value })} className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-sm">
                <option value="PURCHASE_GRN">Purchase GRN</option>
                <option value="JOB_RECEIPT_GRN">Job-Work Receipt GRN</option>
                <option value="GENERAL_RECEIPT">General Receipt</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Stock Store Domain</label>
              <select value={form.stockDomain} onChange={(e) => setForm({ ...form, stockDomain: e.target.value })} className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-sm">
                <option value="YARN">Yarn Store</option>
                <option value="GREY_FABRIC">Grey Fabric Store</option>
                <option value="DYED_FABRIC">Dyed Fabric Store</option>
                <option value="ACCESSORY">Accessory Store</option>
                <option value="GENERAL">General Store</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Party / Supplier *</label>
              <select required value={form.partyId} onChange={(e) => setForm({ ...form, partyId: Number(e.target.value) })} className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-sm">
                <option value={0}>Select Party...</option>
                {parties.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">GRN Date</label>
              <input type="date" required value={form.grnDate} onChange={(e) => setForm({ ...form, grnDate: e.target.value })} className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Linked PO</label>
              <select value={form.poId} onChange={(e) => setForm({ ...form, poId: Number(e.target.value) })} className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-sm">
                <option value={0}>None</option>
                {pos.map((p) => <option key={p.id} value={p.id}>{p.poNo}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Linked Job DC</label>
              <select value={form.dcId} onChange={(e) => setForm({ ...form, dcId: Number(e.target.value) })} className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-sm">
                <option value={0}>None</option>
                {dcs.map((d) => <option key={d.id} value={d.id}>{d.dcNo}</option>)}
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
              <label className="block text-xs font-medium text-slate-600 mb-1">Store Location</label>
              <select value={form.locationId} onChange={(e) => setForm({ ...form, locationId: Number(e.target.value) })} className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-sm">
                <option value={0}>Default</option>
                {locations.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Party DC / Bill Ref</label>
              <input value={form.partyDcNo} onChange={(e) => setForm({ ...form, partyDcNo: e.target.value })} className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-sm" />
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex justify-between items-center">
              <span className="text-xs font-semibold text-slate-700">Received Lines</span>
              <button type="button" onClick={() => setForm({ ...form, items: [...form.items, { yarnCountId: 0, fabricId: 0, accessoryId: 0, colorId: 0, lotNo: "", itemDescription: "", bagsOrRolls: "", docQty: "", physicalQty: "", rate: "" }] })} className="text-xs font-medium text-blue-700">+ Add Line</button>
            </div>
            {form.items.map((item, idx) => (
              <div key={idx} className="grid grid-cols-2 sm:grid-cols-7 gap-2">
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
                    <option value={0}>Grey / None</option>
                    {colors.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-0.5">Lot No</label>
                  <input placeholder="e.g. LOT-12" value={item.lotNo} onChange={(e) => { const n = [...form.items]; n[idx] = { ...item, lotNo: e.target.value }; setForm({ ...form, items: n }); }} className="w-full rounded border border-slate-300 px-2 py-1.5 text-xs" />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-0.5">Bags / Rolls</label>
                  <input type="number" placeholder="e.g. 12" value={item.bagsOrRolls} onChange={(e) => { const n = [...form.items]; n[idx] = { ...item, bagsOrRolls: e.target.value }; setForm({ ...form, items: n }); }} className="w-full rounded border border-slate-300 px-2 py-1.5 text-xs" />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-0.5">Doc Qty (Kg)</label>
                  <input type="number" step="0.001" placeholder="e.g. 300.000" value={item.docQty} onChange={(e) => { const n = [...form.items]; n[idx] = { ...item, docQty: e.target.value }; setForm({ ...form, items: n }); }} className="w-full rounded border border-slate-300 px-2 py-1.5 text-xs" />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-0.5">Physical Qty *</label>
                  <input type="number" step="0.001" required placeholder="e.g. 298.500" value={item.physicalQty} onChange={(e) => { const n = [...form.items]; n[idx] = { ...item, physicalQty: e.target.value }; setForm({ ...form, items: n }); }} className="w-full rounded border border-slate-300 px-2 py-1.5 text-xs" />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-0.5">Rate (₹)</label>
                  <input type="number" step="0.01" placeholder="e.g. 290.00" value={item.rate} onChange={(e) => { const n = [...form.items]; n[idx] = { ...item, rate: e.target.value }; setForm({ ...form, items: n }); }} className="w-full rounded border border-slate-300 px-2 py-1.5 text-xs" />
                </div>
              </div>
            ))}
          </div>

          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setCreating(false)} className="rounded-lg border border-slate-300 px-4 py-2 text-sm">Cancel</button>
            <button type="submit" className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white cursor-pointer"><Save className="h-4 w-4" /> Post GRN</button>
          </div>
        </form>
      )}

      <div className="rounded-xl border border-slate-200 bg-white overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50 text-left text-xs text-slate-500">
              <th className="py-2.5 px-4">GRN No</th>
              <th className="py-2.5 px-4">Date</th>
              <th className="py-2.5 px-4">Type / Domain</th>
              <th className="py-2.5 px-4">Party</th>
              <th className="py-2.5 px-4">Party DC / PO</th>
              <th className="py-2.5 px-4 text-right">Physical Qty</th>
              <th className="py-2.5 px-4">Print</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {grns.map((g) => {
              const total = g.items.reduce((s, i) => s + Number(i.physicalQty || 0), 0);
              return (
                <tr key={g.id} className="hover:bg-slate-50">
                  <td className="py-2.5 px-4 font-semibold text-slate-900">{g.grnNo}</td>
                  <td className="py-2.5 px-4 text-slate-600">{formatDate(g.grnDate)}</td>
                  <td className="py-2.5 px-4 text-xs">{g.grnType} ({g.stockDomain})</td>
                  <td className="py-2.5 px-4">{g.partyName ?? "—"}</td>
                  <td className="py-2.5 px-4 text-xs text-slate-600">{g.partyDcNo ?? "—"} {g.poNo ? `• ${g.poNo}` : ""}</td>
                  <td className="py-2.5 px-4 text-right font-semibold text-emerald-700">+{formatNumber(total, 3)}</td>
                  <td className="py-2.5 px-4">
                    <Link href={`/procurement/grns/${g.id}/print`} className="inline-flex items-center gap-1 rounded border border-slate-300 px-2 py-1 text-xs hover:bg-slate-50">
                      <Printer className="h-3.5 w-3.5" /> A4 GRN
                    </Link>
                  </td>
                </tr>
              );
            })}
            {grns.length === 0 && (
              <tr><td colSpan={7} className="py-8 text-center text-slate-500">No GRNs posted yet.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
