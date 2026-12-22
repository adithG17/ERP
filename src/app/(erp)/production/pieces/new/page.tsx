"use client";

import { useRouter } from "next/navigation";
import { EntryPageShell, FormActionBar, FormSection, LineItemsSection } from "@/components/erp/EntryLayout";
import { useFormDraft } from "@/hooks/useFormDraft";

import { useEffect, useState } from "react";
import { Plus, Save, Trash2 } from "lucide-react";
import { sanitizeNumericInput } from "@/lib/utils";
import {
  filterPartiesByRole,
  filterProcessesByCategory,
  type PartyLookup,
  type ProcessLookup,
} from "@/lib/masterFilters";
import { SmartSelect } from "@/components/ui/SmartSelect";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/ToastProvider";
import { orderToSmartOption, type OrderOptionItem } from "@/lib/orderOptions";

interface Lookup {
  id: number;
  name: string;
}

export default function PieceMovementsPage() {
  const [orders, setOrders] = useState<OrderOptionItem[]>([]);
  const [parties, setParties] = useState<PartyLookup[]>([]);
  const [lines, setLines] = useState<Lookup[]>([]);
  const [shifts, setShifts] = useState<Lookup[]>([]);
  const [processes, setProcesses] = useState<ProcessLookup[]>([]);
  const [colorCombos, setColorCombos] = useState<Lookup[]>([]);
  const [sizes, setSizes] = useState<Lookup[]>([]);
  const toast = useToast();
  const router = useRouter();

  const [initialForm] = useState(() => ({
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
    partyDcNo: "",
    vehicleNo: "",
    bundleCode: "",
    remarks: "",
    items: [{ colorComboId: 0, sizeId: 0, goodQty: "", mistakeQty: "", ratePerPc: "" }],
  }));
  const { value: form, setValue: setForm, clearDraft, isDirty } = useFormDraft("/production/pieces/new", initialForm);

  useEffect(() => {
    Promise.all([
      fetch("/api/v1/masters/bootstrap").then((r) => (r.ok ? r.json() : null)),
      fetch("/api/v1/merchandising/orders").then((r) => (r.ok ? r.json() : null)),
    ]).then(([bData, oData]) => {
      if (bData) {
        setParties(bData.parties ?? []);
        setLines(bData.productionLines ?? []);
        setShifts(bData.shifts ?? []);
        setProcesses(filterProcessesByCategory(bData.processes ?? [], "GARMENT_CMT"));
        setColorCombos(bData.colorCombos ?? []);
        setSizes(bData.sizes ?? []);
      }
      if (oData) setOrders(oData.orders ?? []);
    });
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/v1/production/pieces", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...form,
        partyId: form.partyId || null,
        productionLineId: form.productionLineId || null,
        shiftId: form.shiftId || null,
        fromProcessId: form.fromProcessId || null,
        bundles: Number(form.bundles || 0),
        weightKgs: form.weightKgs || "0",
        partyDcNo: form.partyDcNo || null,
        vehicleNo: form.vehicleNo || null,
        bundleCode: form.bundleCode || null,
        remarks: form.remarks || null,
        items: form.items.map((i) => ({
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
      toast.error(data.error ?? "Failed to post piece movement");
      return;
    }
    toast.success(`Piece Document ${data.movement.docNo} posted to WIP ledger`);
    clearDraft();
    router.push("/production/pieces");
  }

  const totalGood = form.items.reduce((sum, i) => sum + Number(i.goodQty || 0), 0);
  const totalMistake = form.items.reduce((sum, i) => sum + Number(i.mistakeQty || 0), 0);

  return (
    <EntryPageShell
      title="Post Piece / Bit Movement"
      recordsHref="/production/pieces"
      recordsLabel="Piece Movements"
      isDirty={isDirty}
      onDiscardDraft={clearDraft}
      maxWidth="max-w-6xl"
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-5">
        <FormSection first title="Movement Header">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">Doc Date</label>
              <input
                type="date"
                value={form.docDate}
                onChange={(e) => setForm({ ...form, docDate: e.target.value })}
                className="h-9 w-full px-3 py-1.5 border border-input bg-card text-foreground rounded-md text-sm focus-visible:outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/25"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">Movement Type</label>
              <SmartSelect
                value={form.movementType}
                allowEmpty={false}
                options={[
                  { value: "PIECE_DELIVERY", label: "PIECE_DELIVERY (Issue to Dept/Party)" },
                  { value: "PIECE_RECEIPT", label: "PIECE_RECEIPT (Receive Completed)" },
                  { value: "BIT_DELIVERY", label: "BIT_DELIVERY (Cut Panel Issue)" },
                  { value: "BIT_RECEIPT", label: "BIT_RECEIPT (Panel Receipt)" },
                ]}
                onChange={(val) => setForm({ ...form, movementType: String(val) })}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">Order *</label>
              <SmartSelect
                value={form.orderId}
                allowEmpty={false}
                placeholder="Select Order..."
                options={orders.map(orderToSmartOption)}
                onChange={(val) => setForm({ ...form, orderId: Number(val) })}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">From Process</label>
              <SmartSelect
                value={form.fromProcessId}
                emptyOptionLabel="None"
                placeholder="Optional (e.g. Cutting)"
                options={processes.map((p) => ({ value: p.id, label: p.name }))}
                onChange={(val) => setForm({ ...form, fromProcessId: Number(val) || 0 })}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">To Process *</label>
              <SmartSelect
                value={form.toProcessId}
                allowEmpty={false}
                placeholder="Select Process..."
                options={processes.map((p) => ({ value: p.id, label: p.name }))}
                onChange={(val) => {
                  const nextProcessId = Number(val);
                  const validParties = filterPartiesByRole(parties, "JOB_WORKER", nextProcessId);
                  const partyValid = validParties.some((p) => p.id === form.partyId);
                  setForm({
                    ...form,
                    toProcessId: nextProcessId,
                    partyId: partyValid ? form.partyId : 0,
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
                    setForm((prev) => ({ ...prev, toProcessId: c.id }));
                  },
                }}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">Mode</label>
              <SmartSelect
                value={form.isInside ? "IN" : "OUT"}
                allowEmpty={false}
                options={[
                  { value: "IN", label: "Inside Line" },
                  { value: "OUT", label: "Outside Job-Work" },
                ]}
                onChange={(val) => setForm({ ...form, isInside: val === "IN" })}
              />
            </div>
            {form.isInside ? (
              <div>
                <label className="block text-xs font-medium text-muted-foreground mb-1">Line</label>
                <SmartSelect
                  value={form.productionLineId}
                  emptyOptionLabel="None"
                  placeholder="Optional"
                  options={lines.map((l) => ({ value: l.id, label: l.name }))}
                  onChange={(val) => setForm({ ...form, productionLineId: Number(val) || 0 })}
                  quickAdd={{
                    catalogType: "production_lines",
                    placeholderLabel: "line",
                    onCreated: (c) => {
                      setLines((prev) => (prev.some((x) => x.id === c.id) ? prev : [...prev, c]));
                      setForm((prev) => ({ ...prev, productionLineId: c.id }));
                    },
                  }}
                />
              </div>
            ) : (
              <div>
                <label className="block text-xs font-medium text-muted-foreground mb-1">Party</label>
                <SmartSelect
                  value={form.partyId}
                  emptyOptionLabel="None"
                  placeholder="Select Party..."
                  options={filterPartiesByRole(parties, "JOB_WORKER", form.toProcessId).map((p) => ({
                    value: p.id,
                    label: p.name,
                  }))}
                  onChange={(val) => setForm({ ...form, partyId: Number(val) || 0 })}
                />
              </div>
            )}
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">Shift</label>
              <SmartSelect
                value={form.shiftId}
                emptyOptionLabel="None"
                placeholder="Optional"
                options={shifts.map((s) => ({ value: s.id, label: s.name }))}
                onChange={(val) => setForm({ ...form, shiftId: Number(val) || 0 })}
                quickAdd={{
                  catalogType: "shifts",
                  placeholderLabel: "shift",
                  onCreated: (c) => {
                    setShifts((prev) => (prev.some((x) => x.id === c.id) ? prev : [...prev, c]));
                    setForm((prev) => ({ ...prev, shiftId: c.id }));
                  },
                }}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">Bundles</label>
              <input
                type="number"
                placeholder="e.g. 5"
                value={form.bundles}
                onChange={(e) => setForm({ ...form, bundles: e.target.value })}
                className="h-9 w-full px-3 py-1.5 border border-input bg-card text-foreground rounded-md text-sm focus-visible:outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/25"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">Bundle / PMS Tag</label>
              <input
                value={form.bundleCode}
                onChange={(e) => setForm({ ...form, bundleCode: e.target.value })}
                placeholder="e.g. BDL-001"
                className="h-9 w-full px-3 py-1.5 border border-input bg-card text-foreground rounded-md text-sm focus-visible:outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/25"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">Party DC No</label>
              <input
                value={form.partyDcNo}
                onChange={(e) => setForm({ ...form, partyDcNo: e.target.value })}
                className="h-9 w-full px-3 py-1.5 border border-input bg-card text-foreground rounded-md text-sm focus-visible:outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/25"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">Vehicle No</label>
              <input
                value={form.vehicleNo}
                onChange={(e) => setForm({ ...form, vehicleNo: e.target.value })}
                className="h-9 w-full px-3 py-1.5 border border-input bg-card text-foreground rounded-md text-sm focus-visible:outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/25"
              />
            </div>
          </div>
        </FormSection>

        <LineItemsSection
          title="Piece Lines"
          count={form.items.length}
          action={
            <Button
              type="button"
              variant="outline"
              size="xs"
              onClick={() =>
                setForm({
                  ...form,
                  items: [
                    ...form.items,
                    { colorComboId: 0, sizeId: 0, goodQty: "", mistakeQty: "", ratePerPc: "" },
                  ],
                })
              }
            >
              <Plus data-icon="inline-start" /> Add Line
            </Button>
          }
          footer={
            <>
              <span>Total Mistake: <strong className="text-foreground font-semibold">{totalMistake} pcs</strong></span>
              <span>Total Good: <strong className="text-foreground font-semibold">{totalGood} pcs</strong></span>
            </>
          }
        >
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-border bg-muted/25 text-left text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                <th className="py-2 pl-3 pr-1.5 w-8 text-center">#</th>
                <th className="py-2 px-1.5 min-w-[170px]">Color Combo</th>
                <th className="py-2 px-1.5 min-w-[130px]">Size</th>
                <th className="py-2 px-1.5 w-[124px] text-right">Good Qty (Pcs) *</th>
                <th className="py-2 px-1.5 w-[124px] text-right">Mistake Qty</th>
                <th className="py-2 px-1.5 w-[112px] text-right">Rate / Pc (₹)</th>
                <th className="py-2 pl-1 pr-2.5 w-9"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/70">
              {form.items.map((item, idx) => (
                <tr key={idx} className="hover:bg-muted/20">
                  <td className="py-2 pl-3 pr-1.5 text-center text-[11px] text-muted-foreground tabular-nums">
                    {idx + 1}
                  </td>
                  <td className="py-2 px-1.5">
                    <SmartSelect
                      compact
                      value={item.colorComboId}
                      emptyOptionLabel="None"
                      placeholder="Combo..."
                      options={colorCombos.map((c) => ({ value: c.id, label: c.name }))}
                      onChange={(val) => {
                        const next = [...form.items];
                        next[idx] = { ...item, colorComboId: Number(val) || 0 };
                        setForm({ ...form, items: next });
                      }}
                      quickAdd={{
                        catalogType: "color_combos",
                        placeholderLabel: "color combo",
                        onCreated: (c) => {
                          setColorCombos((prev) => (prev.some((x) => x.id === c.id) ? prev : [...prev, c]));
                          const next = [...form.items];
                          next[idx] = { ...item, colorComboId: c.id };
                          setForm({ ...form, items: next });
                        },
                      }}
                    />
                  </td>
                  <td className="py-2 px-1.5">
                    <SmartSelect
                      compact
                      value={item.sizeId}
                      emptyOptionLabel="None"
                      placeholder="Size..."
                      options={sizes.map((s) => ({ value: s.id, label: s.name }))}
                      onChange={(val) => {
                        const next = [...form.items];
                        next[idx] = { ...item, sizeId: Number(val) || 0 };
                        setForm({ ...form, items: next });
                      }}
                      quickAdd={{
                        catalogType: "sizes",
                        placeholderLabel: "size",
                        onCreated: (c) => {
                          setSizes((prev) => (prev.some((x) => x.id === c.id) ? prev : [...prev, c]));
                          const next = [...form.items];
                          next[idx] = { ...item, sizeId: c.id };
                          setForm({ ...form, items: next });
                        },
                      }}
                    />
                  </td>
                  <td className="py-2 px-1.5">
                    <Input
                      aria-label={`Good Qty line ${idx + 1}`}
                      type="number"
                      min={0}
                      required
                      value={item.goodQty}
                      onChange={(e) => {
                        const next = [...form.items];
                        next[idx] = { ...item, goodQty: sanitizeNumericInput(e.target.value, false) };
                        setForm({ ...form, items: next });
                      }}
                      placeholder="200"
                      className="h-8 text-xs text-right tabular-nums"
                    />
                  </td>
                  <td className="py-2 px-1.5">
                    <Input
                      aria-label={`Mistake Qty line ${idx + 1}`}
                      type="number"
                      min={0}
                      value={item.mistakeQty}
                      onChange={(e) => {
                        const next = [...form.items];
                        next[idx] = { ...item, mistakeQty: sanitizeNumericInput(e.target.value, false) };
                        setForm({ ...form, items: next });
                      }}
                      placeholder="0"
                      className="h-8 text-xs text-right tabular-nums"
                    />
                  </td>
                  <td className="py-2 px-1.5">
                    <Input
                      aria-label={`Rate per Pc line ${idx + 1}`}
                      type="number"
                      step="0.01"
                      value={item.ratePerPc}
                      onChange={(e) => {
                        const next = [...form.items];
                        next[idx] = { ...item, ratePerPc: sanitizeNumericInput(e.target.value, true) };
                        setForm({ ...form, items: next });
                      }}
                      placeholder="18.00"
                      className="h-8 text-xs text-right tabular-nums"
                    />
                  </td>
                  <td className="py-2 pl-1 pr-2.5 text-center">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-xs"
                      title="Delete Line"
                      aria-label={`Delete line ${idx + 1}`}
                      disabled={form.items.length === 1}
                      onClick={() =>
                        setForm({ ...form, items: form.items.filter((_, i) => i !== idx) })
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
          cancelHref="/production/pieces"
          cancelLabel="Back to Piece Movements"
          onReset={isDirty ? clearDraft : undefined}
          summary={`${form.items.length} ${form.items.length === 1 ? "line" : "lines"} · ${totalGood} pcs`}
        >
          <Button type="submit">
            <Save data-icon="inline-start" /> Post Movement
          </Button>
        </FormActionBar>
      </form>
    </EntryPageShell>
  );
}
