"use client";

import { useRouter } from "next/navigation";
import { EntryPageShell, FormActionBar } from "@/components/erp/EntryLayout";
import { useFormDraft } from "@/hooks/useFormDraft";

import { useEffect, useState } from "react";
import { Save } from "lucide-react";
import { sanitizeNumericInput } from "@/lib/utils";
import {
  filterPartiesByRole,
  filterProcessesByCategory,
  type PartyLookup,
  type ProcessLookup,
} from "@/lib/masterFilters";
import { SmartSelect } from "@/components/ui/SmartSelect";
import { useToast } from "@/components/ui/ToastProvider";
import { orderToSmartOption, type OrderOptionItem } from "@/lib/orderOptions";

export default function JobWorkClosuresPage() {
  const [parties, setParties] = useState<PartyLookup[]>([]);
  const [processes, setProcesses] = useState<ProcessLookup[]>([]);
  const [programs, setPrograms] = useState<{ id: number; programNo: string }[]>([]);
  const [dcs, setDcs] = useState<{ id: number; dcNo: string }[]>([]);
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
      if (pData) setPrograms(pData.programs);
      if (dcData) setDcs(dcData.dcs);
      if (oData) setOrders(oData.orders);
    });
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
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
      description="Reconcile issued and received weights and record wastage / job closure."
      recordsHref="/yarn-fabric/closures"
      recordsLabel="Job Closures"
      isDirty={isDirty}
      onDiscardDraft={clearDraft}
      maxWidth="max-w-5xl"
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-5">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">Process *</label>
              <SmartSelect
                value={form.processId}
                allowEmpty={false}
                placeholder="Select..."
                options={processes.map((p) => ({ value: p.id, label: p.name }))}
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
            </div>
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">Job Worker *</label>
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
            </div>
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">Date</label>
              <input type="date" required value={form.closureDate} onChange={(e) => setForm({ ...form, closureDate: e.target.value })} className="w-full rounded-lg border border-input px-2.5 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">Program</label>
              <SmartSelect
                value={form.programId}
                emptyOptionLabel="None"
                placeholder="Optional..."
                options={programs.map((p) => ({ value: p.id, label: p.programNo }))}
                onChange={(val) => setForm({ ...form, programId: Number(val) || 0 })}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">DC Ref</label>
              <SmartSelect
                value={form.dcId}
                emptyOptionLabel="None"
                placeholder="Optional..."
                options={dcs.map((d) => ({ value: d.id, label: d.dcNo }))}
                onChange={(val) => setForm({ ...form, dcId: Number(val) || 0 })}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">Order</label>
              <SmartSelect
                value={form.orderId}
                emptyOptionLabel="None"
                placeholder="Optional..."
                options={orders.map(orderToSmartOption)}
                onChange={(val) => setForm({ ...form, orderId: Number(val) || 0 })}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">Sent Kgs *</label>
              <input type="number" step="0.001" required placeholder="e.g. 500.000" value={form.sentKgs} onChange={(e) => setForm({ ...form, sentKgs: sanitizeNumericInput(e.target.value, true) })} className="w-full rounded-lg border border-input px-2.5 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">Received Kgs *</label>
              <input type="number" step="0.001" required placeholder="e.g. 485.000" value={form.receivedKgs} onChange={(e) => setForm({ ...form, receivedKgs: sanitizeNumericInput(e.target.value, true) })} className="w-full rounded-lg border border-input px-2.5 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">Returned Kgs</label>
              <input type="number" step="0.001" placeholder="e.g. 0.000" value={form.returnedKgs} onChange={(e) => setForm({ ...form, returnedKgs: sanitizeNumericInput(e.target.value, true) })} className="w-full rounded-lg border border-input px-2.5 py-2 text-sm" />
            </div>
          </div>

          <FormActionBar cancelHref="/yarn-fabric/closures" cancelLabel="Back to Job Closures" onReset={isDirty ? clearDraft : undefined}>
            <button type="submit" className="inline-flex items-center gap-1.5 h-9 px-4 bg-primary text-primary-foreground hover:bg-primary/90 rounded-md text-sm font-medium cursor-pointer"><Save className="h-4 w-4" /> Save Closure</button>
          </FormActionBar>
        </form>
    </EntryPageShell>
  );
}
