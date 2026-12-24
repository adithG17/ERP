"use client";

import { useRouter } from "next/navigation";
import { EntryPageShell, FormActionBar, FormSection } from "@/components/erp/EntryLayout";
import { useFormDraft } from "@/hooks/useFormDraft";

import { useEffect, useState } from "react";
import { Save } from "lucide-react";
import { formatDate, formatErpLabel, sanitizeNumericInput } from "@/lib/utils";
import {
  filterPartiesByRole,
  filterProcessesByCategory,
  type PartyLookup,
  type ProcessLookup,
} from "@/lib/masterFilters";
import { SmartSelect } from "@/components/ui/SmartSelect";
import { Input } from "@/components/ui/input";
import { Field, FieldLabel } from "@/components/ui/label";
import { StatusBadge } from "@/components/ui/badge";
import { useToast } from "@/components/ui/ToastProvider";
import { formatOrderDisplay, orderToSmartOption, type OrderOptionItem } from "@/lib/orderOptions";

interface ProgramLookup {
  id: number;
  programNo: string;
  status: string;
  processId: number;
  processName: string | null;
  partyId: number | null;
  partyName: string | null;
  orderId: number | null;
  orderNo?: string | null;
  styleNo?: string | null;
  buyerCode?: string | null;
  buyerName?: string | null;
}

interface DcLookup {
  id: number;
  dcNo: string;
  dcDate: string;
  direction: string | null;
  processId: number;
  partyId: number;
  programId: number | null;
  orderId: number | null;
  stockDomain: string;
  status: string;
  items: { netWeightKgs: string }[];
}

function sumDcKgs(dc: DcLookup): number {
  return dc.items.reduce((s, i) => s + Number(i.netWeightKgs || 0), 0);
}

