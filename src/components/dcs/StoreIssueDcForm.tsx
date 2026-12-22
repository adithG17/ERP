"use client";

import { Plus, Save, Trash2 } from "lucide-react";
import { sanitizeNumericInput } from "@/lib/utils";
import { filterStoreIssueParties } from "@/lib/masterFilters";
import { filterFabricsForOrder, orderToSmartOption } from "@/lib/orderOptions";
import { SmartSelect } from "@/components/ui/SmartSelect";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field, FieldLabel } from "@/components/ui/label";
import { FormActionBar, FormSection, LineItemsSection } from "@/components/erp/EntryLayout";
import type { DcMasterLookups } from "./types";

export interface StoreIssueDcState {
  issueDate: string;
  issueType: string;
  stockDomain: string;
  partyId: number;
  orderId: number;
  locationId: number;
  vehicleNo: string;
  remarks: string;
  items: {
    accessoryId: number;
    yarnCountId: number;
    fabricId: number;
    colorId: number;
    lotNo: string;
    itemDescription: string;
    qty: string;
  }[];
}

interface Props {
  lookups: DcMasterLookups;
  storeForm: StoreIssueDcState;
  setStoreForm: (next: StoreIssueDcState | ((prev: StoreIssueDcState) => StoreIssueDcState)) => void;
  onSubmit: (e: React.FormEvent) => void;
}

