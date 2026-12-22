"use client";

import { useRouter } from "next/navigation";
import { EntryPageShell, FormActionBar, FormSection, LineItemsSection } from "@/components/erp/EntryLayout";
import { useFormDraft } from "@/hooks/useFormDraft";

import { useEffect, useState } from "react";
import { Plus, Save, Trash2 } from "lucide-react";
import { sanitizeNumericInput } from "@/lib/utils";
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

export default function RequisitionsPage() {
  const [orders, setOrders] = useState<OrderOptionItem[]>([]);
  const [accessories, setAccessories] = useState<Lookup[]>([]);
  const [fabrics, setFabrics] = useState<Lookup[]>([]);
  const [yarnCounts, setYarnCounts] = useState<Lookup[]>([]);
  const [uoms, setUoms] = useState<Lookup[]>([]);
  const toast = useToast();
  const router = useRouter();

  const [initialForm] = useState(() => ({
    reqDate: new Date().toISOString().slice(0, 10),
    reqDomain: "ACCESSORY",
    orderId: 0,
    isSpecialReq: false,
    remarks: "",
    items: [{ accessoryId: 0, fabricId: 0, yarnCountId: 0, itemDescription: "", uomId: 0, reqQty: "" }],
  }));
  const { value: form, setValue: setForm, clearDraft, isDirty } = useFormDraft("/procurement/requisitions/new", initialForm);

  useEffect(() => {
    Promise.all([
      fetch("/api/v1/masters/bootstrap").then((r) => (r.ok ? r.json() : null)),
      fetch("/api/v1/merchandising/orders").then((r) => (r.ok ? r.json() : null)),
    ]).then(([bData, oData]) => {
      if (bData) {
        setAccessories(bData.accessories);
        setFabrics(bData.fabrics);
        setYarnCounts(bData.yarnCounts);
        setUoms(bData.uoms);
      }
      if (oData) setOrders(oData.orders);
    });
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/v1/procurement/requisitions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...form,
        orderId: form.orderId || null,
        items: form.items.map((i) => ({
          ...i,
          accessoryId: i.accessoryId || null,
          fabricId: i.fabricId || null,
          yarnCountId: i.yarnCountId || null,
          uomId: i.uomId || null,
        })),
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      toast.error(data.error ?? "Failed to create requisition");
      return;
    }
    toast.success(`Created requisition ${data.requisition.reqNo}`);
    clearDraft();
    router.push("/procurement/requisitions");
  }

  const orderFabrics = filterFabricsForOrder(fabrics, orders, form.orderId);
  const totalQty = form.items.reduce((sum, i) => sum + Number(i.reqQty || 0), 0);

  return (
    <EntryPageShell
      title="New Purchase Requisition"
      recordsHref="/procurement/requisitions"
      recordsLabel="Requisitions"
      isDirty={isDirty}
      onDiscardDraft={clearDraft}
      maxWidth="max-w-5xl"
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-5">
        <FormSection first title="Requisition Header">
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3.5">
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">Domain</label>
              <SmartSelect
                value={form.reqDomain}
                allowEmpty={false}
                options={[
                  { value: "ACCESSORY", label: "Accessory" },
                  { value: "YARN_FABRIC", label: "Yarn / Fabric" },
                  { value: "GENERAL", label: "General Store" },
                ]}
                onChange={(val) => setForm({ ...form, reqDomain: String(val) })}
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
              <label className="block text-xs font-medium text-muted-foreground mb-1">Date</label>
              <input type="date" required value={form.reqDate} onChange={(e) => setForm({ ...form, reqDate: e.target.value })} className="w-full rounded-lg border border-input px-2.5 py-2 text-sm" />
            </div>
            <label className="flex items-center gap-2 text-xs font-medium text-foreground/90 pt-5">
              <input type="checkbox" checked={form.isSpecialReq} onChange={(e) => setForm({ ...form, isSpecialReq: e.target.checked })} />
              Special / Excess Req
            </label>
          </div>
        </FormSection>

        <LineItemsSection
          title="Requested Items"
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
                    { accessoryId: 0, fabricId: 0, yarnCountId: 0, itemDescription: "", uomId: 0, reqQty: "" },
                  ],
                })
              }
            >
              <Plus data-icon="inline-start" /> Add Row
            </Button>
          }
          footer={
            <span>Total Required Qty: <strong className="text-foreground font-semibold">{totalQty.toFixed(3)}</strong></span>
          }
        >
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-border bg-muted/25 text-left text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                <th className="py-2 pl-3 pr-1.5 w-8 text-center">#</th>
                {form.reqDomain === "ACCESSORY" ? (
                  <th className="py-2 px-1.5 min-w-[175px]">Accessory</th>
                ) : form.reqDomain === "YARN_FABRIC" ? (
                  <>
                    <th className="py-2 px-1.5 min-w-[140px]">Yarn Count</th>
                    <th className="py-2 px-1.5 min-w-[150px]">Fabric</th>
                  </>
                ) : null}
                <th className="py-2 px-1.5 min-w-[180px]">Description / Spec</th>
                <th className="py-2 px-1.5 w-[108px]">UOM</th>
                <th className="py-2 px-1.5 w-[124px] text-right">Required Qty *</th>
                <th className="py-2 pl-1 pr-2.5 w-9"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/70">
              {form.items.map((item, idx) => (
                <tr key={idx} className="hover:bg-muted/20">
                  <td className="py-2 pl-3 pr-1.5 text-center text-[11px] text-muted-foreground tabular-nums">
                    {idx + 1}
                  </td>
                  {form.reqDomain === "ACCESSORY" ? (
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
                  ) : form.reqDomain === "YARN_FABRIC" ? (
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
                      aria-label={`Description line ${idx + 1}`}
                      placeholder="30s Combed"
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
                      aria-label={`Required Qty line ${idx + 1}`}
                      type="number"
                      step="0.001"
                      required
                      placeholder="100.000"
                      value={item.reqQty}
                      onChange={(e) => {
                        const n = [...form.items];
                        n[idx] = { ...item, reqQty: sanitizeNumericInput(e.target.value, true) };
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
          cancelHref="/procurement/requisitions"
          cancelLabel="Back to Requisitions"
          onReset={isDirty ? clearDraft : undefined}
          summary={`${form.items.length} ${form.items.length === 1 ? "line" : "lines"} · ${totalQty.toFixed(3)} qty`}
        >
          <Button type="submit">
            <Save data-icon="inline-start" /> Save Requisition
          </Button>
        </FormActionBar>
      </form>
    </EntryPageShell>
  );
}
