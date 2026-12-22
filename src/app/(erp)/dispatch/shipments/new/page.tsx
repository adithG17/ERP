"use client";

import { Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { EntryPageShell, FormActionBar, FormSection, LineItemsSection } from "@/components/erp/EntryLayout";
import { WorkspaceTabs } from "@/components/ui/tabs";
import { useFormDraft } from "@/hooks/useFormDraft";

import { useEffect, useState } from "react";
import { Plus, RotateCcw, Save, Trash2, Truck } from "lucide-react";
import { sanitizeNumericInput } from "@/lib/utils";
import { filterPartiesByRole, type PartyLookup } from "@/lib/masterFilters";
import { SmartSelect } from "@/components/ui/SmartSelect";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/ToastProvider";
import { orderToSmartOption, type OrderOptionItem } from "@/lib/orderOptions";

interface Lookup {
  id: number;
  name: string;
}

interface ShipmentRow {
  id: number;
  dispatchNo: string;
}

function ShipmentsPageInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialKind = searchParams.get("kind") === "RETURN" ? "RETURN" : "DISPATCH";
  const [kind, setKind] = useState<"DISPATCH" | "RETURN">(initialKind);
  const [shipments, setShipments] = useState<ShipmentRow[]>([]);

  const [orders, setOrders] = useState<OrderOptionItem[]>([]);
  const [parties, setParties] = useState<PartyLookup[]>([]);
  const [countries, setCountries] = useState<Lookup[]>([]);
  const [ports, setPorts] = useState<Lookup[]>([]);
  const [colorCombos, setColorCombos] = useState<Lookup[]>([]);
  const [sizes, setSizes] = useState<Lookup[]>([]);
  const toast = useToast();

  const [initial_dispForm] = useState(() => ({
    dispatchDate: new Date().toISOString().slice(0, 10),
    orderId: 0,
    buyerId: 0,
    transporterId: 0,
    countryId: 0,
    portId: 0,
    vehicleNo: "",
    lrNo: "",
    containerNo: "",
    grossWeightKgs: "",
    netWeightKgs: "",
    remarks: "",
    items: [{ colorComboId: 0, sizeId: 0, cartons: "", pcs: "" }],
  }));
  const draft_dispForm = useFormDraft("/dispatch/shipments/new:DISPATCH", initial_dispForm);
  const { value: dispForm, setValue: setDispForm } = draft_dispForm;

  const [initial_retForm] = useState(() => ({
    returnDate: new Date().toISOString().slice(0, 10),
    shipmentId: 0,
    orderId: 0,
    transporterId: 0,
    partyDcNo: "",
    reason: "",
    items: [{ colorComboId: 0, sizeId: 0, pcs: "" }],
  }));
  const draft_retForm = useFormDraft("/dispatch/shipments/new:RETURN", initial_retForm);
  const { value: retForm, setValue: setRetForm } = draft_retForm;

  useEffect(() => {
    Promise.all([
      fetch("/api/v1/dispatch/shipments").then((r) => (r.ok ? r.json() : null)),
      fetch("/api/v1/masters/bootstrap").then((r) => (r.ok ? r.json() : null)),
      fetch("/api/v1/merchandising/orders").then((r) => (r.ok ? r.json() : null)),
    ]).then(([sData, bData, oData]) => {
      if (sData) {
        setShipments(sData.shipments ?? []);
      }
      if (bData) {
        setParties(bData.parties ?? []);
        setCountries(bData.countries ?? []);
        setPorts(bData.ports ?? []);
        setColorCombos(bData.colorCombos ?? []);
        setSizes(bData.sizes ?? []);
      }
      if (oData) setOrders(oData.orders ?? []);
    });
  }, []);

  async function handleDispSubmit(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/v1/dispatch/shipments", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        kind: "DISPATCH",
        ...dispForm,
        grossWeightKgs: dispForm.grossWeightKgs || "0",
        netWeightKgs: dispForm.netWeightKgs || "0",
        transporterId: dispForm.transporterId || null,
        countryId: dispForm.countryId || null,
        portId: dispForm.portId || null,
        vehicleNo: dispForm.vehicleNo || null,
        lrNo: dispForm.lrNo || null,
        containerNo: dispForm.containerNo || null,
        remarks: dispForm.remarks || null,
        items: dispForm.items.map((i) => ({
          colorComboId: i.colorComboId || null,
          sizeId: i.sizeId || null,
          cartons: Number(i.cartons || 0),
          pcs: Number(i.pcs),
        })),
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      toast.error(data.error ?? "Failed to post shipment");
      return;
    }
    toast.success(`Shipment ${data.shipment.dispatchNo} dispatched (Packing WIP deducted)`);
    clearAllDrafts();
    router.push("/dispatch/shipments");
  }

  async function handleRetSubmit(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/v1/dispatch/shipments", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        kind: "RETURN",
        ...retForm,
        shipmentId: retForm.shipmentId || null,
        transporterId: retForm.transporterId || null,
        partyDcNo: retForm.partyDcNo || null,
        reason: retForm.reason || null,
        items: retForm.items.map((i) => ({
          colorComboId: i.colorComboId || null,
          sizeId: i.sizeId || null,
          pcs: Number(i.pcs),
        })),
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      toast.error(data.error ?? "Failed to post return");
      return;
    }
    toast.success(`Shipment Return ${data.shipmentReturn.returnNo} recorded (WIP credited)`);
    clearAllDrafts();
    router.push("/dispatch/shipments");
  }

  const isDirty = draft_dispForm.isDirty || draft_retForm.isDirty;
  function clearAllDrafts() {
    draft_dispForm.clearDraft();
    draft_retForm.clearDraft();
  }

  function handleSelectKind(next: "DISPATCH" | "RETURN") {
    setKind(next);
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      url.searchParams.set("kind", next);
      window.history.replaceState(null, "", url.toString());
    }
  }

  const totalCartons = dispForm.items.reduce((s, i) => s + Number(i.cartons || 0), 0);
  const totalDispPcs = dispForm.items.reduce((s, i) => s + Number(i.pcs || 0), 0);

  return (
    <EntryPageShell
      title="Dispatch & Return Entry"
      recordsHref="/dispatch/shipments"
      recordsLabel="Shipments"
      isDirty={isDirty}
      onDiscardDraft={clearAllDrafts}
      maxWidth="max-w-6xl"
    >
      <WorkspaceTabs
        ariaLabel="Dispatch entry type"
        value={kind}
        onChange={handleSelectKind}
        className="-mt-1"
        options={[
          {
            value: "DISPATCH",
            label: "Shipment Dispatch",
            icon: Truck,
            hasDraft: draft_dispForm.isDirty,
          },
          {
            value: "RETURN",
            label: "Shipment Return",
            icon: RotateCcw,
            hasDraft: draft_retForm.isDirty,
          },
        ]}
      />

      {kind === "DISPATCH" ? (
        <form onSubmit={handleDispSubmit} className="flex flex-col gap-5">
          <FormSection first title="Dispatch Header">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">Dispatch Date</label>
              <input
                type="date"
                value={dispForm.dispatchDate}
                onChange={(e) => setDispForm({ ...dispForm, dispatchDate: e.target.value })}
                className="h-9 w-full px-3 py-1.5 border border-input bg-card text-foreground rounded-md text-sm focus-visible:outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/25"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">Order *</label>
              <SmartSelect
                value={dispForm.orderId}
                allowEmpty={false}
                placeholder="Select Order..."
                options={orders.map(orderToSmartOption)}
                onChange={(val) => setDispForm({ ...dispForm, orderId: Number(val) })}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">Buyer *</label>
              <SmartSelect
                value={dispForm.buyerId}
                allowEmpty={false}
                placeholder="Select Buyer..."
                options={filterPartiesByRole(parties, "BUYER").map((p) => ({
                  value: p.id,
                  label: p.name,
                }))}
                onChange={(val) => setDispForm({ ...dispForm, buyerId: Number(val) })}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">Transporter</label>
              <SmartSelect
                value={dispForm.transporterId}
                emptyOptionLabel="None"
                placeholder="Optional"
                options={filterPartiesByRole(parties, "TRANSPORTER").map((p) => ({
                  value: p.id,
                  label: p.name,
                }))}
                onChange={(val) => setDispForm({ ...dispForm, transporterId: Number(val) || 0 })}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">Country</label>
              <SmartSelect
                value={dispForm.countryId}
                emptyOptionLabel="None"
                placeholder="Optional"
                options={countries.map((c) => ({ value: c.id, label: c.name }))}
                onChange={(val) => setDispForm({ ...dispForm, countryId: Number(val) || 0 })}
                quickAdd={{
                  catalogType: "countries",
                  placeholderLabel: "country",
                  onCreated: (c) => {
                    setCountries((prev) => (prev.some((x) => x.id === c.id) ? prev : [...prev, c]));
                    setDispForm((prev) => ({ ...prev, countryId: c.id }));
                  },
                }}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">Port</label>
              <SmartSelect
                value={dispForm.portId}
                emptyOptionLabel="None"
                placeholder="Optional"
                options={ports.map((p) => ({ value: p.id, label: p.name }))}
                onChange={(val) => setDispForm({ ...dispForm, portId: Number(val) || 0 })}
                quickAdd={{
                  catalogType: "ports",
                  placeholderLabel: "port",
                  onCreated: (c) => {
                    setPorts((prev) => (prev.some((x) => x.id === c.id) ? prev : [...prev, c]));
                    setDispForm((prev) => ({ ...prev, portId: c.id }));
                  },
                }}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">Container / LR No</label>
              <input
                value={dispForm.containerNo}
                onChange={(e) => setDispForm({ ...dispForm, containerNo: e.target.value })}
                placeholder="CNTR / LR"
                className="h-9 w-full px-3 py-1.5 border border-input bg-card text-foreground rounded-md text-sm focus-visible:outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/25"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">Vehicle No</label>
              <input
                value={dispForm.vehicleNo}
                onChange={(e) => setDispForm({ ...dispForm, vehicleNo: e.target.value })}
                className="h-9 w-full px-3 py-1.5 border border-input bg-card text-foreground rounded-md text-sm focus-visible:outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/25"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">Gross Weight (Kg)</label>
              <input
                type="number"
                step="0.001"
                value={dispForm.grossWeightKgs}
                onChange={(e) => setDispForm({ ...dispForm, grossWeightKgs: e.target.value })}
                className="w-full px-3 py-2 border border-input rounded-lg text-sm text-right"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">Net Weight (Kg)</label>
              <input
                type="number"
                step="0.001"
                value={dispForm.netWeightKgs}
                onChange={(e) => setDispForm({ ...dispForm, netWeightKgs: e.target.value })}
                className="w-full px-3 py-2 border border-input rounded-lg text-sm text-right"
              />
            </div>
          </div>
          </FormSection>

          <LineItemsSection
            title="Carton Packing Lines"
            count={dispForm.items.length}
            action={
              <Button
                type="button"
                variant="outline"
                size="xs"
                onClick={() =>
                  setDispForm({
                    ...dispForm,
                    items: [...dispForm.items, { colorComboId: 0, sizeId: 0, cartons: "", pcs: "" }],
                  })
                }
              >
                <Plus data-icon="inline-start" /> Add Line
              </Button>
            }
            footer={
              <>
                <span>Total Cartons: <strong className="text-foreground font-semibold">{totalCartons}</strong></span>
                <span>Total Pcs: <strong className="text-foreground font-semibold">{totalDispPcs} pcs</strong></span>
              </>
            }
          >
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-border bg-muted/25 text-left text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                  <th className="py-2 pl-3 pr-1.5 w-8 text-center">#</th>
                  <th className="py-2 px-1.5 min-w-[200px]">Color Combo</th>
                  <th className="py-2 px-1.5 min-w-[140px]">Size</th>
                  <th className="py-2 px-1.5 text-right w-28">Cartons</th>
                  <th className="py-2 px-1.5 text-right w-28">Total Pcs *</th>
                  <th className="py-2 pl-1 pr-2.5 w-9"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/70">
                {dispForm.items.map((item, idx) => (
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
                          const next = [...dispForm.items];
                          next[idx] = { ...item, colorComboId: Number(val) || 0 };
                          setDispForm({ ...dispForm, items: next });
                        }}
                        quickAdd={{
                          catalogType: "color_combos",
                          placeholderLabel: "color combo",
                          onCreated: (c) => {
                            setColorCombos((prev) => (prev.some((x) => x.id === c.id) ? prev : [...prev, c]));
                            const next = [...dispForm.items];
                            next[idx] = { ...item, colorComboId: c.id };
                            setDispForm({ ...dispForm, items: next });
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
                          const next = [...dispForm.items];
                          next[idx] = { ...item, sizeId: Number(val) || 0 };
                          setDispForm({ ...dispForm, items: next });
                        }}
                        quickAdd={{
                          catalogType: "sizes",
                          placeholderLabel: "size",
                          onCreated: (c) => {
                            setSizes((prev) => (prev.some((x) => x.id === c.id) ? prev : [...prev, c]));
                            const next = [...dispForm.items];
                            next[idx] = { ...item, sizeId: c.id };
                            setDispForm({ ...dispForm, items: next });
                          },
                        }}
                      />
                    </td>
                    <td className="py-2 px-1.5">
                      <Input
                        aria-label={`Cartons line ${idx + 1}`}
                        type="number"
                        min={0}
                        value={item.cartons}
                        onChange={(e) => {
                          const next = [...dispForm.items];
                          next[idx] = { ...item, cartons: sanitizeNumericInput(e.target.value, false) };
                          setDispForm({ ...dispForm, items: next });
                        }}
                        className="h-8 text-xs text-right tabular-nums"
                      />
                    </td>
                    <td className="py-2 px-1.5">
                      <Input
                        aria-label={`Total Pcs line ${idx + 1}`}
                        type="number"
                        min={1}
                        value={item.pcs}
                        onChange={(e) => {
                          const next = [...dispForm.items];
                          next[idx] = { ...item, pcs: sanitizeNumericInput(e.target.value, false) };
                          setDispForm({ ...dispForm, items: next });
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
                        disabled={dispForm.items.length === 1}
                        onClick={() =>
                          setDispForm({
                            ...dispForm,
                            items: dispForm.items.filter((_, i) => i !== idx),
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
            cancelHref="/dispatch/shipments"
            cancelLabel="Back to Shipments"
            onReset={isDirty ? clearAllDrafts : undefined}
            summary={`${dispForm.items.length} ${dispForm.items.length === 1 ? "line" : "lines"} · ${totalDispPcs} pcs`}
          >
            <Button type="submit">
              <Save data-icon="inline-start" /> Dispatch Shipment
            </Button>
          </FormActionBar>
        </form>
      ) : (
        <form onSubmit={handleRetSubmit} className="flex flex-col gap-5">
          <FormSection first title="Return Details">
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3.5">
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">Return Date</label>
              <input
                type="date"
                value={retForm.returnDate}
                onChange={(e) => setRetForm({ ...retForm, returnDate: e.target.value })}
                className="h-9 w-full px-3 py-1.5 border border-input bg-card text-foreground rounded-md text-sm focus-visible:outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/25"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">Order *</label>
              <SmartSelect
                value={retForm.orderId}
                allowEmpty={false}
                placeholder="Select Order..."
                options={orders.map(orderToSmartOption)}
                onChange={(val) => setRetForm({ ...retForm, orderId: Number(val) })}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">Original Dispatch</label>
              <SmartSelect
                value={retForm.shipmentId}
                emptyOptionLabel="None"
                placeholder="Optional"
                options={shipments.map((s) => ({ value: s.id, label: s.dispatchNo }))}
                onChange={(val) => setRetForm({ ...retForm, shipmentId: Number(val) || 0 })}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">Party DC No</label>
              <input
                value={retForm.partyDcNo}
                onChange={(e) => setRetForm({ ...retForm, partyDcNo: e.target.value })}
                className="h-9 w-full px-3 py-1.5 border border-input bg-card text-foreground rounded-md text-sm focus-visible:outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/25"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-muted-foreground mb-1">Reason</label>
              <input
                value={retForm.reason}
                onChange={(e) => setRetForm({ ...retForm, reason: e.target.value })}
                className="h-9 w-full px-3 py-1.5 border border-input bg-card text-foreground rounded-md text-sm focus-visible:outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/25"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">Returned Pcs *</label>
              <input
                type="number"
                min={1}
                value={retForm.items[0].pcs}
                onChange={(e) =>
                  setRetForm({
                    ...retForm,
                    items: [{ ...retForm.items[0], pcs: e.target.value }],
                  })
                }
                className="w-full px-3 py-2 border border-input rounded-lg text-sm text-right"
                required
              />
            </div>
          </div>
          </FormSection>
          <FormActionBar cancelHref="/dispatch/shipments" cancelLabel="Back to Shipments" onReset={isDirty ? clearAllDrafts : undefined}>
            <Button type="submit">
              <Save data-icon="inline-start" /> Save Return
            </Button>
          </FormActionBar>
        </form>
      )}
    </EntryPageShell>
  );
}

export default function ShipmentsPage() {
  return (
    <Suspense fallback={<div className="p-6 text-xs text-muted-foreground">Loading entry form...</div>}>
      <ShipmentsPageInner />
    </Suspense>
  );
}