export default function JobWorkClosuresPage() {
  const [parties, setParties] = useState<PartyLookup[]>([]);
  const [processes, setProcesses] = useState<ProcessLookup[]>([]);
  const [programs, setPrograms] = useState<ProgramLookup[]>([]);
  const [dcs, setDcs] = useState<DcLookup[]>([]);
  const [orders, setOrders] = useState<OrderOptionItem[]>([]);
  const toast = useToast();
  const router = useRouter();

  const [initialForm] = useState(() => ({
    closureDate: new Date().toISOString().slice(0, 10),
    partyId: 0,
    processId: 0,
    programId: 0,
    dcId: 0,
    orderId: 0,
    sentKgs: "",
    receivedKgs: "",
    returnedKgs: "",
    remarks: "",
  }));
  const { value: form, setValue: setForm, clearDraft, isDirty } = useFormDraft("/yarn-fabric/closures/new", initialForm);
  const [showOptional, setShowOptional] = useState(false);

  useEffect(() => {
    Promise.all([
      fetch("/api/v1/masters/bootstrap").then((r) => (r.ok ? r.json() : null)),
      fetch("/api/v1/yarn-fabric/programs").then((r) => (r.ok ? r.json() : null)),
      fetch("/api/v1/yarn-fabric/dcs").then((r) => (r.ok ? r.json() : null)),
      fetch("/api/v1/merchandising/orders").then((r) => (r.ok ? r.json() : null)),
    ]).then(([bData, pData, dcData, oData]) => {
      if (bData) {
        setParties(bData.parties ?? []);
        setProcesses(filterProcessesByCategory(bData.processes ?? [], "YARN_FABRIC"));
      }
      if (pData) setPrograms(pData.programs ?? []);
      if (dcData) setDcs(dcData.dcs ?? []);
      if (oData) setOrders(oData.orders ?? []);
    });
  }, []);

  const hasProgram = form.programId > 0;
  const selectedProgram = hasProgram
    ? programs.find((p) => p.id === form.programId)
    : undefined;
  const programDcs = hasProgram
    ? dcs.filter((d) => d.programId === form.programId)
    : [];
  const programHasProcess = Boolean(
    selectedProgram?.processId || programDcs.some((d) => d.processId > 0)
  );
  const programHasParty = Boolean(
    selectedProgram?.partyId || programDcs.some((d) => d.partyId > 0)
  );
  const resolvedProcessName =
    selectedProgram?.processName ??
    processes.find((p) => p.id === form.processId)?.name ??
    "—";
  const resolvedPartyName =
    selectedProgram?.partyName ??
    parties.find((p) => p.id === form.partyId)?.name ??
    "Select below";
  const resolvedOrder = orders.find((o) => o.id === form.orderId);
  const showOptionalFields =
    !hasProgram || showOptional || Boolean(form.returnedKgs || form.remarks);

  const linkedDcs = form.programId
    ? programDcs
    : form.dcId
      ? dcs.filter((d) => d.id === form.dcId)
      : [];

  const sentNum = Number(form.sentKgs || 0);
  const recdNum = Number(form.receivedKgs || 0);
  const retNum = Number(form.returnedKgs || 0);
  const lossNum = sentNum - recdNum - retNum;
  const lossPct = sentNum > 0 ? (lossNum / sentNum) * 100 : 0;

  function handleSelectProgram(nextProgramId: number) {
    if (!nextProgramId) {
      setForm({ ...form, programId: 0, dcId: 0 });
      return;
    }
    const prog = programs.find((p) => p.id === nextProgramId);
    const progDcs = dcs.filter((d) => d.programId === nextProgramId);

    const outwardSum = progDcs
      .filter((d) => d.direction !== "INWARD")
      .reduce((s, d) => s + sumDcKgs(d), 0);
    const inwardSum = progDcs
      .filter((d) => d.direction === "INWARD")
      .reduce((s, d) => s + sumDcKgs(d), 0);

    const firstDc = progDcs[0];
    setForm({
      ...form,
      programId: nextProgramId,
      dcId: 0,
      processId: prog?.processId || firstDc?.processId || form.processId,
      partyId: prog?.partyId || firstDc?.partyId || form.partyId,
      orderId: prog?.orderId || firstDc?.orderId || form.orderId,
      sentKgs: outwardSum > 0 ? outwardSum.toFixed(3) : "",
      receivedKgs: inwardSum > 0 ? inwardSum.toFixed(3) : "",
    });
  }

  function handleSelectDc(nextDcId: number) {
    if (!nextDcId) {
      setForm({ ...form, dcId: 0 });
      return;
    }
    const dc = dcs.find((d) => d.id === nextDcId);
    if (!dc) {
      setForm({ ...form, dcId: nextDcId });
      return;
    }
    const kgs = sumDcKgs(dc);
    const isInward = dc.direction === "INWARD";
    setForm({
      ...form,
      dcId: nextDcId,
      processId: dc.processId || form.processId,
      partyId: dc.partyId || form.partyId,
      orderId: dc.orderId || form.orderId,
      sentKgs: !isInward && kgs > 0 ? kgs.toFixed(3) : form.sentKgs,
      receivedKgs: isInward && kgs > 0 ? kgs.toFixed(3) : form.receivedKgs,
    });
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.processId || !form.partyId) {
      toast.error("Please select a Process and Job Worker.");
      return;
    }
    const res = await fetch("/api/v1/yarn-fabric/closures", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...form,
        programId: form.programId || null,
        dcId: form.dcId || null,
        orderId: form.orderId || null,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      toast.error(data.error ?? "Failed to close job work");
      return;
    }
    toast.success(`Closed job work ${data.closure.closureNo}`);
    clearDraft();
    router.push("/yarn-fabric/closures");
  }

  return (
    <EntryPageShell
      title="Close Yarn / Fabric Job"
      recordsHref="/yarn-fabric/closures"
      recordsLabel="Job Closures"
      isDirty={isDirty}
      onDiscardDraft={clearDraft}
      maxWidth="max-w-5xl"
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-5">
        <FormSection
          first
          title={hasProgram ? "Program Closure" : "Program & Party Details"}
        >
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            <Field>
              <FieldLabel>Knit / Dye Program</FieldLabel>
              <SmartSelect
                value={form.programId}
                emptyOptionLabel="Manual / Single DC"
                placeholder="Select program..."
                options={programs.map((p) => {
                  const orderLabel = formatOrderDisplay(
                    {
                      buyerCode: p.buyerCode,
                      buyerName: p.buyerName,
                      styleNo: p.styleNo,
                      orderNo: p.orderNo,
                    },
                    ""
                  );
                  return {
                    value: p.id,
                    label: `${p.programNo} · ${p.processName ?? "Program"} (${p.status})`,
                    sublabel: [p.partyName, orderLabel].filter(Boolean).join(" · ") || undefined,
                  };
                })}
                onChange={(val) => handleSelectProgram(Number(val) || 0)}
              />
            </Field>
            {(!hasProgram || !programHasProcess) && (
              <Field>
                <FieldLabel>Process *</FieldLabel>
                <SmartSelect
                  value={form.processId}
                  allowEmpty={false}
                  placeholder="Select..."
                  options={processes
                    .filter((p) => p.name.toLowerCase() !== "yarn purchase")
                    .map((p) => ({ value: p.id, label: p.name }))}
                  onChange={(val) => {
                    const nextProcessId = Number(val);
                    const validParties = filterPartiesByRole(parties, "JOB_WORKER", nextProcessId);
                    const partyValid = validParties.some((p) => p.id === form.partyId);
                    setForm({
                      ...form,
                      processId: nextProcessId,
                      partyId: partyValid ? form.partyId : 0,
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
                      setForm((prev) => ({ ...prev, processId: c.id }));
                    },
                  }}
                />
              </Field>
            )}
            {(!hasProgram || !programHasParty) && (
              <Field>
                <FieldLabel>Job Worker *</FieldLabel>
                <SmartSelect
                  value={form.partyId}
                  allowEmpty={false}
                  placeholder="Select..."
                  options={filterPartiesByRole(parties, "JOB_WORKER", form.processId).map((p) => ({
                    value: p.id,
                    label: p.name,
                  }))}
                  onChange={(val) => setForm({ ...form, partyId: Number(val) })}
                />
              </Field>
            )}
            <Field>
              <FieldLabel htmlFor="cls-date">Closure Date *</FieldLabel>
              <Input
                id="cls-date"
                type="date"
                required
                value={form.closureDate}
                onChange={(e) => setForm({ ...form, closureDate: e.target.value })}
              />
            </Field>
            {!hasProgram && (
              <>
                <Field>
                  <FieldLabel>DC Ref</FieldLabel>
                  <SmartSelect
                    value={form.dcId}
                    emptyOptionLabel="Optional"
                    placeholder="Optional"
                    options={dcs.map((d) => ({
                      value: d.id,
                      label: `${d.dcNo} (${d.direction === "INWARD" ? "Inward" : "Outward"} · ${sumDcKgs(d).toFixed(2)} kg)`,
                    }))}
                    onChange={(val) => handleSelectDc(Number(val) || 0)}
                  />
                </Field>
                <Field>
                  <FieldLabel>Order</FieldLabel>
                  <SmartSelect
                    value={form.orderId}
                    emptyOptionLabel="General"
                    placeholder="General"
                    options={orders.map(orderToSmartOption)}
                    onChange={(val) => setForm({ ...form, orderId: Number(val) || 0 })}
                  />
                </Field>
              </>
            )}
            <Field>
              <FieldLabel htmlFor="cls-sent">Sent Kgs *</FieldLabel>
              <Input
                id="cls-sent"
                type="number"
                step="0.001"
                required
                placeholder="e.g. 500.000"
                value={form.sentKgs}
                onChange={(e) => setForm({ ...form, sentKgs: sanitizeNumericInput(e.target.value, true) })}
                className="tabular-nums"
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="cls-recd">Received Kgs *</FieldLabel>
              <Input
                id="cls-recd"
                type="number"
                step="0.001"
                required
                placeholder="e.g. 485.000"
                value={form.receivedKgs}
                onChange={(e) => setForm({ ...form, receivedKgs: sanitizeNumericInput(e.target.value, true) })}
                className="tabular-nums"
              />
            </Field>
            {showOptionalFields && (
              <>
                <Field>
                  <FieldLabel htmlFor="cls-ret">Returned Unprocessed Kgs</FieldLabel>
                  <Input
                    id="cls-ret"
                    type="number"
                    step="0.001"
                    placeholder="e.g. 0.000"
                    value={form.returnedKgs}
                    onChange={(e) => setForm({ ...form, returnedKgs: sanitizeNumericInput(e.target.value, true) })}
                    className="tabular-nums"
                  />
                </Field>
                <Field className="sm:col-span-3">
                  <FieldLabel htmlFor="cls-remarks">Remarks</FieldLabel>
                  <Input
                    id="cls-remarks"
                    placeholder="Notes..."
                    value={form.remarks}
                    onChange={(e) => setForm({ ...form, remarks: e.target.value })}
                  />
                </Field>
              </>
            )}
          </div>

          {hasProgram && (
            <div className="mt-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-md border border-border bg-muted/25 px-3 py-2 text-xs">
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-muted-foreground">
                <span>
                  Process:{" "}
                  <strong className="font-medium text-foreground">{resolvedProcessName}</strong>
                </span>
                <span>
                  Job Worker:{" "}
                  <strong className="font-medium text-foreground">{resolvedPartyName}</strong>
                </span>
                <span>
                  Order:{" "}
                  <strong className="font-medium text-foreground">
                    {resolvedOrder
                      ? formatOrderDisplay(resolvedOrder, resolvedOrder.orderNo)
                      : selectedProgram
                        ? formatOrderDisplay(
                            {
                              buyerCode: selectedProgram.buyerCode,
                              buyerName: selectedProgram.buyerName,
                              styleNo: selectedProgram.styleNo,
                              orderNo: selectedProgram.orderNo,
                            },
                            "General"
                          )
                        : "General"}
                  </strong>
                </span>
                <span>
                  Linked DCs:{" "}
                  <strong className="font-medium text-foreground tabular-nums">
                    {linkedDcs.length}
                  </strong>
                </span>
              </div>
              {!showOptionalFields && (
                <button
                  type="button"
                  onClick={() => setShowOptional(true)}
                  className="text-xs font-medium text-link hover:underline cursor-pointer"
                >
                  + Add returned weight / remarks
                </button>
              )}
            </div>
          )}
        </FormSection>

        {linkedDcs.length > 0 && (
          <FormSection title={`Linked Delivery Challans (${linkedDcs.length})`}>
            <div className="overflow-x-auto rounded-md border border-border">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-border bg-muted/25 text-left text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                    <th className="py-2 px-3">DC No</th>
                    <th className="py-2 px-3">Date</th>
                    <th className="py-2 px-3">Direction</th>
                    <th className="py-2 px-3">Material Stage</th>
                    <th className="py-2 px-3">Status</th>
                    <th className="py-2 px-3 text-right">Net Weight (Kg)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/70">
                  {linkedDcs.map((dc) => (
                    <tr key={dc.id} className="hover:bg-muted/20">
                      <td className="py-2 px-3 font-mono font-semibold text-foreground">{dc.dcNo}</td>
                      <td className="py-2 px-3 text-muted-foreground tabular-nums">{formatDate(dc.dcDate)}</td>
                      <td className="py-2 px-3 font-medium">
                        {dc.direction === "INWARD" ? "Inward (Received)" : "Outward (Sent)"}
                      </td>
                      <td className="py-2 px-3 text-muted-foreground">{formatErpLabel(dc.stockDomain)}</td>
                      <td className="py-2 px-3">
                        <StatusBadge status={dc.status} />
                      </td>
                      <td className="py-2 px-3 text-right font-semibold tabular-nums">
                        {sumDcKgs(dc).toFixed(3)} kg
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </FormSection>
        )}

        <FormActionBar
          cancelHref="/yarn-fabric/closures"
          cancelLabel="Back to Job Closures"
          summary={
            sentNum > 0
              ? `Process Loss: ${lossNum.toFixed(3)} kg (${lossPct.toFixed(2)}%)`
              : undefined
          }
          onReset={isDirty ? clearDraft : undefined}
        >
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 h-9 px-4 bg-primary text-primary-foreground hover:bg-primary/90 rounded-md text-sm font-medium cursor-pointer"
          >
            <Save className="h-4 w-4" /> Save Closure
          </button>
        </FormActionBar>
      </form>
    </EntryPageShell>
  );
}
