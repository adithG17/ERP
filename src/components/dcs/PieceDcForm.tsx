"use client";

import { Plus, Save, Trash2 } from "lucide-react";
import { sanitizeNumericInput } from "@/lib/utils";
import {
  filterPartiesByRole,
  filterProcessesByCategory,
} from "@/lib/masterFilters";
import { orderToSmartOption } from "@/lib/orderOptions";
import { SmartSelect } from "@/components/ui/SmartSelect";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field, FieldLabel } from "@/components/ui/label";
import { FormActionBar, FormSection, LineItemsSection } from "@/components/erp/EntryLayout";
import type { DcMasterLookups } from "./types";

export interface PieceDcState {
  docDate: string;
  movementType: string;
  isInside: boolean;
  fromPartyId: number;
  partyId: number;
  productionLineId: number;
  shiftId: number;
  orderId: number;
  fromProcessId: number;
  toProcessId: number;
  bundles: string;
  weightKgs: string;
  bundleCode: string;
  partyDcNo: string;
  vehicleNo: string;
  items: {
    colorComboId: number;
    sizeId: number;
    goodQty: string;
    mistakeQty: string;
    ratePerPc: string;
  }[];
}

interface Props {
  lookups: DcMasterLookups;
  pcsForm: PieceDcState;
  setPcsForm: (next: PieceDcState | ((prev: PieceDcState) => PieceDcState)) => void;
  onSubmit: (e: React.FormEvent) => void;
}

