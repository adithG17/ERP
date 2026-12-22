"use client";

import { useRouter } from "next/navigation";
import { EntryPageShell, FormActionBar } from "@/components/erp/EntryLayout";
import { useFormDraft } from "@/hooks/useFormDraft";

import { useEffect, useState } from "react";
import { Save } from "lucide-react";
import { sanitizeNumericInput } from "@/lib/utils";
import { SmartSelect } from "@/components/ui/SmartSelect";
import { useToast } from "@/components/ui/ToastProvider";
import { orderToSmartOption, type OrderOptionItem } from "@/lib/orderOptions";

interface Lookup {
  id: number;
  name: string;
}

export default function ShipmentSchedulesPage() {
  const [orders, setOrders] = useState<OrderOptionItem[]>([]);
  const [countries, setCountries] = useState<Lookup[]>([]);
  const [ports, setPorts] = useState<Lookup[]>([]);
  const toast = useToast();
  const router = useRouter();

  const [initialForm] = useState(() => ({
    orderId: 0,
    plannedShipDate: new Date().toISOString().slice(0, 10),
    countryId: 0,
    portId: 0,
    mode: "SEA",
    plannedQty: "",
    remarks: "",
  }));
  const { value: form, setValue: setForm, clearDraft, isDirty } = useFormDraft("/dispatch/schedules/new", initialForm);

  useEffect(() => {
    Promise.all([
      fetch("/api/v1/masters/bootstrap").then((r) => (r.ok ? r.json() : null)),
      fetch("/api/v1/merchandising/orders").then((r) => (r.ok ? r.json() : null)),
    ]).then(([bData, oData]) => {
      if (bData) {
        setCountries(bData.countries ?? []);
        setPorts(bData.ports ?? []);
      }
      if (oData) setOrders(oData.orders ?? []);
    });
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/v1/dispatch/schedules", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...form,
        countryId: form.countryId || null,
        portId: form.portId || null,
        plannedQty: Number(form.plannedQty),
        remarks: form.remarks || null,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      toast.error(data.error ?? "Failed to create shipment schedule");
      return;
    }
    toast.success(`Shipment Schedule ${data.schedule.scheduleNo} created`);
    clearDraft();
    router.push("/dispatch/schedules");
  }

  return (
    <EntryPageShell
      title="New Shipment Schedule"
      description="Plan ex-factory shipment dates, ports, and quantities for buyer orders."
      recordsHref="/dispatch/schedules"
      recordsLabel="Shipment Schedules"
      isDirty={isDirty}
      onDiscardDraft={clearDraft}
      maxWidth="max-w-5xl"
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-5">
          
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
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
              <label className="block text-xs font-medium text-muted-foreground mb-1">Planned Ship Date</label>
              <input
                type="date"
                value={form.plannedShipDate}
                onChange={(e) => setForm({ ...form, plannedShipDate: e.target.value })}
                className="h-9 w-full px-3 py-1.5 border border-input bg-card text-foreground rounded-md text-sm focus-visible:outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/25"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">Planned Qty (Pcs)</label>
              <input
                type="number"
                min={1}
                placeholder="e.g. 1000"
                value={form.plannedQty}
                onChange={(e) =>
                  setForm({ ...form, plannedQty: sanitizeNumericInput(e.target.value, false) })
                }
                className="h-9 w-full px-3 py-1.5 border border-input bg-card text-foreground rounded-md text-sm focus-visible:outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/25"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">Destination Country</label>
              <SmartSelect
                value={form.countryId}
                emptyOptionLabel="None"
                placeholder="Optional"
                options={countries.map((c) => ({ value: c.id, label: c.name }))}
                onChange={(val) => setForm({ ...form, countryId: Number(val) || 0 })}
                quickAdd={{
                  catalogType: "countries",
                  placeholderLabel: "country",
                  onCreated: (c) => {
                    setCountries((prev) => (prev.some((x) => x.id === c.id) ? prev : [...prev, c]));
                    setForm((prev) => ({ ...prev, countryId: c.id }));
                  },
                }}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">Port</label>
              <SmartSelect
                value={form.portId}
                emptyOptionLabel="None"
                placeholder="Optional"
                options={ports.map((p) => ({ value: p.id, label: p.name }))}
                onChange={(val) => setForm({ ...form, portId: Number(val) || 0 })}
                quickAdd={{
                  catalogType: "ports",
                  placeholderLabel: "port",
                  onCreated: (c) => {
                    setPorts((prev) => (prev.some((x) => x.id === c.id) ? prev : [...prev, c]));
                    setForm((prev) => ({ ...prev, portId: c.id }));
                  },
                }}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">Mode</label>
              <SmartSelect
                value={form.mode}
                allowEmpty={false}
                options={[
                  { value: "SEA", label: "SEA" },
                  { value: "AIR", label: "AIR" },
                  { value: "ROAD", label: "ROAD" },
                ]}
                onChange={(val) => setForm({ ...form, mode: String(val) })}
              />
            </div>
          </div>
          <FormActionBar cancelHref="/dispatch/schedules" cancelLabel="Back to Shipment Schedules" onReset={isDirty ? clearDraft : undefined}>
            <button type="submit" className="inline-flex items-center gap-1.5 h-9 px-4 bg-primary text-primary-foreground hover:bg-primary/90 rounded-md text-sm font-medium cursor-pointer">
            <Save className="w-4 h-4" /> Save Schedule
          </button>
          </FormActionBar>
        </form>
    </EntryPageShell>
  );
}
