"use client";

import { useEffect, useState } from "react";
import { Plus, Save, Scissors, Trash2, X } from "lucide-react";
import { formatDate, formatNumber, sanitizeNumericInput } from "@/lib/utils";
import { filterPartiesByRole, type PartyLookup } from "@/lib/masterFilters";
import { SmartSelect } from "@/components/ui/SmartSelect";
import { useToast } from "@/components/ui/ToastProvider";
import {
  filterFabricsForOrder,
  orderToSmartOption,
  type OrderOptionItem,
} from "@/lib/orderOptions";

interface Lookup {
  id: number;
  name: string;
}

interface PlanRow {
  id: number;
  planNo: string;
  planDate: string;
  orderNo: string | null;
  garmentName: string | null;
  status: string;
  items: { plannedPcs: number; actualPcsWeightGm: string }[];
}

interface EntryRow {
  id: number;
  cutNo: string;
  cutDate: string;
  orderNo: string | null;
  garmentName: string | null;
  isInside: boolean;
  fabrics: { usedRolls: number; usedKgs: string }[];
  pcs: { cutQty: number }[];
}

export default function CuttingPage() {
  const [tab, setTab] = useState<"PLAN" | "PRODUCTION">("PLAN");
  const [plans, setPlans] = useState<PlanRow[]>([]);
  const [entries, setEntries] = useState<EntryRow[]>([]);

  const [orders, setOrders] = useState<OrderOptionItem[]>([]);
  const [garmentTypes, setGarmentTypes] = useState<Lookup[]>([]);
  const [colorCombos, setColorCombos] = useState<Lookup[]>([]);
  const [portions, setPortions] = useState<Lookup[]>([]);
  const [sizes, setSizes] = useState<Lookup[]>([]);
  const [parties, setParties] = useState<PartyLookup[]>([]);
  const [lines, setLines] = useState<Lookup[]>([]);
  const [shifts, setShifts] = useState<Lookup[]>([]);
  const [locations, setLocations] = useState<Lookup[]>([]);
  const [fabrics, setFabrics] = useState<Lookup[]>([]);
  const [yarnCounts, setYarnCounts] = useState<Lookup[]>([]);
  const [colors, setColors] = useState<Lookup[]>([]);
  const [dias, setDias] = useState<Lookup[]>([]);

  const [creatingPlan, setCreatingPlan] = useState(false);
  const [creatingProd, setCreatingProd] = useState(false);
  const toast = useToast();

  const [planForm, setPlanForm] = useState({
    planDate: new Date().toISOString().slice(0, 10),
    orderId: 0,
    garmentTypeId: 0,
    remarks: "",
    items: [{ colorComboId: 0, portionId: 0, sizeId: 0, actualPcsWeightGm: "", plannedPcs: "" }],
  });

  const [prodForm, setProdForm] = useState({
    cutDate: new Date().toISOString().slice(0, 10),
    orderId: 0,
    garmentTypeId: 0,
    isInside: true,
    partyId: 0,
    productionLineId: 0,
    shiftId: 0,
    locationId: 0,
    remarks: "",
    fabrics: [{ fabricId: 0, yarnCountId: 0, colorId: 0, diaId: 0, lotNo: "", usedRolls: "", usedKgs: "" }],
    pcs: [{ colorComboId: 0, sizeId: 0, cutQty: "" }],
  });

  async function reload() {
    const res = await fetch("/api/v1/production/cutting");
    if (res.ok) {
      const data = await res.json();
      setPlans(data.plans);
      setEntries(data.entries);
    }
  }

  useEffect(() => {
    Promise.all([
      fetch("/api/v1/production/cutting").then((r) => (r.ok ? r.json() : null)),
      fetch("/api/v1/masters/bootstrap").then((r) => (r.ok ? r.json() : null)),
      fetch("/api/v1/merchandising/orders").then((r) => (r.ok ? r.json() : null)),
    ]).then(([cData, bData, oData]) => {
      if (cData) {
        setPlans(cData.plans);
        setEntries(cData.entries);
      }
      if (bData) {
        setGarmentTypes(bData.garmentTypes ?? []);
        setColorCombos(bData.colorCombos ?? []);
        setPortions(bData.portions ?? []);
        setSizes(bData.sizes ?? []);
        setParties(bData.parties ?? []);
        setLines(bData.productionLines ?? []);
        setShifts(bData.shifts ?? []);
        setLocations(bData.locations ?? []);
        setFabrics(bData.fabrics ?? []);
        setYarnCounts(bData.yarnCounts ?? []);
        setColors(bData.colors ?? []);
        setDias(bData.diameters ?? []);
      }
      if (oData) setOrders(oData.orders ?? []);
    });
  }, []);

  async function handlePlanSubmit(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/v1/production/cutting", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        kind: "PLAN",
        planDate: planForm.planDate,
        orderId: planForm.orderId,
        garmentTypeId: planForm.garmentTypeId || null,
        remarks: planForm.remarks || null,
        items: planForm.items.map((i) => ({
          colorComboId: i.colorComboId || null,
          portionId: i.portionId || null,
          sizeId: i.sizeId || null,
          actualPcsWeightGm: i.actualPcsWeightGm || "0",
          plannedPcs: Number(i.plannedPcs),
        })),
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      toast.error(data.error ?? "Failed to create cutting plan");
      return;
    }
    toast.success(`Cutting Plan ${data.plan.planNo} created`);
    setCreatingPlan(false);
    await reload();
  }

  async function handleProdSubmit(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/v1/production/cutting", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        kind: "PRODUCTION",
        cutDate: prodForm.cutDate,
        orderId: prodForm.orderId,
        garmentTypeId: prodForm.garmentTypeId || null,
        isInside: prodForm.isInside,
        partyId: prodForm.partyId || null,
        productionLineId: prodForm.productionLineId || null,
        shiftId: prodForm.shiftId || null,
        locationId: prodForm.locationId || null,
        remarks: prodForm.remarks || null,
        fabrics: prodForm.fabrics.map((f) => ({
          fabricId: f.fabricId || null,
          yarnCountId: f.yarnCountId || null,
          colorId: f.colorId || null,
          diaId: f.diaId || null,
          lotNo: f.lotNo || null,
          usedRolls: Number(f.usedRolls || 0),
          usedKgs: f.usedKgs || "0",
        })),
        pcs: prodForm.pcs.map((p) => ({
          colorComboId: p.colorComboId || null,
          sizeId: p.sizeId || null,
          cutQty: Number(p.cutQty),
        })),
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      toast.error(data.error ?? "Failed to post cutting production");
      return;
    }
    toast.success(`Cutting Entry ${data.entry.cutNo} posted (Fabric deducted & Cut Pcs credited to WIP)`);
    setCreatingProd(false);
    await reload();
  }

  const prodOrderFabrics = filterFabricsForOrder(fabrics, orders, prodForm.orderId);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Cutting Plans & Production</h1>
          <p className="text-sm text-slate-500">
            Plan garment piece weights, log fabric consumption, and credit cut panels to WIP ledger
          </p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => {
              setTab("PLAN");
              setCreatingPlan(true);
              setCreatingProd(false);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2 bg-slate-800 hover:bg-slate-900 text-white rounded-lg text-sm font-medium"
          >
            <Plus className="w-4 h-4" /> New Plan
          </button>
          <button
            onClick={() => {
              setTab("PRODUCTION");
              setCreatingProd(true);
              setCreatingPlan(false);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-medium"
          >
            <Scissors className="w-4 h-4" /> Post Cutting Entry
          </button>
        </div>
      </div>

      {creatingPlan && (
        <form onSubmit={handlePlanSubmit} className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold">New Cutting Plan</h2>
            <button type="button" onClick={() => setCreatingPlan(false)} className="text-slate-400">
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Plan Date</label>
              <input
                type="date"
                value={planForm.planDate}
                onChange={(e) => setPlanForm({ ...planForm, planDate: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Order *</label>
              <SmartSelect
                value={planForm.orderId}
                allowEmpty={false}
                placeholder="Select Order..."
                options={orders.map(orderToSmartOption)}
                onChange={(val) => setPlanForm({ ...planForm, orderId: Number(val) })}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Garment Type</label>
              <SmartSelect
                value={planForm.garmentTypeId}
                emptyOptionLabel="None"
                placeholder="Optional"
                options={garmentTypes.map((g) => ({ value: g.id, label: g.name }))}
                onChange={(val) => setPlanForm({ ...planForm, garmentTypeId: Number(val) || 0 })}
                quickAdd={{
                  catalogType: "garment_types",
                  placeholderLabel: "garment type",
                  onCreated: (c) => {
                    setGarmentTypes((prev) => (prev.some((x) => x.id === c.id) ? prev : [...prev, c]));
                    setPlanForm((prev) => ({ ...prev, garmentTypeId: c.id }));
                  },
                }}
              />
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex justify-between items-center">
              <span className="text-xs font-semibold text-slate-600">Plan Rows (Combo / Portion / Size)</span>
              <button
                type="button"
                onClick={() =>
                  setPlanForm({
                    ...planForm,
                    items: [...planForm.items, { colorComboId: 0, portionId: 0, sizeId: 0, actualPcsWeightGm: "", plannedPcs: "" }],
                  })
                }
                className="text-xs text-blue-600 hover:underline"
              >
                + Add Row
              </button>
            </div>
            {planForm.items.map((item, idx) => (
              <div key={idx} className="grid grid-cols-2 sm:grid-cols-[1fr_1fr_0.9fr_0.8fr_0.8fr_auto] gap-2 items-end">
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-0.5">Color Combo</label>
                  <SmartSelect
                    compact
                    value={item.colorComboId}
                    emptyOptionLabel="None"
                    placeholder="Select Combo..."
                    options={colorCombos.map((c) => ({ value: c.id, label: c.name }))}
                    onChange={(val) => {
                      const items = [...planForm.items];
                      items[idx].colorComboId = Number(val) || 0;
                      setPlanForm({ ...planForm, items });
                    }}
                    quickAdd={{
                      catalogType: "color_combos",
                      placeholderLabel: "color combo",
                      onCreated: (c) => {
                        setColorCombos((prev) => (prev.some((x) => x.id === c.id) ? prev : [...prev, c]));
                        const items = [...planForm.items];
                        items[idx].colorComboId = c.id;
                        setPlanForm({ ...planForm, items });
                      },
                    }}
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-0.5">Portion</label>
                  <SmartSelect
                    compact
                    value={item.portionId}
                    emptyOptionLabel="None"
                    placeholder="Select Portion..."
                    options={portions.map((p) => ({ value: p.id, label: p.name }))}
                    onChange={(val) => {
                      const items = [...planForm.items];
                      items[idx].portionId = Number(val) || 0;
                      setPlanForm({ ...planForm, items });
                    }}
                    quickAdd={{
                      catalogType: "portions",
                      placeholderLabel: "portion",
                      onCreated: (c) => {
                        setPortions((prev) => (prev.some((x) => x.id === c.id) ? prev : [...prev, c]));
                        const items = [...planForm.items];
                        items[idx].portionId = c.id;
                        setPlanForm({ ...planForm, items });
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
                      const items = [...planForm.items];
                      items[idx].sizeId = Number(val) || 0;
                      setPlanForm({ ...planForm, items });
                    }}
                    quickAdd={{
                      catalogType: "sizes",
                      placeholderLabel: "size",
                      onCreated: (c) => {
                        setSizes((prev) => (prev.some((x) => x.id === c.id) ? prev : [...prev, c]));
                        const items = [...planForm.items];
                        items[idx].sizeId = c.id;
                        setPlanForm({ ...planForm, items });
                      },
                    }}
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-0.5">Pc Weight (gm)</label>
                  <input
                    type="number"
                    step="0.001"
                    value={item.actualPcsWeightGm}
                    onChange={(e) => {
                      const items = [...planForm.items];
                      items[idx].actualPcsWeightGm = sanitizeNumericInput(e.target.value, true);
                      setPlanForm({ ...planForm, items });
                    }}
                    placeholder="e.g. 180"
                    className="w-full px-2 py-1.5 border border-slate-300 rounded text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-0.5">Planned Pcs *</label>
                  <input
                    type="number"
                    min={1}
                    value={item.plannedPcs}
                    onChange={(e) => {
                      const items = [...planForm.items];
                      items[idx].plannedPcs = sanitizeNumericInput(e.target.value, false);
                      setPlanForm({ ...planForm, items });
                    }}
                    placeholder="e.g. 500"
                    className="w-full px-2 py-1.5 border border-slate-300 rounded text-xs"
                    required
                  />
                </div>
                <div className="pb-1">
                  <button
                    type="button"
                    title="Delete Line"
                    onClick={() =>
                      setPlanForm({ ...planForm, items: planForm.items.filter((_, i) => i !== idx) })
                    }
                    className="text-slate-400 hover:text-red-600 cursor-pointer p-1"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          <button type="submit" className="inline-flex items-center gap-1.5 px-4 py-2 bg-slate-800 text-white rounded-lg text-sm font-medium">
            <Save className="w-4 h-4" /> Save Cutting Plan
          </button>
        </form>
      )}

      {creatingProd && (
        <form onSubmit={handleProdSubmit} className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold">Post Cutting Production Entry</h2>
            <button type="button" onClick={() => setCreatingProd(false)} className="text-slate-400">
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Cut Date</label>
              <input
                type="date"
                value={prodForm.cutDate}
                onChange={(e) => setProdForm({ ...prodForm, cutDate: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Order *</label>
              <SmartSelect
                value={prodForm.orderId}
                allowEmpty={false}
                placeholder="Select Order..."
                options={orders.map(orderToSmartOption)}
                onChange={(val) => setProdForm({ ...prodForm, orderId: Number(val) })}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Garment Type</label>
              <SmartSelect
                value={prodForm.garmentTypeId}
                emptyOptionLabel="None"
                placeholder="Optional"
                options={garmentTypes.map((g) => ({ value: g.id, label: g.name }))}
                onChange={(val) => setProdForm({ ...prodForm, garmentTypeId: Number(val) || 0 })}
                quickAdd={{
                  catalogType: "garment_types",
                  placeholderLabel: "garment type",
                  onCreated: (c) => {
                    setGarmentTypes((prev) => (prev.some((x) => x.id === c.id) ? prev : [...prev, c]));
                    setProdForm((prev) => ({ ...prev, garmentTypeId: c.id }));
                  },
                }}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Cutting Mode</label>
              <SmartSelect
                value={prodForm.isInside ? "IN" : "OUT"}
                allowEmpty={false}
                options={[
                  { value: "IN", label: "In-House Cutting Floor" },
                  { value: "OUT", label: "Outside Job-Work Cutter" },
                ]}
                onChange={(val) => setProdForm({ ...prodForm, isInside: val === "IN" })}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Production Line</label>
              <SmartSelect
                value={prodForm.productionLineId}
                emptyOptionLabel="None"
                placeholder="Optional"
                options={lines.map((l) => ({ value: l.id, label: l.name }))}
                onChange={(val) => setProdForm({ ...prodForm, productionLineId: Number(val) || 0 })}
                quickAdd={{
                  catalogType: "production_lines",
                  placeholderLabel: "line",
                  onCreated: (c) => {
                    setLines((prev) => (prev.some((x) => x.id === c.id) ? prev : [...prev, c]));
                    setProdForm((prev) => ({ ...prev, productionLineId: c.id }));
                  },
                }}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Shift</label>
              <SmartSelect
                value={prodForm.shiftId}
                emptyOptionLabel="None"
                placeholder="Optional"
                options={shifts.map((s) => ({ value: s.id, label: s.name }))}
                onChange={(val) => setProdForm({ ...prodForm, shiftId: Number(val) || 0 })}
                quickAdd={{
                  catalogType: "shifts",
                  placeholderLabel: "shift",
                  onCreated: (c) => {
                    setShifts((prev) => (prev.some((x) => x.id === c.id) ? prev : [...prev, c]));
                    setProdForm((prev) => ({ ...prev, shiftId: c.id }));
                  },
                }}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Store Location (Fabric Out)</label>
              <SmartSelect
                value={prodForm.locationId}
                emptyOptionLabel="Default Store"
                placeholder="Default Store"
                options={locations.map((l) => ({ value: l.id, label: l.name }))}
                onChange={(val) => setProdForm({ ...prodForm, locationId: Number(val) || 0 })}
                quickAdd={{
                  catalogType: "locations",
                  placeholderLabel: "store location",
                  onCreated: (c) => {
                    setLocations((prev) => (prev.some((x) => x.id === c.id) ? prev : [...prev, c]));
                    setProdForm((prev) => ({ ...prev, locationId: c.id }));
                  },
                }}
              />
            </div>
            {!prodForm.isInside && (
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Job-Work Cutter</label>
                <SmartSelect
                  value={prodForm.partyId}
                  emptyOptionLabel="None"
                  placeholder="Select Cutter..."
                  options={filterPartiesByRole(parties, "JOB_WORKER").map((p) => ({
                    value: p.id,
                    label: p.name,
                  }))}
                  onChange={(val) => setProdForm({ ...prodForm, partyId: Number(val) || 0 })}
                />
              </div>
            )}
          </div>

          <div className="space-y-2">
            <div className="flex justify-between items-center">
              <span className="text-xs font-semibold text-slate-600">Fabric Consumed (Deducts Stock Ledger)</span>
              <button
                type="button"
                onClick={() =>
                  setProdForm({
                    ...prodForm,
                    fabrics: [...prodForm.fabrics, { fabricId: 0, yarnCountId: 0, colorId: 0, diaId: 0, lotNo: "", usedRolls: "", usedKgs: "" }],
                  })
                }
                className="text-xs text-blue-600 hover:underline"
              >
                + Add Fabric
              </button>
            </div>
            {prodForm.fabrics.map((f, idx) => (
              <div key={idx} className="grid grid-cols-2 sm:grid-cols-[1fr_0.9fr_0.9fr_0.8fr_0.8fr_0.7fr_0.8fr_auto] gap-2 items-end">
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-0.5">Fabric</label>
                  <SmartSelect
                    compact
                    value={f.fabricId}
                    emptyOptionLabel="None"
                    placeholder="Select Fabric..."
                    options={prodOrderFabrics.map((x) => ({ value: x.id, label: x.name }))}
                    onChange={(val) => {
                      const next = [...prodForm.fabrics];
                      next[idx].fabricId = Number(val) || 0;
                      setProdForm({ ...prodForm, fabrics: next });
                    }}
                    quickAdd={{
                      catalogType: "fabrics",
                      placeholderLabel: "fabric",
                      onCreated: (c) => {
                        setFabrics((prev) => (prev.some((x) => x.id === c.id) ? prev : [...prev, c]));
                        const next = [...prodForm.fabrics];
                        next[idx].fabricId = c.id;
                        setProdForm({ ...prodForm, fabrics: next });
                      },
                    }}
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-0.5">Count</label>
                  <SmartSelect
                    compact
                    value={f.yarnCountId}
                    emptyOptionLabel="None"
                    placeholder="Select Count..."
                    options={yarnCounts.map((x) => ({ value: x.id, label: x.name }))}
                    onChange={(val) => {
                      const next = [...prodForm.fabrics];
                      next[idx].yarnCountId = Number(val) || 0;
                      setProdForm({ ...prodForm, fabrics: next });
                    }}
                    quickAdd={{
                      catalogType: "yarn_counts",
                      placeholderLabel: "yarn count",
                      onCreated: (c) => {
                        setYarnCounts((prev) => (prev.some((x) => x.id === c.id) ? prev : [...prev, c]));
                        const next = [...prodForm.fabrics];
                        next[idx].yarnCountId = c.id;
                        setProdForm({ ...prodForm, fabrics: next });
                      },
                    }}
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-0.5">Color</label>
                  <SmartSelect
                    compact
                    value={f.colorId}
                    emptyOptionLabel="None"
                    placeholder="Select Color..."
                    options={colors.map((x) => ({ value: x.id, label: x.name }))}
                    onChange={(val) => {
                      const next = [...prodForm.fabrics];
                      next[idx].colorId = Number(val) || 0;
                      setProdForm({ ...prodForm, fabrics: next });
                    }}
                    quickAdd={{
                      catalogType: "colors",
                      placeholderLabel: "color",
                      onCreated: (c) => {
                        setColors((prev) => (prev.some((x) => x.id === c.id) ? prev : [...prev, c]));
                        const next = [...prodForm.fabrics];
                        next[idx].colorId = c.id;
                        setProdForm({ ...prodForm, fabrics: next });
                      },
                    }}
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-0.5">Dia</label>
                  <SmartSelect
                    compact
                    value={f.diaId}
                    emptyOptionLabel="None"
                    placeholder="Select Dia..."
                    options={dias.map((x) => ({ value: x.id, label: x.name }))}
                    onChange={(val) => {
                      const next = [...prodForm.fabrics];
                      next[idx].diaId = Number(val) || 0;
                      setProdForm({ ...prodForm, fabrics: next });
                    }}
                    quickAdd={{
                      catalogType: "diameters",
                      placeholderLabel: "dia",
                      onCreated: (c) => {
                        setDias((prev) => (prev.some((x) => x.id === c.id) ? prev : [...prev, c]));
                        const next = [...prodForm.fabrics];
                        next[idx].diaId = c.id;
                        setProdForm({ ...prodForm, fabrics: next });
                      },
                    }}
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-0.5">Lot No</label>
                  <input
                    value={f.lotNo}
                    onChange={(e) => {
                      const next = [...prodForm.fabrics];
                      next[idx].lotNo = e.target.value;
                      setProdForm({ ...prodForm, fabrics: next });
                    }}
                    placeholder="e.g. LOT-12"
                    className="w-full px-2 py-1.5 border border-slate-300 rounded text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-0.5">Used Rolls</label>
                  <input
                    type="number"
                    value={f.usedRolls}
                    onChange={(e) => {
                      const next = [...prodForm.fabrics];
                      next[idx].usedRolls = sanitizeNumericInput(e.target.value, false);
                      setProdForm({ ...prodForm, fabrics: next });
                    }}
                    placeholder="e.g. 2"
                    className="w-full px-2 py-1.5 border border-slate-300 rounded text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-0.5">Used Kgs *</label>
                  <input
                    type="number"
                    step="0.001"
                    value={f.usedKgs}
                    onChange={(e) => {
                      const next = [...prodForm.fabrics];
                      next[idx].usedKgs = sanitizeNumericInput(e.target.value, true);
                      setProdForm({ ...prodForm, fabrics: next });
                    }}
                    placeholder="e.g. 42.500"
                    className="w-full px-2 py-1.5 border border-slate-300 rounded text-xs"
                    required
                  />
                </div>
                <div className="pb-1">
                  <button
                    type="button"
                    title="Delete Line"
                    onClick={() =>
                      setProdForm({
                        ...prodForm,
                        fabrics: prodForm.fabrics.filter((_, i) => i !== idx),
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

          <div className="space-y-2">
            <div className="flex justify-between items-center">
              <span className="text-xs font-semibold text-slate-600">Cut Pieces Produced (Credits Piece WIP Ledger)</span>
              <button
                type="button"
                onClick={() =>
                  setProdForm({
                    ...prodForm,
                    pcs: [...prodForm.pcs, { colorComboId: 0, sizeId: 0, cutQty: "" }],
                  })
                }
                className="text-xs text-blue-600 hover:underline"
              >
                + Add Size Row
              </button>
            </div>
            {prodForm.pcs.map((p, idx) => (
              <div key={idx} className="grid grid-cols-2 sm:grid-cols-[1fr_1fr_0.9fr_auto] gap-2 items-end">
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-0.5">Color Combo</label>
                  <SmartSelect
                    compact
                    value={p.colorComboId}
                    emptyOptionLabel="None"
                    placeholder="Select Combo..."
                    options={colorCombos.map((c) => ({ value: c.id, label: c.name }))}
                    onChange={(val) => {
                      const next = [...prodForm.pcs];
                      next[idx].colorComboId = Number(val) || 0;
                      setProdForm({ ...prodForm, pcs: next });
                    }}
                    quickAdd={{
                      catalogType: "color_combos",
                      placeholderLabel: "color combo",
                      onCreated: (c) => {
                        setColorCombos((prev) => (prev.some((x) => x.id === c.id) ? prev : [...prev, c]));
                        const next = [...prodForm.pcs];
                        next[idx].colorComboId = c.id;
                        setProdForm({ ...prodForm, pcs: next });
                      },
                    }}
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-0.5">Size</label>
                  <SmartSelect
                    compact
                    value={p.sizeId}
                    emptyOptionLabel="None"
                    placeholder="Select Size..."
                    options={sizes.map((s) => ({ value: s.id, label: s.name }))}
                    onChange={(val) => {
                      const next = [...prodForm.pcs];
                      next[idx].sizeId = Number(val) || 0;
                      setProdForm({ ...prodForm, pcs: next });
                    }}
                    quickAdd={{
                      catalogType: "sizes",
                      placeholderLabel: "size",
                      onCreated: (c) => {
                        setSizes((prev) => (prev.some((x) => x.id === c.id) ? prev : [...prev, c]));
                        const next = [...prodForm.pcs];
                        next[idx].sizeId = c.id;
                        setProdForm({ ...prodForm, pcs: next });
                      },
                    }}
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-0.5">Cut Pcs *</label>
                  <input
                    type="number"
                    min={1}
                    value={p.cutQty}
                    onChange={(e) => {
                      const next = [...prodForm.pcs];
                      next[idx].cutQty = sanitizeNumericInput(e.target.value, false);
                      setProdForm({ ...prodForm, pcs: next });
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
                      setProdForm({
                        ...prodForm,
                        pcs: prodForm.pcs.filter((_, i) => i !== idx),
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
            <Save className="w-4 h-4" /> Post Cutting Entry
          </button>
        </form>
      )}

      <div className="flex gap-2 border-b border-slate-200">
        <button
          onClick={() => setTab("PLAN")}
          className={`px-4 py-2 text-sm font-medium border-b-2 ${
            tab === "PLAN" ? "border-blue-600 text-blue-700" : "border-transparent text-slate-500"
          }`}
        >
          Cutting Plans ({plans.length})
        </button>
        <button
          onClick={() => setTab("PRODUCTION")}
          className={`px-4 py-2 text-sm font-medium border-b-2 ${
            tab === "PRODUCTION" ? "border-blue-600 text-blue-700" : "border-transparent text-slate-500"
          }`}
        >
          Cutting Production ({entries.length})
        </button>
      </div>

      {tab === "PLAN" ? (
        <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-slate-600">
              <tr>
                <th className="px-4 py-2.5 text-left">Plan No</th>
                <th className="px-4 py-2.5 text-left">Date</th>
                <th className="px-4 py-2.5 text-left">Order</th>
                <th className="px-4 py-2.5 text-left">Garment</th>
                <th className="px-4 py-2.5 text-right">Planned Pcs</th>
                <th className="px-4 py-2.5 text-left">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {plans.map((p) => {
                const totalPcs = p.items.reduce((s, i) => s + i.plannedPcs, 0);
                return (
                  <tr key={p.id} className="hover:bg-slate-50">
                    <td className="px-4 py-2.5 font-mono font-medium text-blue-700">{p.planNo}</td>
                    <td className="px-4 py-2.5">{formatDate(p.planDate)}</td>
                    <td className="px-4 py-2.5 font-mono">{p.orderNo}</td>
                    <td className="px-4 py-2.5">{p.garmentName ?? "—"}</td>
                    <td className="px-4 py-2.5 text-right font-semibold">{totalPcs}</td>
                    <td className="px-4 py-2.5">{p.status}</td>
                  </tr>
                );
              })}
              {plans.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-slate-400">
                    No cutting plans yet.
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
                <th className="px-4 py-2.5 text-left">Cut No</th>
                <th className="px-4 py-2.5 text-left">Date</th>
                <th className="px-4 py-2.5 text-left">Order</th>
                <th className="px-4 py-2.5 text-left">Mode</th>
                <th className="px-4 py-2.5 text-right">Fabric Used (Kgs)</th>
                <th className="px-4 py-2.5 text-right">Total Cut Pcs</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {entries.map((e) => {
                const usedKgs = e.fabrics.reduce((s, f) => s + Number(f.usedKgs || 0), 0);
                const cutPcs = e.pcs.reduce((s, p) => s + p.cutQty, 0);
                return (
                  <tr key={e.id} className="hover:bg-slate-50">
                    <td className="px-4 py-2.5 font-mono font-medium text-blue-700">{e.cutNo}</td>
                    <td className="px-4 py-2.5">{formatDate(e.cutDate)}</td>
                    <td className="px-4 py-2.5 font-mono">{e.orderNo}</td>
                    <td className="px-4 py-2.5">{e.isInside ? "In-House" : "Job-Work"}</td>
                    <td className="px-4 py-2.5 text-right">{formatNumber(usedKgs, 3)}</td>
                    <td className="px-4 py-2.5 text-right font-semibold">{cutPcs}</td>
                  </tr>
                );
              })}
              {entries.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-slate-400">
                    No cutting entries posted yet.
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
