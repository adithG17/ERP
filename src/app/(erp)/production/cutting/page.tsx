"use client";

import { useEffect, useState } from "react";
import { Plus, Save, Scissors, X } from "lucide-react";
import { formatDate, formatNumber } from "@/lib/utils";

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

  const [orders, setOrders] = useState<{ id: number; orderNo: string }[]>([]);
  const [garmentTypes, setGarmentTypes] = useState<Lookup[]>([]);
  const [colorCombos, setColorCombos] = useState<Lookup[]>([]);
  const [portions, setPortions] = useState<Lookup[]>([]);
  const [sizes, setSizes] = useState<Lookup[]>([]);
  const [parties, setParties] = useState<Lookup[]>([]);
  const [lines, setLines] = useState<Lookup[]>([]);
  const [shifts, setShifts] = useState<Lookup[]>([]);
  const [locations, setLocations] = useState<Lookup[]>([]);
  const [fabrics, setFabrics] = useState<Lookup[]>([]);
  const [yarnCounts, setYarnCounts] = useState<Lookup[]>([]);
  const [colors, setColors] = useState<Lookup[]>([]);
  const [dias, setDias] = useState<Lookup[]>([]);

  const [creatingPlan, setCreatingPlan] = useState(false);
  const [creatingProd, setCreatingProd] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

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
    setErr(null);
    setMsg(null);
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
      setErr(data.error ?? "Failed to create cutting plan");
      return;
    }
    setMsg(`Cutting Plan ${data.plan.planNo} created`);
    setCreatingPlan(false);
    await reload();
  }

  async function handleProdSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErr(null);
    setMsg(null);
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
      setErr(data.error ?? "Failed to post cutting production");
      return;
    }
    setMsg(`Cutting Entry ${data.entry.cutNo} posted (Fabric deducted & Cut Pcs credited to WIP)`);
    setCreatingProd(false);
    await reload();
  }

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
              <select
                value={planForm.orderId}
                onChange={(e) => setPlanForm({ ...planForm, orderId: Number(e.target.value) })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                required
              >
                <option value={0}>Select Order...</option>
                {orders.map((o) => (
                  <option key={o.id} value={o.id}>{o.orderNo}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Garment Type</label>
              <select
                value={planForm.garmentTypeId}
                onChange={(e) => setPlanForm({ ...planForm, garmentTypeId: Number(e.target.value) })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
              >
                <option value={0}>Optional</option>
                {garmentTypes.map((g) => (
                  <option key={g.id} value={g.id}>{g.name}</option>
                ))}
              </select>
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
              <div key={idx} className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-0.5">Color Combo</label>
                  <select
                    value={item.colorComboId}
                    onChange={(e) => {
                      const items = [...planForm.items];
                      items[idx].colorComboId = Number(e.target.value);
                      setPlanForm({ ...planForm, items });
                    }}
                    className="w-full px-2 py-1.5 border border-slate-300 rounded text-xs"
                  >
                    <option value={0}>Select Combo...</option>
                    {colorCombos.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-0.5">Portion</label>
                  <select
                    value={item.portionId}
                    onChange={(e) => {
                      const items = [...planForm.items];
                      items[idx].portionId = Number(e.target.value);
                      setPlanForm({ ...planForm, items });
                    }}
                    className="w-full px-2 py-1.5 border border-slate-300 rounded text-xs"
                  >
                    <option value={0}>Select Portion...</option>
                    {portions.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-0.5">Size</label>
                  <select
                    value={item.sizeId}
                    onChange={(e) => {
                      const items = [...planForm.items];
                      items[idx].sizeId = Number(e.target.value);
                      setPlanForm({ ...planForm, items });
                    }}
                    className="w-full px-2 py-1.5 border border-slate-300 rounded text-xs"
                  >
                    <option value={0}>Select Size...</option>
                    {sizes.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-0.5">Pc Weight (gm)</label>
                  <input
                    type="number"
                    step="0.001"
                    value={item.actualPcsWeightGm}
                    onChange={(e) => {
                      const items = [...planForm.items];
                      items[idx].actualPcsWeightGm = e.target.value;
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
                      items[idx].plannedPcs = e.target.value;
                      setPlanForm({ ...planForm, items });
                    }}
                    placeholder="e.g. 500"
                    className="w-full px-2 py-1.5 border border-slate-300 rounded text-xs"
                    required
                  />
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
              <select
                value={prodForm.orderId}
                onChange={(e) => setProdForm({ ...prodForm, orderId: Number(e.target.value) })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                required
              >
                <option value={0}>Select Order...</option>
                {orders.map((o) => <option key={o.id} value={o.id}>{o.orderNo}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Garment Type</label>
              <select
                value={prodForm.garmentTypeId}
                onChange={(e) => setProdForm({ ...prodForm, garmentTypeId: Number(e.target.value) })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
              >
                <option value={0}>Optional</option>
                {garmentTypes.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Cutting Mode</label>
              <select
                value={prodForm.isInside ? "IN" : "OUT"}
                onChange={(e) => setProdForm({ ...prodForm, isInside: e.target.value === "IN" })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
              >
                <option value="IN">In-House Cutting Floor</option>
                <option value="OUT">Outside Job-Work Cutter</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Production Line</label>
              <select
                value={prodForm.productionLineId}
                onChange={(e) => setProdForm({ ...prodForm, productionLineId: Number(e.target.value) })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
              >
                <option value={0}>Optional</option>
                {lines.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Shift</label>
              <select
                value={prodForm.shiftId}
                onChange={(e) => setProdForm({ ...prodForm, shiftId: Number(e.target.value) })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
              >
                <option value={0}>Optional</option>
                {shifts.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Store Location (Fabric Out)</label>
              <select
                value={prodForm.locationId}
                onChange={(e) => setProdForm({ ...prodForm, locationId: Number(e.target.value) })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
              >
                <option value={0}>Default Store</option>
                {locations.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
              </select>
            </div>
            {!prodForm.isInside && (
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Job-Work Cutter</label>
                <select
                  value={prodForm.partyId}
                  onChange={(e) => setProdForm({ ...prodForm, partyId: Number(e.target.value) })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                >
                  <option value={0}>Select Cutter...</option>
                  {parties.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                </select>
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
              <div key={idx} className="grid grid-cols-2 sm:grid-cols-7 gap-2">
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-0.5">Fabric</label>
                  <select
                    value={f.fabricId}
                    onChange={(e) => {
                      const next = [...prodForm.fabrics];
                      next[idx].fabricId = Number(e.target.value);
                      setProdForm({ ...prodForm, fabrics: next });
                    }}
                    className="w-full px-2 py-1.5 border border-slate-300 rounded text-xs"
                  >
                    <option value={0}>Select Fabric...</option>
                    {fabrics.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-0.5">Count</label>
                  <select
                    value={f.yarnCountId}
                    onChange={(e) => {
                      const next = [...prodForm.fabrics];
                      next[idx].yarnCountId = Number(e.target.value);
                      setProdForm({ ...prodForm, fabrics: next });
                    }}
                    className="w-full px-2 py-1.5 border border-slate-300 rounded text-xs"
                  >
                    <option value={0}>Select Count...</option>
                    {yarnCounts.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-0.5">Color</label>
                  <select
                    value={f.colorId}
                    onChange={(e) => {
                      const next = [...prodForm.fabrics];
                      next[idx].colorId = Number(e.target.value);
                      setProdForm({ ...prodForm, fabrics: next });
                    }}
                    className="w-full px-2 py-1.5 border border-slate-300 rounded text-xs"
                  >
                    <option value={0}>Select Color...</option>
                    {colors.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-0.5">Dia</label>
                  <select
                    value={f.diaId}
                    onChange={(e) => {
                      const next = [...prodForm.fabrics];
                      next[idx].diaId = Number(e.target.value);
                      setProdForm({ ...prodForm, fabrics: next });
                    }}
                    className="w-full px-2 py-1.5 border border-slate-300 rounded text-xs"
                  >
                    <option value={0}>Select Dia...</option>
                    {dias.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
                  </select>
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
                      next[idx].usedRolls = e.target.value;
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
                      next[idx].usedKgs = e.target.value;
                      setProdForm({ ...prodForm, fabrics: next });
                    }}
                    placeholder="e.g. 42.500"
                    className="w-full px-2 py-1.5 border border-slate-300 rounded text-xs"
                    required
                  />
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
              <div key={idx} className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-0.5">Color Combo</label>
                  <select
                    value={p.colorComboId}
                    onChange={(e) => {
                      const next = [...prodForm.pcs];
                      next[idx].colorComboId = Number(e.target.value);
                      setProdForm({ ...prodForm, pcs: next });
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
                    value={p.sizeId}
                    onChange={(e) => {
                      const next = [...prodForm.pcs];
                      next[idx].sizeId = Number(e.target.value);
                      setProdForm({ ...prodForm, pcs: next });
                    }}
                    className="w-full px-2 py-1.5 border border-slate-300 rounded text-xs"
                  >
                    <option value={0}>Select Size...</option>
                    {sizes.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-0.5">Cut Pcs *</label>
                  <input
                    type="number"
                    min={1}
                    value={p.cutQty}
                    onChange={(e) => {
                      const next = [...prodForm.pcs];
                      next[idx].cutQty = e.target.value;
                      setProdForm({ ...prodForm, pcs: next });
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
