"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Plus, Printer, Save, Search, Truck, X } from "lucide-react";
import { formatDate } from "@/lib/utils";

type DcCategory =
  | "YARN_FABRIC"
  | "ACCESSORY_STORES"
  | "GARMENT_PIECES"
  | "SHIPMENT";

interface Lookup {
  id: number;
  name: string;
}

interface UnifiedDcRow {
  key: string;
  category: DcCategory;
  id: number;
  docNo: string;
  docDate: string;
  subType: string;
  partyOrLine: string;
  orderNo: string;
  qtyDisplay: string;
  status: string;
  printHref: string;
  secondaryPrintHref: string | null;
  secondaryLabel: string | null;
}

interface ProgramOption {
  id: number;
  programNo: string;
  status: string;
}

interface ScheduleOption {
  id: number;
  scheduleNo: string;
  orderNo: string | null;
  status: string;
}

export default function UnifiedDeliveryChallansPage() {
  const [dcs, setDcs] = useState<UnifiedDcRow[]>([]);
  const [tab, setTab] = useState<"ALL" | DcCategory>("ALL");
  const [search, setSearch] = useState("");
  const [creating, setCreating] = useState<DcCategory | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  // Shared master lookups
  const [parties, setParties] = useState<Lookup[]>([]);
  const [processes, setProcesses] = useState<Lookup[]>([]);
  const [locations, setLocations] = useState<Lookup[]>([]);
  const [orders, setOrders] = useState<{ id: number; orderNo: string }[]>([]);
  const [programs, setPrograms] = useState<ProgramOption[]>([]);
  const [schedules, setSchedules] = useState<ScheduleOption[]>([]);
  const [yarnCounts, setYarnCounts] = useState<Lookup[]>([]);
  const [fabrics, setFabrics] = useState<Lookup[]>([]);
  const [accessories, setAccessories] = useState<Lookup[]>([]);
  const [colors, setColors] = useState<Lookup[]>([]);
  const [dias, setDias] = useState<Lookup[]>([]);
  const [colorCombos, setColorCombos] = useState<Lookup[]>([]);
  const [sizes, setSizes] = useState<Lookup[]>([]);
  const [lines, setLines] = useState<Lookup[]>([]);
  const [shifts, setShifts] = useState<Lookup[]>([]);
  const [countries, setCountries] = useState<Lookup[]>([]);
  const [ports, setPorts] = useState<Lookup[]>([]);

  // 1. Yarn/Fabric Job-Work DC state
  const [yfForm, setYfForm] = useState({
    dcDate: new Date().toISOString().slice(0, 10),
    processId: 0,
    partyId: 0,
    programId: 0,
    orderId: 0,
    locationId: 0,
    stockDomain: "YARN",
    vehicleNo: "",
    headLotNo: "",
    items: [
      {
        yarnCountId: 0,
        fabricId: 0,
        colorId: 0,
        diaId: 0,
        lotNo: "",
        bagsOrRolls: "",
        netWeightKgs: "",
      },
    ],
  });

  // 2. Accessories / Stores Issue / Return DC state
  const [storeForm, setStoreForm] = useState({
    issueDate: new Date().toISOString().slice(0, 10),
    issueType: "STORE_ISSUE",
    stockDomain: "ACCESSORY",
    partyId: 0,
    orderId: 0,
    locationId: 0,
    vehicleNo: "",
    remarks: "",
    items: [
      {
        accessoryId: 0,
        yarnCountId: 0,
        fabricId: 0,
        colorId: 0,
        lotNo: "",
        itemDescription: "",
        qty: "",
      },
    ],
  });

  // 3. Garment Pieces / Cut Panels DC state
  const [pcsForm, setPcsForm] = useState({
    docDate: new Date().toISOString().slice(0, 10),
    movementType: "PIECE_DELIVERY",
    isInside: true,
    partyId: 0,
    productionLineId: 0,
    shiftId: 0,
    orderId: 0,
    fromProcessId: 0,
    toProcessId: 0,
    bundles: "",
    weightKgs: "",
    bundleCode: "",
    vehicleNo: "",
    items: [{ colorComboId: 0, sizeId: 0, goodQty: "", mistakeQty: "", ratePerPc: "" }],
  });

  // 4. Buyer Shipment Dispatch DC state
  const [shipForm, setShipForm] = useState({
    dispatchDate: new Date().toISOString().slice(0, 10),
    scheduleId: 0,
    orderId: 0,
    buyerId: 0,
    transporterId: 0,
    countryId: 0,
    portId: 0,
    vehicleNo: "",
    containerNo: "",
    grossWeightKgs: "",
    netWeightKgs: "",
    items: [{ colorComboId: 0, sizeId: 0, cartons: "", pcs: "" }],
  });

  async function reloadDcs() {
    const res = await fetch("/api/v1/dcs");
    if (res.ok) setDcs((await res.json()).dcs);
  }

  useEffect(() => {
    Promise.all([
      fetch("/api/v1/dcs").then((r) => (r.ok ? r.json() : null)),
      fetch("/api/v1/masters/bootstrap").then((r) => (r.ok ? r.json() : null)),
      fetch("/api/v1/merchandising/orders").then((r) => (r.ok ? r.json() : null)),
      fetch("/api/v1/yarn-fabric/programs").then((r) => (r.ok ? r.json() : null)),
      fetch("/api/v1/dispatch/schedules").then((r) => (r.ok ? r.json() : null)),
    ]).then(([dcData, bData, oData, pData, sData]) => {
      if (dcData) setDcs(dcData.dcs ?? []);
      if (bData) {
        setParties(bData.parties ?? []);
        setProcesses(bData.processes ?? []);
        setLocations(bData.locations ?? []);
        setYarnCounts(bData.yarnCounts ?? []);
        setFabrics(bData.fabrics ?? []);
        setAccessories(bData.accessories ?? []);
        setColors(bData.colors ?? []);
        setDias(bData.diameters ?? []);
        setColorCombos(bData.colorCombos ?? []);
        setSizes(bData.sizes ?? []);
        setLines(bData.productionLines ?? []);
        setShifts(bData.shifts ?? []);
        setCountries(bData.countries ?? []);
        setPorts(bData.ports ?? []);
      }
      if (oData) setOrders(oData.orders ?? []);
      if (pData) setPrograms(pData.programs ?? []);
      if (sData) setSchedules(sData.schedules ?? []);
    });
  }, []);

  async function submitYfDc(e: React.FormEvent) {
    e.preventDefault();
    setErr(null);
    setMsg(null);
    const res = await fetch("/api/v1/yarn-fabric/dcs", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...yfForm,
        programId: yfForm.programId || null,
        orderId: yfForm.orderId || null,
        locationId: yfForm.locationId || null,
        items: yfForm.items.map((i) => ({
          ...i,
          bagsOrRolls: Number(i.bagsOrRolls || 0),
          yarnCountId: i.yarnCountId || null,
          fabricId: i.fabricId || null,
          colorId: i.colorId || null,
          diaId: i.diaId || null,
          netWeightKgs: i.netWeightKgs || "0",
        })),
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setErr(data.error ?? "Failed to issue Yarn/Fabric DC");
      return;
    }
    setMsg(`Issued Yarn/Fabric DC ${data.dc.dcNo} (Stock ledger & Program synced)`);
    setCreating(null);
    await reloadDcs();
  }

  async function submitStoreDc(e: React.FormEvent) {
    e.preventDefault();
    setErr(null);
    setMsg(null);
    const res = await fetch("/api/v1/procurement/issues", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...storeForm,
        partyId: storeForm.partyId || null,
        orderId: storeForm.orderId || null,
        locationId: storeForm.locationId || null,
        vehicleNo: storeForm.vehicleNo || null,
        remarks: storeForm.remarks || null,
        items: storeForm.items.map((i) => ({
          ...i,
          accessoryId: i.accessoryId || null,
          yarnCountId: i.yarnCountId || null,
          fabricId: i.fabricId || null,
          colorId: i.colorId || null,
        })),
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setErr(data.error ?? "Failed to issue Stores/Accessory DC");
      return;
    }
    setMsg(`Issued Stores DC ${data.issue.issueNo} (Stock ledger updated)`);
    setCreating(null);
    await reloadDcs();
  }

  async function submitPieceDc(e: React.FormEvent) {
    e.preventDefault();
    setErr(null);
    setMsg(null);
    const res = await fetch("/api/v1/production/pieces", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...pcsForm,
        partyId: pcsForm.partyId || null,
        productionLineId: pcsForm.productionLineId || null,
        shiftId: pcsForm.shiftId || null,
        fromProcessId: pcsForm.fromProcessId || null,
        bundles: Number(pcsForm.bundles || 0),
        weightKgs: pcsForm.weightKgs || "0",
        bundleCode: pcsForm.bundleCode || null,
        vehicleNo: pcsForm.vehicleNo || null,
        items: pcsForm.items.map((i) => ({
          colorComboId: i.colorComboId || null,
          sizeId: i.sizeId || null,
          goodQty: Number(i.goodQty || 0),
          mistakeQty: Number(i.mistakeQty || 0),
          ratePerPc: i.ratePerPc || "0",
        })),
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setErr(data.error ?? "Failed to issue Piece DC");
      return;
    }
    setMsg(`Issued Piece DC ${data.movement.docNo} (Piece WIP ledger updated)`);
    setCreating(null);
    await reloadDcs();
  }

  async function submitShipmentDc(e: React.FormEvent) {
    e.preventDefault();
    setErr(null);
    setMsg(null);
    const res = await fetch("/api/v1/dispatch/shipments", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        kind: "DISPATCH",
        ...shipForm,
        scheduleId: shipForm.scheduleId || null,
        transporterId: shipForm.transporterId || null,
        countryId: shipForm.countryId || null,
        portId: shipForm.portId || null,
        vehicleNo: shipForm.vehicleNo || null,
        containerNo: shipForm.containerNo || null,
        grossWeightKgs: shipForm.grossWeightKgs || "0",
        netWeightKgs: shipForm.netWeightKgs || "0",
        items: shipForm.items.map((i) => ({
          colorComboId: i.colorComboId || null,
          sizeId: i.sizeId || null,
          cartons: Number(i.cartons || 0),
          pcs: Number(i.pcs),
        })),
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setErr(data.error ?? "Failed to issue Shipment DC");
      return;
    }
    setMsg(`Issued Shipment DC ${data.shipment.dispatchNo} (Packing WIP & Schedule synced)`);
    setCreating(null);
    await reloadDcs();
  }

  const filtered = dcs.filter((d) => {
    if (tab !== "ALL" && d.category !== tab) return false;
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      d.docNo.toLowerCase().includes(q) ||
      d.partyOrLine.toLowerCase().includes(q) ||
      d.orderNo.toLowerCase().includes(q) ||
      d.subType.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900 flex items-center gap-2">
            <Truck className="w-5 h-5" /> Delivery Challans (Unified DC Center)
          </h1>
          <p className="text-sm text-slate-500">
            Generate and print A4 Delivery Challans for Yarn/Fabric, Accessories & Stores, Garment Pieces, and Buyer Shipments from one place.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setCreating("YARN_FABRIC")}
            className="inline-flex items-center gap-1.5 px-3 py-2 bg-slate-900 text-white rounded-lg text-xs font-semibold cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" /> Fabric / Yarn DC
          </button>
          <button
            type="button"
            onClick={() => setCreating("ACCESSORY_STORES")}
            className="inline-flex items-center gap-1.5 px-3 py-2 bg-slate-800 text-white rounded-lg text-xs font-semibold cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" /> Accessories / Stores DC
          </button>
          <button
            type="button"
            onClick={() => setCreating("GARMENT_PIECES")}
            className="inline-flex items-center gap-1.5 px-3 py-2 bg-slate-800 text-white rounded-lg text-xs font-semibold cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" /> Garment Pieces DC
          </button>
          <button
            type="button"
            onClick={() => setCreating("SHIPMENT")}
            className="inline-flex items-center gap-1.5 px-3 py-2 bg-slate-800 text-white rounded-lg text-xs font-semibold cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" /> Buyer Shipment DC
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

      {/* 1. YARN & FABRIC JOB-WORK DC FORM */}
      {creating === "YARN_FABRIC" && (
        <form onSubmit={submitYfDc} className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold">Issue Yarn / Fabric Job-Work DC</h2>
            <button type="button" onClick={() => setCreating(null)} className="text-slate-400">
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">DC Date</label>
              <input type="date" required value={yfForm.dcDate} onChange={(e) => setYfForm({ ...yfForm, dcDate: e.target.value })} className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Stock Domain</label>
              <select value={yfForm.stockDomain} onChange={(e) => setYfForm({ ...yfForm, stockDomain: e.target.value })} className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm">
                <option value="YARN">YARN</option>
                <option value="GREY_FABRIC">GREY_FABRIC</option>
                <option value="DYED_FABRIC">DYED_FABRIC</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Process *</label>
              <select required value={yfForm.processId} onChange={(e) => setYfForm({ ...yfForm, processId: Number(e.target.value) })} className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm">
                <option value={0}>Select Process...</option>
                {processes.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Job Worker *</label>
              <select required value={yfForm.partyId} onChange={(e) => setYfForm({ ...yfForm, partyId: Number(e.target.value) })} className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm">
                <option value={0}>Select Job Worker...</option>
                {parties.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Knit/Dye Program</label>
              <select value={yfForm.programId} onChange={(e) => setYfForm({ ...yfForm, programId: Number(e.target.value) })} className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm">
                <option value={0}>Optional</option>
                {programs.map((p) => <option key={p.id} value={p.id}>{p.programNo} ({p.status})</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Order Ref</label>
              <select value={yfForm.orderId} onChange={(e) => setYfForm({ ...yfForm, orderId: Number(e.target.value) })} className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm">
                <option value={0}>General</option>
                {orders.map((o) => <option key={o.id} value={o.id}>{o.orderNo}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">From Store</label>
              <select value={yfForm.locationId} onChange={(e) => setYfForm({ ...yfForm, locationId: Number(e.target.value) })} className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm">
                <option value={0}>Default Store</option>
                {locations.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Vehicle No</label>
              <input value={yfForm.vehicleNo} onChange={(e) => setYfForm({ ...yfForm, vehicleNo: e.target.value })} placeholder="e.g. TN-39-..." className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm" />
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex justify-between items-center">
              <span className="text-xs font-semibold text-slate-600">Material Lines</span>
              <button type="button" onClick={() => setYfForm({ ...yfForm, items: [...yfForm.items, { yarnCountId: 0, fabricId: 0, colorId: 0, diaId: 0, lotNo: "", bagsOrRolls: "", netWeightKgs: "" }] })} className="text-xs text-blue-700 hover:underline">+ Add Line</button>
            </div>
            {yfForm.items.map((item, idx) => (
              <div key={idx} className="grid grid-cols-2 sm:grid-cols-7 gap-2">
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-0.5">Yarn Count</label>
                  <select value={item.yarnCountId} onChange={(e) => { const n = [...yfForm.items]; n[idx].yarnCountId = Number(e.target.value); setYfForm({ ...yfForm, items: n }); }} className="w-full px-2 py-1.5 border border-slate-300 rounded text-xs">
                    <option value={0}>Select Count...</option>
                    {yarnCounts.map((y) => <option key={y.id} value={y.id}>{y.name}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-0.5">Fabric</label>
                  <select value={item.fabricId} onChange={(e) => { const n = [...yfForm.items]; n[idx].fabricId = Number(e.target.value); setYfForm({ ...yfForm, items: n }); }} className="w-full px-2 py-1.5 border border-slate-300 rounded text-xs">
                    <option value={0}>Select Fabric...</option>
                    {fabrics.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-0.5">Color</label>
                  <select value={item.colorId} onChange={(e) => { const n = [...yfForm.items]; n[idx].colorId = Number(e.target.value); setYfForm({ ...yfForm, items: n }); }} className="w-full px-2 py-1.5 border border-slate-300 rounded text-xs">
                    <option value={0}>Grey / Raw</option>
                    {colors.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-0.5">Dia</label>
                  <select value={item.diaId} onChange={(e) => { const n = [...yfForm.items]; n[idx].diaId = Number(e.target.value); setYfForm({ ...yfForm, items: n }); }} className="w-full px-2 py-1.5 border border-slate-300 rounded text-xs">
                    <option value={0}>Select Dia...</option>
                    {dias.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-0.5">Lot No</label>
                  <input value={item.lotNo} onChange={(e) => { const n = [...yfForm.items]; n[idx].lotNo = e.target.value; setYfForm({ ...yfForm, items: n }); }} placeholder="e.g. LOT-12" className="w-full px-2 py-1.5 border border-slate-300 rounded text-xs" />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-0.5">Bags / Rolls</label>
                  <input type="number" min={0} value={item.bagsOrRolls} onChange={(e) => { const n = [...yfForm.items]; n[idx].bagsOrRolls = e.target.value; setYfForm({ ...yfForm, items: n }); }} placeholder="e.g. 10" className="w-full px-2 py-1.5 border border-slate-300 rounded text-xs" />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-0.5">Net Weight (Kg) *</label>
                  <input type="number" step="0.001" required value={item.netWeightKgs} onChange={(e) => { const n = [...yfForm.items]; n[idx].netWeightKgs = e.target.value; setYfForm({ ...yfForm, items: n }); }} placeholder="e.g. 250.000" className="w-full px-2 py-1.5 border border-slate-300 rounded text-xs" />
                </div>
              </div>
            ))}
          </div>
          <button type="submit" className="inline-flex items-center gap-1.5 px-4 py-2 bg-slate-900 text-white rounded-lg text-sm font-medium cursor-pointer">
            <Save className="w-4 h-4" /> Issue Yarn / Fabric DC
          </button>
        </form>
      )}

      {/* 2. STORES & ACCESSORIES DC FORM */}
      {creating === "ACCESSORY_STORES" && (
        <form onSubmit={submitStoreDc} className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold">Issue Stores / Accessories DC</h2>
            <button type="button" onClick={() => setCreating(null)} className="text-slate-400">
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">DC Date</label>
              <input type="date" required value={storeForm.issueDate} onChange={(e) => setStoreForm({ ...storeForm, issueDate: e.target.value })} className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Issue / Return Type</label>
              <select value={storeForm.issueType} onChange={(e) => setStoreForm({ ...storeForm, issueType: e.target.value })} className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm">
                <option value="STORE_ISSUE">STORE_ISSUE (To Floor/Dept)</option>
                <option value="PURCHASE_RETURN">PURCHASE_RETURN (To Supplier)</option>
                <option value="JOB_RETURN">JOB_RETURN</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Stock Domain</label>
              <select value={storeForm.stockDomain} onChange={(e) => setStoreForm({ ...storeForm, stockDomain: e.target.value })} className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm">
                <option value="ACCESSORY">ACCESSORY</option>
                <option value="GENERAL">GENERAL / CONSUMABLES</option>
                <option value="YARN">YARN</option>
                <option value="GREY_FABRIC">GREY_FABRIC</option>
                <option value="DYED_FABRIC">DYED_FABRIC</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Party / Floor</label>
              <select value={storeForm.partyId} onChange={(e) => setStoreForm({ ...storeForm, partyId: Number(e.target.value) })} className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm">
                <option value={0}>Internal Production Floor</option>
                {parties.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Order Ref</label>
              <select value={storeForm.orderId} onChange={(e) => setStoreForm({ ...storeForm, orderId: Number(e.target.value) })} className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm">
                <option value={0}>General</option>
                {orders.map((o) => <option key={o.id} value={o.id}>{o.orderNo}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Store Location</label>
              <select value={storeForm.locationId} onChange={(e) => setStoreForm({ ...storeForm, locationId: Number(e.target.value) })} className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm">
                <option value={0}>Default Store</option>
                {locations.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Vehicle No</label>
              <input value={storeForm.vehicleNo} onChange={(e) => setStoreForm({ ...storeForm, vehicleNo: e.target.value })} placeholder="Optional" className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm" />
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex justify-between items-center">
              <span className="text-xs font-semibold text-slate-600">Store / Accessory Lines</span>
              <button type="button" onClick={() => setStoreForm({ ...storeForm, items: [...storeForm.items, { accessoryId: 0, yarnCountId: 0, fabricId: 0, colorId: 0, lotNo: "", itemDescription: "", qty: "" }] })} className="text-xs text-blue-700 hover:underline">+ Add Line</button>
            </div>
            {storeForm.items.map((item, idx) => (
              <div key={idx} className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                {storeForm.stockDomain === "ACCESSORY" ? (
                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 mb-0.5">Accessory</label>
                    <select value={item.accessoryId} onChange={(e) => { const n = [...storeForm.items]; n[idx].accessoryId = Number(e.target.value); setStoreForm({ ...storeForm, items: n }); }} className="w-full px-2 py-1.5 border border-slate-300 rounded text-xs">
                      <option value={0}>Select Accessory...</option>
                      {accessories.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
                    </select>
                  </div>
                ) : storeForm.stockDomain === "YARN" ? (
                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 mb-0.5">Yarn Count</label>
                    <select value={item.yarnCountId} onChange={(e) => { const n = [...storeForm.items]; n[idx].yarnCountId = Number(e.target.value); setStoreForm({ ...storeForm, items: n }); }} className="w-full px-2 py-1.5 border border-slate-300 rounded text-xs">
                      <option value={0}>Select Count...</option>
                      {yarnCounts.map((y) => <option key={y.id} value={y.id}>{y.name}</option>)}
                    </select>
                  </div>
                ) : (
                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 mb-0.5">Fabric</label>
                    <select value={item.fabricId} onChange={(e) => { const n = [...storeForm.items]; n[idx].fabricId = Number(e.target.value); setStoreForm({ ...storeForm, items: n }); }} className="w-full px-2 py-1.5 border border-slate-300 rounded text-xs">
                      <option value={0}>Select Fabric...</option>
                      {fabrics.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
                    </select>
                  </div>
                )}
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-0.5">Color</label>
                  <select value={item.colorId} onChange={(e) => { const n = [...storeForm.items]; n[idx].colorId = Number(e.target.value); setStoreForm({ ...storeForm, items: n }); }} className="w-full px-2 py-1.5 border border-slate-300 rounded text-xs">
                    <option value={0}>Select Color...</option>
                    {colors.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-0.5">Lot No</label>
                  <input value={item.lotNo} onChange={(e) => { const n = [...storeForm.items]; n[idx].lotNo = e.target.value; setStoreForm({ ...storeForm, items: n }); }} placeholder="e.g. LOT-12" className="w-full px-2 py-1.5 border border-slate-300 rounded text-xs" />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-0.5">Description</label>
                  <input value={item.itemDescription} onChange={(e) => { const n = [...storeForm.items]; n[idx].itemDescription = e.target.value; setStoreForm({ ...storeForm, items: n }); }} placeholder="e.g. Main Labels" className="w-full px-2 py-1.5 border border-slate-300 rounded text-xs" />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-0.5">Issue Qty *</label>
                  <input type="number" step="0.001" required value={item.qty} onChange={(e) => { const n = [...storeForm.items]; n[idx].qty = e.target.value; setStoreForm({ ...storeForm, items: n }); }} placeholder="e.g. 500" className="w-full px-2 py-1.5 border border-slate-300 rounded text-xs" />
                </div>
              </div>
            ))}
          </div>
          <button type="submit" className="inline-flex items-center gap-1.5 px-4 py-2 bg-slate-900 text-white rounded-lg text-sm font-medium cursor-pointer">
            <Save className="w-4 h-4" /> Issue Stores / Accessory DC
          </button>
        </form>
      )}

      {/* 3. GARMENT PIECES / CUT PANELS DC FORM */}
      {creating === "GARMENT_PIECES" && (
        <form onSubmit={submitPieceDc} className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold">Issue Garment Pieces / Cut-Panel DC</h2>
            <button type="button" onClick={() => setCreating(null)} className="text-slate-400">
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">DC Date</label>
              <input type="date" required value={pcsForm.docDate} onChange={(e) => setPcsForm({ ...pcsForm, docDate: e.target.value })} className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">DC Movement Type</label>
              <select value={pcsForm.movementType} onChange={(e) => setPcsForm({ ...pcsForm, movementType: e.target.value })} className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm">
                <option value="PIECE_DELIVERY">PIECE_DELIVERY (Issue to Dept/Party)</option>
                <option value="BIT_DELIVERY">BIT_DELIVERY (Cut Panel Issue)</option>
                <option value="PIECE_RECEIPT">PIECE_RECEIPT (Floor Receipt)</option>
                <option value="BIT_RECEIPT">BIT_RECEIPT (Panel Receipt)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Order *</label>
              <select required value={pcsForm.orderId} onChange={(e) => setPcsForm({ ...pcsForm, orderId: Number(e.target.value) })} className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm">
                <option value={0}>Select Order...</option>
                {orders.map((o) => <option key={o.id} value={o.id}>{o.orderNo}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">From Process</label>
              <select value={pcsForm.fromProcessId} onChange={(e) => setPcsForm({ ...pcsForm, fromProcessId: Number(e.target.value) })} className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm">
                <option value={0}>Optional (e.g. Cutting)</option>
                {processes.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">To Process *</label>
              <select required value={pcsForm.toProcessId} onChange={(e) => setPcsForm({ ...pcsForm, toProcessId: Number(e.target.value) })} className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm">
                <option value={0}>Select Process...</option>
                {processes.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Execution Mode</label>
              <select value={pcsForm.isInside ? "IN" : "OUT"} onChange={(e) => setPcsForm({ ...pcsForm, isInside: e.target.value === "IN" })} className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm">
                <option value="IN">Inside Production Line</option>
                <option value="OUT">Outside CMT / Print Party</option>
              </select>
            </div>
            {pcsForm.isInside ? (
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Production Line</label>
                <select value={pcsForm.productionLineId} onChange={(e) => setPcsForm({ ...pcsForm, productionLineId: Number(e.target.value) })} className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm">
                  <option value={0}>Optional</option>
                  {lines.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
                </select>
              </div>
            ) : (
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Party / Contractor</label>
                <select value={pcsForm.partyId} onChange={(e) => setPcsForm({ ...pcsForm, partyId: Number(e.target.value) })} className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm">
                  <option value={0}>Select Party...</option>
                  {parties.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                </select>
              </div>
            )}
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Shift</label>
              <select value={pcsForm.shiftId} onChange={(e) => setPcsForm({ ...pcsForm, shiftId: Number(e.target.value) })} className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm">
                <option value={0}>Optional</option>
                {shifts.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Bundles</label>
              <input type="number" min={0} value={pcsForm.bundles} onChange={(e) => setPcsForm({ ...pcsForm, bundles: e.target.value })} placeholder="e.g. 5" className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Weight (Kg)</label>
              <input type="number" step="0.001" value={pcsForm.weightKgs} onChange={(e) => setPcsForm({ ...pcsForm, weightKgs: e.target.value })} placeholder="e.g. 45.500" className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Bundle / PMS Tag</label>
              <input value={pcsForm.bundleCode} onChange={(e) => setPcsForm({ ...pcsForm, bundleCode: e.target.value })} placeholder="e.g. BDL-001" className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm" />
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex justify-between items-center">
              <span className="text-xs font-semibold text-slate-600">Garment Piece Lines</span>
              <button type="button" onClick={() => setPcsForm({ ...pcsForm, items: [...pcsForm.items, { colorComboId: 0, sizeId: 0, goodQty: "", mistakeQty: "", ratePerPc: "" }] })} className="text-xs text-blue-700 hover:underline">+ Add Line</button>
            </div>
            {pcsForm.items.map((item, idx) => (
              <div key={idx} className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-0.5">Color Combo</label>
                  <select value={item.colorComboId} onChange={(e) => { const n = [...pcsForm.items]; n[idx].colorComboId = Number(e.target.value); setPcsForm({ ...pcsForm, items: n }); }} className="w-full px-2 py-1.5 border border-slate-300 rounded text-xs">
                    <option value={0}>Select Combo...</option>
                    {colorCombos.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-0.5">Size</label>
                  <select value={item.sizeId} onChange={(e) => { const n = [...pcsForm.items]; n[idx].sizeId = Number(e.target.value); setPcsForm({ ...pcsForm, items: n }); }} className="w-full px-2 py-1.5 border border-slate-300 rounded text-xs">
                    <option value={0}>Select Size...</option>
                    {sizes.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-0.5">Good Qty (Pcs) *</label>
                  <input type="number" min={0} required value={item.goodQty} onChange={(e) => { const n = [...pcsForm.items]; n[idx].goodQty = e.target.value; setPcsForm({ ...pcsForm, items: n }); }} placeholder="e.g. 200" className="w-full px-2 py-1.5 border border-slate-300 rounded text-xs" />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-0.5">Mistake Qty (Pcs)</label>
                  <input type="number" min={0} value={item.mistakeQty} onChange={(e) => { const n = [...pcsForm.items]; n[idx].mistakeQty = e.target.value; setPcsForm({ ...pcsForm, items: n }); }} placeholder="e.g. 0" className="w-full px-2 py-1.5 border border-slate-300 rounded text-xs" />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-0.5">Rate / Pc (₹)</label>
                  <input type="number" step="0.01" value={item.ratePerPc} onChange={(e) => { const n = [...pcsForm.items]; n[idx].ratePerPc = e.target.value; setPcsForm({ ...pcsForm, items: n }); }} placeholder="e.g. 18.00" className="w-full px-2 py-1.5 border border-slate-300 rounded text-xs" />
                </div>
              </div>
            ))}
          </div>
          <button type="submit" className="inline-flex items-center gap-1.5 px-4 py-2 bg-slate-900 text-white rounded-lg text-sm font-medium cursor-pointer">
            <Save className="w-4 h-4" /> Issue Garment Piece DC
          </button>
        </form>
      )}

      {/* 4. BUYER SHIPMENT DISPATCH DC FORM */}
      {creating === "SHIPMENT" && (
        <form onSubmit={submitShipmentDc} className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold">Issue Buyer Shipment Delivery Challan</h2>
            <button type="button" onClick={() => setCreating(null)} className="text-slate-400">
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Dispatch Date</label>
              <input type="date" required value={shipForm.dispatchDate} onChange={(e) => setShipForm({ ...shipForm, dispatchDate: e.target.value })} className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Order *</label>
              <select required value={shipForm.orderId} onChange={(e) => setShipForm({ ...shipForm, orderId: Number(e.target.value) })} className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm">
                <option value={0}>Select Order...</option>
                {orders.map((o) => <option key={o.id} value={o.id}>{o.orderNo}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Buyer *</label>
              <select required value={shipForm.buyerId} onChange={(e) => setShipForm({ ...shipForm, buyerId: Number(e.target.value) })} className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm">
                <option value={0}>Select Buyer...</option>
                {parties.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Shipment Schedule</label>
              <select value={shipForm.scheduleId} onChange={(e) => setShipForm({ ...shipForm, scheduleId: Number(e.target.value) })} className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm">
                <option value={0}>Optional (Marks Shipped)</option>
                {schedules.map((s) => <option key={s.id} value={s.id}>{s.scheduleNo} ({s.orderNo ?? "Order"} • {s.status})</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Country</label>
              <select value={shipForm.countryId} onChange={(e) => setShipForm({ ...shipForm, countryId: Number(e.target.value) })} className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm">
                <option value={0}>Optional</option>
                {countries.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Port</label>
              <select value={shipForm.portId} onChange={(e) => setShipForm({ ...shipForm, portId: Number(e.target.value) })} className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm">
                <option value={0}>Optional</option>
                {ports.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Gross Weight (Kg)</label>
              <input type="number" step="0.001" value={shipForm.grossWeightKgs} onChange={(e) => setShipForm({ ...shipForm, grossWeightKgs: e.target.value })} placeholder="e.g. 150.500" className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Net Weight (Kg)</label>
              <input type="number" step="0.001" value={shipForm.netWeightKgs} onChange={(e) => setShipForm({ ...shipForm, netWeightKgs: e.target.value })} placeholder="e.g. 138.000" className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm" />
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex justify-between items-center">
              <span className="text-xs font-semibold text-slate-600">Carton Packing Lines</span>
              <button type="button" onClick={() => setShipForm({ ...shipForm, items: [...shipForm.items, { colorComboId: 0, sizeId: 0, cartons: "", pcs: "" }] })} className="text-xs text-blue-700 hover:underline">+ Add Line</button>
            </div>
            {shipForm.items.map((item, idx) => (
              <div key={idx} className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-0.5">Color Combo</label>
                  <select value={item.colorComboId} onChange={(e) => { const n = [...shipForm.items]; n[idx].colorComboId = Number(e.target.value); setShipForm({ ...shipForm, items: n }); }} className="w-full px-2 py-1.5 border border-slate-300 rounded text-xs">
                    <option value={0}>Select Combo...</option>
                    {colorCombos.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-0.5">Size</label>
                  <select value={item.sizeId} onChange={(e) => { const n = [...shipForm.items]; n[idx].sizeId = Number(e.target.value); setShipForm({ ...shipForm, items: n }); }} className="w-full px-2 py-1.5 border border-slate-300 rounded text-xs">
                    <option value={0}>Select Size...</option>
                    {sizes.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-0.5">Cartons</label>
                  <input type="number" min={0} value={item.cartons} onChange={(e) => { const n = [...shipForm.items]; n[idx].cartons = e.target.value; setShipForm({ ...shipForm, items: n }); }} placeholder="e.g. 10" className="w-full px-2 py-1.5 border border-slate-300 rounded text-xs" />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-0.5">Total Pcs *</label>
                  <input type="number" min={1} required value={item.pcs} onChange={(e) => { const n = [...shipForm.items]; n[idx].pcs = e.target.value; setShipForm({ ...shipForm, items: n }); }} placeholder="e.g. 200" className="w-full px-2 py-1.5 border border-slate-300 rounded text-xs" />
                </div>
              </div>
            ))}
          </div>
          <button type="submit" className="inline-flex items-center gap-1.5 px-4 py-2 bg-slate-900 text-white rounded-lg text-sm font-medium cursor-pointer">
            <Save className="w-4 h-4" /> Issue Shipment DC
          </button>
        </form>
      )}

      {/* Filter & Search Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-slate-200 pb-2">
        <div className="flex flex-wrap gap-1.5">
          {[
            { id: "ALL", label: "All DCs" },
            { id: "YARN_FABRIC", label: "Yarn & Fabric" },
            { id: "ACCESSORY_STORES", label: "Accessories & Stores" },
            { id: "GARMENT_PIECES", label: "Garment Pieces" },
            { id: "SHIPMENT", label: "Buyer Shipments" },
          ].map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id as "ALL" | DcCategory)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer ${
                tab === t.id
                  ? "bg-slate-900 text-white"
                  : "bg-white border border-slate-200 text-slate-600 hover:bg-slate-50"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
        <div className="relative w-full sm:w-64">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search DC No, Party, Order..."
            className="w-full pl-9 pr-3 py-1.5 border border-slate-300 rounded-lg text-sm"
          />
        </div>
      </div>

      {/* Unified DC Register */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-slate-600">
            <tr>
              <th className="px-4 py-2.5 text-left">DC No</th>
              <th className="px-4 py-2.5 text-left">Date</th>
              <th className="px-4 py-2.5 text-left">Domain / Movement</th>
              <th className="px-4 py-2.5 text-left">Party / Floor</th>
              <th className="px-4 py-2.5 text-left">Order</th>
              <th className="px-4 py-2.5 text-right">Qty / Weight</th>
              <th className="px-4 py-2.5 text-left">Status</th>
              <th className="px-4 py-2.5 text-right">Print (Legacy A4)</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filtered.map((dc) => (
              <tr key={dc.key} className="hover:bg-slate-50">
                <td className="px-4 py-2.5 font-mono font-semibold text-blue-700">{dc.docNo}</td>
                <td className="px-4 py-2.5">{formatDate(dc.docDate)}</td>
                <td className="px-4 py-2.5 text-xs">{dc.subType}</td>
                <td className="px-4 py-2.5">{dc.partyOrLine}</td>
                <td className="px-4 py-2.5 font-mono">{dc.orderNo}</td>
                <td className="px-4 py-2.5 text-right font-semibold">{dc.qtyDisplay}</td>
                <td className="px-4 py-2.5 text-xs">{dc.status}</td>
                <td className="px-4 py-2.5 text-right space-x-2 whitespace-nowrap">
                  <Link
                    href={dc.printHref}
                    className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:underline"
                  >
                    <Printer className="w-3.5 h-3.5" /> A4 DC
                  </Link>
                  {dc.secondaryPrintHref && (
                    <Link
                      href={dc.secondaryPrintHref}
                      className="inline-flex items-center gap-1 text-xs font-medium text-slate-700 hover:underline"
                    >
                      {dc.secondaryLabel}
                    </Link>
                  )}
                </td>
              </tr>
            ))}
            {filtered.length === 0 && (
              <tr>
                <td colSpan={8} className="px-4 py-8 text-center text-slate-400">
                  No delivery challans found. Use the buttons above to issue a Fabric, Stores, Piece, or Shipment DC.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
