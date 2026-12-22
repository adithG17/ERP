"use client";

import { useRouter } from "next/navigation";
import { EntryPageShell, FormActionBar } from "@/components/erp/EntryLayout";
import { useFormDraft } from "@/hooks/useFormDraft";

import { useState } from "react";
import { Save } from "lucide-react";
import { SmartSelect } from "@/components/ui/SmartSelect";
import { useToast } from "@/components/ui/ToastProvider";

export default function PayrollPage() {
  const toast = useToast();
  const router = useRouter();

  const [initialForm] = useState(() => {
    const end = new Date();
    const start = new Date(end.getTime() - 6 * 86400000);
    return {
      runType: "WEEKLY_WAGES",
      department: "ALL",
      periodStart: start.toISOString().slice(0, 10),
      periodEnd: end.toISOString().slice(0, 10),
      monthLabel: "",
    };
  });
  const { value: form, setValue: setForm, clearDraft, isDirty } = useFormDraft("/hr/payroll/new", initialForm);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/v1/hr/payroll", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...form,
        monthLabel: form.monthLabel || null,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      toast.error(data.error ?? "Failed to generate payroll");
      return;
    }
    toast.success(`Payroll Run ${data.run.runNo} generated`);
    clearDraft();
    router.push("/hr/payroll");
  }

  return (
    <EntryPageShell
      title="Generate Payroll / Wage Sheet"
      description="Run weekly worker wages, monthly staff salary, or bonus calculations."
      recordsHref="/hr/payroll"
      recordsLabel="Payroll Runs"
      isDirty={isDirty}
      onDiscardDraft={clearDraft}
      maxWidth="max-w-5xl"
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-5">
          
          <div className="grid grid-cols-1 sm:grid-cols-5 gap-4">
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">Run Type</label>
              <SmartSelect
                value={form.runType}
                allowEmpty={false}
                options={[
                  { value: "WEEKLY_WAGES", label: "WEEKLY_WAGES (Workers)" },
                  { value: "MONTHLY_SALARY", label: "MONTHLY_SALARY (Staff)" },
                  { value: "BONUS", label: "BONUS (All)" },
                ]}
                onChange={(val) => setForm({ ...form, runType: String(val) })}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">Department</label>
              <SmartSelect
                value={form.department}
                allowEmpty={false}
                options={["ALL", "CUTTING", "STITCHING", "CHECKING", "PACKING", "ADMIN", "ACCOUNTS"].map(
                  (d) => ({ value: d, label: d })
                )}
                onChange={(val) => setForm({ ...form, department: String(val) })}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">Period Start</label>
              <input
                type="date"
                value={form.periodStart}
                onChange={(e) => setForm({ ...form, periodStart: e.target.value })}
                className="h-9 w-full px-3 py-1.5 border border-input bg-card text-foreground rounded-md text-sm focus-visible:outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/25"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">Period End</label>
              <input
                type="date"
                value={form.periodEnd}
                onChange={(e) => setForm({ ...form, periodEnd: e.target.value })}
                className="h-9 w-full px-3 py-1.5 border border-input bg-card text-foreground rounded-md text-sm focus-visible:outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/25"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">Month Label</label>
              <input
                value={form.monthLabel}
                onChange={(e) => setForm({ ...form, monthLabel: e.target.value })}
                placeholder="e.g. DEC 2026"
                className="h-9 w-full px-3 py-1.5 border border-input bg-card text-foreground rounded-md text-sm focus-visible:outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/25"
              />
            </div>
          </div>
          <FormActionBar cancelHref="/hr/payroll" cancelLabel="Back to Payroll Runs" onReset={isDirty ? clearDraft : undefined}>
            <button type="submit" className="inline-flex items-center gap-1.5 h-9 px-4 bg-primary text-primary-foreground hover:bg-primary/90 rounded-md text-sm font-medium cursor-pointer">
            <Save className="w-4 h-4" /> Compute & Generate
          </button>
          </FormActionBar>
        </form>
    </EntryPageShell>
  );
}
