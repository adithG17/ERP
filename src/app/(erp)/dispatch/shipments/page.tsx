"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Printer, RotateCcw, Save, Truck, X } from "lucide-react";
import { formatDate, formatNumber } from "@/lib/utils";

interface Lookup {
  id: number;
  name: string;
}

interface ShipmentRow {
  id: number;
  dispatchNo: string;
  dispatchDate: string;
  orderNo: string | null;
  buyerName: string | null;
  portName: string | null;
  vehicleNo: string | null;
  containerNo: string | null;
  totalCartons: number;
  totalPcs: number;
  grossWeightKgs: string;
  status: string;
}

interface ReturnRow {
  id: number;
  returnNo: string;
  returnDate: string;
  orderNo: string | null;
  dispatchNo: string | null;
  partyDcNo: string | null;
  reason: string | null;
  items: { pcs: number }[];
}

export default function ShipmentsPage() {
  const [tab, setTab] = useState<"DISPATCH" | "RETURN">("DISPATCH");
  const [shipments, setShipments] = useState<ShipmentRow[]>([]);
  const [returns, setReturns] = useState<ReturnRow[]>([]);

  const [orders, setOrders] = useState<{ id: number; orderNo: string }[]>([]);
  const [parties, setParties] = useState<Lookup[]>([]);
  const [countries, setCountries] = useState<Lookup[]>([]);
  const [ports, setPorts] = useState<Lookup[]>([]);
  const [colorCombos, setColorCombos] = useState<Lookup[]>([]);
  const [sizes, setSizes] = useState<Lookup[]>([]);

  const [creatingDisp, setCreatingDisp] = useState(false);
  const [creatingRet, setCreatingRet] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const [dispForm, setDispForm] = useState({
    dispatchDate: new Date().toISOString().slice(0, 10),
    orderId: 0,
    buyerId: 0,
    transporterId: 0,
    countryId: 0,
    portId: 0,
    vehicleNo: "",
    lrNo: "",
    containerNo: "",
    grossWeightKgs: "",
    netWeightKgs: "",
    remarks: "",
    items: [{ colorComboId: 0, sizeId: 0, cartons: "", pcs: "" }],
  });

  const [retForm, setRetForm] = useState({
    returnDate: new Date().toISOString().slice(0, 10),
    shipmentId: 0,
    orderId: 0,
    transporterId: 0,
    partyDcNo: "",
    reason: "",
    items: [{ colorComboId: 0, sizeId: 0, pcs: "" }],
  });

  async function reload() {
    const res = await fetch("/api/v1/dispatch/shipments");
    if (res.ok) {
      const data = await res.json();
      setShipments(data.shipments);
      setReturns(data.returns);
    }
  }

  useEffect(() => {
    Promise.all([
      fetch("/api/v1/dispatch/shipments").then((r) => (r.ok ? r.json() : null)),
      fetch("/api/v1/masters/bootstrap").then((r) => (r.ok ? r.json() : null)),
      fetch("/api/v1/merchandising/orders").then((r) => (r.ok ? r.json() : null)),
    ]).then(([sData, bData, oData]) => {
      if (sData) {
        setShipments(sData.shipments);
        setReturns(sData.returns);
      }
      if (bData) {
        setParties(bData.parties ?? []);
        setCountries(bData.countries ?? []);
        setPorts(bData.ports ?? []);
        setColorCombos(bData.colorCombos ?? []);
        setSizes(bData.sizes ?? []);
      }
      if (oData) setOrders(oData.orders ?? []);
    });
  }, []);

  async function handleDispSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErr(null);
    setMsg(null);
    const res = await fetch("/api/v1/dispatch/shipments", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        kind: "DISPATCH",
        ...dispForm,
        grossWeightKgs: dispForm.grossWeightKgs || "0",
        netWeightKgs: dispForm.netWeightKgs || "0",
        transporterId: dispForm.transporterId || null,
        countryId: dispForm.countryId || null,
        portId: dispForm.portId || null,
        vehicleNo: dispForm.vehicleNo || null,
        lrNo: dispForm.lrNo || null,
        containerNo: dispForm.containerNo || null,
        remarks: dispForm.remarks || null,
        items: dispForm.items.map((i) => ({
          colorComboId: i.colorComboId || null,
          sizeId: i.sizeId || null,
          cartons: Number(i.cartons || 0),
          pcs: Number(i.pcs),
        })),
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setErr(data.error ?? "Failed to post shipment");
      return;
    }
    setMsg(`Shipment ${data.shipment.dispatchNo} dispatched (Packing WIP deducted)`);
    setCreatingDisp(false);
    await reload();
  }

  async function handleRetSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErr(null);
    setMsg(null);
    const res = await fetch("/api/v1/dispatch/shipments", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        kind: "RETURN",
        ...retForm,
        shipmentId: retForm.shipmentId || null,
        transporterId: retForm.transporterId || null,
        partyDcNo: retForm.partyDcNo || null,
        reason: retForm.reason || null,
        items: retForm.items.map((i) => ({
          colorComboId: i.colorComboId || null,
          sizeId: i.sizeId || null,
          pcs: Number(i.pcs),
        })),
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setErr(data.error ?? "Failed to post return");
      return;
    }
    setMsg(`Shipment Return ${data.shipmentReturn.returnNo} recorded (WIP credited)`);
    setCreatingRet(false);
    await reload();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Carton Dispatches & Returns</h1>
          <p className="text-sm text-slate-500">
            Generate Shipment Delivery Challans, track cartons/weights, and record buyer returns
          </p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => {
              setTab("DISPATCH");
              setCreatingDisp(true);
              setCreatingRet(false);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-medium"
          >
            <Truck className="w-4 h-4" /> New Dispatch
          </button>
          <button
            onClick={() => {
              setTab("RETURN");
              setCreatingRet(true);
              setCreatingDisp(false);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2 bg-slate-800 hover:bg-slate-900 text-white rounded-lg text-sm font-medium"
          >
            <RotateCcw className="w-4 h-4" /> Record Return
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

      {creatingDisp && (
        <form onSubmit={handleDispSubmit} className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold">New Shipment Dispatch</h2>
            <button type="button" onClick={() => setCreatingDisp(false)} className="text-slate-400">
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Dispatch Date</label>
              <input
                type="date"
                value={dispForm.dispatchDate}
                onChange={(e) => setDispForm({ ...dispForm, dispatchDate: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Order *</label>
              <select
                value={dispForm.orderId}
                onChange={(e) => setDispForm({ ...dispForm, orderId: Number(e.target.value) })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                required
              >
                <option value={0}>Select Order...</option>
                {orders.map((o) => <option key={o.id} value={o.id}>{o.orderNo}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Buyer *</label>
              <select
                value={dispForm.buyerId}
                onChange={(e) => setDispForm({ ...dispForm, buyerId: Number(e.target.value) })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                required
              >
                <option value={0}>Select Buyer...</option>
                {parties.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Transporter</label>
              <select
                value={dispForm.transporterId}
                onChange={(e) => setDispForm({ ...dispForm, transporterId: Number(e.target.value) })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
              >
                <option value={0}>Optional</option>
                {parties.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Country</label>
              <select
                value={dispForm.countryId}
                onChange={(e) => setDispForm({ ...dispForm, countryId: Number(e.target.value) })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
              >
                <option value={0}>Optional</option>
                {countries.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Port</label>
              <select
                value={dispForm.portId}
                onChange={(e) => setDispForm({ ...dispForm, portId: Number(e.target.value) })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
              >
                <option value={0}>Optional</option>
                {ports.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Container / LR No</label>
              <input
                value={dispForm.containerNo}
                onChange={(e) => setDispForm({ ...dispForm, containerNo: e.target.value })}
                placeholder="CNTR / LR"
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Vehicle No</label>
              <input
                value={dispForm.vehicleNo}
                onChange={(e) => setDispForm({ ...dispForm, vehicleNo: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Gross Weight (Kg)</label>
              <input
                type="number"
                step="0.001"
                placeholder="e.g. 150.500"
                value={dispForm.grossWeightKgs}
                onChange={(e) => setDispForm({ ...dispForm, grossWeightKgs: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Net Weight (Kg)</label>
              <input
                type="number"
                step="0.001"
                placeholder="e.g. 138.000"
                value={dispForm.netWeightKgs}
                onChange={(e) => setDispForm({ ...dispForm, netWeightKgs: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
              />
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex justify-between items-center">
              <span className="text-xs font-semibold text-slate-600">Carton Packing Lines</span>
              <button
                type="button"
                onClick={() =>
                  setDispForm({
                    ...dispForm,
                    items: [...dispForm.items, { colorComboId: 0, sizeId: 0, cartons: "", pcs: "" }],
                  })
                }
                className="text-xs text-blue-600 hover:underline"
              >
                + Add Line
              </button>
            </div>
            {dispForm.items.map((item, idx) => (
              <div key={idx} className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-0.5">Color Combo</label>
                  <select
                    value={item.colorComboId}
                    onChange={(e) => {
                      const next = [...dispForm.items];
                      next[idx].colorComboId = Number(e.target.value);
                      setDispForm({ ...dispForm, items: next });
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
                      const next = [...dispForm.items];
                      next[idx].sizeId = Number(e.target.value);
                      setDispForm({ ...dispForm, items: next });
                    }}
                    className="w-full px-2 py-1.5 border border-slate-300 rounded text-xs"
                  >
                    <option value={0}>Select Size...</option>
                    {sizes.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-0.5">Cartons</label>
                  <input
                    type="number"
                    min={0}
                    value={item.cartons}
                    onChange={(e) => {
                      const next = [...dispForm.items];
                      next[idx].cartons = e.target.value;
                      setDispForm({ ...dispForm, items: next });
                    }}
                    placeholder="e.g. 10"
                    className="w-full px-2 py-1.5 border border-slate-300 rounded text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-0.5">Total Pcs *</label>
                  <input
                    type="number"
                    min={1}
                    value={item.pcs}
                    onChange={(e) => {
                      const next = [...dispForm.items];
                      next[idx].pcs = e.target.value;
                      setDispForm({ ...dispForm, items: next });
                    }}
                    placeholder="e.g. 200"
                    className="w-full px-2 py-1.5 border border-slate-300 rounded text-xs"
                    required
                  />
                </div>
              </div>
            ))}
          </div>

          <button type="submit" className="inline-flex items-center gap-1.5 px-4 py-2 bg-blue-600 text-white rounded-lg text-sm font-medium">
            <Save className="w-4 h-4" /> Dispatch Shipment
          </button>
        </form>
      )}

      {creatingRet && (
        <form onSubmit={handleRetSubmit} className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold">Record Shipment Return</h2>
            <button type="button" onClick={() => setCreatingRet(false)} className="text-slate-400">
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Return Date</label>
              <input
                type="date"
                value={retForm.returnDate}
                onChange={(e) => setRetForm({ ...retForm, returnDate: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Order *</label>
              <select
                value={retForm.orderId}
                onChange={(e) => setRetForm({ ...retForm, orderId: Number(e.target.value) })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                required
              >
                <option value={0}>Select Order...</option>
                {orders.map((o) => <option key={o.id} value={o.id}>{o.orderNo}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Original Dispatch</label>
              <select
                value={retForm.shipmentId}
                onChange={(e) => setRetForm({ ...retForm, shipmentId: Number(e.target.value) })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
              >
                <option value={0}>Optional</option>
                {shipments.map((s) => <option key={s.id} value={s.id}>{s.dispatchNo}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Party DC No</label>
              <input
                value={retForm.partyDcNo}
                onChange={(e) => setRetForm({ ...retForm, partyDcNo: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-600 mb-1">Reason</label>
              <input
                value={retForm.reason}
                onChange={(e) => setRetForm({ ...retForm, reason: e.target.value })}
                placeholder="e.g. Excess / Re-packing"
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Returned Pcs *</label>
              <input
                type="number"
                min={1}
                placeholder="e.g. 20"
                value={retForm.items[0].pcs}
                onChange={(e) =>
                  setRetForm({
                    ...retForm,
                    items: [{ ...retForm.items[0], pcs: e.target.value }],
                  })
                }
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                required
              />
            </div>
          </div>
          <button type="submit" className="inline-flex items-center gap-1.5 px-4 py-2 bg-slate-800 text-white rounded-lg text-sm font-medium">
            <Save className="w-4 h-4" /> Save Return
          </button>
        </form>
      )}

      <div className="flex gap-2 border-b border-slate-200">
        <button
          onClick={() => setTab("DISPATCH")}
          className={`px-4 py-2 text-sm font-medium border-b-2 ${
            tab === "DISPATCH" ? "border-blue-600 text-blue-700" : "border-transparent text-slate-500"
          }`}
        >
          Shipment Dispatches ({shipments.length})
        </button>
        <button
          onClick={() => setTab("RETURN")}
          className={`px-4 py-2 text-sm font-medium border-b-2 ${
            tab === "RETURN" ? "border-blue-600 text-blue-700" : "border-transparent text-slate-500"
          }`}
        >
          Shipment Returns ({returns.length})
        </button>
      </div>

      {tab === "DISPATCH" ? (
        <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-slate-600">
              <tr>
                <th className="px-4 py-2.5 text-left">Dispatch No</th>
                <th className="px-4 py-2.5 text-left">Date</th>
                <th className="px-4 py-2.5 text-left">Order</th>
                <th className="px-4 py-2.5 text-left">Buyer</th>
                <th className="px-4 py-2.5 text-left">Port</th>
                <th className="px-4 py-2.5 text-right">Cartons</th>
                <th className="px-4 py-2.5 text-right">Total Pcs</th>
                <th className="px-4 py-2.5 text-right">Gross Kg</th>
                <th className="px-4 py-2.5 text-right">Print</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {shipments.map((s) => (
                <tr key={s.id} className="hover:bg-slate-50">
                  <td className="px-4 py-2.5 font-mono font-medium text-blue-700">{s.dispatchNo}</td>
                  <td className="px-4 py-2.5">{formatDate(s.dispatchDate)}</td>
                  <td className="px-4 py-2.5 font-mono">{s.orderNo}</td>
                  <td className="px-4 py-2.5">{s.buyerName}</td>
                  <td className="px-4 py-2.5">{s.portName ?? "—"}</td>
                  <td className="px-4 py-2.5 text-right">{s.totalCartons}</td>
                  <td className="px-4 py-2.5 text-right font-semibold">{s.totalPcs}</td>
                  <td className="px-4 py-2.5 text-right">{formatNumber(s.grossWeightKgs, 2)}</td>
                  <td className="px-4 py-2.5 text-right">
                    <Link
                      href={`/dispatch/shipments/${s.id}/print`}
                      className="inline-flex items-center gap-1 text-xs text-slate-700 hover:text-blue-700"
                    >
                      <Printer className="w-3.5 h-3.5" /> A4 DC
                    </Link>
                  </td>
                </tr>
              ))}
              {shipments.length === 0 && (
                <tr>
                  <td colSpan={9} className="px-4 py-8 text-center text-slate-400">
                    No shipments dispatched yet.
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
                <th className="px-4 py-2.5 text-left">Return No</th>
                <th className="px-4 py-2.5 text-left">Date</th>
                <th className="px-4 py-2.5 text-left">Order</th>
                <th className="px-4 py-2.5 text-left">Dispatch Ref</th>
                <th className="px-4 py-2.5 text-left">Party DC</th>
                <th className="px-4 py-2.5 text-left">Reason</th>
                <th className="px-4 py-2.5 text-right">Returned Pcs</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {returns.map((r) => {
                const pcs = r.items.reduce((s, i) => s + i.pcs, 0);
                return (
                  <tr key={r.id} className="hover:bg-slate-50">
                    <td className="px-4 py-2.5 font-mono font-medium text-blue-700">{r.returnNo}</td>
                    <td className="px-4 py-2.5">{formatDate(r.returnDate)}</td>
                    <td className="px-4 py-2.5 font-mono">{r.orderNo}</td>
                    <td className="px-4 py-2.5 font-mono">{r.dispatchNo ?? "—"}</td>
                    <td className="px-4 py-2.5">{r.partyDcNo ?? "—"}</td>
                    <td className="px-4 py-2.5">{r.reason ?? "—"}</td>
                    <td className="px-4 py-2.5 text-right font-semibold">{pcs}</td>
                  </tr>
                );
              })}
              {returns.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-slate-400">
                    No shipment returns recorded yet.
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
