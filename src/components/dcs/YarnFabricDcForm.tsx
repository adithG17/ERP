"use client";

import { Plus, Save, Trash2 } from "lucide-react";
import { sanitizeNumericInput } from "@/lib/utils";
import {
  filterPartiesByRole,
  filterProcessesByCategory,
} from "@/lib/masterFilters";
import { filterFabricsForOrder, orderToSmartOption } from "@/lib/orderOptions";
import { SmartSelect } from "@/components/ui/SmartSelect";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field, FieldLabel } from "@/components/ui/label";
import { FormActionBar, FormSection, LineItemsSection } from "@/components/erp/EntryLayout";
import type { DcMasterLookups } from "./types";

export interface YarnFabricDcState {
  dcDate: string;
  direction: "OUTWARD" | "INWARD" | "INTER_PROCESS";
  fromProcessId: number;
  fromPartyId: number;
  processId: number;
  partyId: number;
  programId: number;
  toProgramId: number;
  orderId: number;
  locationId: number;
  stockDomain: "YARN" | "GREY_FABRIC" | "DYED_FABRIC";
  partyDcNo: string;
  vehicleNo: string;
  headLotNo: string;
  items: {
    yarnCountId: number;
    fabricId: number;
    colorId: number;
    diaId: number;
    lotNo: string;
    bagsOrRolls: string;
    netWeightKgs: string;
  }[];
}

interface Props {
  lookups: DcMasterLookups;
  yfForm: YarnFabricDcState;
  setYfForm: (next: YarnFabricDcState | ((prev: YarnFabricDcState) => YarnFabricDcState)) => void;
  onSubmit: (e: React.FormEvent) => void;
}

function inferStockDomain(
  direction: "OUTWARD" | "INWARD" | "INTER_PROCESS",
  processName: string
): "YARN" | "GREY_FABRIC" | "DYED_FABRIC" {
  const n = processName.toLowerCase();
  if (direction === "INTER_PROCESS") {
    if (n.includes("compact") || n.includes("finish") || n.includes("dye")) {
      return "DYED_FABRIC";
    }
    if (n.includes("knit")) return "GREY_FABRIC";
    return "GREY_FABRIC";
  }
  if (direction === "OUTWARD") {
    if (n.includes("yarn") || n.includes("knit")) return "YARN";
    return "GREY_FABRIC";
  }
  if (n.includes("yarn")) return "YARN";
  if (n.includes("knit")) return "GREY_FABRIC";
  return "DYED_FABRIC";
}

function cleanItemsForDomain(
  items: YarnFabricDcState["items"],
  domain: "YARN" | "GREY_FABRIC" | "DYED_FABRIC",
  showColor: boolean
): YarnFabricDcState["items"] {
  return items.map((item) => ({
    ...item,
    yarnCountId: domain === "YARN" ? item.yarnCountId : 0,
    fabricId: domain === "YARN" ? 0 : item.fabricId,
    diaId: domain === "YARN" ? 0 : item.diaId,
    colorId: showColor ? item.colorId : 0,
  }));
}