export function StoreIssueDcForm({ lookups, storeForm, setStoreForm, onSubmit }: Props) {
  const {
    parties,
    locations,
    setLocations,
    orders,
    yarnCounts,
    setYarnCounts,
    fabrics,
    setFabrics,
    accessories,
    setAccessories,
    colors,
    setColors,
  } = lookups;

  const storeOrderFabrics = filterFabricsForOrder(fabrics, orders, storeForm.orderId);
  const itemColLabel =
    storeForm.stockDomain === "ACCESSORY"
      ? "Accessory"
      : storeForm.stockDomain === "YARN"
        ? "Yarn Count"
        : "Fabric";
  const totalQty = storeForm.items.reduce((sum, i) => sum + Number(i.qty || 0), 0);

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-5">
      <FormSection first title="Challan Header">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          <Field>
            <FieldLabel htmlFor="store-dc-date">DC Date *</FieldLabel>
            <Input
              id="store-dc-date"
              type="date"
              required
              value={storeForm.issueDate}
              onChange={(e) => setStoreForm({ ...storeForm, issueDate: e.target.value })}
            />
          </Field>
          <Field>
            <FieldLabel>Issue / Return Type</FieldLabel>
            <SmartSelect
              value={storeForm.issueType}
              allowEmpty={false}
              options={[
                { value: "STORE_ISSUE", label: "STORE_ISSUE (To Floor/Dept)" },
                { value: "PURCHASE_RETURN", label: "PURCHASE_RETURN (To Supplier)" },
                { value: "JOB_RETURN", label: "JOB_RETURN" },
              ]}
              onChange={(val) => {
                const nextType = String(val);
                const validParties = filterStoreIssueParties(parties, nextType, storeForm.stockDomain);
                const partyValid = validParties.some((p) => p.id === storeForm.partyId);
                setStoreForm({
                  ...storeForm,
                  issueType: nextType,
                  partyId: partyValid ? storeForm.partyId : 0,
                });
              }}
            />
          </Field>
          <Field>
            <FieldLabel>Stock Domain</FieldLabel>
            <SmartSelect
              value={storeForm.stockDomain}
              allowEmpty={false}
              options={[
                { value: "ACCESSORY", label: "ACCESSORY" },
                { value: "GENERAL", label: "GENERAL / CONSUMABLES" },
                { value: "YARN", label: "YARN" },
                { value: "GREY_FABRIC", label: "GREY_FABRIC" },
                { value: "DYED_FABRIC", label: "DYED_FABRIC" },
              ]}
              onChange={(val) => {
                const nextDomain = String(val);
                const validParties = filterStoreIssueParties(parties, storeForm.issueType, nextDomain);
                const partyValid = validParties.some((p) => p.id === storeForm.partyId);
                setStoreForm({
                  ...storeForm,
                  stockDomain: nextDomain,
                  partyId: partyValid ? storeForm.partyId : 0,
                });
              }}
            />
          </Field>
          <Field>
            <FieldLabel>Party / Floor</FieldLabel>
            <SmartSelect
              value={storeForm.partyId}
              emptyOptionLabel="Internal Production Floor"
              placeholder="Internal Production Floor"
              options={filterStoreIssueParties(parties, storeForm.issueType, storeForm.stockDomain).map((p) => ({
                value: p.id,
                label: p.name,
              }))}
              onChange={(val) => setStoreForm({ ...storeForm, partyId: Number(val) || 0 })}
            />
          </Field>
          <Field>
            <FieldLabel>Order Ref</FieldLabel>
            <SmartSelect
              value={storeForm.orderId}
              emptyOptionLabel="General"
              placeholder="General"
              options={orders.map(orderToSmartOption)}
              onChange={(val) => setStoreForm({ ...storeForm, orderId: Number(val) || 0 })}
            />
          </Field>
          <Field>
            <FieldLabel>Store Location</FieldLabel>
            <SmartSelect
              value={storeForm.locationId}
              emptyOptionLabel="Default Store"
              placeholder="Default Store"
              options={locations.map((l) => ({ value: l.id, label: l.name }))}
              onChange={(val) => setStoreForm({ ...storeForm, locationId: Number(val) || 0 })}
              quickAdd={{
                catalogType: "locations",
                placeholderLabel: "store location",
                onCreated: (c) => {
                  setLocations((prev) => (prev.some((x) => x.id === c.id) ? prev : [...prev, c]));
                  setStoreForm((prev) => ({ ...prev, locationId: c.id }));
                },
              }}
            />
          </Field>
          <Field>
            <FieldLabel htmlFor="store-vehicle">Vehicle No</FieldLabel>
            <Input
              id="store-vehicle"
              value={storeForm.vehicleNo}
              onChange={(e) => setStoreForm({ ...storeForm, vehicleNo: e.target.value })}
              placeholder="Optional"
            />
          </Field>
          <Field>
            <FieldLabel htmlFor="store-remarks">Remarks</FieldLabel>
            <Input
              id="store-remarks"
              value={storeForm.remarks}
              onChange={(e) => setStoreForm({ ...storeForm, remarks: e.target.value })}
              placeholder="Optional"
            />
          </Field>
        </div>
      </FormSection>

      <LineItemsSection
        title="Store / Accessory Lines"
        count={storeForm.items.length}
        action={
          <Button
            type="button"
            variant="outline"
            size="xs"
            onClick={() =>
              setStoreForm({
                ...storeForm,
                items: [
                  ...storeForm.items,
                  {
                    accessoryId: 0,
                    yarnCountId: 0,
                    fabricId: 0,
                    colorId: 0,
                    lotNo: "",
                    itemDescription: "",
                    qty: "",
                  },
                ],
              })
            }
          >
            <Plus data-icon="inline-start" /> Add Line
          </Button>
        }
        footer={
          <span>Total Issue Qty: <strong className="text-foreground font-semibold">{totalQty.toFixed(3)}</strong></span>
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
              <th className="py-2 px-1.5 w-[120px] text-right">Issue Qty *</th>
              <th className="py-2 pl-1 pr-2.5 w-9"></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/70">
            {storeForm.items.map((item, idx) => (
              <tr key={idx} className="hover:bg-muted/20">
                <td className="py-2 pl-3 pr-1.5 text-center text-[11px] text-muted-foreground tabular-nums">
                  {idx + 1}
                </td>
                <td className="py-2 px-1.5">
                    {storeForm.stockDomain === "ACCESSORY" ? (
                      <SmartSelect
                        compact
                        value={item.accessoryId}
                        emptyOptionLabel="None"
                        placeholder="Accessory..."
                        options={accessories.map((a) => ({ value: a.id, label: a.name }))}
                        onChange={(val) => {
                          const n = [...storeForm.items];
                          n[idx] = { ...item, accessoryId: Number(val) || 0 };
                          setStoreForm({ ...storeForm, items: n });
                        }}
                        quickAdd={{
                          catalogType: "accessories",
                          placeholderLabel: "accessory",
                          onCreated: (c) => {
                            setAccessories((prev) => (prev.some((x) => x.id === c.id) ? prev : [...prev, c]));
                            const n = [...storeForm.items];
                            n[idx] = { ...item, accessoryId: c.id };
                            setStoreForm({ ...storeForm, items: n });
                          },
                        }}
                      />
                    ) : storeForm.stockDomain === "YARN" ? (
                      <SmartSelect
                        compact
                        value={item.yarnCountId}
                        emptyOptionLabel="None"
                        placeholder="Count..."
                        options={yarnCounts.map((y) => ({ value: y.id, label: y.name }))}
                        onChange={(val) => {
                          const n = [...storeForm.items];
                          n[idx] = { ...item, yarnCountId: Number(val) || 0 };
                          setStoreForm({ ...storeForm, items: n });
                        }}
                        quickAdd={{
                          catalogType: "yarn_counts",
                          placeholderLabel: "yarn count",
                          onCreated: (c) => {
                            setYarnCounts((prev) => (prev.some((x) => x.id === c.id) ? prev : [...prev, c]));
                            const n = [...storeForm.items];
                            n[idx] = { ...item, yarnCountId: c.id };
                            setStoreForm({ ...storeForm, items: n });
                          },
                        }}
                      />
                    ) : (
                      <SmartSelect
                        compact
                        value={item.fabricId}
                        emptyOptionLabel="None"
                        placeholder="Fabric..."
                        options={storeOrderFabrics.map((f) => ({ value: f.id, label: f.name }))}
                        onChange={(val) => {
                          const n = [...storeForm.items];
                          n[idx] = { ...item, fabricId: Number(val) || 0 };
                          setStoreForm({ ...storeForm, items: n });
                        }}
                        quickAdd={{
                          catalogType: "fabrics",
                          placeholderLabel: "fabric",
                          onCreated: (c) => {
                            setFabrics((prev) => (prev.some((x) => x.id === c.id) ? prev : [...prev, c]));
                            const n = [...storeForm.items];
                            n[idx] = { ...item, fabricId: c.id };
                            setStoreForm({ ...storeForm, items: n });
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
                        const n = [...storeForm.items];
                        n[idx] = { ...item, colorId: Number(val) || 0 };
                        setStoreForm({ ...storeForm, items: n });
                      }}
                      quickAdd={{
                        catalogType: "colors",
                        placeholderLabel: "color",
                        onCreated: (c) => {
                          setColors((prev) => (prev.some((x) => x.id === c.id) ? prev : [...prev, c]));
                          const n = [...storeForm.items];
                          n[idx] = { ...item, colorId: c.id };
                          setStoreForm({ ...storeForm, items: n });
                        },
                      }}
                    />
                  </td>
                  <td className="py-2 px-1.5">
                    <Input
                      aria-label={`Lot No line ${idx + 1}`}
                      value={item.lotNo}
                      onChange={(e) => {
                        const n = [...storeForm.items];
                        n[idx] = { ...item, lotNo: e.target.value };
                        setStoreForm({ ...storeForm, items: n });
                      }}
                      placeholder="LOT-12"
                      className="h-8 text-xs"
                    />
                  </td>
                  <td className="py-2 px-1.5">
                    <Input
                      aria-label={`Description line ${idx + 1}`}
                      value={item.itemDescription}
                      onChange={(e) => {
                        const n = [...storeForm.items];
                        n[idx] = { ...item, itemDescription: e.target.value };
                        setStoreForm({ ...storeForm, items: n });
                      }}
                      placeholder="Main Labels"
                      className="h-8 text-xs"
                    />
                  </td>
                  <td className="py-2 px-1.5">
                    <Input
                      aria-label={`Issue Qty line ${idx + 1}`}
                      type="number"
                      step="0.001"
                      required
                      value={item.qty}
                      onChange={(e) => {
                        const n = [...storeForm.items];
                        n[idx] = { ...item, qty: sanitizeNumericInput(e.target.value, true) };
                        setStoreForm({ ...storeForm, items: n });
                      }}
                      placeholder="500"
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
                      disabled={storeForm.items.length === 1}
                      onClick={() =>
                        setStoreForm({
                          ...storeForm,
                          items: storeForm.items.filter((_, i) => i !== idx),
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
        cancelHref="/dcs"
        cancelLabel="Back to DC Register"
        summary={`${storeForm.items.length} ${storeForm.items.length === 1 ? "line" : "lines"} · ${totalQty.toFixed(3)} qty`}
      >
        <Button type="submit">
          <Save data-icon="inline-start" /> Issue Stores / Accessory DC
        </Button>
      </FormActionBar>
    </form>
  );
}
