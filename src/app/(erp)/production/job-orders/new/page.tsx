"use client";

import { useRouter } from "next/navigation";
import { EntryPageShell, FormActionBar, FormSection, LineItemsSection } from "@/components/erp/EntryLayout";
import { useFormDraft } from "@/hooks/useFormDraft";

import { useEffect, useState } from "react";
import { Plus, Save, Trash2 } from "lucide-react";
import { formatNumber, sanitizeNumericInput } from "@/lib/utils";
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

export default function ProductionJobOrdersPage() {
  const [orders, setOrders] = useState<OrderOptionItem[]>([]);
  const [parties, setParties] = useState<PartyLookup[]>([]);
  const [lines, setLines] = useState<Lookup[]>([]);
  const [processes, setProcesses] = useState<ProcessLookup[]>([]);
  const [garmentTypes, setGarmentTypes] = useState<Lookup[]>([]);
  const [colorCombos, setColorCombos] = useState<Lookup[]>([]);
  const [sizes, setSizes] = useState<Lookup[]>([]);
  const toast = useToast();
  const router = useRouter();

  const [initialForm] = useState(() => ({
    jobDate: new Date().toISOString().slice(0, 10),
    agreedDeliveryDate: "",
    jobType: "STITCHING_CMT",
    isInside: true,
    partyId: 0,
    productionLineId: 0,
    orderId: 0,
    garmentTypeId: 0,
    processId: 0,
    ratePerPc: "",
    paymentTerms: "15 Days After Receipt",
    deliveryTerms: "Door Delivery",
    remarks: "",
    items: [{ colorComboId: 0, sizeId: 0, qtyPcs: "", ratePerPc: "" }],
  }));
  const { value: form, setValue: setForm, clearDraft, isDirty } = useFormDraft("/production/job-orders/new", initialForm);

  useEffect(() => {
    Promise.all([
      fetch("/api/v1/masters/bootstrap").then((r) => (r.ok ? r.json() : null)),
      fetch("/api/v1/merchandising/orders").then((r) => (r.ok ? r.json() : null)),
    ]).then(([bData, oData]) => {
      if (bData) {
        setParties(bData.parties ?? []);
        setLines(bData.productionLines ?? []);
        setProcesses(filterProcessesByCategory(bData.processes ?? [], "GARMENT_CMT"));
        setGarmentTypes(bData.garmentTypes ?? []);
        setColorCombos(bData.colorCombos ?? []);
        setSizes(bData.sizes ?? []);
      }
      if (oData) setOrders(oData.orders ?? []);
    });
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/v1/production/job-orders", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...form,
        agreedDeliveryDate: form.agreedDeliveryDate || null,
        partyId: form.partyId || null,
        productionLineId: form.productionLineId || null,
        garmentTypeId: form.garmentTypeId || null,
        ratePerPc: form.ratePerPc || "0",
        items: form.items.map((i) => ({
          colorComboId: i.colorComboId || null,
          sizeId: i.sizeId || null,
          qtyPcs: Number(i.qtyPcs),
          ratePerPc: i.ratePerPc || form.ratePerPc || "0",
        })),
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      toast.error(data.error ?? "Failed to create job order");
      return;
    }
    toast.success(`Production Work Order ${data.jobOrder.jobNo} created`);
    clearDraft();
    router.push("/production/job-orders");
  }

  const totalPcs = form.items.reduce((sum, i) => sum + Number(i.qtyPcs || 0), 0);
  const estTotalValue = form.items.reduce(
    (sum, i) => sum + Number(i.qtyPcs || 0) * Number(i.ratePerPc || form.ratePerPc || 0),
    0
  );

  return (
    <EntryPageShell
      title="New Cutting / CMT Work Order"
      recordsHref="/production/job-orders"
      recordsLabel="CMT Work Orders"
      isDirty={isDirty}
      onDiscardDraft={clearDraft}
      maxWidth="max-w-6xl"
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-5">
        <FormSection first title="Work Order Header">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">Job Date</label>
              <input
                type="date"
                value={form.jobDate}
                onChange={(e) => setForm({ ...form, jobDate: e.target.value })}
                className="h-9 w-full px-3 py-1.5 border border-input bg-card text-foreground rounded-md text-sm focus-visible:outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/25"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">Job Type</label>
              <SmartSelect
                value={form.jobType}
                allowEmpty={false}
                options={[
                  { value: "CUTTING", label: "CUTTING" },
                  { value: "STITCHING_CMT", label: "STITCHING_CMT" },
                  { value: "PRINTING", label: "PRINTING" },
                  { value: "EMBROIDERY", label: "EMBROIDERY" },
                  { value: "FINISHING", label: "FINISHING" },
                ]}
                onChange={(val) => setForm({ ...form, jobType: String(val) })}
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
              <label className="block text-xs font-medium text-muted-foreground mb-1">Process *</label>
              <SmartSelect
                value={form.processId}
                allowEmpty={false}
                placeholder="Select Process..."
                options={processes.map((p) => ({ value: p.id, label: p.name }))}
                onChange={(val) => {
                  const nextProcessId = Number(val);
                  const validParties = filterPartiesByRole(parties, "JOB_WORKER", nextProcessId);
                  const partyValid = validParties.some((p) => p.id === form.partyId);
                  setForm({
                    ...form,
                    processId: nextProcessId,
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
                    setForm((prev) => ({ ...prev, processId: c.id }));
                  },
                }}
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">Execution Mode</label>
              <SmartSelect
                value={form.isInside ? "IN" : "OUT"}
                allowEmpty={false}
                options={[
                  { value: "IN", label: "Inside Production Line" },
                  { value: "OUT", label: "Outside Job-Work Party" },
                ]}
                onChange={(val) => setForm({ ...form, isInside: val === "IN" })}
              />
            </div>
            {form.isInside ? (
              <div>
                <label className="block text-xs font-medium text-muted-foreground mb-1">Production Line</label>
                <SmartSelect
                  value={form.productionLineId}
                  emptyOptionLabel="None"
                  placeholder="Select Line..."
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
                <label className="block text-xs font-medium text-muted-foreground mb-1">CMT Contractor</label>
                <SmartSelect
                  value={form.partyId}
                  emptyOptionLabel="None"
                  placeholder="Select Party..."
                  options={filterPartiesByRole(parties, "JOB_WORKER", form.processId).map((p) => ({
                    value: p.id,
                    label: p.name,
                  }))}
                  onChange={(val) => setForm({ ...form, partyId: Number(val) || 0 })}
                />
              </div>
            )}
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">Garment Type</label>
              <SmartSelect
                value={form.garmentTypeId}
                emptyOptionLabel="None"
                placeholder="Optional"
                options={garmentTypes.map((g) => ({ value: g.id, label: g.name }))}
                onChange={(val) => setForm({ ...form, garmentTypeId: Number(val) || 0 })}
                quickAdd={{
                  catalogType: "garment_types",
                  placeholderLabel: "garment type",
                  onCreated: (c) => {
                    setGarmentTypes((prev) => (prev.some((x) => x.id === c.id) ? prev : [...prev, c]));
                    setForm((prev) => ({ ...prev, garmentTypeId: c.id }));
                  },
                }}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">Default Rate/Pc (₹)</label>
              <input
                type="number"
                step="0.01"
                placeholder="e.g. 25.00"
                value={form.ratePerPc}
                onChange={(e) => setForm({ ...form, ratePerPc: sanitizeNumericInput(e.target.value, true) })}
                className="h-9 w-full px-3 py-1.5 border border-input bg-card text-foreground rounded-md text-sm focus-visible:outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/25"
              />
            </div>
          </div>
        </FormSection>

        <LineItemsSection
          title="Quantity Breakdown"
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
                    { colorComboId: 0, sizeId: 0, qtyPcs: "", ratePerPc: form.ratePerPc },
                  ],
                })
              }
            >
              <Plus data-icon="inline-start" /> Add Line
            </Button>
          }
          footer={
            <>
              <span>Total Qty: <strong className="text-foreground font-semibold">{totalPcs} pcs</strong></span>
              <span>Est. Value: <strong className="text-foreground font-semibold">₹{formatNumber(estTotalValue, 2)}</strong></span>
            </>
          }
        >
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-border bg-muted/25 text-left text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                <th className="py-2 pl-3 pr-1.5 w-8 text-center">#</th>
                <th className="py-2 px-1.5 min-w-[180px]">Color Combo</th>
                <th className="py-2 px-1.5 min-w-[140px]">Size</th>
                <th className="py-2 px-1.5 w-[132px] text-right">Order Qty (Pcs) *</th>
                <th className="py-2 px-1.5 w-[124px] text-right">Rate / Pc (₹)</th>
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
                      aria-label={`Order Qty line ${idx + 1}`}
                      type="number"
                      min={1}
                      value={item.qtyPcs}
                      onChange={(e) => {
                        const next = [...form.items];
                        next[idx] = { ...item, qtyPcs: sanitizeNumericInput(e.target.value, false) };
                        setForm({ ...form, items: next });
                      }}
                      placeholder="250"
                      className="h-8 text-xs text-right tabular-nums"
                      required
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
                      placeholder="25.00"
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
          cancelHref="/production/job-orders"
          cancelLabel="Back to CMT Work Orders"
          onReset={isDirty ? clearDraft : undefined}
          summary={`${form.items.length} ${form.items.length === 1 ? "line" : "lines"} · ${totalPcs} pcs`}
        >
          <Button type="submit">
            <Save data-icon="inline-start" /> Issue Work Order
          </Button>
        </FormActionBar>
      </form>
    </EntryPageShell>
  );
}
