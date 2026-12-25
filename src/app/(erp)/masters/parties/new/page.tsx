"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Save } from "lucide-react";
import { useToast } from "@/components/ui/ToastProvider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field, FieldLabel } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import {
  EntryPageShell,
  FormActionBar,
  FormSection,
} from "@/components/erp/EntryLayout";
import { useFormDraft } from "@/hooks/useFormDraft";

interface PartyFormState {
  id?: number;
  code: string | null;
  name: string;
  isBuyer: boolean;
  isYarnFabSupplier: boolean;
  isAccSupplier: boolean;
  isJobWorker: boolean;
  isTransporter: boolean;
  addressLine1: string | null;
  city: string | null;
  state: string | null;
  phone: string | null;
  email: string | null;
  contactPerson: string | null;
  gstin: string | null;
  pan: string | null;
  tdsApplicable: boolean;
  tdsPct: string;
  paymentTerms: string | null;
  isActive: boolean;
  processIds: number[];
  roleIds: number[];
}

interface PartyRoleOption {
  id: number;
  code: string;
  name: string;
  isSystem: boolean;
}

const INITIAL_PARTY: PartyFormState = {
  code: "",
  name: "",
  isBuyer: false,
  isYarnFabSupplier: false,
  isAccSupplier: false,
  isJobWorker: false,
  isTransporter: false,
  addressLine1: "",
  city: "",
  state: "",
  phone: "",
  email: "",
  contactPerson: "",
  gstin: "",
  pan: "",
  tdsApplicable: false,
  tdsPct: "0",
  paymentTerms: "",
  isActive: true,
  processIds: [],
  roleIds: [],
};

function PartyEntryInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const editId = searchParams.get("id");
  const toast = useToast();
  const [processes, setProcesses] = useState<{ id: number; name: string; category: string }[]>([]);
  const [partyRoles, setPartyRoles] = useState<PartyRoleOption[]>([]);
  const [saving, setSaving] = useState(false);

  const draftKey = editId ? `/masters/parties/new?id=${editId}` : "/masters/parties/new";
  const { value: form, setValue: setForm, clearDraft, isDirty } = useFormDraft<PartyFormState>(
    draftKey,
    INITIAL_PARTY
  );

  useEffect(() => {
    Promise.all([
      fetch("/api/v1/masters/bootstrap").then((r) => (r.ok ? r.json() : null)),
      editId
        ? fetch("/api/v1/masters/parties").then((r) => (r.ok ? r.json() : null))
        : Promise.resolve(null),
    ]).then(([boot, pData]) => {
      if (boot?.processes) setProcesses(boot.processes);
      if (boot?.partyRoles) setPartyRoles(boot.partyRoles);
      if (editId && pData?.parties) {
        const found = pData.parties.find((p: { id: number }) => String(p.id) === editId);
        if (found) {
          setForm((prev) => (prev.id === found.id ? prev : { ...INITIAL_PARTY, ...found }));
        }
      }
    });
  }, [editId, setForm]);

  async function saveParty(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const isUpdate = Boolean(form.id);
      const res = await fetch("/api/v1/masters/parties", {
        method: isUpdate ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error ?? "Failed to save party");
        return;
      }
      clearDraft();
      toast.success(`${isUpdate ? "Updated" : "Added"} ${data.party.name}`);
      router.push("/masters/parties");
    } finally {
      setSaving(false);
    }
  }

  return (
    <EntryPageShell
      title={form.id ? `Edit Party: ${form.name}` : "New Party"}
      recordsHref="/masters/parties"
      recordsLabel="Parties"
      isDirty={isDirty}
      onDiscardDraft={clearDraft}
    >
      <form onSubmit={saveParty} className="flex flex-col gap-6">
        <FormSection first title="Party Roles">
          <fieldset className="flex flex-wrap gap-x-6 gap-y-2.5">
            <legend className="sr-only">Party roles</legend>
            {partyRoles.length > 0
              ? partyRoles.map((role) => {
                  const id = `party-role-${role.id}`;
                  const checked = (form.roleIds ?? []).includes(role.id) || (
                    role.code === "BUYER" && form.isBuyer
                  ) || (
                    role.code === "YARN_FAB_SUPPLIER" && form.isYarnFabSupplier
                  ) || (
                    role.code === "ACC_SUPPLIER" && form.isAccSupplier
                  ) || (
                    role.code === "JOB_WORKER" && form.isJobWorker
                  ) || (
                    role.code === "TRANSPORTER" && form.isTransporter
                  );
                  return (
                    <label
                      key={role.id}
                      htmlFor={id}
                      className="flex items-center gap-2 text-sm text-foreground cursor-pointer"
                    >
                      <Checkbox
                        id={id}
                        checked={Boolean(checked)}
                        onChange={(e) => {
                          const baseIds = new Set(form.roleIds ?? []);
                          for (const pr of partyRoles) {
                            if (
                              (pr.code === "BUYER" && form.isBuyer) ||
                              (pr.code === "YARN_FAB_SUPPLIER" && form.isYarnFabSupplier) ||
                              (pr.code === "ACC_SUPPLIER" && form.isAccSupplier) ||
                              (pr.code === "JOB_WORKER" && form.isJobWorker) ||
                              (pr.code === "TRANSPORTER" && form.isTransporter)
                            ) {
                              baseIds.add(pr.id);
                            }
                          }
                          if (e.target.checked) baseIds.add(role.id);
                          else baseIds.delete(role.id);
                          const nextIds = [...baseIds];
                          const flagPatch: Partial<PartyFormState> = {};
                          if (role.code === "BUYER") flagPatch.isBuyer = e.target.checked;
                          if (role.code === "YARN_FAB_SUPPLIER")
                            flagPatch.isYarnFabSupplier = e.target.checked;
                          if (role.code === "ACC_SUPPLIER")
                            flagPatch.isAccSupplier = e.target.checked;
                          if (role.code === "JOB_WORKER") flagPatch.isJobWorker = e.target.checked;
                          if (role.code === "TRANSPORTER")
                            flagPatch.isTransporter = e.target.checked;
                          setForm({ ...form, ...flagPatch, roleIds: nextIds });
                        }}
                      />
                      {role.name}
                    </label>
                  );
                })
              : [
                  { key: "isBuyer", label: "Buyer" },
                  { key: "isYarnFabSupplier", label: "Yarn / Fabric Supplier" },
                  { key: "isAccSupplier", label: "Accessory Supplier" },
                  { key: "isJobWorker", label: "Job Worker (Knit/Dye/CMT)" },
                  { key: "isTransporter", label: "Transporter / Roadways" },
                ].map((flag) => {
                  const id = `party-flag-${flag.key}`;
                  return (
                    <label
                      key={flag.key}
                      htmlFor={id}
                      className="flex items-center gap-2 text-sm text-foreground cursor-pointer"
                    >
                      <Checkbox
                        id={id}
                        checked={Boolean(form[flag.key as keyof PartyFormState])}
                        onChange={(e) =>
                          setForm({ ...form, [flag.key]: e.target.checked })
                        }
                      />
                      {flag.label}
                    </label>
                  );
                })}
          </fieldset>

          {form.isJobWorker && processes.length > 0 && (
            <div className="pt-3 border-t border-border/70 flex flex-col gap-2">
              <div className="text-xs font-medium text-muted-foreground">
                Allowed Job-Work Processes (leave unchecked to allow all)
              </div>
              <div className="flex flex-wrap gap-x-5 gap-y-2">
                {processes.map((pr) => {
                  const selected = (form.processIds ?? []).includes(pr.id);
                  const id = `party-proc-${pr.id}`;
                  return (
                    <label
                      key={pr.id}
                      htmlFor={id}
                      className="flex items-center gap-1.5 text-xs text-foreground cursor-pointer"
                    >
                      <Checkbox
                        id={id}
                        checked={selected}
                        onChange={(e) => {
                          const curr = form.processIds ?? [];
                          const next = e.target.checked
                            ? [...curr, pr.id]
                            : curr.filter((x) => x !== pr.id);
                          setForm({ ...form, processIds: next });
                        }}
                      />
                      {pr.name}
                    </label>
                  );
                })}
              </div>
            </div>
          )}
        </FormSection>

        <FormSection title="Contact & Address">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <Field>
              <FieldLabel htmlFor="party-name">Party Name *</FieldLabel>
              <Input
                id="party-name"
                required
                value={form.name ?? ""}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="party-code">Short Code</FieldLabel>
              <Input
                id="party-code"
                value={form.code ?? ""}
                onChange={(e) => setForm({ ...form, code: e.target.value })}
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="party-contact">Contact Person</FieldLabel>
              <Input
                id="party-contact"
                value={form.contactPerson ?? ""}
                onChange={(e) => setForm({ ...form, contactPerson: e.target.value })}
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="party-phone">Phone</FieldLabel>
              <Input
                id="party-phone"
                value={form.phone ?? ""}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="party-email">Email</FieldLabel>
              <Input
                id="party-email"
                type="email"
                value={form.email ?? ""}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="party-city">City</FieldLabel>
              <Input
                id="party-city"
                value={form.city ?? ""}
                onChange={(e) => setForm({ ...form, city: e.target.value })}
              />
            </Field>
            <Field className="sm:col-span-2 lg:col-span-3">
              <FieldLabel htmlFor="party-address">Address</FieldLabel>
              <Input
                id="party-address"
                value={form.addressLine1 ?? ""}
                onChange={(e) => setForm({ ...form, addressLine1: e.target.value })}
              />
            </Field>
          </div>
        </FormSection>

        <FormSection title="Tax & Payment Terms">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <Field>
              <FieldLabel htmlFor="party-gstin">GSTIN</FieldLabel>
              <Input
                id="party-gstin"
                value={form.gstin ?? ""}
                onChange={(e) => setForm({ ...form, gstin: e.target.value })}
                className="font-mono"
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="party-pan">PAN</FieldLabel>
              <Input
                id="party-pan"
                value={form.pan ?? ""}
                onChange={(e) => setForm({ ...form, pan: e.target.value })}
                className="font-mono"
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="party-terms">Payment Terms</FieldLabel>
              <Input
                id="party-terms"
                value={form.paymentTerms ?? ""}
                onChange={(e) => setForm({ ...form, paymentTerms: e.target.value })}
                placeholder="e.g. 30 Days"
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="party-tds-pct">TDS %</FieldLabel>
              <div className="flex items-center gap-2.5 h-9">
                <label
                  htmlFor="party-tds-enabled"
                  className="flex items-center gap-1.5 text-xs font-medium text-foreground whitespace-nowrap cursor-pointer"
                >
                  <Checkbox
                    id="party-tds-enabled"
                    checked={Boolean(form.tdsApplicable)}
                    onChange={(e) =>
                      setForm({ ...form, tdsApplicable: e.target.checked })
                    }
                  />
                  Apply
                </label>
                <Input
                  id="party-tds-pct"
                  type="number"
                  step="0.01"
                  placeholder="2"
                  value={form.tdsPct ?? ""}
                  onChange={(e) => setForm({ ...form, tdsPct: e.target.value })}
                  className="w-24"
                />
              </div>
            </Field>
          </div>
        </FormSection>

        <FormActionBar
          cancelHref="/masters/parties"
          cancelLabel="Back to Parties"
          onReset={isDirty ? clearDraft : undefined}
        >
          <Button type="submit" disabled={saving}>
            <Save data-icon="inline-start" /> Save Party
          </Button>
        </FormActionBar>
      </form>
    </EntryPageShell>
  );
}

export default function NewPartyPage() {
  return (
    <Suspense fallback={<div className="p-6 text-xs text-muted-foreground">Loading party form...</div>}>
      <PartyEntryInner />
    </Suspense>
  );
}
