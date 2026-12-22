"use client";

import { useRouter } from "next/navigation";
import { EntryPageShell, FormActionBar, FormSection, LineItemsSection } from "@/components/erp/EntryLayout";
import { useFormDraft } from "@/hooks/useFormDraft";

import { useEffect, useState } from "react";
import { Plus, Save, Trash2 } from "lucide-react";
import { sanitizeNumericInput } from "@/lib/utils";
import { filterStoreIssueParties, type PartyLookup } from "@/lib/masterFilters";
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

export default function StoreIssuesPage() {
  const [parties, setParties] = useState<PartyLookup[]>([]);
  const [orders, setOrders] = useState<OrderOptionItem[]>([]);
  const [locations, setLocations] = useState<Lookup[]>([]);
  const [yarnCounts, setYarnCounts] = useState<Lookup[]>([]);
  const [fabrics, setFabrics] = useState<Lookup[]>([]);
  const [accessories, setAccessories] = useState<Lookup[]>([]);
  const [colors, setColors] = useState<Lookup[]>([]);
  const toast = useToast();
  const router = useRouter();

  const [initialForm] = useState(() => ({
    issueDate: new Date().toISOString().slice(0, 10),
    issueType: "STORE_ISSUE",
    stockDomain: "ACCESSORY",
    partyId: 0,
    orderId: 0,
    locationId: 0,
    remarks: "",
    items: [{ yarnCountId: 0, fabricId: 0, accessoryId: 0, colorId: 0, lotNo: "", itemDescription: "", qty: "" }],
  }));
  const { value: form, setValue: setForm, clearDraft, isDirty } = useFormDraft("/procurement/issues/new", initialForm);

  useEffect(() => {
    Promise.all([
      fetch("/api/v1/masters/bootstrap").then((r) => (r.ok ? r.json() : null)),
      fetch("/api/v1/merchandising/orders").then((r) => (r.ok ? r.json() : null)),
    ]).then(([bData, oData]) => {
      if (bData) {
        setParties(bData.parties);
        setLocations(bData.locations ?? []);
        setYarnCounts(bData.yarnCounts);
        setFabrics(bData.fabrics);
        setAccessories(bData.accessories);
        setColors(bData.colors);
      }
      if (oData) setOrders(oData.orders);
    });
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/v1/procurement/issues", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...form,
        partyId: form.partyId || null,
        orderId: form.orderId || null,
        locationId: form.locationId || null,
        items: form.items.map((i) => ({
          ...i,
          yarnCountId: i.yarnCountId || null,
          fabricId: i.fabricId || null,
          accessoryId: i.accessoryId || null,
          colorId: i.colorId || null,
        })),
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      toast.error(data.error ?? "Failed to post entry");
      return;
    }
    toast.success(`Posted ${data.issue.issueType} (${data.issue.issueNo}) to Stock Ledger.`);
    clearDraft();
    router.push("/procurement/issues");
  }

  const orderFabrics = filterFabricsForOrder(fabrics, orders, form.orderId);
  const itemColLabel =
    form.stockDomain === "ACCESSORY"
      ? "Accessory"
      : form.stockDomain === "YARN"
        ? "Yarn Count"
        : "Fabric";
  const totalQty = form.items.reduce((sum, i) => sum + Number(i.qty || 0), 0);

  return (
    <EntryPageShell
      title="Issue Stores / Accessories"
      recordsHref="/procurement/issues"
      recordsLabel="Store Issues"
      isDirty={isDirty}
      onDiscardDraft={clearDraft}
      maxWidth="max-w-6xl"
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-5">
        <FormSection first title="Transaction Header">
          <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-5 gap-3.5">
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">Transaction Type</label>
              <SmartSelect
                value={form.issueType}
                allowEmpty={false}
                options={[
                  { value: "STORE_ISSUE", label: "Store Issue (Out)" },
                  { value: "PURCHASE_RETURN", label: "Purchase Return (Out)" },
                  { value: "JOB_RETURN", label: "Job Return (Out)" },
                  { value: "OPENING", label: "Opening Stock (In +)" },
                  { value: "ADJUSTMENT", label: "Stock Adjustment (+/-)" },
                ]}
                onChange={(val) => {
                  const nextType = String(val);
                  const validParties = filterStoreIssueParties(parties, nextType, form.stockDomain);
                  const partyValid = validParties.some((p) => p.id === form.partyId);
                  setForm({
                    ...form,
                    issueType: nextType,
                    partyId: partyValid ? form.partyId : 0,
                  });
                }}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">Store Domain</label>
              <SmartSelect
                value={form.stockDomain}
                allowEmpty={false}
                options={[
                  { value: "ACCESSORY", label: "Accessory Store" },
                  { value: "YARN", label: "Yarn Store" },
                  { value: "GREY_FABRIC", label: "Grey Fabric Store" },
                  { value: "DYED_FABRIC", label: "Dyed Fabric Store" },
                  { value: "GENERAL", label: "General Store" },
                ]}
                onChange={(val) => {
                  const nextDomain = String(val);
                  const validParties = filterStoreIssueParties(parties, form.issueType, nextDomain);
                  const partyValid = validParties.some((p) => p.id === form.partyId);
                  setForm({
                    ...form,
                    stockDomain: nextDomain,
                    partyId: partyValid ? form.partyId : 0,
                  });
                }}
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
              <label className="block text-xs font-medium text-muted-foreground mb-1">Party (if Return/Job)</label>
              <SmartSelect
                value={form.partyId}
                emptyOptionLabel="Internal / None"
                placeholder="Internal / None"
                options={filterStoreIssueParties(parties, form.issueType, form.stockDomain).map((p) => ({
                  value: p.id,
                  label: p.name,
                }))}
                onChange={(val) => setForm({ ...form, partyId: Number(val) || 0 })}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">Store Location</label>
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
              <label className="block text-xs font-medium text-muted-foreground mb-1">Date</label>
              <input type="date" required value={form.issueDate} onChange={(e) => setForm({ ...form, issueDate: e.target.value })} className="h-9 w-full rounded-md border border-input bg-card px-2.5 py-1.5 text-sm" />
            </div>
          </div>
        </FormSection>

        <LineItemsSection
          title="Line Items"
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
                    { yarnCountId: 0, fabricId: 0, accessoryId: 0, colorId: 0, lotNo: "", itemDescription: "", qty: "" },
                  ],
                })
              }
            >
              <Plus data-icon="inline-start" /> Add Line
            </Button>
          }
          footer={
            <span>Total Issue / Return Qty: <strong className="text-foreground font-semibold">{totalQty.toFixed(3)}</strong></span>
          }
        >
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-border bg-muted/25 text-left text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                <th className="py-2 pl-3 pr-1.5 w-8 text-center">#</th>
                <th className="py-2 px-1.5 min-w-[170px]">{itemColLabel}</th>
                <th className="py-2 px-1.5 min-w-[140px]">Color</th>
                <th className="py-2 px-1.5 w-[120px]">Lot No</th>
                <th className="py-2 px-1.5 min-w-[160px]">Description</th>
                <th className="py-2 px-1.5 w-[124px] text-right">Issue / Return Qty *</th>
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
                    {form.stockDomain === "ACCESSORY" ? (
                      <SmartSelect
                        compact
                        value={item.accessoryId}
                        emptyOptionLabel="None"
                        placeholder="Accessory..."
                        options={accessories.map((a) => ({ value: a.id, label: a.name }))}
                        onChange={(val) => {
                          const n = [...form.items];
                          n[idx] = { ...item, accessoryId: Number(val) || 0 };
                          setForm({ ...form, items: n });
                        }}
                        quickAdd={{
                          catalogType: "accessories",
                          placeholderLabel: "accessory",
                          onCreated: (c) => {
                            setAccessories((prev) => (prev.some((x) => x.id === c.id) ? prev : [...prev, c]));
                            const n = [...form.items];
                            n[idx] = { ...item, accessoryId: c.id };
                            setForm({ ...form, items: n });
                          },
                        }}
                      />
                    ) : form.stockDomain === "YARN" ? (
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
                    ) : (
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
                    )}
                  </td>
                  <td className="py-2 px-1.5">
                    <SmartSelect
                      compact
                      value={item.colorId}
                      emptyOptionLabel="None"
                      placeholder="Color..."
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
                      aria-label={`Description line ${idx + 1}`}
                      placeholder="Poly Thread"
                      value={item.itemDescription}
                      onChange={(e) => {
                        const n = [...form.items];
                        n[idx] = { ...item, itemDescription: e.target.value };
                        setForm({ ...form, items: n });
                      }}
                      className="h-8 text-xs"
                    />
                  </td>
                  <td className="py-2 px-1.5">
                    <Input
                      aria-label={`Issue Qty line ${idx + 1}`}
                      type="number"
                      step="0.001"
                      required
                      placeholder="50.000"
                      value={item.qty}
                      onChange={(e) => {
                        const n = [...form.items];
                        n[idx] = { ...item, qty: sanitizeNumericInput(e.target.value, true) };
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
          cancelHref="/procurement/issues"
          cancelLabel="Back to Store Issues"
          onReset={isDirty ? clearDraft : undefined}
          summary={`${form.items.length} ${form.items.length === 1 ? "line" : "lines"} · ${totalQty.toFixed(3)} qty`}
        >
          <Button type="submit">
            <Save data-icon="inline-start" /> Post Entry
          </Button>
        </FormActionBar>
      </form>
    </EntryPageShell>
  );
}