export function PieceDcForm({ lookups, pcsForm, setPcsForm, onSubmit }: Props) {
  const {
    parties,
    processes,
    setProcesses,
    orders,
    colorCombos,
    setColorCombos,
    sizes,
    setSizes,
    lines,
    setLines,
    shifts,
    setShifts,
  } = lookups;

  const isReceipt = pcsForm.movementType.endsWith("_RECEIPT");
  const isInterProcess = pcsForm.movementType === "INTER_PROCESS_TRANSFER";
  const isBit = pcsForm.movementType.startsWith("BIT_");
  const showMistakeQty = isReceipt;
  const showRatePerPc = !pcsForm.isInside || isInterProcess;

  const totalGood = pcsForm.items.reduce((sum, i) => sum + Number(i.goodQty || 0), 0);
  const totalMistake = pcsForm.items.reduce((sum, i) => sum + Number(i.mistakeQty || 0), 0);

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-5">
      <FormSection first title="Challan Header">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          <Field>
            <FieldLabel>Movement Case *</FieldLabel>
            <SmartSelect
              value={pcsForm.movementType}
              allowEmpty={false}
              options={[
                { value: "PIECE_DELIVERY", label: "Garment Piece Delivery (Outward)" },
                { value: "BIT_DELIVERY", label: "Cut Panel / Bit Delivery (Outward)" },
                { value: "PIECE_RECEIPT", label: "Garment Piece Receipt (Inward)" },
                { value: "BIT_RECEIPT", label: "Cut Panel / Bit Receipt (Inward)" },
                { value: "INTER_PROCESS_TRANSFER", label: "Inter-Process Transfer (Party A → Party B)" },
              ]}
              onChange={(val) => {
                const nextType = String(val);
                const nextIsReceipt = nextType.endsWith("_RECEIPT");
                const nextIsInter = nextType === "INTER_PROCESS_TRANSFER";
                setPcsForm({
                  ...pcsForm,
                  movementType: nextType,
                  isInside: nextIsInter ? false : pcsForm.isInside,
                  fromPartyId: nextIsInter ? pcsForm.fromPartyId : 0,
                  fromProcessId: nextIsReceipt ? 0 : pcsForm.fromProcessId,
                  partyDcNo: nextIsReceipt || nextIsInter ? pcsForm.partyDcNo : "",
                  items: pcsForm.items.map((item) => ({
                    ...item,
                    mistakeQty: nextIsReceipt ? item.mistakeQty : "",
                  })),
                });
              }}
            />
          </Field>
          <Field>
            <FieldLabel htmlFor="pcs-dc-date">DC Date *</FieldLabel>
            <Input
              id="pcs-dc-date"
              type="date"
              required
              value={pcsForm.docDate}
              onChange={(e) => setPcsForm({ ...pcsForm, docDate: e.target.value })}
            />
          </Field>
          <Field>
            <FieldLabel>Order *</FieldLabel>
            <SmartSelect
              value={pcsForm.orderId}
              allowEmpty={false}
              placeholder="Select Order..."
              options={orders.map(orderToSmartOption)}
              onChange={(val) => setPcsForm({ ...pcsForm, orderId: Number(val) })}
            />
          </Field>
          {!isReceipt && (
            <Field>
              <FieldLabel>{isInterProcess ? "From Process *" : "From Process"}</FieldLabel>
              <SmartSelect
                value={pcsForm.fromProcessId}
                allowEmpty={!isInterProcess}
                emptyOptionLabel={isInterProcess ? undefined : "None"}
                placeholder={isInterProcess ? "Select From Process..." : "Optional (e.g. Cutting)"}
                options={filterProcessesByCategory(processes, "GARMENT_CMT").map((p) => ({
                  value: p.id,
                  label: p.name,
                }))}
                onChange={(val) => setPcsForm({ ...pcsForm, fromProcessId: Number(val) || 0 })}
              />
            </Field>
          )}
          {isInterProcess && (
            <Field>
              <FieldLabel>From Contractor *</FieldLabel>
              <SmartSelect
                value={pcsForm.fromPartyId}
                allowEmpty={false}
                placeholder="Select Dispatching Party..."
                options={filterPartiesByRole(parties, "JOB_WORKER", pcsForm.fromProcessId).map((p) => ({
                  value: p.id,
                  label: p.name,
                }))}
                onChange={(val) => setPcsForm({ ...pcsForm, fromPartyId: Number(val) || 0 })}
              />
            </Field>
          )}
          <Field>
            <FieldLabel>{isReceipt ? "Receiving Process *" : "To Process *"}</FieldLabel>
            <SmartSelect
              value={pcsForm.toProcessId}
              allowEmpty={false}
              placeholder="Select Process..."
              options={filterProcessesByCategory(processes, "GARMENT_CMT").map((p) => ({
                value: p.id,
                label: p.name,
              }))}
              onChange={(val) => {
                const nextProcessId = Number(val);
                const validParties = filterPartiesByRole(parties, "JOB_WORKER", nextProcessId);
                const partyValid = validParties.some((p) => p.id === pcsForm.partyId);
                setPcsForm({
                  ...pcsForm,
                  toProcessId: nextProcessId,
                  partyId: partyValid ? pcsForm.partyId : 0,
                });
              }}
              quickAdd={{
                catalogType: "processes",
                extraPayload: { category: "GARMENT_CMT" },
                placeholderLabel: "process",
                onCreated: (c) => {
                  setProcesses((prev) =>
                    prev.some((x) => x.id === c.id)
                      ? prev
                      : [...prev, { ...c, category: "GARMENT_CMT" }]
                  );
                  setPcsForm((prev) => ({ ...prev, toProcessId: c.id }));
                },
              }}
            />
          </Field>
          {!isInterProcess && (
            <Field>
              <FieldLabel>Execution Mode</FieldLabel>
              <SmartSelect
                value={pcsForm.isInside ? "IN" : "OUT"}
                allowEmpty={false}
                options={[
                  { value: "IN", label: "In-House Production Line" },
                  { value: "OUT", label: "Outside CMT / Print Party" },
                ]}
                onChange={(val) => {
                  const nextInside = val === "IN";
                  setPcsForm({
                    ...pcsForm,
                    isInside: nextInside,
                    partyId: nextInside ? 0 : pcsForm.partyId,
                    vehicleNo: nextInside ? "" : pcsForm.vehicleNo,
                    partyDcNo: nextInside ? "" : pcsForm.partyDcNo,
                    productionLineId: nextInside ? pcsForm.productionLineId : 0,
                    shiftId: nextInside ? pcsForm.shiftId : 0,
                    items: pcsForm.items.map((item) => ({
                      ...item,
                      ratePerPc: nextInside ? "" : item.ratePerPc,
                    })),
                  });
                }}
              />
            </Field>
          )}
          {pcsForm.isInside && !isInterProcess ? (
            <>
              <Field>
                <FieldLabel>Production Line</FieldLabel>
                <SmartSelect
                  value={pcsForm.productionLineId}
                  emptyOptionLabel="None"
                  placeholder="Optional"
                  options={lines.map((l) => ({ value: l.id, label: l.name }))}
                  onChange={(val) => setPcsForm({ ...pcsForm, productionLineId: Number(val) || 0 })}
                  quickAdd={{
                    catalogType: "production_lines",
                    placeholderLabel: "line",
                    onCreated: (c) => {
                      setLines((prev) => (prev.some((x) => x.id === c.id) ? prev : [...prev, c]));
                      setPcsForm((prev) => ({ ...prev, productionLineId: c.id }));
                    },
                  }}
                />
              </Field>
              <Field>
                <FieldLabel>Shift</FieldLabel>
                <SmartSelect
                  value={pcsForm.shiftId}
                  emptyOptionLabel="None"
                  placeholder="Optional"
                  options={shifts.map((s) => ({ value: s.id, label: s.name }))}
                  onChange={(val) => setPcsForm({ ...pcsForm, shiftId: Number(val) || 0 })}
                  quickAdd={{
                    catalogType: "shifts",
                    placeholderLabel: "shift",
                    onCreated: (c) => {
                      setShifts((prev) => (prev.some((x) => x.id === c.id) ? prev : [...prev, c]));
                      setPcsForm((prev) => ({ ...prev, shiftId: c.id }));
                    },
                  }}
                />
              </Field>
            </>
          ) : (
            <>
              <Field>
                <FieldLabel>Party / Contractor *</FieldLabel>
                <SmartSelect
                  value={pcsForm.partyId}
                  allowEmpty={false}
                  placeholder="Select Party..."
                  options={filterPartiesByRole(parties, "JOB_WORKER", pcsForm.toProcessId).map((p) => ({
                    value: p.id,
                    label: p.name,
                  }))}
                  onChange={(val) => setPcsForm({ ...pcsForm, partyId: Number(val) || 0 })}
                />
              </Field>
              {isReceipt && (
                <Field>
                  <FieldLabel htmlFor="pcs-party-dc">Party DC No</FieldLabel>
                  <Input
                    id="pcs-party-dc"
                    value={pcsForm.partyDcNo ?? ""}
                    onChange={(e) => setPcsForm({ ...pcsForm, partyDcNo: e.target.value })}
                    placeholder="Contractor challan no"
                  />
                </Field>
              )}
              <Field>
                <FieldLabel htmlFor="pcs-vehicle">Vehicle No</FieldLabel>
                <Input
                  id="pcs-vehicle"
                  value={pcsForm.vehicleNo}
                  onChange={(e) => setPcsForm({ ...pcsForm, vehicleNo: e.target.value })}
                  placeholder="Optional"
                />
              </Field>
            </>
          )}
          <Field>
            <FieldLabel htmlFor="pcs-bundles">Bundles</FieldLabel>
            <Input
              id="pcs-bundles"
              type="number"
              min={0}
              value={pcsForm.bundles}
              onChange={(e) =>
                setPcsForm({ ...pcsForm, bundles: sanitizeNumericInput(e.target.value, false) })
              }
              placeholder="5"
              className="tabular-nums"
            />
          </Field>
          <Field>
            <FieldLabel htmlFor="pcs-weight">Weight (Kg)</FieldLabel>
            <Input
              id="pcs-weight"
              type="number"
              step="0.001"
              value={pcsForm.weightKgs}
              onChange={(e) =>
                setPcsForm({ ...pcsForm, weightKgs: sanitizeNumericInput(e.target.value, true) })
              }
              placeholder="45.500"
              className="tabular-nums"
            />
          </Field>
          <Field>
            <FieldLabel htmlFor="pcs-bundle-code">Bundle / PMS Tag</FieldLabel>
            <Input
              id="pcs-bundle-code"
              value={pcsForm.bundleCode}
              onChange={(e) => setPcsForm({ ...pcsForm, bundleCode: e.target.value })}
              placeholder="BDL-001"
            />
          </Field>
        </div>
      </FormSection>

      <LineItemsSection
        title={isBit ? "Cut Panel Lines" : "Garment Piece Lines"}
        count={pcsForm.items.length}
        action={
          <Button
            type="button"
            variant="outline"
            size="xs"
            onClick={() =>
              setPcsForm({
                ...pcsForm,
                items: [
                  ...pcsForm.items,
                  { colorComboId: 0, sizeId: 0, goodQty: "", mistakeQty: "", ratePerPc: "" },
                ],
              })
            }
          >
            <Plus data-icon="inline-start" /> Add Line
          </Button>
        }
        footer={
          <>
            {showMistakeQty && (
              <span>Total Mistake: <strong className="text-foreground font-semibold">{totalMistake} pcs</strong></span>
            )}
            <span>Total Good: <strong className="text-foreground font-semibold">{totalGood} pcs</strong></span>
          </>
        }
      >
        <table className="w-full text-xs">
          <thead>
            <tr className="border-b border-border bg-muted/25 text-left text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
              <th className="py-2 pl-3 pr-1.5 w-8 text-center">#</th>
              <th className="py-2 px-1.5 min-w-[170px]">Color Combo</th>
              <th className="py-2 px-1.5 min-w-[130px]">Size</th>
              <th className="py-2 px-1.5 w-[124px] text-right">Good Qty (Pcs) *</th>
              {showMistakeQty && (
                <th className="py-2 px-1.5 w-[124px] text-right">Mistake / Reject</th>
              )}
              {showRatePerPc && (
                <th className="py-2 px-1.5 w-[112px] text-right">Rate / Pc (₹)</th>
              )}
              <th className="py-2 pl-1 pr-2.5 w-9"></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/70">
            {pcsForm.items.map((item, idx) => (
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
                      const n = [...pcsForm.items];
                      n[idx] = { ...item, colorComboId: Number(val) || 0 };
                      setPcsForm({ ...pcsForm, items: n });
                    }}
                    quickAdd={{
                      catalogType: "color_combos",
                      placeholderLabel: "color combo",
                      onCreated: (c) => {
                        setColorCombos((prev) => (prev.some((x) => x.id === c.id) ? prev : [...prev, c]));
                        const n = [...pcsForm.items];
                        n[idx] = { ...item, colorComboId: c.id };
                        setPcsForm({ ...pcsForm, items: n });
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
                      const n = [...pcsForm.items];
                      n[idx] = { ...item, sizeId: Number(val) || 0 };
                      setPcsForm({ ...pcsForm, items: n });
                    }}
                    quickAdd={{
                      catalogType: "sizes",
                      placeholderLabel: "size",
                      onCreated: (c) => {
                        setSizes((prev) => (prev.some((x) => x.id === c.id) ? prev : [...prev, c]));
                        const n = [...pcsForm.items];
                        n[idx] = { ...item, sizeId: c.id };
                        setPcsForm({ ...pcsForm, items: n });
                      },
                    }}
                  />
                </td>
                <td className="py-2 px-1.5">
                  <Input
                    aria-label={`Good Qty line ${idx + 1}`}
                    type="number"
                    min={0}
                    required
                    value={item.goodQty}
                    onChange={(e) => {
                      const n = [...pcsForm.items];
                      n[idx] = { ...item, goodQty: sanitizeNumericInput(e.target.value, false) };
                      setPcsForm({ ...pcsForm, items: n });
                    }}
                    placeholder="200"
                    className="h-8 text-xs text-right tabular-nums"
                  />
                </td>
                {showMistakeQty && (
                  <td className="py-2 px-1.5">
                    <Input
                      aria-label={`Mistake Qty line ${idx + 1}`}
                      type="number"
                      min={0}
                      value={item.mistakeQty}
                      onChange={(e) => {
                        const n = [...pcsForm.items];
                        n[idx] = { ...item, mistakeQty: sanitizeNumericInput(e.target.value, false) };
                        setPcsForm({ ...pcsForm, items: n });
                      }}
                      placeholder="0"
                      className="h-8 text-xs text-right tabular-nums"
                    />
                  </td>
                )}
                {showRatePerPc && (
                  <td className="py-2 px-1.5">
                    <Input
                      aria-label={`Rate per Pc line ${idx + 1}`}
                      type="number"
                      step="0.01"
                      value={item.ratePerPc}
                      onChange={(e) => {
                        const n = [...pcsForm.items];
                        n[idx] = { ...item, ratePerPc: sanitizeNumericInput(e.target.value, true) };
                        setPcsForm({ ...pcsForm, items: n });
                      }}
                      placeholder="18.00"
                      className="h-8 text-xs text-right tabular-nums"
                    />
                  </td>
                )}
                <td className="py-2 pl-1 pr-2.5 text-center">
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-xs"
                    title="Delete Line"
                    aria-label={`Delete line ${idx + 1}`}
                    disabled={pcsForm.items.length === 1}
                    onClick={() =>
                      setPcsForm({ ...pcsForm, items: pcsForm.items.filter((_, i) => i !== idx) })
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
        summary={`${pcsForm.items.length} ${pcsForm.items.length === 1 ? "line" : "lines"} · ${totalGood} pcs`}
      >
        <Button type="submit">
          <Save data-icon="inline-start" />{" "}
          {isReceipt
            ? isBit
              ? "Receive Cut Panel Receipt DC"
              : "Receive Piece Receipt DC"
            : isBit
              ? "Issue Cut Panel Delivery DC"
              : "Issue Piece Delivery DC"}
        </Button>
      </FormActionBar>
    </form>
  );
}
