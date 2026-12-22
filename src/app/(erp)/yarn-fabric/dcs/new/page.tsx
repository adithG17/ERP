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

export default function JobWorkDcsPage() {
  const [parties, setParties] = useState<PartyLookup[]>([]);
  const [processes, setProcesses] = useState<ProcessLookup[]>([]);
  const [orders, setOrders] = useState<OrderOptionItem[]>([]);
  const [programs, setPrograms] = useState<{ id: number; programNo: string }[]>([]);
  const [locations, setLocations] = useState<Lookup[]>([]);
  const [yarnCounts, setYarnCounts] = useState<Lookup[]>([]);
  const [fabrics, setFabrics] = useState<Lookup[]>([]);
  const [colors, setColors] = useState<Lookup[]>([]);
  const [dias, setDias] = useState<Lookup[]>([]);
  const toast = useToast();
  const router = useRouter();

  const [initialForm] = useState(() => ({
    dcDate: new Date().toISOString().slice(0, 10),
    processId: 0,
    partyId: 0,
    programId: 0,
    orderId: 0,
    locationId: 0,
    stockDomain: "YARN",
    vehicleNo: "",
    deliveredBy: "",
    headLotNo: "",
    items: [{ yarnCountId: 0, fabricId: 0, colorId: 0, diaId: 0, lotNo: "", bagsOrRolls: "", netWeightKgs: "" }],
  }));
  const { value: form, setValue: setForm, clearDraft, isDirty } = useFormDraft("/yarn-fabric/dcs/new", initialForm);

  useEffect(() => {
    Promise.all([
      fetch("/api/v1/masters/bootstrap").then((r) => (r.ok ? r.json() : null)),
      fetch("/api/v1/merchandising/orders").then((r) => (r.ok ? r.json() : null)),
      fetch("/api/v1/yarn-fabric/programs").then((r) => (r.ok ? r.json() : null)),
    ]).then(([bData, oData, pData]) => {
      if (bData) {
        setParties(bData.parties ?? []);
        setProcesses(filterProcessesByCategory(bData.processes ?? [], "YARN_FABRIC"));
        setLocations(bData.locations ?? []);
        setYarnCounts(bData.yarnCounts);
        setFabrics(bData.fabrics);
        setColors(bData.colors);
        setDias(bData.diameters);
      }
      if (oData) setOrders(oData.orders);
      if (pData) setPrograms(pData.programs);
    });
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/v1/yarn-fabric/dcs", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...form,
        programId: form.programId || null,
        orderId: form.orderId || null,
        locationId: form.locationId || null,
        items: form.items.map((i) => ({
          ...i,
          bagsOrRolls: Number(i.bagsOrRolls || 0),
          yarnCountId: i.yarnCountId || null,
          fabricId: i.fabricId || null,
          colorId: i.colorId || null,
          diaId: i.diaId || null,
        })),
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      toast.error(data.error ?? "Failed to issue DC");
      return;
    }
    toast.success(`Issued Job-Work DC ${data.dc.dcNo} (Stock ledger deducted).`);
    clearDraft();
    router.push("/yarn-fabric/dcs");
  }

  const orderFabrics = filterFabricsForOrder(fabrics, orders, form.orderId);
  const totalBags = form.items.reduce((sum, i) => sum + Number(i.bagsOrRolls || 0), 0);
  const totalKg = form.items.reduce((sum, i) => sum + Number(i.netWeightKgs || 0), 0);

  return (
    <EntryPageShell
      title="Issue Yarn / Fabric Job-Work DC"
      recordsHref="/yarn-fabric/dcs"
      recordsLabel="Job-Work DCs"
      isDirty={isDirty}
      onDiscardDraft={clearDraft}
      maxWidth="max-w-6xl"
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-5">
        <FormSection first title="Challan Header">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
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
              <label className="block text-xs font-medium text-muted-foreground mb-1">Job Worker *</label>
              <SmartSelect
                value={form.partyId}
                allowEmpty={false}
                placeholder="Select Job Worker..."
                options={filterPartiesByRole(parties, "JOB_WORKER", form.processId).map((p) => ({
                  value: p.id,
                  label: p.name,
                }))}
                onChange={(val) => setForm({ ...form, partyId: Number(val) })}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">Material Domain</label>
              <SmartSelect
                value={form.stockDomain}
                allowEmpty={false}
                options={[
                  { value: "YARN", label: "Yarn Issue" },
                  { value: "GREY_FABRIC", label: "Grey Fabric Issue" },
                  { value: "DYED_FABRIC", label: "Dyed Fabric Issue" },
                ]}
                onChange={(val) => setForm({ ...form, stockDomain: String(val) })}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">DC Date</label>
              <input type="date" required value={form.dcDate} onChange={(e) => setForm({ ...form, dcDate: e.target.value })} className="w-full rounded-lg border border-input px-2.5 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">Linked Program</label>
              <SmartSelect
                value={form.programId}
                emptyOptionLabel="None"
                placeholder="None"
                options={programs.map((p) => ({ value: p.id, label: p.programNo }))}
                onChange={(val) => setForm({ ...form, programId: Number(val) || 0 })}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">Buyer Order</label>
              <SmartSelect
                value={form.orderId}
                emptyOptionLabel="General"
                placeholder="General"
                options={orders.map(orderToSmartOption)}
                onChange={(val) => setForm({ ...form, orderId: Number(val) || 0 })}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">From Store</label>
              <SmartSelect
                value={form.locationId}
                emptyOptionLabel="Default Store"
                placeholder="Default Store"
                options={locations.map((l) => ({ value: l.id, label: l.name }))}
                onChange={(val) => setForm({ ...form, locationId: Number(val) || 0 })}
                quickAdd={{
                  catalogType: "locations",
                  placeholderLabel: "store location",
                  onCreated: (c) => {
                    setLocations((prev) => (prev.some((x) => x.id === c.id) ? prev : [...prev, c]));
                    setForm((prev) => ({ ...prev, locationId: c.id }));
                  },
                }}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">Vehicle No / Lot</label>
              <input value={form.vehicleNo} onChange={(e) => setForm({ ...form, vehicleNo: e.target.value })} placeholder="TN-39-..." className="h-9 w-full rounded-md border border-input bg-card px-2.5 py-1.5 text-sm" />
            </div>
          </div>
        </FormSection>

        <LineItemsSection
          title="Issued Material Lines"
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
                    { yarnCountId: 0, fabricId: 0, colorId: 0, diaId: 0, lotNo: "", bagsOrRolls: "", netWeightKgs: "" },
                  ],
                })
              }
            >
              <Plus data-icon="inline-start" /> Add Line
            </Button>
          }
          footer={
            <>
              <span>Total Bags / Rolls: <strong className="text-foreground font-semibold">{totalBags}</strong></span>
              <span>Total Net Weight: <strong className="text-foreground font-semibold">{totalKg.toFixed(3)} kg</strong></span>
            </>
          }
        >
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-border bg-muted/25 text-left text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                <th className="py-2 pl-3 pr-1.5 w-8 text-center">#</th>
                <th className="py-2 px-1.5 min-w-[140px]">Yarn Count</th>
                <th className="py-2 px-1.5 min-w-[150px]">Fabric</th>
                <th className="py-2 px-1.5 min-w-[130px]">Color</th>
                <th className="py-2 px-1.5 min-w-[100px]">Dia</th>
                <th className="py-2 px-1.5 w-[108px]">Lot No</th>
                <th className="py-2 px-1.5 w-[92px] text-right">Bags/Rolls</th>
                <th className="py-2 px-1.5 w-[116px] text-right">Net Wt (Kg) *</th>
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
                      value={item.colorId}
                      emptyOptionLabel="Grey / Raw"
                      placeholder="Grey / Raw"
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
                      aria-label={`Lot No line ${idx + 1}`}
                      placeholder="LOT-12"
                      value={item.lotNo}
                      onChange={(e) => {
                        const n = [...form.items];
                        n[idx] = { ...item, lotNo: e.target.value };
                        setForm({ ...form, items: n });
                      }}
                      className="h-8 text-xs"
                    />
                  </td>
                  <td className="py-2 px-1.5">
                    <Input
                      aria-label={`Bags or Rolls line ${idx + 1}`}
                      type="number"
                      placeholder="10"
                      value={item.bagsOrRolls}
                      onChange={(e) => {
                        const n = [...form.items];
                        n[idx] = { ...item, bagsOrRolls: sanitizeNumericInput(e.target.value, false) };
                        setForm({ ...form, items: n });
                      }}
                      className="h-8 text-xs text-right tabular-nums"
                    />
                  </td>
                  <td className="py-2 px-1.5">
                    <Input
                      aria-label={`Net Weight line ${idx + 1}`}
                      type="number"
                      step="0.001"
                      required
                      placeholder="250.000"
                      value={item.netWeightKgs}
                      onChange={(e) => {
                        const n = [...form.items];
                        n[idx] = { ...item, netWeightKgs: sanitizeNumericInput(e.target.value, true) };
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
          cancelHref="/yarn-fabric/dcs"
          cancelLabel="Back to Job-Work DCs"
          onReset={isDirty ? clearDraft : undefined}
          summary={`${form.items.length} ${form.items.length === 1 ? "line" : "lines"} · ${totalKg.toFixed(3)} kg`}
        >
          <Button type="submit">
            <Save data-icon="inline-start" /> Issue DC
          </Button>
        </FormActionBar>
      </form>
    </EntryPageShell>
  );
}
