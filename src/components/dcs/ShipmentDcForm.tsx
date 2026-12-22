"use client";

import { Plus, Save, Trash2 } from "lucide-react";
import { sanitizeNumericInput } from "@/lib/utils";
import { filterPartiesByRole } from "@/lib/masterFilters";
import { formatOrderDisplay, orderToSmartOption } from "@/lib/orderOptions";
import { SmartSelect } from "@/components/ui/SmartSelect";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field, FieldLabel } from "@/components/ui/label";
import { FormActionBar, FormSection, LineItemsSection } from "@/components/erp/EntryLayout";
import type { DcMasterLookups } from "./types";

export interface ShipmentDcState {
  dispatchDate: string;
  scheduleId: number;
  orderId: number;
  buyerId: number;
  transporterId: number;
  countryId: number;
  portId: number;
  vehicleNo: string;
  containerNo: string;
  grossWeightKgs: string;
  netWeightKgs: string;
  items: { colorComboId: number; sizeId: number; cartons: string; pcs: string }[];
}

interface Props {
  lookups: DcMasterLookups;
  shipForm: ShipmentDcState;
  setShipForm: (next: ShipmentDcState | ((prev: ShipmentDcState) => ShipmentDcState)) => void;
  onSubmit: (e: React.FormEvent) => void;
}

