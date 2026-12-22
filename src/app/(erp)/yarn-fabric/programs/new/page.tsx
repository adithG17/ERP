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
import {
  filterFabricsForOrder,
  orderToSmartOption,
  type OrderOptionItem,
} from "@/lib/orderOptions";

interface Lookup {
  id: number;
  name: string;
}

export default function ProgramsPage() {
  const [orders, setOrders] = useState<OrderOptionItem[]>([]);
  const [processes, setProcesses] = useState<ProcessLookup[]>([]);
  const [parties, setParties] = useState<PartyLookup[]>([]);
  const [fabrics, setFabrics] = useState<Lookup[]>([]);
  const [yarnCounts, setYarnCounts] = useState<Lookup[]>([]);
  const [colors, setColors] = useState<Lookup[]>([]);
  const [dias, setDias] = useState<Lookup[]>([]);
  const toast = useToast();
  const router = useRouter();

  const [initialForm] = useState(() => ({
    programDate: new Date().toISOString().slice(0, 10),
    orderId: 0,
    processId: 0,
    partyId: 0,
    isSpecialReq: false,
    reason: "",
    items: [{ fabricId: 0, yarnCountId: 0, colorId: 0, diaId: 0, gsm: 180, progKgs: "", rate: "" }],
  }));
  const { value: form, setValue: setForm, clearDraft, isDirty } = useFormDraft("/yarn-fabric/programs/new", initialForm);

  useEffect(() => {
    Promise.all([
      fetch("/api/v1/masters/bootstrap").then((r) => (r.ok ? r.json() : null)),
      fetch("/api/v1/merchandising/orders").then((r) => (r.ok ? r.json() : null)),
    ]).then(([bData, oData]) => {
      if (bData) {
        setProcesses(filterProcessesByCategory(bData.processes ?? [], "YARN_FABRIC"));
        setParties(bData.parties ?? []);
        setFabrics(bData.fabrics);
        setYarnCounts(bData.yarnCounts);
        setColors(bData.colors);
        setDias(bData.diameters);
      }
      if (oData) setOrders(oData.orders);
    });
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/v1/yarn-fabric/programs", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...form,
        orderId: form.orderId || null,
        partyId: form.partyId || null,
        items: form.items.map((i) => ({
          ...i,
          fabricId: i.fabricId || null,
          yarnCountId: i.yarnCountId || null,
          colorId: i.colorId || null,
          diaId: i.diaId || null,
        })),
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      toast.error(data.error ?? "Failed to create program");
      return;
    }
    toast.success(`Created program ${data.program.programNo}`);
    clearDraft();
    router.push("/yarn-fabric/programs");
  }

  const orderFabrics = filterFabricsForOrder(fabrics, orders, form.orderId);
  const totalProgKgs = form.items.reduce((sum, i) => sum + Number(i.progKgs || 0), 0);

  return (
    <EntryPageShell
      title="New Knit & Dye Program"
      recordsHref="/yarn-fabric/programs"
      recordsLabel="Programs"
      isDirty={isDirty}
      onDiscardDraft={clearDraft}
      maxWidth="max-w-6xl"
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-5">
        <FormSection first title="Program Header">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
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
                  extraPayload: { category: "YARN_FABRIC" },
                  placeholderLabel: "process",
                  onCreated: (c) => {
                    setProcesses((prev) =>
                      prev.some((x) => x.id === c.id)
                        ? prev
                        : [...prev, { ...c, category: "YARN_FABRIC" }]
                    );
                    setForm((prev) => ({ ...prev, processId: c.id }));
                  },
                }}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">Buyer Order</label>
              <SmartSelect
                value={form.orderId}
                emptyOptionLabel="General / Stock"
                placeholder="General / Stock"
                options={orders.map(orderToSmartOption)}
                onChange={(val) => setForm({ ...form, orderId: Number(val) || 0 })}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">Job Worker</label>
              <SmartSelect
                value={form.partyId}
                emptyOptionLabel="Assign later..."
                placeholder="Assign later..."
                options={filterPartiesByRole(parties, "JOB_WORKER", form.processId).map((p) => ({
                  value: p.id,
                  label: p.name,
                }))}
                onChange={(val) => setForm({ ...form, partyId: Number(val) || 0 })}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">Date</label>
              <input type="date" required value={form.programDate} onChange={(e) => setForm({ ...form, programDate: e.target.value })} className="w-full rounded-lg border border-input px-2.5 py-2 text-sm" />
            </div>
            <label className="flex items-center gap-2 text-xs font-medium text-foreground/90 pt-5">
              <input type="checkbox" checked={form.isSpecialReq} onChange={(e) => setForm({ ...form, isSpecialReq: e.target.checked })} />
              Special / Excess Req
            </label>
          </div>
        </FormSection>

        <LineItemsSection
          title="Program Specifications"
          count={form.items.length}
          meta={
            form.orderId > 0 && orderFabrics.length < fabrics.length
              ? `(${orderFabrics.length} order fabrics)`
              : undefined
          }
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
                    { fabricId: 0, yarnCountId: 0, colorId: 0, diaId: 0, gsm: 180, progKgs: "", rate: "" },
                  ],
                })
              }
            >
              <Plus data-icon="inline-start" /> Add Line
            </Button>
          }
          footer={
            <span>Total Program Qty: <strong className="text-foreground font-semibold">{totalProgKgs.toFixed(3)} kg</strong></span>
          }
        >
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-border bg-muted/25 text-left text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                <th className="py-2 pl-3 pr-1.5 w-8 text-center">#</th>
                <th className="py-2 px-1.5 min-w-[160px]">Fabric</th>
                <th className="py-2 px-1.5 min-w-[150px]">Yarn Count</th>
                <th className="py-2 px-1.5 min-w-[130px]">Color</th>
                <th className="py-2 px-1.5 min-w-[110px]">Dia</th>
                <th className="py-2 px-1.5 w-[124px] text-right">Prog Qty (Kg) *</th>
                <th className="py-2 px-1.5 w-[108px] text-right">Rate (₹)</th>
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
                      value={item.fabricId}
                      emptyOptionLabel="None"
                      placeholder="Fabric..."
                      options={orderFabrics.map((f) => ({ value: f.id, label: f.name }))}
                      onChange={(val) => {
                        const n = [...form.items];
                        n[idx] = { ...item, fabricId: Number(val) || 0 };
                        setForm({ ...form, items: n });
                      }}
                      quickAdd={{
                        catalogType: "fabrics",
                        placeholderLabel: "fabric",
                        onCreated: (c) => {
                          setFabrics((prev) => (prev.some((x) => x.id === c.id) ? prev : [...prev, c]));
                          const n = [...form.items];
                          n[idx] = { ...item, fabricId: c.id };
                          setForm({ ...form, items: n });
                        },
                      }}
                    />
                  </td>
                  <td className="py-2 px-1.5">
                    <SmartSelect
                      compact
                      value={item.yarnCountId}
                      emptyOptionLabel="None"
                      placeholder="Count..."
                      options={yarnCounts.map((y) => ({ value: y.id, label: y.name }))}
                      onChange={(val) => {
                        const n = [...form.items];
                        n[idx] = { ...item, yarnCountId: Number(val) || 0 };
                        setForm({ ...form, items: n });
                      }}
                      quickAdd={{
                        catalogType: "yarn_counts",
                        placeholderLabel: "yarn count",
                        onCreated: (c) => {
                          setYarnCounts((prev) => (prev.some((x) => x.id === c.id) ? prev : [...prev, c]));
                          const n = [...form.items];
                          n[idx] = { ...item, yarnCountId: c.id };
                          setForm({ ...form, items: n });
                        },
                      }}
                    />
                  </td>
                  <td className="py-2 px-1.5">
                    <SmartSelect
                      compact
                      value={item.colorId}
                      emptyOptionLabel="Grey"
                      placeholder="Grey"
                      options={colors.map((c) => ({ value: c.id, label: c.name }))}
                      onChange={(val) => {
                        const n = [...form.items];
                        n[idx] = { ...item, colorId: Number(val) || 0 };
                        setForm({ ...form, items: n });
                      }}
                      quickAdd={{
                        catalogType: "colors",
                        placeholderLabel: "color",
                        onCreated: (c) => {
                          setColors((prev) => (prev.some((x) => x.id === c.id) ? prev : [...prev, c]));
                          const n = [...form.items];
                          n[idx] = { ...item, colorId: c.id };
                          setForm({ ...form, items: n });
                        },
                      }}
                    />
                  </td>
                  <td className="py-2 px-1.5">
                    <SmartSelect
                      compact
                      value={item.diaId}
                      emptyOptionLabel="None"
                      placeholder="Dia..."
                      options={dias.map((d) => ({ value: d.id, label: d.name }))}
                      onChange={(val) => {
                        const n = [...form.items];
                        n[idx] = { ...item, diaId: Number(val) || 0 };
                        setForm({ ...form, items: n });
                      }}
                      quickAdd={{
                        catalogType: "diameters",
                        placeholderLabel: "dia",
                        onCreated: (c) => {
                          setDias((prev) => (prev.some((x) => x.id === c.id) ? prev : [...prev, c]));
                          const n = [...form.items];
                          n[idx] = { ...item, diaId: c.id };
                          setForm({ ...form, items: n });
                        },
                      }}
                    />
                  </td>
                  <td className="py-2 px-1.5">
                    <Input
                      aria-label={`Program Qty line ${idx + 1}`}
                      type="number"
                      step="0.001"
                      required
                      placeholder="500.000"
                      value={item.progKgs}
                      onChange={(e) => {
                        const n = [...form.items];
                        n[idx] = { ...item, progKgs: sanitizeNumericInput(e.target.value, true) };
                        setForm({ ...form, items: n });
                      }}
                      className="h-8 text-xs text-right tabular-nums"
                    />
                  </td>
                  <td className="py-2 px-1.5">
                    <Input
                      aria-label={`Rate line ${idx + 1}`}
                      type="number"
                      step="0.01"
                      placeholder="28.00"
                      value={item.rate}
                      onChange={(e) => {
                        const n = [...form.items];
                        n[idx] = { ...item, rate: sanitizeNumericInput(e.target.value, true) };
                        setForm({ ...form, items: n });
                      }}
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
          cancelHref="/yarn-fabric/programs"
          cancelLabel="Back to Programs"
          onReset={isDirty ? clearDraft : undefined}
          summary={`${form.items.length} ${form.items.length === 1 ? "line" : "lines"} · ${totalProgKgs.toFixed(3)} kg`}
        >
          <Button type="submit">
            <Save data-icon="inline-start" /> Create Program
          </Button>
        </FormActionBar>
      </form>
    </EntryPageShell>
  );
}
