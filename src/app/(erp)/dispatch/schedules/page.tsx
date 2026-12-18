"use client";

import { useEffect, useState } from "react";
import { CalendarCheck, Plus, Save, X } from "lucide-react";
import { formatDate } from "@/lib/utils";

interface Lookup {
  id: number;
  name: string;
}

interface ScheduleRow {
  id: number;
  scheduleNo: string;
  orderNo: string | null;
  styleNo: string | null;
  plannedShipDate: string;
  countryName: string | null;
  portName: string | null;
  mode: string;
  plannedQty: number;
  status: string;
  version: number;
}

export default function ShipmentSchedulesPage() {
  const [schedules, setSchedules] = useState<ScheduleRow[]>([]);
  const [orders, setOrders] = useState<{ id: number; orderNo: string }[]>([]);
  const [countries, setCountries] = useState<Lookup[]>([]);
  const [ports, setPorts] = useState<Lookup[]>([]);

  const [creating, setCreating] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const [form, setForm] = useState({
    orderId: 0,
    plannedShipDate: new Date().toISOString().slice(0, 10),
    countryId: 0,
    portId: 0,
    mode: "SEA",
    plannedQty: "",
    remarks: "",
  });

  async function reload() {
    const res = await fetch("/api/v1/dispatch/schedules");
    if (res.ok) setSchedules((await res.json()).schedules);
  }

  useEffect(() => {
    Promise.all([
      fetch("/api/v1/dispatch/schedules").then((r) => (r.ok ? r.json() : null)),
      fetch("/api/v1/masters/bootstrap").then((r) => (r.ok ? r.json() : null)),
      fetch("/api/v1/merchandising/orders").then((r) => (r.ok ? r.json() : null)),
    ]).then(([sData, bData, oData]) => {
      if (sData) setSchedules(sData.schedules);
      if (bData) {
        setCountries(bData.countries ?? []);
        setPorts(bData.ports ?? []);
      }
      if (oData) setOrders(oData.orders ?? []);
    });
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErr(null);
    setMsg(null);
    const res = await fetch("/api/v1/dispatch/schedules", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...form,
        countryId: form.countryId || null,
        portId: form.portId || null,
        plannedQty: Number(form.plannedQty),
        remarks: form.remarks || null,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setErr(data.error ?? "Failed to create shipment schedule");
      return;
    }
    setMsg(`Shipment Schedule ${data.schedule.scheduleNo} created`);
    setCreating(false);
    await reload();
  }

  async function updateStatus(s: ScheduleRow, status: string) {
    setErr(null);
    setMsg(null);
    const res = await fetch("/api/v1/dispatch/schedules", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: s.id, version: s.version, status }),
    });
    const data = await res.json();
    if (!res.ok) {
      setErr(data.error ?? "Failed to update status");
      return;
    }
    setMsg(`${s.scheduleNo} updated to ${status}`);
    await reload();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Shipment Schedules</h1>
          <p className="text-sm text-slate-500">
            Plan buyer ex-factory dates, destination ports, shipping modes, and readiness status
          </p>
        </div>
        <button
          onClick={() => setCreating(true)}
          className="inline-flex items-center gap-1.5 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-medium"
        >
          <Plus className="w-4 h-4" /> New Schedule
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
            <h2 className="text-base font-semibold flex items-center gap-2">
              <CalendarCheck className="w-4 h-4 text-blue-600" /> Add Shipment Schedule
            </h2>
            <button type="button" onClick={() => setCreating(false)} className="text-slate-400">
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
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
              <label className="block text-xs font-medium text-slate-600 mb-1">Planned Ship Date</label>
              <input
                type="date"
                value={form.plannedShipDate}
                onChange={(e) => setForm({ ...form, plannedShipDate: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Planned Qty (Pcs)</label>
              <input
                type="number"
                min={1}
                placeholder="e.g. 1000"
                value={form.plannedQty}
                onChange={(e) => setForm({ ...form, plannedQty: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Destination Country</label>
              <select
                value={form.countryId}
                onChange={(e) => setForm({ ...form, countryId: Number(e.target.value) })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
              >
                <option value={0}>Optional</option>
                {countries.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Port</label>
              <select
                value={form.portId}
                onChange={(e) => setForm({ ...form, portId: Number(e.target.value) })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
              >
                <option value={0}>Optional</option>
                {ports.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Mode</label>
              <select
                value={form.mode}
                onChange={(e) => setForm({ ...form, mode: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
              >
                <option value="SEA">SEA</option>
                <option value="AIR">AIR</option>
                <option value="ROAD">ROAD</option>
              </select>
            </div>
          </div>
          <button type="submit" className="inline-flex items-center gap-1.5 px-4 py-2 bg-blue-600 text-white rounded-lg text-sm font-medium">
            <Save className="w-4 h-4" /> Save Schedule
          </button>
        </form>
      )}

      <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-slate-600">
            <tr>
              <th className="px-4 py-2.5 text-left">Schedule No</th>
              <th className="px-4 py-2.5 text-left">Order</th>
              <th className="px-4 py-2.5 text-left">Style</th>
              <th className="px-4 py-2.5 text-left">Planned Date</th>
              <th className="px-4 py-2.5 text-left">Country / Port</th>
              <th className="px-4 py-2.5 text-left">Mode</th>
              <th className="px-4 py-2.5 text-right">Planned Qty</th>
              <th className="px-4 py-2.5 text-left">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {schedules.map((s) => (
              <tr key={s.id} className="hover:bg-slate-50">
                <td className="px-4 py-2.5 font-mono font-medium text-blue-700">{s.scheduleNo}</td>
                <td className="px-4 py-2.5 font-mono">{s.orderNo}</td>
                <td className="px-4 py-2.5">{s.styleNo ?? "—"}</td>
                <td className="px-4 py-2.5">{formatDate(s.plannedShipDate)}</td>
                <td className="px-4 py-2.5">{[s.countryName, s.portName].filter(Boolean).join(" / ") || "—"}</td>
                <td className="px-4 py-2.5">{s.mode}</td>
                <td className="px-4 py-2.5 text-right font-semibold">{s.plannedQty}</td>
                <td className="px-4 py-2.5">
                  <select
                    value={s.status}
                    onChange={(e) => updateStatus(s, e.target.value)}
                    className="px-2 py-1 border border-slate-200 rounded text-xs bg-white"
                  >
                    <option value="PLANNED">PLANNED</option>
                    <option value="READY">READY</option>
                    <option value="SHIPPED">SHIPPED</option>
                    <option value="DELAYED">DELAYED</option>
                  </select>
                </td>
              </tr>
            ))}
            {schedules.length === 0 && (
              <tr>
                <td colSpan={8} className="px-4 py-8 text-center text-slate-400">
                  No shipment schedules planned yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