export function ShipmentDcForm({ lookups, shipForm, setShipForm, onSubmit }: Props) {
  const {
    parties,
    orders,
    schedules,
    colorCombos,
    setColorCombos,
    sizes,
    setSizes,
    countries,
    setCountries,
    ports,
    setPorts,
  } = lookups;

  const totalCartons = shipForm.items.reduce((sum, i) => sum + Number(i.cartons || 0), 0);
  const totalPcs = shipForm.items.reduce((sum, i) => sum + Number(i.pcs || 0), 0);

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-5">
      <FormSection first title="Shipment Header">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          <Field>
            <FieldLabel htmlFor="ship-date">Dispatch Date *</FieldLabel>
            <Input
              id="ship-date"
              type="date"
              required
              value={shipForm.dispatchDate}
              onChange={(e) => setShipForm({ ...shipForm, dispatchDate: e.target.value })}
            />
          </Field>
          <Field>
            <FieldLabel>Order *</FieldLabel>
            <SmartSelect
              value={shipForm.orderId}
              allowEmpty={false}
              placeholder="Select Order..."
              options={orders.map(orderToSmartOption)}
              onChange={(val) => setShipForm({ ...shipForm, orderId: Number(val) })}
            />
          </Field>
          <Field>
            <FieldLabel>Buyer *</FieldLabel>
            <SmartSelect
              value={shipForm.buyerId}
              allowEmpty={false}
              placeholder="Select Buyer..."
              options={filterPartiesByRole(parties, "BUYER").map((p) => ({
                value: p.id,
                label: p.name,
              }))}
              onChange={(val) => setShipForm({ ...shipForm, buyerId: Number(val) })}
            />
          </Field>
          <Field>
            <FieldLabel>Shipment Schedule</FieldLabel>
            <SmartSelect
              value={shipForm.scheduleId}
              emptyOptionLabel="None"
              placeholder="Optional (Marks Shipped)"
              options={schedules.map((s) => ({
                value: s.id,
                label: `${s.scheduleNo} (${formatOrderDisplay(s, "Order")} · ${s.status})`,
              }))}
              onChange={(val) => setShipForm({ ...shipForm, scheduleId: Number(val) || 0 })}
            />
          </Field>
          <Field>
            <FieldLabel>Country</FieldLabel>
            <SmartSelect
              value={shipForm.countryId}
              emptyOptionLabel="None"
              placeholder="Optional"
              options={countries.map((c) => ({ value: c.id, label: c.name }))}
              onChange={(val) => setShipForm({ ...shipForm, countryId: Number(val) || 0 })}
              quickAdd={{
                catalogType: "countries",
                placeholderLabel: "country",
                onCreated: (c) => {
                  setCountries((prev) => (prev.some((x) => x.id === c.id) ? prev : [...prev, c]));
                  setShipForm((prev) => ({ ...prev, countryId: c.id }));
                },
              }}
            />
          </Field>
          <Field>
            <FieldLabel>Port</FieldLabel>
            <SmartSelect
              value={shipForm.portId}
              emptyOptionLabel="None"
              placeholder="Optional"
              options={ports.map((p) => ({ value: p.id, label: p.name }))}
              onChange={(val) => setShipForm({ ...shipForm, portId: Number(val) || 0 })}
              quickAdd={{
                catalogType: "ports",
                placeholderLabel: "port",
                onCreated: (c) => {
                  setPorts((prev) => (prev.some((x) => x.id === c.id) ? prev : [...prev, c]));
                  setShipForm((prev) => ({ ...prev, portId: c.id }));
                },
              }}
            />
          </Field>
          <Field>
            <FieldLabel htmlFor="ship-gross">Gross Weight (Kg)</FieldLabel>
            <Input
              id="ship-gross"
              type="number"
              step="0.001"
              value={shipForm.grossWeightKgs}
              onChange={(e) =>
                setShipForm({ ...shipForm, grossWeightKgs: sanitizeNumericInput(e.target.value, true) })
              }
              placeholder="150.500"
              className="tabular-nums"
            />
          </Field>
          <Field>
            <FieldLabel htmlFor="ship-net">Net Weight (Kg)</FieldLabel>
            <Input
              id="ship-net"
              type="number"
              step="0.001"
              value={shipForm.netWeightKgs}
              onChange={(e) =>
                setShipForm({ ...shipForm, netWeightKgs: sanitizeNumericInput(e.target.value, true) })
              }
              placeholder="138.000"
              className="tabular-nums"
            />
          </Field>
        </div>
      </FormSection>

      <LineItemsSection
        title="Carton Packing Lines"
        count={shipForm.items.length}
        action={
          <Button
            type="button"
            variant="outline"
            size="xs"
            onClick={() =>
              setShipForm({
                ...shipForm,
                items: [...shipForm.items, { colorComboId: 0, sizeId: 0, cartons: "", pcs: "" }],
              })
            }
          >
            <Plus data-icon="inline-start" /> Add Line
          </Button>
        }
        footer={
          <>
            <span>Total Cartons: <strong className="text-foreground font-semibold">{totalCartons}</strong></span>
            <span>Total Pcs: <strong className="text-foreground font-semibold">{totalPcs} pcs</strong></span>
          </>
        }
      >
        <table className="w-full text-xs">
          <thead>
            <tr className="border-b border-border bg-muted/25 text-left text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
              <th className="py-2 pl-3 pr-1.5 w-8 text-center">#</th>
              <th className="py-2 px-1.5 min-w-[200px]">Color Combo</th>
              <th className="py-2 px-1.5 min-w-[140px]">Size</th>
              <th className="py-2 px-1.5 w-[124px] text-right">Cartons</th>
              <th className="py-2 px-1.5 w-[124px] text-right">Total Pcs *</th>
              <th className="py-2 pl-1 pr-2.5 w-9"></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/70">
            {shipForm.items.map((item, idx) => (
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
                        const n = [...shipForm.items];
                        n[idx] = { ...item, colorComboId: Number(val) || 0 };
                        setShipForm({ ...shipForm, items: n });
                      }}
                      quickAdd={{
                        catalogType: "color_combos",
                        placeholderLabel: "color combo",
                        onCreated: (c) => {
                          setColorCombos((prev) => (prev.some((x) => x.id === c.id) ? prev : [...prev, c]));
                          const n = [...shipForm.items];
                          n[idx] = { ...item, colorComboId: c.id };
                          setShipForm({ ...shipForm, items: n });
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
                        const n = [...shipForm.items];
                        n[idx] = { ...item, sizeId: Number(val) || 0 };
                        setShipForm({ ...shipForm, items: n });
                      }}
                      quickAdd={{
                        catalogType: "sizes",
                        placeholderLabel: "size",
                        onCreated: (c) => {
                          setSizes((prev) => (prev.some((x) => x.id === c.id) ? prev : [...prev, c]));
                          const n = [...shipForm.items];
                          n[idx] = { ...item, sizeId: c.id };
                          setShipForm({ ...shipForm, items: n });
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
                        const n = [...shipForm.items];
                        n[idx] = { ...item, cartons: sanitizeNumericInput(e.target.value, false) };
                        setShipForm({ ...shipForm, items: n });
                      }}
                      placeholder="10"
                      className="h-8 text-xs text-right tabular-nums"
                    />
                  </td>
                  <td className="py-2 px-1.5">
                    <Input
                      aria-label={`Total Pcs line ${idx + 1}`}
                      type="number"
                      min={1}
                      required
                      value={item.pcs}
                      onChange={(e) => {
                        const n = [...shipForm.items];
                        n[idx] = { ...item, pcs: sanitizeNumericInput(e.target.value, false) };
                        setShipForm({ ...shipForm, items: n });
                      }}
                      placeholder="200"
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
                      disabled={shipForm.items.length === 1}
                      onClick={() =>
                        setShipForm({ ...shipForm, items: shipForm.items.filter((_, i) => i !== idx) })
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
        cancelHref="/dcs"
        cancelLabel="Back to DC Register"
        summary={`${shipForm.items.length} ${shipForm.items.length === 1 ? "line" : "lines"} · ${totalPcs} pcs`}
      >
        <Button type="submit">
          <Save data-icon="inline-start" /> Issue Shipment DC
        </Button>
      </FormActionBar>
    </form>
  );
}
