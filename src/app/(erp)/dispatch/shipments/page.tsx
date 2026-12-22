"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Printer, RotateCcw, Save, Trash2, Truck, X } from "lucide-react";
import { formatDate, formatNumber, sanitizeNumericInput } from "@/lib/utils";
import { filterPartiesByRole, type PartyLookup } from "@/lib/masterFilters";
import { SmartSelect } from "@/components/ui/SmartSelect";
import { useToast } from "@/components/ui/ToastProvider";
import { orderToSmartOption, type OrderOptionItem } from "@/lib/orderOptions";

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

  const [orders, setOrders] = useState<OrderOptionItem[]>([]);
  const [parties, setParties] = useState<PartyLookup[]>([]);
  const [countries, setCountries] = useState<Lookup[]>([]);
  const [ports, setPorts] = useState<Lookup[]>([]);
  const [colorCombos, setColorCombos] = useState<Lookup[]>([]);
  const [sizes, setSizes] = useState<Lookup[]>([]);

  const [creatingDisp, setCreatingDisp] = useState(false);
  const [creatingRet, setCreatingRet] = useState(false);
  const toast = useToast();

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
      toast.error(data.error ?? "Failed to post shipment");
      return;
    }
    toast.success(`Shipment ${data.shipment.dispatchNo} dispatched (Packing WIP deducted)`);
    setCreatingDisp(false);
    await reload();
  }

  async function handleRetSubmit(e: React.FormEvent) {
    e.preventDefault();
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
      toast.error(data.error ?? "Failed to post return");
      return;
    }
    toast.success(`Shipment Return ${data.shipmentReturn.returnNo} recorded (WIP credited)`);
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
              <SmartSelect
                value={dispForm.orderId}
                allowEmpty={false}
                placeholder="Select Order..."
                options={orders.map(orderToSmartOption)}
                onChange={(val) => setDispForm({ ...dispForm, orderId: Number(val) })}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Buyer *</label>
              <SmartSelect
                value={dispForm.buyerId}
                allowEmpty={false}
                placeholder="Select Buyer..."
                options={filterPartiesByRole(parties, "BUYER").map((p) => ({
                  value: p.id,
                  label: p.name,
                }))}
                onChange={(val) => setDispForm({ ...dispForm, buyerId: Number(val) })}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Transporter</label>
              <SmartSelect
                value={dispForm.transporterId}
                emptyOptionLabel="None"
                placeholder="Optional"
                options={filterPartiesByRole(parties, "TRANSPORTER").map((p) => ({
                  value: p.id,
                  label: p.name,
                }))}
                onChange={(val) => setDispForm({ ...dispForm, transporterId: Number(val) || 0 })}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Country</label>
              <SmartSelect
                value={dispForm.countryId}
                emptyOptionLabel="None"
                placeholder="Optional"
                options={countries.map((c) => ({ value: c.id, label: c.name }))}
                onChange={(val) => setDispForm({ ...dispForm, countryId: Number(val) || 0 })}
                quickAdd={{
                  catalogType: "countries",
                  placeholderLabel: "country",
                  onCreated: (c) => {
                    setCountries((prev) => (prev.some((x) => x.id === c.id) ? prev : [...prev, c]));
                    setDispForm((prev) => ({ ...prev, countryId: c.id }));
                  },
                }}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Port</label>
              <SmartSelect
                value={dispForm.portId}
                emptyOptionLabel="None"
                placeholder="Optional"
                options={ports.map((p) => ({ value: p.id, label: p.name }))}
                onChange={(val) => setDispForm({ ...dispForm, portId: Number(val) || 0 })}
                quickAdd={{
                  catalogType: "ports",
                  placeholderLabel: "port",
                  onCreated: (c) => {
                    setPorts((prev) => (prev.some((x) => x.id === c.id) ? prev : [...prev, c]));
                    setDispForm((prev) => ({ ...prev, portId: c.id }));
                  },
                }}
              />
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
              <div key={idx} className="grid grid-cols-2 sm:grid-cols-[1.1fr_0.9fr_0.8fr_0.8fr_auto] gap-2 items-end">
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-0.5">Color Combo</label>
                  <SmartSelect
                    compact
                    value={item.colorComboId}
                    emptyOptionLabel="None"
                    placeholder="Select Combo..."
                    options={colorCombos.map((c) => ({ value: c.id, label: c.name }))}
                    onChange={(val) => {
                      const next = [...dispForm.items];
                      next[idx].colorComboId = Number(val) || 0;
                      setDispForm({ ...dispForm, items: next });
                    }}
                    quickAdd={{
                      catalogType: "color_combos",
                      placeholderLabel: "color combo",
                      onCreated: (c) => {
                        setColorCombos((prev) => (prev.some((x) => x.id === c.id) ? prev : [...prev, c]));
                        const next = [...dispForm.items];
                        next[idx].colorComboId = c.id;
                        setDispForm({ ...dispForm, items: next });
                      },
                    }}
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-0.5">Size</label>
                  <SmartSelect
                    compact
                    value={item.sizeId}
                    emptyOptionLabel="None"
                    placeholder="Select Size..."
                    options={sizes.map((s) => ({ value: s.id, label: s.name }))}
                    onChange={(val) => {
                      const next = [...dispForm.items];
                      next[idx].sizeId = Number(val) || 0;
                      setDispForm({ ...dispForm, items: next });
                    }}
                    quickAdd={{
                      catalogType: "sizes",
                      placeholderLabel: "size",
                      onCreated: (c) => {
                        setSizes((prev) => (prev.some((x) => x.id === c.id) ? prev : [...prev, c]));
                        const next = [...dispForm.items];
                        next[idx].sizeId = c.id;
                        setDispForm({ ...dispForm, items: next });
                      },
                    }}
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-0.5">Cartons</label>
                  <input
                    type="number"
                    min={0}
                    value={item.cartons}
                    onChange={(e) => {
                      const next = [...dispForm.items];
                      next[idx].cartons = sanitizeNumericInput(e.target.value, false);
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
                      next[idx].pcs = sanitizeNumericInput(e.target.value, false);
                      setDispForm({ ...dispForm, items: next });
                    }}
                    placeholder="e.g. 200"
                    className="w-full px-2 py-1.5 border border-slate-300 rounded text-xs"
                    required
                  />
                </div>
                <div className="pb-1">
                  <button
                    type="button"
                    title="Delete Line"
                    onClick={() =>
                      setDispForm({
                        ...dispForm,
                        items: dispForm.items.filter((_, i) => i !== idx),
                      })
                    }
                    className="text-slate-400 hover:text-red-600 cursor-pointer p-1"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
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
              <SmartSelect
                value={retForm.orderId}
                allowEmpty={false}
                placeholder="Select Order..."
                options={orders.map(orderToSmartOption)}
                onChange={(val) => setRetForm({ ...retForm, orderId: Number(val) })}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Original Dispatch</label>
              <SmartSelect
                value={retForm.shipmentId}
                emptyOptionLabel="None"
                placeholder="Optional"
                options={shipments.map((s) => ({ value: s.id, label: s.dispatchNo }))}
                onChange={(val) => setRetForm({ ...retForm, shipmentId: Number(val) || 0 })}
              />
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
