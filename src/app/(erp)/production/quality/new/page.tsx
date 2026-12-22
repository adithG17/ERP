"use client";

import { Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { EntryPageShell, FormActionBar } from "@/components/erp/EntryLayout";
import { WorkspaceTabs } from "@/components/ui/tabs";
import { useFormDraft } from "@/hooks/useFormDraft";

import { useEffect, useState } from "react";
import { Clock, Save, ShieldCheck } from "lucide-react";
import { sanitizeNumericInput } from "@/lib/utils";
import { filterProcessesByCategory, type ProcessLookup } from "@/lib/masterFilters";
import { SmartSelect } from "@/components/ui/SmartSelect";
import { useToast } from "@/components/ui/ToastProvider";
import { orderToSmartOption, type OrderOptionItem } from "@/lib/orderOptions";

interface Lookup {
  id: number;
  name: string;
}

function QualityAndPmsPageInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialKind = searchParams.get("kind") === "HOURLY" ? "HOURLY" : "QC";
  const [kind, setKind] = useState<"QC" | "HOURLY">(initialKind);

  const [orders, setOrders] = useState<OrderOptionItem[]>([]);
  const [processes, setProcesses] = useState<ProcessLookup[]>([]);
  const [lines, setLines] = useState<Lookup[]>([]);
  const [shifts, setShifts] = useState<Lookup[]>([]);
  const toast = useToast();

  const [initial_qcForm] = useState(() => ({
    inspectionDate: new Date().toISOString().slice(0, 10),
    inspectionType: "INLINE_QC",
    orderId: 0,
    processId: 0,
    productionLineId: 0,
    checkedQty: "",
    passedQty: "",
    reworkQty: "",
    rejectedQty: "",
    defectSummary: "",
    result: "PASS",
    remarks: "",
  }));
  const draft_qcForm = useFormDraft("/production/quality/new:QC", initial_qcForm);
  const { value: qcForm, setValue: setQcForm } = draft_qcForm;

  const [initial_hourlyForm] = useState(() => ({
    logDate: new Date().toISOString().slice(0, 10),
    hourSlot: "09:00-10:00",
    productionLineId: 0,
    shiftId: 0,
    orderId: 0,
    processId: 0,
    operatorCount: "",
    targetPcs: "",
    actualPcs: "",
    reworkPcs: "",
    bundleCode: "",
  }));
  const draft_hourlyForm = useFormDraft("/production/quality/new:HOURLY", initial_hourlyForm);
  const { value: hourlyForm, setValue: setHourlyForm } = draft_hourlyForm;

  useEffect(() => {
    Promise.all([
      fetch("/api/v1/masters/bootstrap").then((r) => (r.ok ? r.json() : null)),
      fetch("/api/v1/merchandising/orders").then((r) => (r.ok ? r.json() : null)),
    ]).then(([bData, oData]) => {
      if (bData) {
        setProcesses(filterProcessesByCategory(bData.processes ?? [], "GARMENT_CMT"));
        setLines(bData.productionLines ?? []);
        setShifts(bData.shifts ?? []);
      }
      if (oData) setOrders(oData.orders ?? []);
    });
  }, []);

  async function handleQcSubmit(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/v1/production/quality", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        kind: "QC",
        ...qcForm,
        checkedQty: Number(qcForm.checkedQty),
        passedQty: Number(qcForm.passedQty || 0),
        reworkQty: Number(qcForm.reworkQty || 0),
        rejectedQty: Number(qcForm.rejectedQty || 0),
        processId: qcForm.processId || null,
        productionLineId: qcForm.productionLineId || null,
        defectSummary: qcForm.defectSummary || null,
        remarks: qcForm.remarks || null,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      toast.error(data.error ?? "Failed to record QC");
      return;
    }
    toast.success(`Quality Inspection ${data.inspection.inspectionNo} recorded`);
    clearAllDrafts();
    router.push("/production/quality");
  }

  async function handleHourlySubmit(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/v1/production/quality", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        kind: "HOURLY",
        ...hourlyForm,
        operatorCount: Number(hourlyForm.operatorCount || 0),
        targetPcs: Number(hourlyForm.targetPcs || 0),
        actualPcs: Number(hourlyForm.actualPcs || 0),
        reworkPcs: Number(hourlyForm.reworkPcs || 0),
        shiftId: hourlyForm.shiftId || null,
        processId: hourlyForm.processId || null,
        bundleCode: hourlyForm.bundleCode || null,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      toast.error(data.error ?? "Failed to log hourly output");
      return;
    }
    toast.success(`Hourly output logged for slot ${data.hourlyLog.hourSlot}`);
    clearAllDrafts();
    router.push("/production/quality");
  }

  const isDirty = draft_qcForm.isDirty || draft_hourlyForm.isDirty;
  function clearAllDrafts() {
    draft_qcForm.clearDraft();
    draft_hourlyForm.clearDraft();
  }

  function handleSelectKind(next: "QC" | "HOURLY") {
    setKind(next);
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      url.searchParams.set("kind", next);
      window.history.replaceState(null, "", url.toString());
    }
  }

  return (
    <EntryPageShell
      title="Quality & Floor Log Entry"
      recordsHref="/production/quality"
      recordsLabel="Quality & Logs"
      isDirty={isDirty}
      onDiscardDraft={clearAllDrafts}
      maxWidth="max-w-5xl"
    >
      <WorkspaceTabs
        ariaLabel="Quality or floor log entry type"
        value={kind}
        onChange={handleSelectKind}
        className="-mt-1"
        options={[
          {
            value: "QC",
            label: "QC Inspection",
            icon: ShieldCheck,
            hasDraft: draft_qcForm.isDirty,
          },
          {
            value: "HOURLY",
            label: "Hourly Floor Log",
            icon: Clock,
            hasDraft: draft_hourlyForm.isDirty,
          },
        ]}
      />

      {kind === "QC" ? (
        <form onSubmit={handleQcSubmit} className="flex flex-col gap-5">
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">Inspection Date</label>
              <input
                type="date"
                value={qcForm.inspectionDate}
                onChange={(e) => setQcForm({ ...qcForm, inspectionDate: e.target.value })}
                className="h-9 w-full px-3 py-1.5 border border-input bg-card text-foreground rounded-md text-sm focus-visible:outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/25"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">Type</label>
              <SmartSelect
                value={qcForm.inspectionType}
                allowEmpty={false}
                options={[
                  { value: "FABRIC_LAB", label: "FABRIC_LAB" },
                  { value: "INLINE_QC", label: "INLINE_QC" },
                  { value: "FINAL_AQL", label: "FINAL_AQL" },
                ]}
                onChange={(val) => setQcForm({ ...qcForm, inspectionType: String(val) })}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">Order *</label>
              <SmartSelect
                value={qcForm.orderId}
                allowEmpty={false}
                placeholder="Select Order..."
                options={orders.map(orderToSmartOption)}
                onChange={(val) => setQcForm({ ...qcForm, orderId: Number(val) })}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">Result</label>
              <SmartSelect
                value={qcForm.result}
                allowEmpty={false}
                options={[
                  { value: "PASS", label: "PASS" },
                  { value: "HOLD", label: "HOLD" },
                  { value: "FAIL", label: "FAIL" },
                ]}
                onChange={(val) => setQcForm({ ...qcForm, result: String(val) })}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">Process</label>
              <SmartSelect
                value={qcForm.processId}
                emptyOptionLabel="None"
                placeholder="Optional"
                options={processes.map((p) => ({ value: p.id, label: p.name }))}
                onChange={(val) => setQcForm({ ...qcForm, processId: Number(val) || 0 })}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">Line</label>
              <SmartSelect
                value={qcForm.productionLineId}
                emptyOptionLabel="None"
                placeholder="Optional"
                options={lines.map((l) => ({ value: l.id, label: l.name }))}
                onChange={(val) => setQcForm({ ...qcForm, productionLineId: Number(val) || 0 })}
                quickAdd={{
                  catalogType: "production_lines",
                  placeholderLabel: "line",
                  onCreated: (c) => {
                    setLines((prev) => (prev.some((x) => x.id === c.id) ? prev : [...prev, c]));
                    setQcForm((prev) => ({ ...prev, productionLineId: c.id }));
                  },
                }}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">Checked Qty *</label>
              <input
                type="number"
                min={1}
                value={qcForm.checkedQty}
                onChange={(e) =>
                  setQcForm({ ...qcForm, checkedQty: sanitizeNumericInput(e.target.value, false) })
                }
                className="w-full px-3 py-2 border border-input rounded-lg text-sm text-right"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">Passed Qty *</label>
              <input
                type="number"
                min={0}
                required
                value={qcForm.passedQty}
                onChange={(e) => setQcForm({ ...qcForm, passedQty: e.target.value })}
                className="w-full px-3 py-2 border border-input rounded-lg text-sm text-right"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">Rework Qty</label>
              <input
                type="number"
                min={0}
                value={qcForm.reworkQty}
                onChange={(e) => setQcForm({ ...qcForm, reworkQty: e.target.value })}
                className="w-full px-3 py-2 border border-input rounded-lg text-sm text-right"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">Rejected Qty</label>
              <input
                type="number"
                min={0}
                value={qcForm.rejectedQty}
                onChange={(e) => setQcForm({ ...qcForm, rejectedQty: e.target.value })}
                className="w-full px-3 py-2 border border-input rounded-lg text-sm text-right"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-muted-foreground mb-1">Defect Summary</label>
              <input
                value={qcForm.defectSummary}
                onChange={(e) => setQcForm({ ...qcForm, defectSummary: e.target.value })}
                className="h-9 w-full px-3 py-1.5 border border-input bg-card text-foreground rounded-md text-sm focus-visible:outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/25"
              />
            </div>
          </div>
          <FormActionBar cancelHref="/production/quality" cancelLabel="Back to Quality & Logs" onReset={isDirty ? clearAllDrafts : undefined}>
            <button type="submit" className="inline-flex items-center gap-1.5 h-9 px-4 bg-primary text-primary-foreground hover:bg-primary/90 rounded-md text-sm font-medium cursor-pointer">
            <Save className="w-4 h-4" /> Save Inspection
          </button>
          </FormActionBar>
        </form>
      ) : (
        <form onSubmit={handleHourlySubmit} className="flex flex-col gap-5">
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">Log Date</label>
              <input
                type="date"
                value={hourlyForm.logDate}
                onChange={(e) => setHourlyForm({ ...hourlyForm, logDate: e.target.value })}
                className="h-9 w-full px-3 py-1.5 border border-input bg-card text-foreground rounded-md text-sm focus-visible:outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/25"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">Hour Slot *</label>
              <input
                value={hourlyForm.hourSlot}
                onChange={(e) => setHourlyForm({ ...hourlyForm, hourSlot: e.target.value })}
                className="h-9 w-full px-3 py-1.5 border border-input bg-card text-foreground rounded-md text-sm focus-visible:outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/25"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">Line *</label>
              <SmartSelect
                value={hourlyForm.productionLineId}
                allowEmpty={false}
                placeholder="Select Line..."
                options={lines.map((l) => ({ value: l.id, label: l.name }))}
                onChange={(val) => setHourlyForm({ ...hourlyForm, productionLineId: Number(val) })}
                quickAdd={{
                  catalogType: "production_lines",
                  placeholderLabel: "line",
                  onCreated: (c) => {
                    setLines((prev) => (prev.some((x) => x.id === c.id) ? prev : [...prev, c]));
                    setHourlyForm((prev) => ({ ...prev, productionLineId: c.id }));
                  },
                }}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">Order *</label>
              <SmartSelect
                value={hourlyForm.orderId}
                allowEmpty={false}
                placeholder="Select Order..."
                options={orders.map(orderToSmartOption)}
                onChange={(val) => setHourlyForm({ ...hourlyForm, orderId: Number(val) })}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">Shift</label>
              <SmartSelect
                value={hourlyForm.shiftId}
                emptyOptionLabel="None"
                placeholder="Optional"
                options={shifts.map((s) => ({ value: s.id, label: s.name }))}
                onChange={(val) => setHourlyForm({ ...hourlyForm, shiftId: Number(val) || 0 })}
                quickAdd={{
                  catalogType: "shifts",
                  placeholderLabel: "shift",
                  onCreated: (c) => {
                    setShifts((prev) => (prev.some((x) => x.id === c.id) ? prev : [...prev, c]));
                    setHourlyForm((prev) => ({ ...prev, shiftId: c.id }));
                  },
                }}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">Target Pcs *</label>
              <input
                type="number"
                min={0}
                required
                value={hourlyForm.targetPcs}
                onChange={(e) =>
                  setHourlyForm({
                    ...hourlyForm,
                    targetPcs: sanitizeNumericInput(e.target.value, false),
                  })
                }
                className="w-full px-3 py-2 border border-input rounded-lg text-sm text-right"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">Actual Pcs *</label>
              <input
                type="number"
                min={0}
                required
                value={hourlyForm.actualPcs}
                onChange={(e) =>
                  setHourlyForm({
                    ...hourlyForm,
                    actualPcs: sanitizeNumericInput(e.target.value, false),
                  })
                }
                className="w-full px-3 py-2 border border-input rounded-lg text-sm text-right"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">Rework Pcs</label>
              <input
                type="number"
                min={0}
                value={hourlyForm.reworkPcs}
                onChange={(e) => setHourlyForm({ ...hourlyForm, reworkPcs: e.target.value })}
                className="w-full px-3 py-2 border border-input rounded-lg text-sm text-right"
              />
            </div>
          </div>
          <FormActionBar cancelHref="/production/quality" cancelLabel="Back to Quality & Logs" onReset={isDirty ? clearAllDrafts : undefined}>
            <button type="submit" className="inline-flex items-center gap-1.5 h-9 px-4 bg-primary text-primary-foreground hover:bg-primary/90 rounded-md text-sm font-medium cursor-pointer">
            <Save className="w-4 h-4" /> Save Hourly Log
          </button>
          </FormActionBar>
        </form>
      )}
    </EntryPageShell>
  );
}

export default function QualityAndPmsPage() {
  return (
    <Suspense fallback={<div className="p-6 text-xs text-muted-foreground">Loading entry form...</div>}>
      <QualityAndPmsPageInner />
    </Suspense>
  );
}
