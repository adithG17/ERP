"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Plus, Printer, Save, Search, Trash2, Truck, X } from "lucide-react";
import { formatDate, sanitizeNumericInput } from "@/lib/utils";
import {
  filterPartiesByRole,
  filterProcessesByCategory,
  filterStoreIssueParties,
  type PartyLookup,
  type ProcessLookup,
} from "@/lib/masterFilters";
import { SmartSelect } from "@/components/ui/SmartSelect";
import { useToast } from "@/components/ui/ToastProvider";
import {
  filterFabricsForOrder,
  orderToSmartOption,
  type OrderOptionItem,
} from "@/lib/orderOptions";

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
  const toast = useToast();

  // Shared master lookups
  const [parties, setParties] = useState<PartyLookup[]>([]);
  const [processes, setProcesses] = useState<ProcessLookup[]>([]);
  const [locations, setLocations] = useState<Lookup[]>([]);
  const [orders, setOrders] = useState<OrderOptionItem[]>([]);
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
      toast.error(data.error ?? "Failed to issue Yarn/Fabric DC");
      return;
    }
    toast.success(`Issued Yarn/Fabric DC ${data.dc.dcNo} (Stock ledger & Program synced)`);
    setCreating(null);
    await reloadDcs();
  }

  async function submitStoreDc(e: React.FormEvent) {
    e.preventDefault();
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
      toast.error(data.error ?? "Failed to issue Stores/Accessory DC");
      return;
    }
    toast.success(`Issued Stores DC ${data.issue.issueNo} (Stock ledger updated)`);
    setCreating(null);
    await reloadDcs();
  }

  async function submitPieceDc(e: React.FormEvent) {
    e.preventDefault();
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
      toast.error(data.error ?? "Failed to issue Piece DC");
      return;
    }
    toast.success(`Issued Piece DC ${data.movement.docNo} (Piece WIP ledger updated)`);
    setCreating(null);
    await reloadDcs();
  }

  async function submitShipmentDc(e: React.FormEvent) {
    e.preventDefault();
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
      toast.error(data.error ?? "Failed to issue Shipment DC");
      return;
    }
    toast.success(`Issued Shipment DC ${data.shipment.dispatchNo} (Packing WIP & Schedule synced)`);
    setCreating(null);
    await reloadDcs();
  }

  const yfOrderFabrics = filterFabricsForOrder(fabrics, orders, yfForm.orderId);
  const storeOrderFabrics = filterFabricsForOrder(fabrics, orders, storeForm.orderId);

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
              <SmartSelect
                value={yfForm.stockDomain}
                allowEmpty={false}
                options={[
                  { value: "YARN", label: "YARN" },
                  { value: "GREY_FABRIC", label: "GREY_FABRIC" },
                  { value: "DYED_FABRIC", label: "DYED_FABRIC" },
                ]}
                onChange={(val) => setYfForm({ ...yfForm, stockDomain: String(val) })}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Process *</label>
              <SmartSelect
                value={yfForm.processId}
                allowEmpty={false}
                placeholder="Select Process..."
                options={filterProcessesByCategory(processes, "YARN_FABRIC").map((p) => ({
                  value: p.id,
                  label: p.name,
                }))}
                onChange={(val) => {
                  const nextProcessId = Number(val);
                  const validParties = filterPartiesByRole(parties, "JOB_WORKER", nextProcessId);
                  const partyValid = validParties.some((p) => p.id === yfForm.partyId);
                  setYfForm({
                    ...yfForm,
                    processId: nextProcessId,
                    partyId: partyValid ? yfForm.partyId : 0,
                  });
                }}
                quickAdd={{
                  catalogType: "processes",
                  extraPayload: { category: "YARN_FABRIC" },
                  placeholderLabel: "process",
                  onCreated: (c) => {
                    setProcesses((prev) =>
                      prev.some((x) => x.id === c.id)
                        ? prev
                        : [...prev, { ...c, category: "YARN_FABRIC" }]
                    );
                    setYfForm((prev) => ({ ...prev, processId: c.id }));
                  },
                }}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Job Worker *</label>
              <SmartSelect
                value={yfForm.partyId}
                allowEmpty={false}
                placeholder="Select Job Worker..."
                options={filterPartiesByRole(parties, "JOB_WORKER", yfForm.processId).map((p) => ({
                  value: p.id,
                  label: p.name,
                }))}
                onChange={(val) => setYfForm({ ...yfForm, partyId: Number(val) })}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Knit/Dye Program</label>
              <SmartSelect
                value={yfForm.programId}
                emptyOptionLabel="Optional"
                placeholder="Optional"
                options={programs.map((p) => ({
                  value: p.id,
                  label: `${p.programNo} (${p.status})`,
                }))}
                onChange={(val) => setYfForm({ ...yfForm, programId: Number(val) || 0 })}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Order Ref</label>
              <SmartSelect
                value={yfForm.orderId}
                emptyOptionLabel="General"
                placeholder="General"
                options={orders.map(orderToSmartOption)}
                onChange={(val) => setYfForm({ ...yfForm, orderId: Number(val) || 0 })}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">From Store</label>
              <SmartSelect
                value={yfForm.locationId}
                emptyOptionLabel="Default Store"
                placeholder="Default Store"
                options={locations.map((l) => ({ value: l.id, label: l.name }))}
                onChange={(val) => setYfForm({ ...yfForm, locationId: Number(val) || 0 })}
                quickAdd={{
                  catalogType: "locations",
                  placeholderLabel: "store location",
                  onCreated: (c) => {
                    setLocations((prev) => (prev.some((x) => x.id === c.id) ? prev : [...prev, c]));
                    setYfForm((prev) => ({ ...prev, locationId: c.id }));
                  },
                }}
              />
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
              <div key={idx} className="grid grid-cols-2 sm:grid-cols-[1fr_1fr_1fr_0.9fr_0.8fr_0.7fr_0.9fr_auto] gap-2 items-end">
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-0.5">Yarn Count</label>
                  <SmartSelect
                    compact
                    value={item.yarnCountId}
                    emptyOptionLabel="None"
                    placeholder="Select Count..."
                    options={yarnCounts.map((y) => ({ value: y.id, label: y.name }))}
                    onChange={(val) => {
                      const n = [...yfForm.items];
                      n[idx] = { ...item, yarnCountId: Number(val) || 0 };
                      setYfForm({ ...yfForm, items: n });
                    }}
                    quickAdd={{
                      catalogType: "yarn_counts",
                      placeholderLabel: "yarn count",
                      onCreated: (c) => {
                        setYarnCounts((prev) => (prev.some((x) => x.id === c.id) ? prev : [...prev, c]));
                        const n = [...yfForm.items];
                        n[idx] = { ...item, yarnCountId: c.id };
                        setYfForm({ ...yfForm, items: n });
                      },
                    }}
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-0.5">Fabric</label>
                  <SmartSelect
                    compact
                    value={item.fabricId}
                    emptyOptionLabel="None"
                    placeholder="Select Fabric..."
                    options={yfOrderFabrics.map((f) => ({ value: f.id, label: f.name }))}
                    onChange={(val) => {
                      const n = [...yfForm.items];
                      n[idx] = { ...item, fabricId: Number(val) || 0 };
                      setYfForm({ ...yfForm, items: n });
                    }}
                    quickAdd={{
                      catalogType: "fabrics",
                      placeholderLabel: "fabric",
                      onCreated: (c) => {
                        setFabrics((prev) => (prev.some((x) => x.id === c.id) ? prev : [...prev, c]));
                        const n = [...yfForm.items];
                        n[idx] = { ...item, fabricId: c.id };
                        setYfForm({ ...yfForm, items: n });
                      },
                    }}
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-0.5">Color</label>
                  <SmartSelect
                    compact
                    value={item.colorId}
                    emptyOptionLabel="Grey / Raw"
                    placeholder="Grey / Raw"
                    options={colors.map((c) => ({ value: c.id, label: c.name }))}
                    onChange={(val) => {
                      const n = [...yfForm.items];
                      n[idx] = { ...item, colorId: Number(val) || 0 };
                      setYfForm({ ...yfForm, items: n });
                    }}
                    quickAdd={{
                      catalogType: "colors",
                      placeholderLabel: "color",
                      onCreated: (c) => {
                        setColors((prev) => (prev.some((x) => x.id === c.id) ? prev : [...prev, c]));
                        const n = [...yfForm.items];
                        n[idx] = { ...item, colorId: c.id };
                        setYfForm({ ...yfForm, items: n });
                      },
                    }}
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-0.5">Dia</label>
                  <SmartSelect
                    compact
                    value={item.diaId}
                    emptyOptionLabel="None"
                    placeholder="Select Dia..."
                    options={dias.map((d) => ({ value: d.id, label: d.name }))}
                    onChange={(val) => {
                      const n = [...yfForm.items];
                      n[idx] = { ...item, diaId: Number(val) || 0 };
                      setYfForm({ ...yfForm, items: n });
                    }}
                    quickAdd={{
                      catalogType: "diameters",
                      placeholderLabel: "dia",
                      onCreated: (c) => {
                        setDias((prev) => (prev.some((x) => x.id === c.id) ? prev : [...prev, c]));
                        const n = [...yfForm.items];
                        n[idx] = { ...item, diaId: c.id };
                        setYfForm({ ...yfForm, items: n });
                      },
                    }}
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-0.5">Lot No</label>
                  <input value={item.lotNo} onChange={(e) => { const n = [...yfForm.items]; n[idx] = { ...item, lotNo: e.target.value }; setYfForm({ ...yfForm, items: n }); }} placeholder="e.g. LOT-12" className="w-full px-2 py-1.5 border border-slate-300 rounded text-xs" />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-0.5">Bags / Rolls</label>
                  <input type="number" min={0} value={item.bagsOrRolls} onChange={(e) => { const n = [...yfForm.items]; n[idx] = { ...item, bagsOrRolls: sanitizeNumericInput(e.target.value, false) }; setYfForm({ ...yfForm, items: n }); }} placeholder="e.g. 10" className="w-full px-2 py-1.5 border border-slate-300 rounded text-xs" />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-0.5">Net Weight (Kg) *</label>
                  <input type="number" step="0.001" required value={item.netWeightKgs} onChange={(e) => { const n = [...yfForm.items]; n[idx] = { ...item, netWeightKgs: sanitizeNumericInput(e.target.value, true) }; setYfForm({ ...yfForm, items: n }); }} placeholder="e.g. 250.000" className="w-full px-2 py-1.5 border border-slate-300 rounded text-xs" />
                </div>
                <div className="pb-1">
                  <button
                    type="button"
                    title="Delete Line"
                    onClick={() => setYfForm({ ...yfForm, items: yfForm.items.filter((_, i) => i !== idx) })}
                    className="text-slate-400 hover:text-red-600 cursor-pointer p-1"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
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
              <SmartSelect
                value={storeForm.issueType}
                allowEmpty={false}
                options={[
                  { value: "STORE_ISSUE", label: "STORE_ISSUE (To Floor/Dept)" },
                  { value: "PURCHASE_RETURN", label: "PURCHASE_RETURN (To Supplier)" },
                  { value: "JOB_RETURN", label: "JOB_RETURN" },
                ]}
                onChange={(val) => {
                  const nextType = String(val);
                  const validParties = filterStoreIssueParties(parties, nextType, storeForm.stockDomain);
                  const partyValid = validParties.some((p) => p.id === storeForm.partyId);
                  setStoreForm({
                    ...storeForm,
                    issueType: nextType,
                    partyId: partyValid ? storeForm.partyId : 0,
                  });
                }}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Stock Domain</label>
              <SmartSelect
                value={storeForm.stockDomain}
                allowEmpty={false}
                options={[
                  { value: "ACCESSORY", label: "ACCESSORY" },
                  { value: "GENERAL", label: "GENERAL / CONSUMABLES" },
                  { value: "YARN", label: "YARN" },
                  { value: "GREY_FABRIC", label: "GREY_FABRIC" },
                  { value: "DYED_FABRIC", label: "DYED_FABRIC" },
                ]}
                onChange={(val) => {
                  const nextDomain = String(val);
                  const validParties = filterStoreIssueParties(parties, storeForm.issueType, nextDomain);
                  const partyValid = validParties.some((p) => p.id === storeForm.partyId);
                  setStoreForm({
                    ...storeForm,
                    stockDomain: nextDomain,
                    partyId: partyValid ? storeForm.partyId : 0,
                  });
                }}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Party / Floor</label>
              <SmartSelect
                value={storeForm.partyId}
                emptyOptionLabel="Internal Production Floor"
                placeholder="Internal Production Floor"
                options={filterStoreIssueParties(parties, storeForm.issueType, storeForm.stockDomain).map((p) => ({
                  value: p.id,
                  label: p.name,
                }))}
                onChange={(val) => setStoreForm({ ...storeForm, partyId: Number(val) || 0 })}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Order Ref</label>
              <SmartSelect
                value={storeForm.orderId}
                emptyOptionLabel="General"
                placeholder="General"
                options={orders.map(orderToSmartOption)}
                onChange={(val) => setStoreForm({ ...storeForm, orderId: Number(val) || 0 })}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Store Location</label>
              <SmartSelect
                value={storeForm.locationId}
                emptyOptionLabel="Default Store"
                placeholder="Default Store"
                options={locations.map((l) => ({ value: l.id, label: l.name }))}
                onChange={(val) => setStoreForm({ ...storeForm, locationId: Number(val) || 0 })}
                quickAdd={{
                  catalogType: "locations",
                  placeholderLabel: "store location",
                  onCreated: (c) => {
                    setLocations((prev) => (prev.some((x) => x.id === c.id) ? prev : [...prev, c]));
                    setStoreForm((prev) => ({ ...prev, locationId: c.id }));
                  },
                }}
              />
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
              <div key={idx} className="grid grid-cols-2 sm:grid-cols-[repeat(auto-fit,minmax(130px,1fr))] gap-2 items-end">
                {storeForm.stockDomain === "ACCESSORY" ? (
                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 mb-0.5">Accessory</label>
                    <SmartSelect
                      compact
                      value={item.accessoryId}
                      emptyOptionLabel="None"
                      placeholder="Select Accessory..."
                      options={accessories.map((a) => ({ value: a.id, label: a.name }))}
                      onChange={(val) => {
                        const n = [...storeForm.items];
                        n[idx] = { ...item, accessoryId: Number(val) || 0 };
                        setStoreForm({ ...storeForm, items: n });
                      }}
                      quickAdd={{
                        catalogType: "accessories",
                        placeholderLabel: "accessory",
                        onCreated: (c) => {
                          setAccessories((prev) => (prev.some((x) => x.id === c.id) ? prev : [...prev, c]));
                          const n = [...storeForm.items];
                          n[idx] = { ...item, accessoryId: c.id };
                          setStoreForm({ ...storeForm, items: n });
                        },
                      }}
                    />
                  </div>
                ) : storeForm.stockDomain === "YARN" ? (
                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 mb-0.5">Yarn Count</label>
                    <SmartSelect
                      compact
                      value={item.yarnCountId}
                      emptyOptionLabel="None"
                      placeholder="Select Count..."
                      options={yarnCounts.map((y) => ({ value: y.id, label: y.name }))}
                      onChange={(val) => {
                        const n = [...storeForm.items];
                        n[idx] = { ...item, yarnCountId: Number(val) || 0 };
                        setStoreForm({ ...storeForm, items: n });
                      }}
                      quickAdd={{
                        catalogType: "yarn_counts",
                        placeholderLabel: "yarn count",
                        onCreated: (c) => {
                          setYarnCounts((prev) => (prev.some((x) => x.id === c.id) ? prev : [...prev, c]));
                          const n = [...storeForm.items];
                          n[idx] = { ...item, yarnCountId: c.id };
                          setStoreForm({ ...storeForm, items: n });
                        },
                      }}
                    />
                  </div>
                ) : (
                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 mb-0.5">Fabric</label>
                    <SmartSelect
                      compact
                      value={item.fabricId}
                      emptyOptionLabel="None"
                      placeholder="Select Fabric..."
                      options={storeOrderFabrics.map((f) => ({ value: f.id, label: f.name }))}
                      onChange={(val) => {
                        const n = [...storeForm.items];
                        n[idx] = { ...item, fabricId: Number(val) || 0 };
                        setStoreForm({ ...storeForm, items: n });
                      }}
                      quickAdd={{
                        catalogType: "fabrics",
                        placeholderLabel: "fabric",
                        onCreated: (c) => {
                          setFabrics((prev) => (prev.some((x) => x.id === c.id) ? prev : [...prev, c]));
                          const n = [...storeForm.items];
                          n[idx] = { ...item, fabricId: c.id };
                          setStoreForm({ ...storeForm, items: n });
                        },
                      }}
                    />
                  </div>
                )}
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-0.5">Color</label>
                  <SmartSelect
                    compact
                    value={item.colorId}
                    emptyOptionLabel="None"
                    placeholder="Select Color..."
                    options={colors.map((c) => ({ value: c.id, label: c.name }))}
                    onChange={(val) => {
                      const n = [...storeForm.items];
                      n[idx] = { ...item, colorId: Number(val) || 0 };
                      setStoreForm({ ...storeForm, items: n });
                    }}
                    quickAdd={{
                      catalogType: "colors",
                      placeholderLabel: "color",
                      onCreated: (c) => {
                        setColors((prev) => (prev.some((x) => x.id === c.id) ? prev : [...prev, c]));
                        const n = [...storeForm.items];
                        n[idx] = { ...item, colorId: c.id };
                        setStoreForm({ ...storeForm, items: n });
                      },
                    }}
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-0.5">Lot No</label>
                  <input value={item.lotNo} onChange={(e) => { const n = [...storeForm.items]; n[idx] = { ...item, lotNo: e.target.value }; setStoreForm({ ...storeForm, items: n }); }} placeholder="e.g. LOT-12" className="w-full px-2 py-1.5 border border-slate-300 rounded text-xs" />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-0.5">Description</label>
                  <input value={item.itemDescription} onChange={(e) => { const n = [...storeForm.items]; n[idx] = { ...item, itemDescription: e.target.value }; setStoreForm({ ...storeForm, items: n }); }} placeholder="e.g. Main Labels" className="w-full px-2 py-1.5 border border-slate-300 rounded text-xs" />
                </div>
                <div className="flex items-end gap-1.5">
                  <div className="flex-1">
                    <label className="block text-[11px] font-medium text-slate-600 mb-0.5">Issue Qty *</label>
                    <input type="number" step="0.001" required value={item.qty} onChange={(e) => { const n = [...storeForm.items]; n[idx] = { ...item, qty: sanitizeNumericInput(e.target.value, true) }; setStoreForm({ ...storeForm, items: n }); }} placeholder="e.g. 500" className="w-full px-2 py-1.5 border border-slate-300 rounded text-xs" />
                  </div>
                  <button
                    type="button"
                    title="Delete Line"
                    onClick={() => setStoreForm({ ...storeForm, items: storeForm.items.filter((_, i) => i !== idx) })}
                    className="text-slate-400 hover:text-red-600 cursor-pointer p-1.5"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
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
              <SmartSelect
                value={pcsForm.movementType}
                allowEmpty={false}
                options={[
                  { value: "PIECE_DELIVERY", label: "PIECE_DELIVERY (Issue to Dept/Party)" },
                  { value: "BIT_DELIVERY", label: "BIT_DELIVERY (Cut Panel Issue)" },
                  { value: "PIECE_RECEIPT", label: "PIECE_RECEIPT (Floor Receipt)" },
                  { value: "BIT_RECEIPT", label: "BIT_RECEIPT (Panel Receipt)" },
                ]}
                onChange={(val) => setPcsForm({ ...pcsForm, movementType: String(val) })}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Order *</label>
              <SmartSelect
                value={pcsForm.orderId}
                allowEmpty={false}
                placeholder="Select Order..."
                options={orders.map(orderToSmartOption)}
                onChange={(val) => setPcsForm({ ...pcsForm, orderId: Number(val) })}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">From Process</label>
              <SmartSelect
                value={pcsForm.fromProcessId}
                emptyOptionLabel="None"
                placeholder="Optional (e.g. Cutting)"
                options={filterProcessesByCategory(processes, "GARMENT_CMT").map((p) => ({
                  value: p.id,
                  label: p.name,
                }))}
                onChange={(val) => setPcsForm({ ...pcsForm, fromProcessId: Number(val) || 0 })}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">To Process *</label>
              <SmartSelect
                value={pcsForm.toProcessId}
                allowEmpty={false}
                placeholder="Select Process..."
                options={filterProcessesByCategory(processes, "GARMENT_CMT").map((p) => ({
                  value: p.id,
                  label: p.name,
                }))}
                onChange={(val) => {
                  const nextProcessId = Number(val);
                  const validParties = filterPartiesByRole(parties, "JOB_WORKER", nextProcessId);
                  const partyValid = validParties.some((p) => p.id === pcsForm.partyId);
                  setPcsForm({
                    ...pcsForm,
                    toProcessId: nextProcessId,
                    partyId: partyValid ? pcsForm.partyId : 0,
                  });
                }}
                quickAdd={{
                  catalogType: "processes",
                  extraPayload: { category: "GARMENT_CMT" },
                  placeholderLabel: "process",
                  onCreated: (c) => {
                    setProcesses((prev) =>
                      prev.some((x) => x.id === c.id)
                        ? prev
                        : [...prev, { ...c, category: "GARMENT_CMT" }]
                    );
                    setPcsForm((prev) => ({ ...prev, toProcessId: c.id }));
                  },
                }}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Execution Mode</label>
              <SmartSelect
                value={pcsForm.isInside ? "IN" : "OUT"}
                allowEmpty={false}
                options={[
                  { value: "IN", label: "Inside Production Line" },
                  { value: "OUT", label: "Outside CMT / Print Party" },
                ]}
                onChange={(val) => setPcsForm({ ...pcsForm, isInside: val === "IN" })}
              />
            </div>
            {pcsForm.isInside ? (
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Production Line</label>
                <SmartSelect
                  value={pcsForm.productionLineId}
                  emptyOptionLabel="None"
                  placeholder="Optional"
                  options={lines.map((l) => ({ value: l.id, label: l.name }))}
                  onChange={(val) => setPcsForm({ ...pcsForm, productionLineId: Number(val) || 0 })}
                  quickAdd={{
                    catalogType: "production_lines",
                    placeholderLabel: "line",
                    onCreated: (c) => {
                      setLines((prev) => (prev.some((x) => x.id === c.id) ? prev : [...prev, c]));
                      setPcsForm((prev) => ({ ...prev, productionLineId: c.id }));
                    },
                  }}
                />
              </div>
            ) : (
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Party / Contractor</label>
                <SmartSelect
                  value={pcsForm.partyId}
                  emptyOptionLabel="None"
                  placeholder="Select Party..."
                  options={filterPartiesByRole(parties, "JOB_WORKER", pcsForm.toProcessId).map((p) => ({
                    value: p.id,
                    label: p.name,
                  }))}
                  onChange={(val) => setPcsForm({ ...pcsForm, partyId: Number(val) || 0 })}
                />
              </div>
            )}
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Shift</label>
              <SmartSelect
                value={pcsForm.shiftId}
                emptyOptionLabel="None"
                placeholder="Optional"
                options={shifts.map((s) => ({ value: s.id, label: s.name }))}
                onChange={(val) => setPcsForm({ ...pcsForm, shiftId: Number(val) || 0 })}
                quickAdd={{
                  catalogType: "shifts",
                  placeholderLabel: "shift",
                  onCreated: (c) => {
                    setShifts((prev) => (prev.some((x) => x.id === c.id) ? prev : [...prev, c]));
                    setPcsForm((prev) => ({ ...prev, shiftId: c.id }));
                  },
                }}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Bundles</label>
              <input type="number" min={0} value={pcsForm.bundles} onChange={(e) => setPcsForm({ ...pcsForm, bundles: sanitizeNumericInput(e.target.value, false) })} placeholder="e.g. 5" className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Weight (Kg)</label>
              <input type="number" step="0.001" value={pcsForm.weightKgs} onChange={(e) => setPcsForm({ ...pcsForm, weightKgs: sanitizeNumericInput(e.target.value, true) })} placeholder="e.g. 45.500" className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm" />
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
              <div key={idx} className="grid grid-cols-2 sm:grid-cols-[1.1fr_0.8fr_0.8fr_0.8fr_0.8fr_auto] gap-2 items-end">
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-0.5">Color Combo</label>
                  <SmartSelect
                    compact
                    value={item.colorComboId}
                    emptyOptionLabel="None"
                    placeholder="Select Combo..."
                    options={colorCombos.map((c) => ({ value: c.id, label: c.name }))}
                    onChange={(val) => {
                      const n = [...pcsForm.items];
                      n[idx] = { ...item, colorComboId: Number(val) || 0 };
                      setPcsForm({ ...pcsForm, items: n });
                    }}
                    quickAdd={{
                      catalogType: "color_combos",
                      placeholderLabel: "color combo",
                      onCreated: (c) => {
                        setColorCombos((prev) => (prev.some((x) => x.id === c.id) ? prev : [...prev, c]));
                        const n = [...pcsForm.items];
                        n[idx] = { ...item, colorComboId: c.id };
                        setPcsForm({ ...pcsForm, items: n });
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
                      const n = [...pcsForm.items];
                      n[idx] = { ...item, sizeId: Number(val) || 0 };
                      setPcsForm({ ...pcsForm, items: n });
                    }}
                    quickAdd={{
                      catalogType: "sizes",
                      placeholderLabel: "size",
                      onCreated: (c) => {
                        setSizes((prev) => (prev.some((x) => x.id === c.id) ? prev : [...prev, c]));
                        const n = [...pcsForm.items];
                        n[idx] = { ...item, sizeId: c.id };
                        setPcsForm({ ...pcsForm, items: n });
                      },
                    }}
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-0.5">Good Qty (Pcs) *</label>
                  <input type="number" min={0} required value={item.goodQty} onChange={(e) => { const n = [...pcsForm.items]; n[idx] = { ...item, goodQty: sanitizeNumericInput(e.target.value, false) }; setPcsForm({ ...pcsForm, items: n }); }} placeholder="e.g. 200" className="w-full px-2 py-1.5 border border-slate-300 rounded text-xs" />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-0.5">Mistake Qty (Pcs)</label>
                  <input type="number" min={0} value={item.mistakeQty} onChange={(e) => { const n = [...pcsForm.items]; n[idx] = { ...item, mistakeQty: sanitizeNumericInput(e.target.value, false) }; setPcsForm({ ...pcsForm, items: n }); }} placeholder="e.g. 0" className="w-full px-2 py-1.5 border border-slate-300 rounded text-xs" />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-0.5">Rate / Pc (₹)</label>
                  <input type="number" step="0.01" value={item.ratePerPc} onChange={(e) => { const n = [...pcsForm.items]; n[idx] = { ...item, ratePerPc: sanitizeNumericInput(e.target.value, true) }; setPcsForm({ ...pcsForm, items: n }); }} placeholder="e.g. 18.00" className="w-full px-2 py-1.5 border border-slate-300 rounded text-xs" />
                </div>
                <div className="pb-1">
                  <button
                    type="button"
                    title="Delete Line"
                    onClick={() => setPcsForm({ ...pcsForm, items: pcsForm.items.filter((_, i) => i !== idx) })}
                    className="text-slate-400 hover:text-red-600 cursor-pointer p-1"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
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
              <SmartSelect
                value={shipForm.orderId}
                allowEmpty={false}
                placeholder="Select Order..."
                options={orders.map(orderToSmartOption)}
                onChange={(val) => setShipForm({ ...shipForm, orderId: Number(val) })}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Buyer *</label>
              <SmartSelect
                value={shipForm.buyerId}
                allowEmpty={false}
                placeholder="Select Buyer..."
                options={filterPartiesByRole(parties, "BUYER").map((p) => ({
                  value: p.id,
                  label: p.name,
                }))}
                onChange={(val) => setShipForm({ ...shipForm, buyerId: Number(val) })}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Shipment Schedule</label>
              <SmartSelect
                value={shipForm.scheduleId}
                emptyOptionLabel="None"
                placeholder="Optional (Marks Shipped)"
                options={schedules.map((s) => ({
                  value: s.id,
                  label: `${s.scheduleNo} (${s.orderNo ?? "Order"} • ${s.status})`,
                }))}
                onChange={(val) => setShipForm({ ...shipForm, scheduleId: Number(val) || 0 })}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Country</label>
              <SmartSelect
                value={shipForm.countryId}
                emptyOptionLabel="None"
                placeholder="Optional"
                options={countries.map((c) => ({ value: c.id, label: c.name }))}
                onChange={(val) => setShipForm({ ...shipForm, countryId: Number(val) || 0 })}
                quickAdd={{
                  catalogType: "countries",
                  placeholderLabel: "country",
                  onCreated: (c) => {
                    setCountries((prev) => (prev.some((x) => x.id === c.id) ? prev : [...prev, c]));
                    setShipForm((prev) => ({ ...prev, countryId: c.id }));
                  },
                }}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Port</label>
              <SmartSelect
                value={shipForm.portId}
                emptyOptionLabel="None"
                placeholder="Optional"
                options={ports.map((p) => ({ value: p.id, label: p.name }))}
                onChange={(val) => setShipForm({ ...shipForm, portId: Number(val) || 0 })}
                quickAdd={{
                  catalogType: "ports",
                  placeholderLabel: "port",
                  onCreated: (c) => {
                    setPorts((prev) => (prev.some((x) => x.id === c.id) ? prev : [...prev, c]));
                    setShipForm((prev) => ({ ...prev, portId: c.id }));
                  },
                }}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Gross Weight (Kg)</label>
              <input type="number" step="0.001" value={shipForm.grossWeightKgs} onChange={(e) => setShipForm({ ...shipForm, grossWeightKgs: sanitizeNumericInput(e.target.value, true) })} placeholder="e.g. 150.500" className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Net Weight (Kg)</label>
              <input type="number" step="0.001" value={shipForm.netWeightKgs} onChange={(e) => setShipForm({ ...shipForm, netWeightKgs: sanitizeNumericInput(e.target.value, true) })} placeholder="e.g. 138.000" className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm" />
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex justify-between items-center">
              <span className="text-xs font-semibold text-slate-600">Carton Packing Lines</span>
              <button type="button" onClick={() => setShipForm({ ...shipForm, items: [...shipForm.items, { colorComboId: 0, sizeId: 0, cartons: "", pcs: "" }] })} className="text-xs text-blue-700 hover:underline">+ Add Line</button>
            </div>
            {shipForm.items.map((item, idx) => (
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
                      const n = [...shipForm.items];
                      n[idx] = { ...item, colorComboId: Number(val) || 0 };
                      setShipForm({ ...shipForm, items: n });
                    }}
                    quickAdd={{
                      catalogType: "color_combos",
                      placeholderLabel: "color combo",
                      onCreated: (c) => {
                        setColorCombos((prev) => (prev.some((x) => x.id === c.id) ? prev : [...prev, c]));
                        const n = [...shipForm.items];
                        n[idx] = { ...item, colorComboId: c.id };
                        setShipForm({ ...shipForm, items: n });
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
                      const n = [...shipForm.items];
                      n[idx] = { ...item, sizeId: Number(val) || 0 };
                      setShipForm({ ...shipForm, items: n });
                    }}
                    quickAdd={{
                      catalogType: "sizes",
                      placeholderLabel: "size",
                      onCreated: (c) => {
                        setSizes((prev) => (prev.some((x) => x.id === c.id) ? prev : [...prev, c]));
                        const n = [...shipForm.items];
                        n[idx] = { ...item, sizeId: c.id };
                        setShipForm({ ...shipForm, items: n });
                      },
                    }}
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-0.5">Cartons</label>
                  <input type="number" min={0} value={item.cartons} onChange={(e) => { const n = [...shipForm.items]; n[idx] = { ...item, cartons: sanitizeNumericInput(e.target.value, false) }; setShipForm({ ...shipForm, items: n }); }} placeholder="e.g. 10" className="w-full px-2 py-1.5 border border-slate-300 rounded text-xs" />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-0.5">Total Pcs *</label>
                  <input type="number" min={1} required value={item.pcs} onChange={(e) => { const n = [...shipForm.items]; n[idx] = { ...item, pcs: sanitizeNumericInput(e.target.value, false) }; setShipForm({ ...shipForm, items: n }); }} placeholder="e.g. 200" className="w-full px-2 py-1.5 border border-slate-300 rounded text-xs" />
                </div>
                <div className="pb-1">
                  <button
                    type="button"
                    title="Delete Line"
                    onClick={() => setShipForm({ ...shipForm, items: shipForm.items.filter((_, i) => i !== idx) })}
                    className="text-slate-400 hover:text-red-600 cursor-pointer p-1"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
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
