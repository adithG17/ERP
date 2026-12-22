"use client";

import { useRouter } from "next/navigation";
import { EntryPageShell, FormActionBar, FormSection, LineItemsSection } from "@/components/erp/EntryLayout";
import { useFormDraft } from "@/hooks/useFormDraft";

import { useEffect, useState } from "react";
import { Plus, Save, Trash2 } from "lucide-react";
import { formatNumber, sanitizeNumericInput } from "@/lib/utils";
import { filterPoSuppliers, type PartyLookup } from "@/lib/masterFilters";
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
  code?: string;
}

export default function PurchaseOrdersPage() {
  const [suppliers, setSuppliers] = useState<PartyLookup[]>([]);
  const [orders, setOrders] = useState<OrderOptionItem[]>([]);
  const [yarnCounts, setYarnCounts] = useState<Lookup[]>([]);
  const [fabrics, setFabrics] = useState<Lookup[]>([]);
  const [accessories, setAccessories] = useState<Lookup[]>([]);
  const [taxTypes, setTaxTypes] = useState<Lookup[]>([]);
  const [uoms, setUoms] = useState<Lookup[]>([]);
  const toast = useToast();
  const router = useRouter();

  const [initialForm] = useState(() => ({
    poDate: new Date().toISOString().slice(0, 10),
    poDomain: "YARN_FABRIC",
    supplierId: 0,
    orderId: 0,
    deliveryDate: "",
    paymentTerms: "30 Days",
    taxTypeId: 0,
    freightAmount: "",
    items: [{ yarnCountId: 0, fabricId: 0, accessoryId: 0, itemDescription: "", uomId: 0, poQty: "", rate: "", perUnit: 1 }],
  }));
  const { value: form, setValue: setForm, clearDraft, isDirty } = useFormDraft("/procurement/pos/new", initialForm);

  useEffect(() => {
    Promise.all([
      fetch("/api/v1/masters/bootstrap").then((r) => (r.ok ? r.json() : null)),
      fetch("/api/v1/merchandising/orders").then((r) => (r.ok ? r.json() : null)),
    ]).then(([bData, oData]) => {
      if (bData) {
        setSuppliers(bData.parties ?? []);
        setYarnCounts(bData.yarnCounts);
        setFabrics(bData.fabrics);
        setAccessories(bData.accessories);
        setTaxTypes(bData.taxTypes ?? []);
        setUoms(bData.uoms);
      }
      if (oData) setOrders(oData.orders);
    });
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/v1/procurement/pos", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...form,
        orderId: form.orderId || null,
        taxTypeId: form.taxTypeId || null,
        deliveryDate: form.deliveryDate || null,
        freightAmount: form.freightAmount || "0",
        items: form.items.map((i) => ({
          ...i,
          poQty: i.poQty || "0",
          rate: i.rate || "0",
          yarnCountId: i.yarnCountId || null,
          fabricId: i.fabricId || null,
          accessoryId: i.accessoryId || null,
          uomId: i.uomId || null,
        })),
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      toast.error(data.error ?? "Failed to create PO");
      return;
    }
    toast.success(`Created PO ${data.po.poNo}`);
    clearDraft();
    router.push("/procurement/pos");
  }

  const orderFabrics = filterFabricsForOrder(fabrics, orders, form.orderId);
  const itemsTotal = form.items.reduce(
    (sum, i) => sum + Number(i.poQty || 0) * Number(i.rate || 0),
    0
  );
  const poSubtotal = itemsTotal + Number(form.freightAmount || 0);

  return (
    <EntryPageShell
      title="New Purchase Order"
      recordsHref="/procurement/pos"
      recordsLabel="Purchase Orders"
      isDirty={isDirty}
      onDiscardDraft={clearDraft}
      maxWidth="max-w-6xl"
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-5">
        <FormSection first title="Order Header">
          <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-6 gap-3.5">
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">Domain</label>
              <SmartSelect
                value={form.poDomain}
                allowEmpty={false}
                options={[
                  { value: "YARN_FABRIC", label: "Yarn / Fabric" },
                  { value: "ACCESSORY", label: "Accessory" },
                  { value: "GENERAL", label: "General" },
                ]}
                onChange={(val) => {
                  const nextDomain = String(val);
                  const validSuppliers = filterPoSuppliers(suppliers, nextDomain);
                  const supplierValid = validSuppliers.some((s) => s.id === form.supplierId);
                  setForm({
                    ...form,
                    poDomain: nextDomain,
                    supplierId: supplierValid ? form.supplierId : 0,
                  });
                }}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">Supplier *</label>
              <SmartSelect
                value={form.supplierId}
                allowEmpty={false}
                placeholder="Select Supplier..."
                options={filterPoSuppliers(suppliers, form.poDomain).map((s) => ({
                  value: s.id,
                  label: s.name,
                }))}
                onChange={(val) => setForm({ ...form, supplierId: Number(val) })}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">Order Ref</label>
              <SmartSelect
                value={form.orderId}
                emptyOptionLabel="General"
                placeholder="General"
                options={orders.map(orderToSmartOption)}
                onChange={(val) => setForm({ ...form, orderId: Number(val) || 0 })}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">PO Date</label>
              <input type="date" required value={form.poDate} onChange={(e) => setForm({ ...form, poDate: e.target.value })} className="w-full rounded-lg border border-input px-2.5 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">GST Slab</label>
              <SmartSelect
                value={form.taxTypeId}
                emptyOptionLabel="No Tax / 0%"
                placeholder="No Tax / 0%"
                options={taxTypes.map((t) => ({ value: t.id, label: t.name }))}
                onChange={(val) => setForm({ ...form, taxTypeId: Number(val) || 0 })}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">Freight ₹</label>
              <input type="number" step="0.01" placeholder="500.00" value={form.freightAmount} onChange={(e) => setForm({ ...form, freightAmount: sanitizeNumericInput(e.target.value, true) })} className="h-9 w-full rounded-md border border-input bg-card px-2.5 py-1.5 text-sm" />
            </div>
          </div>
        </FormSection>

        <LineItemsSection
          title="PO Items"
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
                    { yarnCountId: 0, fabricId: 0, accessoryId: 0, itemDescription: "", uomId: 0, poQty: "", rate: "", perUnit: 1 },
                  ],
                })
              }
            >
              <Plus data-icon="inline-start" /> Add Item
            </Button>
          }
          footer={
            <>
              <span>Items Subtotal: <strong className="text-foreground font-semibold">₹{formatNumber(itemsTotal, 2)}</strong></span>
              <span>Subtotal + Freight (pre-tax): <strong className="text-foreground font-semibold">₹{formatNumber(poSubtotal, 2)}</strong></span>
            </>
          }
        >
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-border bg-muted/25 text-left text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                <th className="py-2 pl-3 pr-1.5 w-8 text-center">#</th>
                {form.poDomain === "ACCESSORY" ? (
                  <th className="py-2 px-1.5 min-w-[170px]">Accessory</th>
                ) : form.poDomain === "YARN_FABRIC" ? (
                  <>
                    <th className="py-2 px-1.5 min-w-[140px]">Yarn Count</th>
                    <th className="py-2 px-1.5 min-w-[150px]">Fabric</th>
                  </>
                ) : null}
                <th className="py-2 px-1.5 min-w-[150px]">Item Spec</th>
                <th className="py-2 px-1.5 w-[104px]">UOM</th>
                <th className="py-2 px-1.5 w-[112px] text-right">PO Qty *</th>
                <th className="py-2 px-1.5 w-[108px] text-right">Rate (₹) *</th>
                <th className="py-2 px-1.5 w-[112px] text-right">Amount</th>
                <th className="py-2 pl-1 pr-2.5 w-9"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/70">
              {form.items.map((item, idx) => {
                const lineAmt = Number(item.poQty || 0) * Number(item.rate || 0);
                return (
                  <tr key={idx} className="hover:bg-muted/20">
                    <td className="py-2 pl-3 pr-1.5 text-center text-[11px] text-muted-foreground tabular-nums">
                      {idx + 1}
                    </td>
                    {form.poDomain === "ACCESSORY" ? (
                      <td className="py-2 px-1.5">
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
                      </td>
                    ) : form.poDomain === "YARN_FABRIC" ? (
                      <>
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
                      </>
                    ) : null}
                    <td className="py-2 px-1.5">
                      <Input
                        aria-label={`Item Spec line ${idx + 1}`}
                        placeholder="Spec / Shade"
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
                      <SmartSelect
                        compact
                        value={item.uomId}
                        emptyOptionLabel="None"
                        placeholder="UOM"
                        options={uoms.map((u) => ({ value: u.id, label: u.code || u.name }))}
                        onChange={(val) => {
                          const n = [...form.items];
                          n[idx] = { ...item, uomId: Number(val) || 0 };
                          setForm({ ...form, items: n });
                        }}
                      />
                    </td>
                    <td className="py-2 px-1.5">
                      <Input
                        aria-label={`PO Qty line ${idx + 1}`}
                        type="number"
                        step="0.001"
                        required
                        placeholder="500.000"
                        value={item.poQty}
                        onChange={(e) => {
                          const n = [...form.items];
                          n[idx] = { ...item, poQty: sanitizeNumericInput(e.target.value, true) };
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
                        required
                        placeholder="295.00"
                        value={item.rate}
                        onChange={(e) => {
                          const n = [...form.items];
                          n[idx] = { ...item, rate: sanitizeNumericInput(e.target.value, true) };
                          setForm({ ...form, items: n });
                        }}
                        className="h-8 text-xs text-right tabular-nums"
                      />
                    </td>
                    <td className="py-2 px-1.5 text-right font-medium text-foreground tabular-nums whitespace-nowrap">
                      ₹{formatNumber(lineAmt, 2)}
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
                );
              })}
            </tbody>
          </table>
        </LineItemsSection>

        <FormActionBar
          cancelHref="/procurement/pos"
          cancelLabel="Back to Purchase Orders"
          onReset={isDirty ? clearDraft : undefined}
          summary={`${form.items.length} ${form.items.length === 1 ? "line" : "lines"} · ₹${formatNumber(poSubtotal, 2)}`}
        >
          <Button type="submit">
            <Save data-icon="inline-start" /> Create PO
          </Button>
        </FormActionBar>
      </form>
    </EntryPageShell>
  );
}
