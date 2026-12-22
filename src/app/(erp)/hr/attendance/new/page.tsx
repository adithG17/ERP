"use client";

import { useRouter } from "next/navigation";
import { EntryPageShell, FormActionBar } from "@/components/erp/EntryLayout";
import { useFormDraft } from "@/hooks/useFormDraft";

import { useEffect, useState } from "react";
import { Save } from "lucide-react";
import { sanitizeNumericInput } from "@/lib/utils";
import { SmartSelect } from "@/components/ui/SmartSelect";
import { useToast } from "@/components/ui/ToastProvider";

interface EmpOption {
  id: number;
  empCode: string;
  fullName: string;
  department: string;
}

export default function AttendancePage() {
  const [employees, setEmployees] = useState<EmpOption[]>([]);
  const [shifts, setShifts] = useState<{ id: number; name: string }[]>([]);
  const toast = useToast();
  const router = useRouter();

  const [initialForm] = useState(() => ({
    attDate: new Date().toISOString().slice(0, 10),
    shiftId: 0,
    employeeId: 0,
    status: "PRESENT",
    shiftsWorked: "",
    otHours: "",
    piecesDone: "",
    remarks: "",
  }));
  const { value: form, setValue: setForm, clearDraft, isDirty } = useFormDraft("/hr/attendance/new", initialForm);

  useEffect(() => {
    Promise.all([
      fetch("/api/v1/hr/employees").then((r) => (r.ok ? r.json() : null)),
      fetch("/api/v1/masters/bootstrap").then((r) => (r.ok ? r.json() : null)),
    ]).then(([eData, bData]) => {
      if (eData) setEmployees(eData.employees ?? []);
      if (bData) setShifts(bData.shifts ?? []);
    });
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/v1/hr/attendance", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        attDate: form.attDate,
        shiftId: form.shiftId || null,
        entries: [
          {
            employeeId: form.employeeId,
            status: form.status,
            shiftsWorked: form.shiftsWorked || "0",
            otHours: form.otHours || "0",
            piecesDone: Number(form.piecesDone || 0),
            remarks: form.remarks || null,
          },
        ],
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      toast.error(data.error ?? "Failed to record attendance");
      return;
    }
    toast.success(`Attendance saved for ${form.attDate}`);
    clearDraft();
    router.push("/hr/attendance");
  }

  return (
    <EntryPageShell
      title="Record Daily Attendance"
      description="Capture daily worker shift attendance, overtime hours, and piece output."
      recordsHref="/hr/attendance"
      recordsLabel="Attendance Log"
      isDirty={isDirty}
      onDiscardDraft={clearDraft}
      maxWidth="max-w-5xl"
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-5">
          
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">Date</label>
              <input
                type="date"
                value={form.attDate}
                onChange={(e) => setForm({ ...form, attDate: e.target.value })}
                className="h-9 w-full px-3 py-1.5 border border-input bg-card text-foreground rounded-md text-sm focus-visible:outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/25"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">Employee *</label>
              <SmartSelect
                value={form.employeeId}
                allowEmpty={false}
                placeholder="Select Employee..."
                options={employees.map((e) => ({
                  value: e.id,
                  label: `${e.empCode} - ${e.fullName}`,
                  sublabel: e.department,
                }))}
                onChange={(val) => setForm({ ...form, employeeId: Number(val) })}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">Shift</label>
              <SmartSelect
                value={form.shiftId}
                emptyOptionLabel="Default Shift"
                placeholder="Default Shift"
                options={shifts.map((s) => ({ value: s.id, label: s.name }))}
                onChange={(val) => setForm({ ...form, shiftId: Number(val) || 0 })}
                quickAdd={{
                  catalogType: "shifts",
                  placeholderLabel: "shift",
                  onCreated: (c) => {
                    setShifts((prev) => (prev.some((x) => x.id === c.id) ? prev : [...prev, c]));
                    setForm((prev) => ({ ...prev, shiftId: c.id }));
                  },
                }}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">Status</label>
              <SmartSelect
                value={form.status}
                allowEmpty={false}
                options={["PRESENT", "HALF_DAY", "ABSENT", "LEAVE"].map((st) => ({
                  value: st,
                  label: st,
                }))}
                onChange={(val) => setForm({ ...form, status: String(val) })}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">Shifts Worked</label>
              <input
                type="number"
                step="0.5"
                placeholder="e.g. 1.0"
                value={form.shiftsWorked}
                onChange={(e) =>
                  setForm({ ...form, shiftsWorked: sanitizeNumericInput(e.target.value, true) })
                }
                className="h-9 w-full px-3 py-1.5 border border-input bg-card text-foreground rounded-md text-sm focus-visible:outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/25"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">OT Hours</label>
              <input
                type="number"
                step="0.5"
                placeholder="e.g. 2.0"
                value={form.otHours}
                onChange={(e) =>
                  setForm({ ...form, otHours: sanitizeNumericInput(e.target.value, true) })
                }
                className="h-9 w-full px-3 py-1.5 border border-input bg-card text-foreground rounded-md text-sm focus-visible:outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/25"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">Pieces Completed</label>
              <input
                type="number"
                min={0}
                placeholder="e.g. 85"
                value={form.piecesDone}
                onChange={(e) =>
                  setForm({ ...form, piecesDone: sanitizeNumericInput(e.target.value, false) })
                }
                className="h-9 w-full px-3 py-1.5 border border-input bg-card text-foreground rounded-md text-sm focus-visible:outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/25"
              />
            </div>
          </div>
          <FormActionBar cancelHref="/hr/attendance" cancelLabel="Back to Attendance Log" onReset={isDirty ? clearDraft : undefined}>
            <button type="submit" className="inline-flex items-center gap-1.5 h-9 px-4 bg-primary text-primary-foreground hover:bg-primary/90 rounded-md text-sm font-medium cursor-pointer">
            <Save className="w-4 h-4" /> Save Attendance
          </button>
          </FormActionBar>
        </form>
    </EntryPageShell>
  );
}
