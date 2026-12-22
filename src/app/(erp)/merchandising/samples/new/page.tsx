"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Plus, Save, Trash2 } from "lucide-react";
import { sanitizeNumericInput } from "@/lib/utils";
import { SmartSelect } from "@/components/ui/SmartSelect";
import { useToast } from "@/components/ui/ToastProvider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field, FieldLabel } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import {
  EntryPageShell,
  FormActionBar,
  FormSection,
  LineItemsTableWrapper,
} from "@/components/erp/EntryLayout";
import { useFormDraft } from "@/hooks/useFormDraft";

interface LookupOption {
  id: number;
  name: string;
}

interface SampleFabReq {
  fabricId: number | null;
  content: string;
  knitDiaId: number | null;
  finishDiaId: number | null;
  colorId: number | null;
  reqKgs: string;
  knitGsm: number | null;
  finishGsm: number | null;
  isDyed: boolean;
}

interface SampleFormState {
  id?: number;
  sampleNo?: string;
  sampleDate: string;
  targetDate: string | null;
  buyerId: number;
  styleId: number | null;
  styleNo: string;
  status: string;
  remarks: string;
  version?: number;
  fabricRequirements: SampleFabReq[];
}

const INITIAL_SAMPLE: SampleFormState = {
  sampleDate: new Date().toISOString().slice(0, 10),
  targetDate: "",
  buyerId: 0,
  styleId: null,
  styleNo: "",
  status: "OPEN",
  remarks: "",
  fabricRequirements: [
    {
      fabricId: null,
      content: "",
      knitDiaId: null,
      finishDiaId: null,
      colorId: null,
      reqKgs: "",
      knitGsm: null,
      finishGsm: null,
      isDyed: true,
    },
  ],
};

function SampleEntryInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const editId = searchParams.get("id");
  const toast = useToast();

  const [buyers, setBuyers] = useState<LookupOption[]>([]);
  const [styles, setStyles] = useState<LookupOption[]>([]);
  const [fabrics, setFabrics] = useState<LookupOption[]>([]);
  const [colors, setColors] = useState<LookupOption[]>([]);
  const [dias, setDias] = useState<LookupOption[]>([]);
  const [saving, setSaving] = useState(false);

  const draftKey = editId ? `/merchandising/samples/new?id=${editId}` : "/merchandising/samples/new";
  const { value: form, setValue: setForm, clearDraft, isDirty } = useFormDraft<SampleFormState>(
    draftKey,
    INITIAL_SAMPLE
  );

  useEffect(() => {
    Promise.all([
      fetch("/api/v1/masters/bootstrap").then((r) => (r.ok ? r.json() : null)),
      editId
        ? fetch("/api/v1/merchandising/samples").then((r) => (r.ok ? r.json() : null))
        : Promise.resolve(null),
    ]).then(([b, sData]) => {
      if (b) {
        const buyerList = b.parties.filter((p: { isBuyer: boolean }) => p.isBuyer);
        setBuyers(buyerList);
        setStyles(b.styles);
        setFabrics(b.fabrics);
        setColors(b.colors);
        setDias(b.diameters);
        if (!editId) {
          setForm((prev) =>
            prev.buyerId ? prev : { ...prev, buyerId: buyerList[0]?.id ?? 0 }
          );
        }
      }
      if (editId && sData?.samples) {
        const found = sData.samples.find((s: { id: number }) => String(s.id) === editId);
        if (found) {
          setForm((prev) => (prev.id === found.id ? prev : found));
        }
      }
    });
  }, [editId, setForm]);

  async function saveSample(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const isUpdate = Boolean(form.id);
      const res = await fetch("/api/v1/merchandising/samples", {
        method: isUpdate ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error ?? "Failed to save sample order");
        return;
      }
      clearDraft();
      toast.success(`${isUpdate ? "Updated" : "Created"} ${data.sample.sampleNo}`);
      router.push("/merchandising/samples");
    } finally {
      setSaving(false);
    }
  }

  return (
    <EntryPageShell
      title={form.id ? `Edit ${form.sampleNo}` : "New Sample Order"}
      description="Enter sample details and required development fabrics."
      recordsHref="/merchandising/samples"
      recordsLabel="Sample Orders"
      isDirty={isDirty}
      onDiscardDraft={clearDraft}
    >
      <form onSubmit={saveSample} className="flex flex-col gap-6">
        <FormSection first title="Sample Header">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            <Field>
              <FieldLabel htmlFor="sample-buyer">Buyer *</FieldLabel>
              <SmartSelect
                id="sample-buyer"
                value={form.buyerId ?? ""}
                allowEmpty={false}
                options={buyers.map((b) => ({ value: b.id, label: b.name }))}
                onChange={(val) => setForm({ ...form, buyerId: Number(val) })}
                placeholder="Select Buyer..."
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="sample-style">Style</FieldLabel>
              <SmartSelect
                id="sample-style"
                value={form.styleId ?? ""}
                emptyOptionLabel="None"
                placeholder="Optional..."
                options={styles.map((s) => ({ value: s.id, label: s.name }))}
                onChange={(val) =>
                  setForm({ ...form, styleId: val ? Number(val) : null })
                }
                quickAdd={{
                  catalogType: "styles",
                  placeholderLabel: "style",
                  onCreated: (c) => {
                    setStyles((prev) =>
                      prev.some((x) => x.id === c.id) ? prev : [...prev, c]
                    );
                    setForm((prev) => ({ ...prev, styleId: c.id }));
                  },
                }}
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="sample-style-no">Style Ref No</FieldLabel>
              <Input
                id="sample-style-no"
                value={form.styleNo ?? ""}
                onChange={(e) => setForm({ ...form, styleNo: e.target.value })}
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="sample-date">Sample Date *</FieldLabel>
              <Input
                id="sample-date"
                type="date"
                required
                value={form.sampleDate ?? ""}
                onChange={(e) => setForm({ ...form, sampleDate: e.target.value })}
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="sample-status">Status</FieldLabel>
              <SmartSelect
                id="sample-status"
                value={form.status ?? "OPEN"}
                allowEmpty={false}
                options={["OPEN", "IN_PROGRESS", "APPROVED", "CANCELLED"].map((s) => ({
                  value: s,
                  label: s,
                }))}
                onChange={(val) => setForm({ ...form, status: String(val) })}
              />
            </Field>
          </div>
        </FormSection>

        <FormSection
          title="Fabric Requirements"
          action={
            <Button
              variant="outline"
              size="xs"
              onClick={() =>
                setForm({
                  ...form,
                  fabricRequirements: [
                    ...(form.fabricRequirements ?? []),
                    {
                      fabricId: null,
                      content: "",
                      knitDiaId: null,
                      finishDiaId: null,
                      colorId: null,
                      reqKgs: "0",
                      knitGsm: 160,
                      finishGsm: 180,
                      isDyed: false,
                    },
                  ],
                })
              }
            >
              <Plus data-icon="inline-start" /> Add Fabric Row
            </Button>
          }
        >
          <LineItemsTableWrapper>
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-border bg-muted/40 text-left text-muted-foreground">
                  <th className="py-2 px-2">Fabric</th>
                  <th className="py-2 px-2">Color</th>
                  <th className="py-2 px-2">Knit Dia</th>
                  <th className="py-2 px-2">Fin Dia</th>
                  <th className="py-2 px-2 text-right">F.GSM</th>
                  <th className="py-2 px-2 text-right">Req Kgs</th>
                  <th className="py-2 px-2 text-center">Dyed</th>
                  <th className="py-2 px-2 w-10" />
                </tr>
              </thead>
              <tbody className="divide-y divide-border/70">
                {(form.fabricRequirements ?? []).map((row, idx) => (
                  <tr key={idx}>
                    <td className="py-1.5 px-2 min-w-[160px]">
                      <SmartSelect
                        compact
                        value={row.fabricId ?? ""}
                        emptyOptionLabel="None"
                        placeholder="Fabric..."
                        options={fabrics.map((f) => ({ value: f.id, label: f.name }))}
                        onChange={(val) => {
                          const next = [...form.fabricRequirements];
                          next[idx] = { ...row, fabricId: val ? Number(val) : null };
                          setForm({ ...form, fabricRequirements: next });
                        }}
                        quickAdd={{
                          catalogType: "fabrics",
                          placeholderLabel: "fabric",
                          onCreated: (c) => {
                            setFabrics((prev) =>
                              prev.some((x) => x.id === c.id) ? prev : [...prev, c]
                            );
                            setForm((prev) => {
                              const next = [...prev.fabricRequirements];
                              if (next[idx]) next[idx] = { ...next[idx], fabricId: c.id };
                              return { ...prev, fabricRequirements: next };
                            });
                          },
                        }}
                      />
                    </td>
                    <td className="py-1.5 px-2 min-w-[130px]">
                      <SmartSelect
                        compact
                        value={row.colorId ?? ""}
                        emptyOptionLabel="Grey/Raw"
                        placeholder="Grey/Raw"
                        options={colors.map((c) => ({ value: c.id, label: c.name }))}
                        onChange={(val) => {
                          const next = [...form.fabricRequirements];
                          next[idx] = { ...row, colorId: val ? Number(val) : null };
                          setForm({ ...form, fabricRequirements: next });
                        }}
                        quickAdd={{
                          catalogType: "colors",
                          placeholderLabel: "color",
                          onCreated: (c) => {
                            setColors((prev) =>
                              prev.some((x) => x.id === c.id) ? prev : [...prev, c]
                            );
                            setForm((prev) => {
                              const next = [...prev.fabricRequirements];
                              if (next[idx]) next[idx] = { ...next[idx], colorId: c.id };
                              return { ...prev, fabricRequirements: next };
                            });
                          },
                        }}
                      />
                    </td>
                    <td className="py-1.5 px-2 min-w-[100px]">
                      <SmartSelect
                        compact
                        value={row.knitDiaId ?? ""}
                        emptyOptionLabel="—"
                        placeholder="—"
                        options={dias.map((d) => ({ value: d.id, label: d.name }))}
                        onChange={(val) => {
                          const next = [...form.fabricRequirements];
                          next[idx] = { ...row, knitDiaId: val ? Number(val) : null };
                          setForm({ ...form, fabricRequirements: next });
                        }}
                        quickAdd={{
                          catalogType: "diameters",
                          placeholderLabel: "dia",
                          onCreated: (c) => {
                            setDias((prev) =>
                              prev.some((x) => x.id === c.id) ? prev : [...prev, c]
                            );
                            setForm((prev) => {
                              const next = [...prev.fabricRequirements];
                              if (next[idx]) next[idx] = { ...next[idx], knitDiaId: c.id };
                              return { ...prev, fabricRequirements: next };
                            });
                          },
                        }}
                      />
                    </td>
                    <td className="py-1.5 px-2 min-w-[100px]">
                      <SmartSelect
                        compact
                        value={row.finishDiaId ?? ""}
                        emptyOptionLabel="—"
                        placeholder="—"
                        options={dias.map((d) => ({ value: d.id, label: d.name }))}
                        onChange={(val) => {
                          const next = [...form.fabricRequirements];
                          next[idx] = { ...row, finishDiaId: val ? Number(val) : null };
                          setForm({ ...form, fabricRequirements: next });
                        }}
                        quickAdd={{
                          catalogType: "diameters",
                          placeholderLabel: "dia",
                          onCreated: (c) => {
                            setDias((prev) =>
                              prev.some((x) => x.id === c.id) ? prev : [...prev, c]
                            );
                            setForm((prev) => {
                              const next = [...prev.fabricRequirements];
                              if (next[idx]) next[idx] = { ...next[idx], finishDiaId: c.id };
                              return { ...prev, fabricRequirements: next };
                            });
                          },
                        }}
                      />
                    </td>
                    <td className="py-1.5 px-2">
                      <Input
                        type="number"
                        aria-label="Finish GSM"
                        value={row.finishGsm ?? ""}
                        onChange={(e) => {
                          const clean = sanitizeNumericInput(e.target.value, false);
                          const next = [...form.fabricRequirements];
                          next[idx] = {
                            ...row,
                            finishGsm: clean === "" ? null : Number(clean),
                          };
                          setForm({ ...form, fabricRequirements: next });
                        }}
                        className="h-8 w-20 text-xs text-right ml-auto"
                      />
                    </td>
                    <td className="py-1.5 px-2">
                      <Input
                        type="number"
                        step="0.001"
                        aria-label="Required Kgs"
                        value={row.reqKgs === "0" ? "" : row.reqKgs}
                        onChange={(e) => {
                          const next = [...form.fabricRequirements];
                          next[idx] = {
                            ...row,
                            reqKgs: sanitizeNumericInput(e.target.value, true),
                          };
                          setForm({ ...form, fabricRequirements: next });
                        }}
                        className="h-8 w-24 text-xs text-right ml-auto"
                      />
                    </td>
                    <td className="py-1.5 px-2 text-center">
                      <div className="inline-flex justify-center">
                        <Checkbox
                          aria-label="Is dyed"
                          checked={row.isDyed}
                          onChange={(e) => {
                            const next = [...form.fabricRequirements];
                            next[idx] = { ...row, isDyed: e.target.checked };
                            setForm({ ...form, fabricRequirements: next });
                          }}
                        />
                      </div>
                    </td>
                    <td className="py-1.5 px-2 text-center">
                      <Button
                        variant="ghost"
                        size="icon-xs"
                        aria-label="Remove fabric row"
                        onClick={() =>
                          setForm({
                            ...form,
                            fabricRequirements: form.fabricRequirements.filter(
                              (_, i) => i !== idx
                            ),
                          })
                        }
                        className="text-muted-foreground hover:text-destructive"
                      >
                        <Trash2 />
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </LineItemsTableWrapper>
        </FormSection>

        <FormActionBar
          cancelHref="/merchandising/samples"
          cancelLabel="Back to Samples"
          onReset={isDirty ? clearDraft : undefined}
        >
          <Button type="submit" disabled={saving}>
            <Save data-icon="inline-start" /> Save Sample
          </Button>
        </FormActionBar>
      </form>
    </EntryPageShell>
  );
}

export default function NewSamplePage() {
  return (
    <Suspense fallback={<div className="p-6 text-xs text-muted-foreground">Loading sample form...</div>}>
      <SampleEntryInner />
    </Suspense>
  );
}
