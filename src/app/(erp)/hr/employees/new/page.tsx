"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Save } from "lucide-react";
import { sanitizeNumericInput } from "@/lib/utils";
import { SmartSelect } from "@/components/ui/SmartSelect";
import { useToast } from "@/components/ui/ToastProvider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field, FieldLabel } from "@/components/ui/label";
import {
  EntryPageShell,
  FormActionBar,
  FormSection,
} from "@/components/erp/EntryLayout";
import { useFormDraft } from "@/hooks/useFormDraft";

interface Lookup {
  id: number;
  name: string;
}

const INITIAL_EMP = {
  empCode: "",
  tokenNo: "",
  fullName: "",
  empCategory: "WORKER",
  department: "STITCHING",
  designation: "",
  shiftId: 0,
  productionLineId: 0,
  wageType: "SHIFT_DAILY",
  basicRate: "",
  hraAmount: "",
  pfNumber: "",
  esiNumber: "",
};

export default function NewEmployeePage() {
  const router = useRouter();
  const toast = useToast();
  const [shifts, setShifts] = useState<Lookup[]>([]);
  const [lines, setLines] = useState<Lookup[]>([]);
  const [saving, setSaving] = useState(false);

  const { value: form, setValue: setForm, clearDraft, isDirty } = useFormDraft(
    "/hr/employees/new",
    INITIAL_EMP
  );

  useEffect(() => {
    fetch("/api/v1/masters/bootstrap")
      .then((r) => (r.ok ? r.json() : null))
      .then((bData) => {
        if (bData) {
          setShifts(bData.shifts ?? []);
          setLines(bData.productionLines ?? []);
        }
      });
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/v1/hr/employees", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          tokenNo: form.tokenNo || null,
          shiftId: form.shiftId || null,
          productionLineId: form.productionLineId || null,
          basicRate: form.basicRate || "0",
          hraAmount: form.hraAmount || "0",
          pfNumber: form.pfNumber || null,
          esiNumber: form.esiNumber || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error ?? "Failed to save employee");
        return;
      }
      clearDraft();
      toast.success(`Employee ${data.employee.empCode} registered`);
      router.push("/hr/employees");
    } finally {
      setSaving(false);
    }
  }

  return (
    <EntryPageShell
      title="Register Employee / Worker"
      description="Create a worker or staff profile for attendance, production lines, and payroll."
      recordsHref="/hr/employees"
      recordsLabel="Employees"
      isDirty={isDirty}
      onDiscardDraft={clearDraft}
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-6">
        <FormSection first title="Identity & Assignment">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <Field>
              <FieldLabel htmlFor="emp-code">Emp Code *</FieldLabel>
              <Input
                id="emp-code"
                required
                value={form.empCode}
                onChange={(e) => setForm({ ...form, empCode: e.target.value })}
                placeholder="e.g. EMP-001"
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="emp-token">Token No</FieldLabel>
              <Input
                id="emp-token"
                value={form.tokenNo}
                onChange={(e) => setForm({ ...form, tokenNo: e.target.value })}
                placeholder="e.g. T-001"
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="emp-name">Full Name *</FieldLabel>
              <Input
                id="emp-name"
                required
                value={form.fullName}
                onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                placeholder="e.g. S. Velmurugan"
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="emp-category">Category</FieldLabel>
              <SmartSelect
                id="emp-category"
                value={form.empCategory}
                allowEmpty={false}
                options={[
                  { value: "WORKER", label: "Worker (Weekly Wages)" },
                  { value: "STAFF", label: "Staff (Monthly Salary)" },
                ]}
                onChange={(val) => setForm({ ...form, empCategory: String(val) })}
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="emp-dept">Department</FieldLabel>
              <SmartSelect
                id="emp-dept"
                value={form.department}
                allowEmpty={false}
                options={[
                  "CUTTING",
                  "STITCHING",
                  "CHECKING",
                  "PACKING",
                  "STORES",
                  "MERCHANDISING",
                  "ACCOUNTS",
                  "ADMIN",
                ].map((d) => ({ value: d, label: d }))}
                onChange={(val) => setForm({ ...form, department: String(val) })}
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="emp-desig">Designation *</FieldLabel>
              <Input
                id="emp-desig"
                required
                value={form.designation}
                onChange={(e) => setForm({ ...form, designation: e.target.value })}
                placeholder="e.g. Tailor / Cutter"
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="emp-shift">Default Shift</FieldLabel>
              <SmartSelect
                id="emp-shift"
                value={form.shiftId}
                emptyOptionLabel="Default Shift"
                placeholder="Default Shift"
                options={shifts.map((s) => ({ value: s.id, label: s.name }))}
                onChange={(val) => setForm({ ...form, shiftId: Number(val) || 0 })}
                quickAdd={{
                  catalogType: "shifts",
                  placeholderLabel: "shift",
                  onCreated: (c) => {
                    setShifts((prev) =>
                      prev.some((x) => x.id === c.id) ? prev : [...prev, c]
                    );
                    setForm((prev) => ({ ...prev, shiftId: c.id }));
                  },
                }}
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="emp-line">Production Line</FieldLabel>
              <SmartSelect
                id="emp-line"
                value={form.productionLineId}
                emptyOptionLabel="No Line"
                placeholder="No Line"
                options={lines.map((l) => ({ value: l.id, label: l.name }))}
                onChange={(val) =>
                  setForm({ ...form, productionLineId: Number(val) || 0 })
                }
                quickAdd={{
                  catalogType: "production_lines",
                  placeholderLabel: "line",
                  onCreated: (c) => {
                    setLines((prev) =>
                      prev.some((x) => x.id === c.id) ? prev : [...prev, c]
                    );
                    setForm((prev) => ({ ...prev, productionLineId: c.id }));
                  },
                }}
              />
            </Field>
          </div>
        </FormSection>

        <FormSection title="Compensation & Statutory IDs">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <Field>
              <FieldLabel htmlFor="emp-wage">Wage Type</FieldLabel>
              <SmartSelect
                id="emp-wage"
                value={form.wageType}
                allowEmpty={false}
                options={[
                  { value: "SHIFT_DAILY", label: "Shift / Daily" },
                  { value: "PIECE_RATE", label: "Piece Rate" },
                  { value: "MONTHLY", label: "Monthly Salary" },
                ]}
                onChange={(val) => setForm({ ...form, wageType: String(val) })}
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="emp-basic">Basic Rate / Salary (₹) *</FieldLabel>
              <Input
                id="emp-basic"
                type="number"
                step="0.01"
                required
                value={form.basicRate}
                onChange={(e) =>
                  setForm({
                    ...form,
                    basicRate: sanitizeNumericInput(e.target.value, true),
                  })
                }
                placeholder="e.g. 550.00"
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="emp-hra">HRA / Allowance (₹)</FieldLabel>
              <Input
                id="emp-hra"
                type="number"
                step="0.01"
                value={form.hraAmount}
                onChange={(e) =>
                  setForm({
                    ...form,
                    hraAmount: sanitizeNumericInput(e.target.value, true),
                  })
                }
                placeholder="e.g. 1500.00"
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="emp-pf">PF / UAN No</FieldLabel>
              <Input
                id="emp-pf"
                value={form.pfNumber}
                onChange={(e) => setForm({ ...form, pfNumber: e.target.value })}
                placeholder="e.g. TN-11842"
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="emp-esi">ESI No</FieldLabel>
              <Input
                id="emp-esi"
                value={form.esiNumber}
                onChange={(e) => setForm({ ...form, esiNumber: e.target.value })}
                placeholder="e.g. 99210"
              />
            </Field>
          </div>
        </FormSection>

        <FormActionBar
          cancelHref="/hr/employees"
          cancelLabel="Back to Employees"
          onReset={isDirty ? clearDraft : undefined}
        >
          <Button type="submit" disabled={saving}>
            <Save data-icon="inline-start" /> Save Employee
          </Button>
        </FormActionBar>
      </form>
    </EntryPageShell>
  );
}
