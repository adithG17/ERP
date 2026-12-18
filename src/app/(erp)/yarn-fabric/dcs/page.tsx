"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Plus, Printer, Save, X } from "lucide-react";
import { formatDate, formatNumber } from "@/lib/utils";

interface Lookup {
  id: number;
  name: string;
  isJobWorker?: boolean;
}

interface DcRow {
  id: number;
  dcNo: string;
  dcDate: string;
  processName: string | null;
  partyName: string | null;
  orderNo: string | null;
  stockDomain: string;
  vehicleNo: string | null;
  status: string;
  items: { netWeightKgs: string; bagsOrRolls: number }[];
}

export default function JobWorkDcsPage() {
  const [dcs, setDcs] = useState<DcRow[]>([]);
  const [parties, setParties] = useState<Lookup[]>([]);
  const [processes, setProcesses] = useState<Lookup[]>([]);
  const [orders, setOrders] = useState<{ id: number; orderNo: string }[]>([]);
  const [programs, setPrograms] = useState<{ id: number; programNo: string }[]>([]);
  const [locations, setLocations] = useState<Lookup[]>([]);
  const [yarnCounts, setYarnCounts] = useState<Lookup[]>([]);
  const [fabrics, setFabrics] = useState<Lookup[]>([]);
  const [colors, setColors] = useState<Lookup[]>([]);
  const [dias, setDias] = useState<Lookup[]>([]);
  const [creating, setCreating] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const [form, setForm] = useState({
    dcDate: new Date().toISOString().slice(0, 10),
    processId: 0,
    partyId: 0,
    programId: 0,
    orderId: 0,
    locationId: 0,
    stockDomain: "YARN",
    vehicleNo: "",
    deliveredBy: "",
    headLotNo: "",
    items: [{ yarnCountId: 0, fabricId: 0, colorId: 0, diaId: 0, lotNo: "", bagsOrRolls: "", netWeightKgs: "" }],
  });

  async function reload() {
    const res = await fetch("/api/v1/yarn-fabric/dcs");
    if (res.ok) setDcs((await res.json()).dcs);
  }

  useEffect(() => {
    Promise.all([
      fetch("/api/v1/yarn-fabric/dcs").then((r) => (r.ok ? r.json() : null)),
      fetch("/api/v1/masters/bootstrap").then((r) => (r.ok ? r.json() : null)),
      fetch("/api/v1/merchandising/orders").then((r) => (r.ok ? r.json() : null)),
      fetch("/api/v1/yarn-fabric/programs").then((r) => (r.ok ? r.json() : null)),
    ]).then(([dcData, bData, oData, pData]) => {
      if (dcData) setDcs(dcData.dcs);
      if (bData) {
        setParties(bData.parties.filter((p: Lookup) => p.isJobWorker));
        setProcesses(bData.processes);
        setLocations(bData.locations ?? []);
        setYarnCounts(bData.yarnCounts);
        setFabrics(bData.fabrics);
        setColors(bData.colors);
        setDias(bData.diameters);
      }
      if (oData) setOrders(oData.orders);
      if (pData) setPrograms(pData.programs);
    });
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErr(null);
    setMsg(null);
    const res = await fetch("/api/v1/yarn-fabric/dcs", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...form,
        programId: form.programId || null,
        orderId: form.orderId || null,
        locationId: form.locationId || null,
        items: form.items.map((i) => ({
          ...i,
          bagsOrRolls: Number(i.bagsOrRolls || 0),
          yarnCountId: i.yarnCountId || null,
          fabricId: i.fabricId || null,
          colorId: i.colorId || null,
          diaId: i.diaId || null,
        })),
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setErr(data.error ?? "Failed to issue DC");
      return;
    }
    setMsg(`Issued Job-Work DC ${data.dc.dcNo} (Stock ledger deducted).`);
    setCreating(false);
    await reload();
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Job-Work Delivery Challans (DC)</h1>
          <p className="text-sm text-slate-500">
            Issue Yarn or Grey Fabric for Knitting, Dyeing, Twisting, or Compacting—automatically deducted from the stock ledger.
          </p>
        </div>
        <button
          onClick={() => setCreating(true)}
          className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-sm font-semibold text-white cursor-pointer"
        >
          <Plus className="h-4 w-4" /> Issue Job-Work DC
        </button>
      </div>

      {msg && <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2 text-sm text-emerald-800">{msg}</div>}
      {err && <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-2 text-sm text-red-700">{err}</div>}

      {creating && (
        <form onSubmit={handleSubmit} className="rounded-xl border border-blue-200 bg-white p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-200 pb-2">
            <h2 className="text-sm font-semibold text-slate-900">New Job-Work Delivery Challan</h2>
            <button type="button" onClick={() => setCreating(false)}><X className="h-4 w-4" /></button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Process *</label>
              <select required value={form.processId} onChange={(e) => setForm({ ...form, processId: Number(e.target.value) })} className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-sm">
                <option value={0}>Select Process...</option>
                {processes.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Job Worker *</label>
              <select required value={form.partyId} onChange={(e) => setForm({ ...form, partyId: Number(e.target.value) })} className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-sm">
                <option value={0}>Select Job Worker...</option>
                {parties.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Material Domain</label>
              <select value={form.stockDomain} onChange={(e) => setForm({ ...form, stockDomain: e.target.value })} className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-sm">
                <option value="YARN">Yarn Issue</option>
                <option value="GREY_FABRIC">Grey Fabric Issue</option>
                <option value="DYED_FABRIC">Dyed Fabric Issue</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">DC Date</label>
              <input type="date" required value={form.dcDate} onChange={(e) => setForm({ ...form, dcDate: e.target.value })} className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Linked Program</label>
              <select value={form.programId} onChange={(e) => setForm({ ...form, programId: Number(e.target.value) })} className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-sm">
                <option value={0}>None</option>
                {programs.map((p) => <option key={p.id} value={p.id}>{p.programNo}</option>)}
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
              <label className="block text-xs font-medium text-slate-600 mb-1">From Store</label>
              <select value={form.locationId} onChange={(e) => setForm({ ...form, locationId: Number(e.target.value) })} className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-sm">
                <option value={0}>Default Store</option>
                {locations.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Vehicle No / Lot</label>
              <input value={form.vehicleNo} onChange={(e) => setForm({ ...form, vehicleNo: e.target.value })} placeholder="TN-39-..." className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-sm" />
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex justify-between items-center">
              <span className="text-xs font-semibold text-slate-700">Issued Material Lines</span>
              <button type="button" onClick={() => setForm({ ...form, items: [...form.items, { yarnCountId: 0, fabricId: 0, colorId: 0, diaId: 0, lotNo: "", bagsOrRolls: "", netWeightKgs: "" }] })} className="text-xs font-medium text-blue-700">+ Add Line</button>
            </div>
            {form.items.map((item, idx) => (
              <div key={idx} className="grid grid-cols-2 sm:grid-cols-7 gap-2">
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
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-0.5">Color</label>
                  <select value={item.colorId} onChange={(e) => { const n = [...form.items]; n[idx] = { ...item, colorId: Number(e.target.value) }; setForm({ ...form, items: n }); }} className="w-full rounded border border-slate-300 px-2 py-1.5 text-xs">
                    <option value={0}>Grey / Raw</option>
                    {colors.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-0.5">Dia</label>
                  <select value={item.diaId} onChange={(e) => { const n = [...form.items]; n[idx] = { ...item, diaId: Number(e.target.value) }; setForm({ ...form, items: n }); }} className="w-full rounded border border-slate-300 px-2 py-1.5 text-xs">
                    <option value={0}>Select Dia...</option>
                    {dias.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-0.5">Lot No</label>
                  <input placeholder="e.g. LOT-12" value={item.lotNo} onChange={(e) => { const n = [...form.items]; n[idx] = { ...item, lotNo: e.target.value }; setForm({ ...form, items: n }); }} className="w-full rounded border border-slate-300 px-2 py-1.5 text-xs" />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-0.5">Bags / Rolls</label>
                  <input type="number" placeholder="e.g. 10" value={item.bagsOrRolls} onChange={(e) => { const n = [...form.items]; n[idx] = { ...item, bagsOrRolls: e.target.value }; setForm({ ...form, items: n }); }} className="w-full rounded border border-slate-300 px-2 py-1.5 text-xs" />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-0.5">Net Weight (Kg) *</label>
                  <input type="number" step="0.001" required placeholder="e.g. 250.000" value={item.netWeightKgs} onChange={(e) => { const n = [...form.items]; n[idx] = { ...item, netWeightKgs: e.target.value }; setForm({ ...form, items: n }); }} className="w-full rounded border border-slate-300 px-2 py-1.5 text-xs" />
                </div>
              </div>
            ))}
          </div>

          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setCreating(false)} className="rounded-lg border border-slate-300 px-4 py-2 text-sm">Cancel</button>
            <button type="submit" className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white cursor-pointer"><Save className="h-4 w-4" /> Issue DC</button>
          </div>
        </form>
      )}

      <div className="rounded-xl border border-slate-200 bg-white overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50 text-left text-xs text-slate-500">
              <th className="py-2.5 px-4">DC No</th>
              <th className="py-2.5 px-4">Date</th>
              <th className="py-2.5 px-4">Process / Domain</th>
              <th className="py-2.5 px-4">Job Worker</th>
              <th className="py-2.5 px-4 text-right">Net Kgs</th>
              <th className="py-2.5 px-4">Status</th>
              <th className="py-2.5 px-4">Print</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {dcs.map((d) => {
              const kg = d.items.reduce((s, i) => s + Number(i.netWeightKgs || 0), 0);
              return (
                <tr key={d.id} className="hover:bg-slate-50">
                  <td className="py-2.5 px-4 font-semibold text-slate-900">{d.dcNo}</td>
                  <td className="py-2.5 px-4 text-slate-600">{formatDate(d.dcDate)}</td>
                  <td className="py-2.5 px-4 text-xs">{d.processName ?? "—"} ({d.stockDomain})</td>
                  <td className="py-2.5 px-4">{d.partyName ?? "—"}</td>
                  <td className="py-2.5 px-4 text-right font-semibold">{formatNumber(kg, 3)}</td>
                  <td className="py-2.5 px-4"><span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold">{d.status}</span></td>
                  <td className="py-2.5 px-4">
                    <div className="flex items-center gap-1.5">
                      <Link href={`/yarn-fabric/dcs/${d.id}/print`} className="inline-flex items-center gap-1 rounded border border-slate-300 px-2 py-1 text-xs hover:bg-slate-50">
                        <Printer className="h-3.5 w-3.5" /> A4 DC
                      </Link>
                      <Link href={`/yarn-fabric/dcs/${d.id}/form-jj`} className="rounded border border-slate-300 px-2 py-1 text-xs hover:bg-slate-50">
                        Form JJ
                      </Link>
                    </div>
                  </td>
                </tr>
              );
            })}
            {dcs.length === 0 && (
              <tr><td colSpan={7} className="py-8 text-center text-slate-500">No job-work DCs issued yet.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
