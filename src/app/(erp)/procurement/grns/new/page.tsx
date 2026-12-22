"use client";

import { useRouter } from "next/navigation";
import { EntryPageShell, FormActionBar, FormSection, LineItemsSection } from "@/components/erp/EntryLayout";
import { useFormDraft } from "@/hooks/useFormDraft";

import { useEffect, useState } from "react";
import { Plus, Save, Trash2 } from "lucide-react";
import { sanitizeNumericInput } from "@/lib/utils";
import { filterGrnParties, type PartyLookup } from "@/lib/masterFilters";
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

interface PoOptionItem {
  id: number;
  poNo: string;
  poDomain: string;
  supplierId: number;
  supplierName: string | null;
  orderId: number | null;
  items: {
    yarnCountId: number | null;
    fabricId: number | null;
    accessoryId: number | null;
    colorId: number | null;
    lotNo: string | null;
    itemDescription: string | null;
    bagsOrRolls: number;
    poQty: string;
    rate: string;
  }[];
}

export default function GrnsPage() {
  const [parties, setParties] = useState<PartyLookup[]>([]);
  const [pos, setPos] = useState<PoOptionItem[]>([]);
  const [dcs, setDcs] = useState<{ id: number; dcNo: string }[]>([]);
  const [orders, setOrders] = useState<OrderOptionItem[]>([]);
  const [locations, setLocations] = useState<Lookup[]>([]);
  const [yarnCounts, setYarnCounts] = useState<Lookup[]>([]);
  const [fabrics, setFabrics] = useState<Lookup[]>([]);
  const [accessories, setAccessories] = useState<Lookup[]>([]);
  const [colors, setColors] = useState<Lookup[]>([]);
  const toast = useToast();
  const router = useRouter();

  const [initialForm] = useState(() => ({
    grnDate: new Date().toISOString().slice(0, 10),
    grnType: "PURCHASE_GRN",
    stockDomain: "YARN",
    partyId: 0,
    poId: 0,
    dcId: 0,
    orderId: 0,
    locationId: 0,
    partyDcNo: "",
    vehicleNo: "",
    items: [
      {
        yarnCountId: 0,
        fabricId: 0,
        accessoryId: 0,
        colorId: 0,
        lotNo: "",
        itemDescription: "",
        bagsOrRolls: "",
        docQty: "",
        physicalQty: "",
        rate: "",
      },
    ],
  }));
  const { value: form, setValue: setForm, clearDraft, isDirty } = useFormDraft("/procurement/grns/new", initialForm);

  useEffect(() => {
    Promise.all([
      fetch("/api/v1/masters/bootstrap").then((r) => (r.ok ? r.json() : null)),
      fetch("/api/v1/procurement/pos").then((r) => (r.ok ? r.json() : null)),
      fetch("/api/v1/yarn-fabric/dcs").then((r) => (r.ok ? r.json() : null)),
      fetch("/api/v1/merchandising/orders").then((r) => (r.ok ? r.json() : null)),
    ]).then(([bData, poData, dcData, oData]) => {
      if (bData) {
        setParties(bData.parties ?? []);
        setLocations(bData.locations ?? []);
        setYarnCounts(bData.yarnCounts);
        setFabrics(bData.fabrics);
        setAccessories(bData.accessories);
        setColors(bData.colors);
      }
      if (poData) setPos(poData.pos);
      if (dcData) setDcs(dcData.dcs);
      if (oData) setOrders(oData.orders);
    });
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/v1/procurement/grns", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...form,
        poId: form.poId || null,
        dcId: form.dcId || null,
        orderId: form.orderId || null,
        locationId: form.locationId || null,
        items: form.items.map((i) => ({
          ...i,
          bagsOrRolls: Number(i.bagsOrRolls || 0),
          docQty: i.docQty || "0",
          rate: i.rate || "0",
          yarnCountId: i.yarnCountId || null,
          fabricId: i.fabricId || null,
          accessoryId: i.accessoryId || null,
          colorId: i.colorId || null,
        })),
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      toast.error(data.error ?? "Failed to post GRN");
      return;
    }
    toast.success(`Posted GRN ${data.grn.grnNo} to Stock Ledger.`);
    clearDraft();
    router.push("/procurement/grns");
  }

  function handlePoSelect(nextPoId: number) {
    if (!nextPoId) {
      setForm((prev) => ({ ...prev, poId: 0 }));
      return;
    }
    const po = pos.find((p) => p.id === nextPoId);
    if (!po) {
      setForm((prev) => ({ ...prev, poId: nextPoId }));
      return;
    }
    let nextDomain = form.stockDomain;
    if (po.poDomain === "ACCESSORY") nextDomain = "ACCESSORY";
    else if (po.poDomain === "GENERAL") nextDomain = "GENERAL";
    else if (po.poDomain === "YARN_FABRIC") {
      const hasFabric = po.items.some((it) => Boolean(it.fabricId) && !it.yarnCountId);
      nextDomain = hasFabric ? "GREY_FABRIC" : "YARN";
    }

    const mappedItems =
      po.items.length > 0
        ? po.items.map((it) => ({
            yarnCountId: it.yarnCountId ?? 0,
            fabricId: it.fabricId ?? 0,
            accessoryId: it.accessoryId ?? 0,
            colorId: it.colorId ?? 0,
            lotNo: it.lotNo ?? "",
            itemDescription: it.itemDescription ?? "",
            bagsOrRolls: it.bagsOrRolls ? String(it.bagsOrRolls) : "",
            docQty: it.poQty ? String(it.poQty) : "",
            physicalQty: it.poQty ? String(it.poQty) : "",
            rate: it.rate ? String(it.rate) : "",
          }))
        : form.items;

    setForm((prev) => ({
      ...prev,
      poId: po.id,
      dcId: 0,
      grnType: "PURCHASE_GRN",
      partyId: po.supplierId || prev.partyId,
      orderId: po.orderId ?? prev.orderId,
      stockDomain: nextDomain,
      items: mappedItems,
    }));
    toast.info(`Loaded ${po.items.length} item line(s) from ${po.poNo}`);
  }

  const orderFabrics = filterFabricsForOrder(fabrics, orders, form.orderId);
  const itemColLabel =
    form.stockDomain === "ACCESSORY"
      ? "Accessory"
      : form.stockDomain === "YARN"
        ? "Yarn Count"
        : "Fabric";
  const totalBags = form.items.reduce((sum, i) => sum + Number(i.bagsOrRolls || 0), 0);
  const totalPhysQty = form.items.reduce((sum, i) => sum + Number(i.physicalQty || 0), 0);

  return (
    <EntryPageShell
      title="Record Goods Receipt (GRN)"
      recordsHref="/procurement/grns"
      recordsLabel="GRNs"
      isDirty={isDirty}
      onDiscardDraft={clearDraft}
      maxWidth="max-w-6xl"
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-5">
        <FormSection first title="Receipt Header">
          <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-4 gap-3.5">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-muted-foreground mb-1">
                Linked PO (Select first to auto-fill Party, Domain, Order &amp; Lines)
              </label>
              <SmartSelect
                value={form.poId}
                emptyOptionLabel="None (Manual / Job-Work Receipt)"
                placeholder="Select PO to auto-fill..."
                options={pos.map((p) => ({
                  value: p.id,
                  label: p.poNo,
                  sublabel: `${p.supplierName ?? "Supplier"} • ${p.poDomain} • ${p.items.length} item(s)`,
                  keywords: `${p.poNo} ${p.supplierName ?? ""} ${p.poDomain}`,
                }))}
                onChange={(val) => handlePoSelect(Number(val) || 0)}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">GRN Date</label>
              <input type="date" required value={form.grnDate} onChange={(e) => setForm({ ...form, grnDate: e.target.value })} className="w-full rounded-lg border border-input px-2.5 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">Party DC / Bill Ref</label>
              <input value={form.partyDcNo} onChange={(e) => setForm({ ...form, partyDcNo: e.target.value })} className="w-full rounded-lg border border-input px-2.5 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">Receipt Type</label>
              <SmartSelect
                value={form.grnType}
                allowEmpty={false}
                options={[
                  { value: "PURCHASE_GRN", label: "Purchase GRN" },
                  { value: "JOB_RECEIPT_GRN", label: "Job-Work Receipt GRN" },
                  { value: "GENERAL_RECEIPT", label: "General Receipt" },
                ]}
                onChange={(val) => {
                  const nextType = String(val);
                  const validParties = filterGrnParties(parties, nextType, form.stockDomain);
                  const partyValid = validParties.some((p) => p.id === form.partyId);
                  setForm({
                    ...form,
                    grnType: nextType,
                    partyId: partyValid ? form.partyId : 0,
                  });
                }}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">Stock Store Domain</label>
              <SmartSelect
                value={form.stockDomain}
                allowEmpty={false}
                options={[
                  { value: "YARN", label: "Yarn Store" },
                  { value: "GREY_FABRIC", label: "Grey Fabric Store" },
                  { value: "DYED_FABRIC", label: "Dyed Fabric Store" },
                  { value: "ACCESSORY", label: "Accessory Store" },
                  { value: "GENERAL", label: "General Store" },
                ]}
                onChange={(val) => {
                  const nextDomain = String(val);
                  const validParties = filterGrnParties(parties, form.grnType, nextDomain);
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
              <label className="block text-xs font-medium text-muted-foreground mb-1">Party / Supplier *</label>
              <SmartSelect
                value={form.partyId}
                allowEmpty={false}
                placeholder="Select Party..."
                options={filterGrnParties(parties, form.grnType, form.stockDomain).map((p) => ({
                  value: p.id,
                  label: p.name,
                }))}
                onChange={(val) => setForm({ ...form, partyId: Number(val) })}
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
              <label className="block text-xs font-medium text-muted-foreground mb-1">Linked Job DC</label>
              <SmartSelect
                value={form.dcId}
                emptyOptionLabel="None"
                placeholder="None"
                options={dcs.map((d) => ({ value: d.id, label: d.dcNo }))}
                onChange={(val) => setForm({ ...form, dcId: Number(val) || 0 })}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">Store Location</label>
              <SmartSelect
                value={form.locationId}
                emptyOptionLabel="Default"
                placeholder="Default"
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
          </div>
        </FormSection>

        <LineItemsSection
          title="Received Lines"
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
                    {
                      yarnCountId: 0,
                      fabricId: 0,
                      accessoryId: 0,
                      colorId: 0,
                      lotNo: "",
                      itemDescription: "",
                      bagsOrRolls: "",
                      docQty: "",
                      physicalQty: "",
                      rate: "",
                    },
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
              <span>Total Physical Qty: <strong className="text-foreground font-semibold">{totalPhysQty.toFixed(3)}</strong></span>
            </>
          }
        >
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-border bg-muted/25 text-left text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                <th className="py-2 pl-3 pr-1.5 w-8 text-center">#</th>
                <th className="py-2 px-1.5 min-w-[155px]">{itemColLabel}</th>
                <th className="py-2 px-1.5 min-w-[130px]">Color</th>
                <th className="py-2 px-1.5 w-[104px]">Lot No</th>
                <th className="py-2 px-1.5 w-[88px] text-right">Bags/Rolls</th>
                <th className="py-2 px-1.5 w-[104px] text-right">Doc Qty</th>
                <th className="py-2 px-1.5 w-[112px] text-right">Phys Qty *</th>
                <th className="py-2 px-1.5 w-[96px] text-right">Rate (₹)</th>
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
                      emptyOptionLabel="Grey / None"
                      placeholder="Grey / None"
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
                      aria-label={`Bags or Rolls line ${idx + 1}`}
                      type="number"
                      placeholder="12"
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
                      aria-label={`Doc Qty line ${idx + 1}`}
                      type="number"
                      step="0.001"
                      placeholder="300.000"
                      value={item.docQty}
                      onChange={(e) => {
                        const n = [...form.items];
                        n[idx] = { ...item, docQty: sanitizeNumericInput(e.target.value, true) };
                        setForm({ ...form, items: n });
                      }}
                      className="h-8 text-xs text-right tabular-nums"
                    />
                  </td>
                  <td className="py-2 px-1.5">
                    <Input
                      aria-label={`Physical Qty line ${idx + 1}`}
                      type="number"
                      step="0.001"
                      required
                      placeholder="298.500"
                      value={item.physicalQty}
                      onChange={(e) => {
                        const n = [...form.items];
                        n[idx] = { ...item, physicalQty: sanitizeNumericInput(e.target.value, true) };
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
                      placeholder="290.00"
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
          cancelHref="/procurement/grns"
          cancelLabel="Back to GRNs"
          onReset={isDirty ? clearDraft : undefined}
          summary={`${form.items.length} ${form.items.length === 1 ? "line" : "lines"} · ${totalPhysQty.toFixed(3)} qty`}
        >
          <Button type="submit">
            <Save data-icon="inline-start" /> Post GRN
          </Button>
        </FormActionBar>
      </form>
    </EntryPageShell>
  );
}
