"use client";

import { Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { EntryPageShell, FormActionBar, FormSection, LineItemsSection } from "@/components/erp/EntryLayout";
import { WorkspaceTabs } from "@/components/ui/tabs";
import { useFormDraft } from "@/hooks/useFormDraft";

import { useEffect, useState } from "react";
import { ClipboardList, Plus, Save, Scissors, Trash2 } from "lucide-react";
import { sanitizeNumericInput } from "@/lib/utils";
import { filterPartiesByRole, type PartyLookup } from "@/lib/masterFilters";
import { SmartSelect } from "@/components/ui/SmartSelect";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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

function CuttingPageInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialKind = searchParams.get("kind") === "PRODUCTION" ? "PRODUCTION" : "PLAN";
  const [kind, setKind] = useState<"PLAN" | "PRODUCTION">(initialKind);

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
  const toast = useToast();

  const [initial_planForm] = useState(() => ({
    planDate: new Date().toISOString().slice(0, 10),
    orderId: 0,
    garmentTypeId: 0,
    remarks: "",
    items: [{ colorComboId: 0, portionId: 0, sizeId: 0, actualPcsWeightGm: "", plannedPcs: "" }],
  }));
  const draft_planForm = useFormDraft("/production/cutting/new:PLAN", initial_planForm);
  const { value: planForm, setValue: setPlanForm } = draft_planForm;

  const [initial_prodForm] = useState(() => ({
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
  }));
  const draft_prodForm = useFormDraft("/production/cutting/new:PRODUCTION", initial_prodForm);
  const { value: prodForm, setValue: setProdForm } = draft_prodForm;

  useEffect(() => {
    Promise.all([
      fetch("/api/v1/masters/bootstrap").then((r) => (r.ok ? r.json() : null)),
      fetch("/api/v1/merchandising/orders").then((r) => (r.ok ? r.json() : null)),
    ]).then(([bData, oData]) => {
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
    clearAllDrafts();
    router.push("/production/cutting");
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
    clearAllDrafts();
    router.push("/production/cutting");
  }

  const prodOrderFabrics = filterFabricsForOrder(fabrics, orders, prodForm.orderId);
  const totalPlannedPcs = planForm.items.reduce((s, i) => s + Number(i.plannedPcs || 0), 0);
  const totalUsedKgs = prodForm.fabrics.reduce((s, f) => s + Number(f.usedKgs || 0), 0);
  const totalCutPcs = prodForm.pcs.reduce((s, p) => s + Number(p.cutQty || 0), 0);

  const isDirty = draft_planForm.isDirty || draft_prodForm.isDirty;
  function clearAllDrafts() {
    draft_planForm.clearDraft();
    draft_prodForm.clearDraft();
  }

  function handleSelectKind(next: "PLAN" | "PRODUCTION") {
    setKind(next);
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      url.searchParams.set("kind", next);
      window.history.replaceState(null, "", url.toString());
    }
  }

  return (
    <EntryPageShell
      title="Cutting Entry Workspace"
      recordsHref="/production/cutting"
      recordsLabel="Cutting Records"
      isDirty={isDirty}
      onDiscardDraft={clearAllDrafts}
      maxWidth="max-w-6xl"
    >
      <WorkspaceTabs
        ariaLabel="Cutting entry type"
        value={kind}
        onChange={handleSelectKind}
        className="-mt-1"
        options={[
          {
            value: "PLAN",
            label: "Cutting Plan",
            icon: ClipboardList,
            hasDraft: draft_planForm.isDirty,
          },
          {
            value: "PRODUCTION",
            label: "Cutting Production",
            icon: Scissors,
            hasDraft: draft_prodForm.isDirty,
          },
        ]}
      />

      {kind === "PLAN" ? (
        <form onSubmit={handlePlanSubmit} className="flex flex-col gap-5">
          <FormSection first title="Plan Header">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">Plan Date</label>
              <input
                type="date"
                value={planForm.planDate}
                onChange={(e) => setPlanForm({ ...planForm, planDate: e.target.value })}
                className="h-9 w-full px-3 py-1.5 border border-input bg-card text-foreground rounded-md text-sm focus-visible:outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/25"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">Order *</label>
              <SmartSelect
                value={planForm.orderId}
                allowEmpty={false}
                placeholder="Select Order..."
                options={orders.map(orderToSmartOption)}
                onChange={(val) => setPlanForm({ ...planForm, orderId: Number(val) })}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">Garment Type</label>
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
          </FormSection>

          <LineItemsSection
            title="Plan Rows"
            count={planForm.items.length}
            action={
              <Button
                type="button"
                variant="outline"
                size="xs"
                onClick={() =>
                  setPlanForm({
                    ...planForm,
                    items: [...planForm.items, { colorComboId: 0, portionId: 0, sizeId: 0, actualPcsWeightGm: "", plannedPcs: "" }],
                  })
                }
              >
                <Plus data-icon="inline-start" /> Add Row
              </Button>
            }
            footer={
              <span>Total Planned Pcs: <strong className="text-foreground font-semibold">{totalPlannedPcs} pcs</strong></span>
            }
          >
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-border bg-muted/25 text-left text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                  <th className="py-2 pl-3 pr-1.5 w-8 text-center">#</th>
                  <th className="py-2 px-1.5 min-w-[160px]">Color Combo</th>
                  <th className="py-2 px-1.5 min-w-[140px]">Portion</th>
                  <th className="py-2 px-1.5 min-w-[120px]">Size</th>
                  <th className="py-2 px-1.5 text-right w-32">Pc Weight (gm)</th>
                  <th className="py-2 px-1.5 text-right w-28">Planned Pcs *</th>
                  <th className="py-2 pl-1 pr-2.5 w-9"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/70">
                {planForm.items.map((item, idx) => (
                  <tr key={idx} className="hover:bg-muted/20">
                    <td className="py-2 pl-3 pr-1.5 text-center text-[11px] text-muted-foreground tabular-nums">
                      {idx + 1}
                    </td>
                    <td className="py-2 px-1.5">
                      <SmartSelect
                        compact
                        value={item.colorComboId}
                        options={colorCombos.map((c) => ({ value: c.id, label: c.name }))}
                        onChange={(val) => {
                          const items = [...planForm.items];
                          items[idx] = { ...item, colorComboId: Number(val) || 0 };
                          setPlanForm({ ...planForm, items });
                        }}
                        quickAdd={{
                          catalogType: "color_combos",
                          placeholderLabel: "color combo",
                          onCreated: (c) => {
                            setColorCombos((prev) => (prev.some((x) => x.id === c.id) ? prev : [...prev, c]));
                            const items = [...planForm.items];
                            items[idx] = { ...item, colorComboId: c.id };
                            setPlanForm({ ...planForm, items });
                          },
                        }}
                      />
                    </td>
                    <td className="py-2 px-1.5">
                      <SmartSelect
                        compact
                        value={item.portionId}
                        options={portions.map((p) => ({ value: p.id, label: p.name }))}
                        onChange={(val) => {
                          const items = [...planForm.items];
                          items[idx] = { ...item, portionId: Number(val) || 0 };
                          setPlanForm({ ...planForm, items });
                        }}
                        quickAdd={{
                          catalogType: "portions",
                          placeholderLabel: "portion",
                          onCreated: (c) => {
                            setPortions((prev) => (prev.some((x) => x.id === c.id) ? prev : [...prev, c]));
                            const items = [...planForm.items];
                            items[idx] = { ...item, portionId: c.id };
                            setPlanForm({ ...planForm, items });
                          },
                        }}
                      />
                    </td>
                    <td className="py-2 px-1.5">
                      <SmartSelect
                        compact
                        value={item.sizeId}
                        options={sizes.map((s) => ({ value: s.id, label: s.name }))}
                        onChange={(val) => {
                          const items = [...planForm.items];
                          items[idx] = { ...item, sizeId: Number(val) || 0 };
                          setPlanForm({ ...planForm, items });
                        }}
                        quickAdd={{
                          catalogType: "sizes",
                          placeholderLabel: "size",
                          onCreated: (c) => {
                            setSizes((prev) => (prev.some((x) => x.id === c.id) ? prev : [...prev, c]));
                            const items = [...planForm.items];
                            items[idx] = { ...item, sizeId: c.id };
                            setPlanForm({ ...planForm, items });
                          },
                        }}
                      />
                    </td>
                    <td className="py-2 px-1.5">
                      <Input
                        aria-label={`Piece Weight line ${idx + 1}`}
                        type="number"
                        step="0.001"
                        value={item.actualPcsWeightGm}
                        onChange={(e) => {
                          const items = [...planForm.items];
                          items[idx] = { ...item, actualPcsWeightGm: sanitizeNumericInput(e.target.value, true) };
                          setPlanForm({ ...planForm, items });
                        }}
                        className="h-8 text-xs text-right tabular-nums"
                      />
                    </td>
                    <td className="py-2 px-1.5">
                      <Input
                        aria-label={`Planned Pcs line ${idx + 1}`}
                        type="number"
                        min={1}
                        value={item.plannedPcs}
                        onChange={(e) => {
                          const items = [...planForm.items];
                          items[idx] = { ...item, plannedPcs: sanitizeNumericInput(e.target.value, false) };
                          setPlanForm({ ...planForm, items });
                        }}
                        className="h-8 text-xs text-right tabular-nums"
                        required
                      />
                    </td>
                    <td className="py-2 pl-1 pr-2.5 text-center">
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-xs"
                        title="Delete Line"
                        aria-label={`Delete line ${idx + 1}`}
                        disabled={planForm.items.length === 1}
                        onClick={() =>
                          setPlanForm({ ...planForm, items: planForm.items.filter((_, i) => i !== idx) })
                        }
                        className="text-muted-foreground hover:text-destructive hover:bg-destructive-subtle"
                      >
                        <Trash2 />
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </LineItemsSection>

          <FormActionBar
            cancelHref="/production/cutting"
            cancelLabel="Back to Cutting Records"
            onReset={isDirty ? clearAllDrafts : undefined}
            summary={`${planForm.items.length} ${planForm.items.length === 1 ? "line" : "lines"} · ${totalPlannedPcs} pcs`}
          >
            <Button type="submit">
              <Save data-icon="inline-start" /> Save Cutting Plan
            </Button>
          </FormActionBar>
        </form>
      ) : (
        <form onSubmit={handleProdSubmit} className="flex flex-col gap-5">
          <FormSection first title="Cutting Entry Header">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">Cut Date</label>
              <input
                type="date"
                value={prodForm.cutDate}
                onChange={(e) => setProdForm({ ...prodForm, cutDate: e.target.value })}
                className="h-9 w-full px-3 py-1.5 border border-input bg-card text-foreground rounded-md text-sm focus-visible:outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/25"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">Order *</label>
              <SmartSelect
                value={prodForm.orderId}
                allowEmpty={false}
                placeholder="Select Order..."
                options={orders.map(orderToSmartOption)}
                onChange={(val) => setProdForm({ ...prodForm, orderId: Number(val) })}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">Garment Type</label>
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
              <label className="block text-xs font-medium text-muted-foreground mb-1">Cutting Mode</label>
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
              <label className="block text-xs font-medium text-muted-foreground mb-1">Production Line</label>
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
              <label className="block text-xs font-medium text-muted-foreground mb-1">Shift</label>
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
              <label className="block text-xs font-medium text-muted-foreground mb-1">Store Location (Fabric Out)</label>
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
                <label className="block text-xs font-medium text-muted-foreground mb-1">Job-Work Cutter</label>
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
          </FormSection>

          <LineItemsSection
            title="Fabric Consumed"
            count={prodForm.fabrics.length}
            action={
              <Button
                type="button"
                variant="outline"
                size="xs"
                onClick={() =>
                  setProdForm({
                    ...prodForm,
                    fabrics: [...prodForm.fabrics, { fabricId: 0, yarnCountId: 0, colorId: 0, diaId: 0, lotNo: "", usedRolls: "", usedKgs: "" }],
                  })
                }
              >
                <Plus data-icon="inline-start" /> Add Fabric
              </Button>
            }
            footer={
              <span>Total Fabric Used: <strong className="text-foreground font-semibold">{totalUsedKgs.toFixed(3)} kg</strong></span>
            }
          >
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-border bg-muted/25 text-left text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                  <th className="py-2 pl-3 pr-1.5 w-8 text-center">#</th>
                  <th className="py-2 px-1.5 min-w-[150px]">Fabric</th>
                  <th className="py-2 px-1.5 min-w-[130px]">Count</th>
                  <th className="py-2 px-1.5 min-w-[120px]">Color</th>
                  <th className="py-2 px-1.5 min-w-[100px]">Dia</th>
                  <th className="py-2 px-1.5 w-24">Lot No</th>
                  <th className="py-2 px-1.5 text-right w-24">Used Rolls</th>
                  <th className="py-2 px-1.5 text-right w-24">Used Kgs *</th>
                  <th className="py-2 pl-1 pr-2.5 w-9"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/70">
                {prodForm.fabrics.map((f, idx) => (
                  <tr key={idx} className="hover:bg-muted/20">
                    <td className="py-2 pl-3 pr-1.5 text-center text-[11px] text-muted-foreground tabular-nums">
                      {idx + 1}
                    </td>
                    <td className="py-2 px-1.5">
                      <SmartSelect
                        compact
                        value={f.fabricId}
                        options={prodOrderFabrics.map((x) => ({ value: x.id, label: x.name }))}
                        onChange={(val) => {
                          const next = [...prodForm.fabrics];
                          next[idx] = { ...f, fabricId: Number(val) || 0 };
                          setProdForm({ ...prodForm, fabrics: next });
                        }}
                        quickAdd={{
                          catalogType: "fabrics",
                          placeholderLabel: "fabric",
                          onCreated: (c) => {
                            setFabrics((prev) => (prev.some((x) => x.id === c.id) ? prev : [...prev, c]));
                            const next = [...prodForm.fabrics];
                            next[idx] = { ...f, fabricId: c.id };
                            setProdForm({ ...prodForm, fabrics: next });
                          },
                        }}
                      />
                    </td>
                    <td className="py-2 px-1.5">
                      <SmartSelect
                        compact
                        value={f.yarnCountId}
                        options={yarnCounts.map((x) => ({ value: x.id, label: x.name }))}
                        onChange={(val) => {
                          const next = [...prodForm.fabrics];
                          next[idx] = { ...f, yarnCountId: Number(val) || 0 };
                          setProdForm({ ...prodForm, fabrics: next });
                        }}
                        quickAdd={{
                          catalogType: "yarn_counts",
                          placeholderLabel: "yarn count",
                          onCreated: (c) => {
                            setYarnCounts((prev) => (prev.some((x) => x.id === c.id) ? prev : [...prev, c]));
                            const next = [...prodForm.fabrics];
                            next[idx] = { ...f, yarnCountId: c.id };
                            setProdForm({ ...prodForm, fabrics: next });
                          },
                        }}
                      />
                    </td>
                    <td className="py-2 px-1.5">
                      <SmartSelect
                        compact
                        value={f.colorId}
                        options={colors.map((x) => ({ value: x.id, label: x.name }))}
                        onChange={(val) => {
                          const next = [...prodForm.fabrics];
                          next[idx] = { ...f, colorId: Number(val) || 0 };
                          setProdForm({ ...prodForm, fabrics: next });
                        }}
                        quickAdd={{
                          catalogType: "colors",
                          placeholderLabel: "color",
                          onCreated: (c) => {
                            setColors((prev) => (prev.some((x) => x.id === c.id) ? prev : [...prev, c]));
                            const next = [...prodForm.fabrics];
                            next[idx] = { ...f, colorId: c.id };
                            setProdForm({ ...prodForm, fabrics: next });
                          },
                        }}
                      />
                    </td>
                    <td className="py-2 px-1.5">
                      <SmartSelect
                        compact
                        value={f.diaId}
                        options={dias.map((x) => ({ value: x.id, label: x.name }))}
                        onChange={(val) => {
                          const next = [...prodForm.fabrics];
                          next[idx] = { ...f, diaId: Number(val) || 0 };
                          setProdForm({ ...prodForm, fabrics: next });
                        }}
                        quickAdd={{
                          catalogType: "diameters",
                          placeholderLabel: "dia",
                          onCreated: (c) => {
                            setDias((prev) => (prev.some((x) => x.id === c.id) ? prev : [...prev, c]));
                            const next = [...prodForm.fabrics];
                            next[idx] = { ...f, diaId: c.id };
                            setProdForm({ ...prodForm, fabrics: next });
                          },
                        }}
                      />
                    </td>
                    <td className="py-2 px-1.5">
                      <Input
                        aria-label={`Lot No fabric line ${idx + 1}`}
                        value={f.lotNo}
                        onChange={(e) => {
                          const next = [...prodForm.fabrics];
                          next[idx] = { ...f, lotNo: e.target.value };
                          setProdForm({ ...prodForm, fabrics: next });
                        }}
                        className="h-8 text-xs"
                      />
                    </td>
                    <td className="py-2 px-1.5">
                      <Input
                        aria-label={`Used Rolls line ${idx + 1}`}
                        type="number"
                        value={f.usedRolls}
                        onChange={(e) => {
                          const next = [...prodForm.fabrics];
                          next[idx] = { ...f, usedRolls: sanitizeNumericInput(e.target.value, false) };
                          setProdForm({ ...prodForm, fabrics: next });
                        }}
                        className="h-8 text-xs text-right tabular-nums"
                      />
                    </td>
                    <td className="py-2 px-1.5">
                      <Input
                        aria-label={`Used Kgs line ${idx + 1}`}
                        type="number"
                        step="0.001"
                        value={f.usedKgs}
                        onChange={(e) => {
                          const next = [...prodForm.fabrics];
                          next[idx] = { ...f, usedKgs: sanitizeNumericInput(e.target.value, true) };
                          setProdForm({ ...prodForm, fabrics: next });
                        }}
                        className="h-8 text-xs text-right tabular-nums"
                        required
                      />
                    </td>
                    <td className="py-2 pl-1 pr-2.5 text-center">
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-xs"
                        title="Delete Line"
                        aria-label={`Delete fabric line ${idx + 1}`}
                        disabled={prodForm.fabrics.length === 1}
                        onClick={() =>
                          setProdForm({
                            ...prodForm,
                            fabrics: prodForm.fabrics.filter((_, i) => i !== idx),
                          })
                        }
                        className="text-muted-foreground hover:text-destructive hover:bg-destructive-subtle"
                      >
                        <Trash2 />
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </LineItemsSection>

          <LineItemsSection
            title="Cut Pieces Produced"
            count={prodForm.pcs.length}
            action={
              <Button
                type="button"
                variant="outline"
                size="xs"
                onClick={() =>
                  setProdForm({
                    ...prodForm,
                    pcs: [...prodForm.pcs, { colorComboId: 0, sizeId: 0, cutQty: "" }],
                  })
                }
              >
                <Plus data-icon="inline-start" /> Add Size Row
              </Button>
            }
            footer={
              <span>Total Cut Pieces: <strong className="text-foreground font-semibold">{totalCutPcs} pcs</strong></span>
            }
          >
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-border bg-muted/25 text-left text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                  <th className="py-2 pl-3 pr-1.5 w-8 text-center">#</th>
                  <th className="py-2 px-1.5 min-w-[200px]">Color Combo</th>
                  <th className="py-2 px-1.5 min-w-[140px]">Size</th>
                  <th className="py-2 px-1.5 text-right w-32">Cut Pcs *</th>
                  <th className="py-2 pl-1 pr-2.5 w-9"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/70">
                {prodForm.pcs.map((p, idx) => (
                  <tr key={idx} className="hover:bg-muted/20">
                    <td className="py-2 pl-3 pr-1.5 text-center text-[11px] text-muted-foreground tabular-nums">
                      {idx + 1}
                    </td>
                    <td className="py-2 px-1.5">
                      <SmartSelect
                        compact
                        value={p.colorComboId}
                        options={colorCombos.map((c) => ({ value: c.id, label: c.name }))}
                        onChange={(val) => {
                          const next = [...prodForm.pcs];
                          next[idx] = { ...p, colorComboId: Number(val) || 0 };
                          setProdForm({ ...prodForm, pcs: next });
                        }}
                        quickAdd={{
                          catalogType: "color_combos",
                          placeholderLabel: "color combo",
                          onCreated: (c) => {
                            setColorCombos((prev) => (prev.some((x) => x.id === c.id) ? prev : [...prev, c]));
                            const next = [...prodForm.pcs];
                            next[idx] = { ...p, colorComboId: c.id };
                            setProdForm({ ...prodForm, pcs: next });
                          },
                        }}
                      />
                    </td>
                    <td className="py-2 px-1.5">
                      <SmartSelect
                        compact
                        value={p.sizeId}
                        options={sizes.map((s) => ({ value: s.id, label: s.name }))}
                        onChange={(val) => {
                          const next = [...prodForm.pcs];
                          next[idx] = { ...p, sizeId: Number(val) || 0 };
                          setProdForm({ ...prodForm, pcs: next });
                        }}
                        quickAdd={{
                          catalogType: "sizes",
                          placeholderLabel: "size",
                          onCreated: (c) => {
                            setSizes((prev) => (prev.some((x) => x.id === c.id) ? prev : [...prev, c]));
                            const next = [...prodForm.pcs];
                            next[idx] = { ...p, sizeId: c.id };
                            setProdForm({ ...prodForm, pcs: next });
                          },
                        }}
                      />
                    </td>
                    <td className="py-2 px-1.5">
                      <Input
                        aria-label={`Cut Pcs line ${idx + 1}`}
                        type="number"
                        min={1}
                        value={p.cutQty}
                        onChange={(e) => {
                          const next = [...prodForm.pcs];
                          next[idx] = { ...p, cutQty: sanitizeNumericInput(e.target.value, false) };
                          setProdForm({ ...prodForm, pcs: next });
                        }}
                        className="h-8 text-xs text-right tabular-nums"
                        required
                      />
                    </td>
                    <td className="py-2 pl-1 pr-2.5 text-center">
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-xs"
                        title="Delete Line"
                        aria-label={`Delete piece line ${idx + 1}`}
                        disabled={prodForm.pcs.length === 1}
                        onClick={() =>
                          setProdForm({
                            ...prodForm,
                            pcs: prodForm.pcs.filter((_, i) => i !== idx),
                          })
                        }
                        className="text-muted-foreground hover:text-destructive hover:bg-destructive-subtle"
                      >
                        <Trash2 />
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </LineItemsSection>

          <FormActionBar
            cancelHref="/production/cutting"
            cancelLabel="Back to Cutting Records"
            onReset={isDirty ? clearAllDrafts : undefined}
            summary={`${totalUsedKgs.toFixed(3)} kg used · ${totalCutPcs} pcs cut`}
          >
            <Button type="submit">
              <Save data-icon="inline-start" /> Post Cutting Entry
            </Button>
          </FormActionBar>
        </form>
      )}
    </EntryPageShell>
  );
}

export default function CuttingPage() {
  return (
    <Suspense fallback={<div className="p-6 text-xs text-muted-foreground">Loading entry form...</div>}>
      <CuttingPageInner />
    </Suspense>
  );
}