export function YarnFabricDcForm({ lookups, yfForm, setYfForm, onSubmit }: Props) {
  const {
    parties,
    processes,
    setProcesses,
    locations,
    setLocations,
    orders,
    programs,
    yarnCounts,
    setYarnCounts,
    fabrics,
    setFabrics,
    colors,
    setColors,
    dias,
    setDias,
  } = lookups;

  const direction = yfForm.direction ?? "OUTWARD";
  const isInward = direction === "INWARD";
  const isInterProcess = direction === "INTER_PROCESS";
  const selectedProcess = processes.find((p) => p.id === yfForm.processId);
  const processName = selectedProcess?.name ?? "";

  const isYarn = yfForm.stockDomain === "YARN";
  const isDyed = yfForm.stockDomain === "DYED_FABRIC";
  const showColor =
    isDyed || (isYarn && (isInward || processName.toLowerCase().includes("dye")));

  const yfOrderFabrics = filterFabricsForOrder(fabrics, orders, yfForm.orderId);
  const totalBags = yfForm.items.reduce((sum, i) => sum + Number(i.bagsOrRolls || 0), 0);
  const totalKg = yfForm.items.reduce((sum, i) => sum + Number(i.netWeightKgs || 0), 0);
  const unitCountLabel = isYarn ? "Bags" : "Rolls";

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-5">
      <FormSection first title="Challan Header">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          <Field>
            <FieldLabel>Direction *</FieldLabel>
            <SmartSelect
              value={direction}
              allowEmpty={false}
              options={[
                { value: "OUTWARD", label: "Outward — Issue to Job Worker" },
                { value: "INWARD", label: "Inward — Receive from Job Worker" },
                { value: "INTER_PROCESS", label: "Inter-Process — Party A → Party B" },
              ]}
              onChange={(val) => {
                const nextDir =
                  val === "INWARD"
                    ? "INWARD"
                    : val === "INTER_PROCESS"
                      ? "INTER_PROCESS"
                      : "OUTWARD";
                const nextDomain = selectedProcess
                  ? inferStockDomain(nextDir, selectedProcess.name)
                  : yfForm.stockDomain;
                const nextShowColor =
                  nextDomain === "DYED_FABRIC" ||
                  (nextDomain === "YARN" &&
                    (nextDir === "INWARD" || processName.toLowerCase().includes("dye")));
                setYfForm({
                  ...yfForm,
                  direction: nextDir,
                  fromProcessId: nextDir === "INTER_PROCESS" ? yfForm.fromProcessId : 0,
                  fromPartyId: nextDir === "INTER_PROCESS" ? yfForm.fromPartyId : 0,
                  toProgramId: nextDir === "INTER_PROCESS" ? yfForm.toProgramId : 0,
                  stockDomain: nextDomain,
                  partyDcNo: nextDir === "INWARD" || nextDir === "INTER_PROCESS" ? yfForm.partyDcNo : "",
                  items: cleanItemsForDomain(yfForm.items, nextDomain, nextShowColor),
                });
              }}
            />
          </Field>
          <Field>
            <FieldLabel htmlFor="yf-dc-date">DC Date *</FieldLabel>
            <Input
              id="yf-dc-date"
              type="date"
              required
              value={yfForm.dcDate}
              onChange={(e) => setYfForm({ ...yfForm, dcDate: e.target.value })}
            />
          </Field>
          <Field>
            <FieldLabel>{isInterProcess ? "From Program" : "Knit / Dye Program"}</FieldLabel>
            <SmartSelect
              value={yfForm.programId}
              emptyOptionLabel="Optional"
              placeholder="Optional"
              options={programs.map((p) => ({
                value: p.id,
                label: `${p.programNo} (${p.status})`,
              }))}
              onChange={(val) => {
                const nextProgramId = Number(val) || 0;
                const prog = programs.find((p) => p.id === nextProgramId);
                if (!prog) {
                  setYfForm({ ...yfForm, programId: 0 });
                  return;
                }
                const nextProcessId = prog.processId ?? yfForm.processId;
                const nextProc = processes.find((p) => p.id === nextProcessId);
                const nextDomain = nextProc
                  ? inferStockDomain(direction, nextProc.name)
                  : yfForm.stockDomain;
                const nextShowColor =
                  nextDomain === "DYED_FABRIC" ||
                  (nextDomain === "YARN" &&
                    (isInward || (nextProc?.name ?? "").toLowerCase().includes("dye")));
                if (isInterProcess) {
                  setYfForm({
                    ...yfForm,
                    programId: nextProgramId,
                    fromProcessId: nextProcessId,
                    fromPartyId: prog.partyId ?? yfForm.fromPartyId,
                    orderId: prog.orderId ?? yfForm.orderId,
                    stockDomain: nextDomain,
                    items: cleanItemsForDomain(yfForm.items, nextDomain, nextShowColor),
                  });
                } else {
                  setYfForm({
                    ...yfForm,
                    programId: nextProgramId,
                    processId: nextProcessId,
                    partyId: prog.partyId ?? yfForm.partyId,
                    orderId: prog.orderId ?? yfForm.orderId,
                    stockDomain: nextDomain,
                    items: cleanItemsForDomain(yfForm.items, nextDomain, nextShowColor),
                  });
                }
              }}
            />
          </Field>
          {isInterProcess && (
            <>
              <Field>
                <FieldLabel>From Process (Dispatching) *</FieldLabel>
                <SmartSelect
                  value={yfForm.fromProcessId}
                  allowEmpty={false}
                  placeholder="Select From Process..."
                  options={filterProcessesByCategory(processes, "YARN_FABRIC")
                    .filter((p) => p.name.toLowerCase() !== "yarn purchase")
                    .map((p) => ({ value: p.id, label: p.name }))}
                  onChange={(val) => {
                    const nextFromProc = Number(val);
                    const validParties = filterPartiesByRole(parties, "JOB_WORKER", nextFromProc);
                    const partyValid = validParties.some((p) => p.id === yfForm.fromPartyId);
                    const proc = processes.find((p) => p.id === nextFromProc);
                    const nextDomain = proc ? inferStockDomain(direction, proc.name) : yfForm.stockDomain;
                    setYfForm({
                      ...yfForm,
                      fromProcessId: nextFromProc,
                      fromPartyId: partyValid ? yfForm.fromPartyId : 0,
                      stockDomain: nextDomain,
                    });
                  }}
                />
              </Field>
              <Field>
                <FieldLabel>From Job Worker *</FieldLabel>
                <SmartSelect
                  value={yfForm.fromPartyId}
                  allowEmpty={false}
                  placeholder="Select Dispatching Party..."
                  options={filterPartiesByRole(parties, "JOB_WORKER", yfForm.fromProcessId).map((p) => ({
                    value: p.id,
                    label: p.name,
                  }))}
                  onChange={(val) => setYfForm({ ...yfForm, fromPartyId: Number(val) })}
                />
              </Field>
              <Field>
                <FieldLabel>To Program (Optional)</FieldLabel>
                <SmartSelect
                  value={yfForm.toProgramId}
                  emptyOptionLabel="Optional"
                  placeholder="Optional"
                  options={programs.map((p) => ({
                    value: p.id,
                    label: `${p.programNo} (${p.status})`,
                  }))}
                  onChange={(val) => {
                    const nextToProgId = Number(val) || 0;
                    const prog = programs.find((p) => p.id === nextToProgId);
                    setYfForm({
                      ...yfForm,
                      toProgramId: nextToProgId,
                      processId: prog?.processId ?? yfForm.processId,
                      partyId: prog?.partyId ?? yfForm.partyId,
                      orderId: prog?.orderId ?? yfForm.orderId,
                    });
                  }}
                />
              </Field>
            </>
          )}
          <Field>
            <FieldLabel>{isInterProcess ? "To Process (Receiving) *" : "Process *"}</FieldLabel>
            <SmartSelect
              value={yfForm.processId}
              allowEmpty={false}
              placeholder="Select Process..."
              options={filterProcessesByCategory(processes, "YARN_FABRIC")
                .filter((p) => p.name.toLowerCase() !== "yarn purchase")
                .map((p) => ({
                  value: p.id,
                  label: p.name,
                }))}
              onChange={(val) => {
                const nextProcessId = Number(val);
                const proc = processes.find((p) => p.id === nextProcessId);
                const validParties = filterPartiesByRole(parties, "JOB_WORKER", nextProcessId);
                const partyValid = validParties.some((p) => p.id === yfForm.partyId);
                const nextDomain = isInterProcess
                  ? yfForm.stockDomain
                  : proc
                    ? inferStockDomain(direction, proc.name)
                    : yfForm.stockDomain;
                const nextShowColor =
                  nextDomain === "DYED_FABRIC" ||
                  (nextDomain === "YARN" &&
                    (isInward || (proc?.name ?? "").toLowerCase().includes("dye")));
                setYfForm({
                  ...yfForm,
                  processId: nextProcessId,
                  partyId: partyValid ? yfForm.partyId : 0,
                  stockDomain: nextDomain,
                  items: cleanItemsForDomain(yfForm.items, nextDomain, nextShowColor),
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
                  const nextDomain = inferStockDomain(direction, c.name);
                  setYfForm((prev) => ({ ...prev, processId: c.id, stockDomain: nextDomain }));
                },
              }}
            />
          </Field>
          <Field>
            <FieldLabel>{isInterProcess ? "To Job Worker *" : "Job Worker *"}</FieldLabel>
            <SmartSelect
              value={yfForm.partyId}
              allowEmpty={false}
              placeholder="Select Job Worker..."
              options={filterPartiesByRole(parties, "JOB_WORKER", yfForm.processId).map((p) => ({
                value: p.id,
                label: p.name,
              }))}
              onChange={(val) => setYfForm({ ...yfForm, partyId: Number(val) })}
            />
          </Field>
          <Field>
            <FieldLabel>Material Stage</FieldLabel>
            <SmartSelect
              value={yfForm.stockDomain}
              allowEmpty={false}
              options={[
                { value: "YARN", label: "Yarn" },
                { value: "GREY_FABRIC", label: "Grey Fabric" },
                { value: "DYED_FABRIC", label: "Dyed / Finished Fabric" },
              ]}
              onChange={(val) => {
                const nextDomain = val as "YARN" | "GREY_FABRIC" | "DYED_FABRIC";
                const nextShowColor =
                  nextDomain === "DYED_FABRIC" ||
                  (nextDomain === "YARN" &&
                    (isInward || processName.toLowerCase().includes("dye")));
                setYfForm({
                  ...yfForm,
                  stockDomain: nextDomain,
                  items: cleanItemsForDomain(yfForm.items, nextDomain, nextShowColor),
                });
              }}
            />
          </Field>
          <Field>
            <FieldLabel>Order Ref</FieldLabel>
            <SmartSelect
              value={yfForm.orderId}
              emptyOptionLabel="General"
              placeholder="General"
              options={orders.map(orderToSmartOption)}
              onChange={(val) => setYfForm({ ...yfForm, orderId: Number(val) || 0 })}
            />
          </Field>
          {!isInterProcess && (
            <Field>
              <FieldLabel>{isInward ? "To Store (Receiving)" : "From Store"}</FieldLabel>
              <SmartSelect
                value={yfForm.locationId}
                emptyOptionLabel="Default Store"
                placeholder="Default Store"
                options={locations.map((l) => ({ value: l.id, label: l.name }))}
                onChange={(val) => setYfForm({ ...yfForm, locationId: Number(val) || 0 })}
                quickAdd={{
                  catalogType: "locations",
                  placeholderLabel: "store location",
                  onCreated: (c) => {
                    setLocations((prev) => (prev.some((x) => x.id === c.id) ? prev : [...prev, c]));
                    setYfForm((prev) => ({ ...prev, locationId: c.id }));
                  },
                }}
              />
            </Field>
          )}
          {(isInward || isInterProcess) && (
            <Field>
              <FieldLabel htmlFor="yf-party-dc">Party DC No</FieldLabel>
              <Input
                id="yf-party-dc"
                value={yfForm.partyDcNo ?? ""}
                onChange={(e) => setYfForm({ ...yfForm, partyDcNo: e.target.value })}
                placeholder="Job worker challan no"
              />
            </Field>
          )}
          <Field>
            <FieldLabel htmlFor="yf-vehicle">Vehicle No</FieldLabel>
            <Input
              id="yf-vehicle"
              value={yfForm.vehicleNo}
              onChange={(e) => setYfForm({ ...yfForm, vehicleNo: e.target.value })}
              placeholder="TN-39-..."
            />
          </Field>
        </div>
      </FormSection>

      <LineItemsSection
        title="Material Lines"
        count={yfForm.items.length}
        action={
          <Button
            type="button"
            variant="outline"
            size="xs"
            onClick={() =>
              setYfForm({
                ...yfForm,
                items: [
                  ...yfForm.items,
                  {
                    yarnCountId: 0,
                    fabricId: 0,
                    colorId: 0,
                    diaId: 0,
                    lotNo: "",
                    bagsOrRolls: "",
                    netWeightKgs: "",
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
            <span>Total {unitCountLabel}: <strong className="text-foreground font-semibold">{totalBags}</strong></span>
            <span>Total Net Weight: <strong className="text-foreground font-semibold">{totalKg.toFixed(3)} kg</strong></span>
          </>
        }
      >
        <table className="w-full text-xs">
          <thead>
            <tr className="border-b border-border bg-muted/25 text-left text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
              <th className="py-2 pl-3 pr-1.5 w-8 text-center">#</th>
              {isYarn && <th className="py-2 px-1.5 min-w-[160px]">Yarn Count</th>}
              {!isYarn && <th className="py-2 px-1.5 min-w-[160px]">Fabric</th>}
              {showColor && <th className="py-2 px-1.5 min-w-[130px]">Color</th>}
              {!isYarn && <th className="py-2 px-1.5 min-w-[100px]">Dia</th>}
              <th className="py-2 px-1.5 w-[112px]">Lot No</th>
              <th className="py-2 px-1.5 w-[96px] text-right">{unitCountLabel}</th>
              <th className="py-2 px-1.5 w-[116px] text-right">Net Wt (Kg) *</th>
              <th className="py-2 pl-1 pr-2.5 w-9"></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/70">
            {yfForm.items.map((item, idx) => (
              <tr key={idx} className="hover:bg-muted/20">
                <td className="py-2 pl-3 pr-1.5 text-center text-[11px] text-muted-foreground tabular-nums">
                  {idx + 1}
                </td>
                {isYarn && (
                  <td className="py-2 px-1.5">
                    <SmartSelect
                      compact
                      value={item.yarnCountId}
                      emptyOptionLabel="None"
                      placeholder="Count..."
                      options={yarnCounts.map((y) => ({ value: y.id, label: y.name }))}
                      onChange={(val) => {
                        const n = [...yfForm.items];
                        n[idx] = { ...item, yarnCountId: Number(val) || 0 };
                        setYfForm({ ...yfForm, items: n });
                      }}
                      quickAdd={{
                        catalogType: "yarn_counts",
                        placeholderLabel: "yarn count",
                        onCreated: (c) => {
                          setYarnCounts((prev) => (prev.some((x) => x.id === c.id) ? prev : [...prev, c]));
                          const n = [...yfForm.items];
                          n[idx] = { ...item, yarnCountId: c.id };
                          setYfForm({ ...yfForm, items: n });
                        },
                      }}
                    />
                  </td>
                )}
                {!isYarn && (
                  <td className="py-2 px-1.5">
                    <SmartSelect
                      compact
                      value={item.fabricId}
                      emptyOptionLabel="None"
                      placeholder="Fabric..."
                      options={yfOrderFabrics.map((f) => ({ value: f.id, label: f.name }))}
                      onChange={(val) => {
                        const n = [...yfForm.items];
                        n[idx] = { ...item, fabricId: Number(val) || 0 };
                        setYfForm({ ...yfForm, items: n });
                      }}
                      quickAdd={{
                        catalogType: "fabrics",
                        placeholderLabel: "fabric",
                        onCreated: (c) => {
                          setFabrics((prev) => (prev.some((x) => x.id === c.id) ? prev : [...prev, c]));
                          const n = [...yfForm.items];
                          n[idx] = { ...item, fabricId: c.id };
                          setYfForm({ ...yfForm, items: n });
                        },
                      }}
                    />
                  </td>
                )}
                {showColor && (
                  <td className="py-2 px-1.5">
                    <SmartSelect
                      compact
                      value={item.colorId}
                      emptyOptionLabel="Grey / Raw"
                      placeholder="Color..."
                      options={colors.map((c) => ({ value: c.id, label: c.name }))}
                      onChange={(val) => {
                        const n = [...yfForm.items];
                        n[idx] = { ...item, colorId: Number(val) || 0 };
                        setYfForm({ ...yfForm, items: n });
                      }}
                      quickAdd={{
                        catalogType: "colors",
                        placeholderLabel: "color",
                        onCreated: (c) => {
                          setColors((prev) => (prev.some((x) => x.id === c.id) ? prev : [...prev, c]));
                          const n = [...yfForm.items];
                          n[idx] = { ...item, colorId: c.id };
                          setYfForm({ ...yfForm, items: n });
                        },
                      }}
                    />
                  </td>
                )}
                {!isYarn && (
                  <td className="py-2 px-1.5">
                    <SmartSelect
                      compact
                      value={item.diaId}
                      emptyOptionLabel="None"
                      placeholder="Dia..."
                      options={dias.map((d) => ({ value: d.id, label: d.name }))}
                      onChange={(val) => {
                        const n = [...yfForm.items];
                        n[idx] = { ...item, diaId: Number(val) || 0 };
                        setYfForm({ ...yfForm, items: n });
                      }}
                      quickAdd={{
                        catalogType: "diameters",
                        placeholderLabel: "dia",
                        onCreated: (c) => {
                          setDias((prev) => (prev.some((x) => x.id === c.id) ? prev : [...prev, c]));
                          const n = [...yfForm.items];
                          n[idx] = { ...item, diaId: c.id };
                          setYfForm({ ...yfForm, items: n });
                        },
                      }}
                    />
                  </td>
                )}
                <td className="py-2 px-1.5">
                  <Input
                    aria-label={`Lot No line ${idx + 1}`}
                    value={item.lotNo}
                    onChange={(e) => {
                      const n = [...yfForm.items];
                      n[idx] = { ...item, lotNo: e.target.value };
                      setYfForm({ ...yfForm, items: n });
                    }}
                    placeholder="LOT-12"
                    className="h-8 text-xs"
                  />
                </td>
                <td className="py-2 px-1.5">
                  <Input
                    aria-label={`${unitCountLabel} line ${idx + 1}`}
                    type="number"
                    min={0}
                    value={item.bagsOrRolls}
                    onChange={(e) => {
                      const n = [...yfForm.items];
                      n[idx] = { ...item, bagsOrRolls: sanitizeNumericInput(e.target.value, false) };
                      setYfForm({ ...yfForm, items: n });
                    }}
                    placeholder="10"
                    className="h-8 text-xs text-right tabular-nums"
                  />
                </td>
                <td className="py-2 px-1.5">
                  <Input
                    aria-label={`Net Weight Kg line ${idx + 1}`}
                    type="number"
                    step="0.001"
                    required
                    value={item.netWeightKgs}
                    onChange={(e) => {
                      const n = [...yfForm.items];
                      n[idx] = { ...item, netWeightKgs: sanitizeNumericInput(e.target.value, true) };
                      setYfForm({ ...yfForm, items: n });
                    }}
                    placeholder="250.000"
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
                    disabled={yfForm.items.length === 1}
                    onClick={() =>
                      setYfForm({ ...yfForm, items: yfForm.items.filter((_, i) => i !== idx) })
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
        summary={`${yfForm.items.length} ${yfForm.items.length === 1 ? "line" : "lines"} · ${totalKg.toFixed(3)} kg`}
      >
        <Button type="submit">
          <Save data-icon="inline-start" />{" "}
          {isInward ? "Receive Inward Yarn / Fabric DC" : "Issue Outward Yarn / Fabric DC"}
        </Button>
      </FormActionBar>
    </form>
  );
}
