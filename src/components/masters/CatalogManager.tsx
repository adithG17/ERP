"use client";

import { useEffect, useState } from "react";
import { Plus, Check, X, BookOpen, ArrowLeft, Save } from "lucide-react";
import { SmartSelect } from "@/components/ui/SmartSelect";
import { useToast } from "@/components/ui/ToastProvider";
import { cn, sanitizeNumericInput } from "@/lib/utils";
import { PageHeader } from "@/components/ui/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field, FieldLabel } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { TableSkeleton } from "@/components/ui/skeleton";
import { Empty } from "@/components/ui/empty";
import { RecordsToolbar } from "@/components/erp/RecordsToolbar";
import { FormActionBar, FormSection } from "@/components/erp/EntryLayout";
import { useFormDraft } from "@/hooks/useFormDraft";

export interface FieldSpec {
  key: string;
  label: string;
  type: "text" | "number" | "boolean" | "select";
  required?: boolean;
  options?: { value: string | number; label: string }[];
  defaultValue?: unknown;
}

export interface CatalogDef {
  key: string;
  label: string;
  fields: FieldSpec[];
}

interface CatalogManagerProps {
  title: string;
  subtitle?: string;
  catalogs: CatalogDef[];
}

export function CatalogManager({ title, subtitle, catalogs }: CatalogManagerProps) {
  const [activeKey, setActiveKey] = useState(catalogs[0].key);
  const [mode, setMode] = useState<"records" | "entry">("records");
  const [items, setItems] = useState<Record<string, unknown>[]>([]);
  const [search, setSearch] = useState("");
  const [sortDir, setSortDir] = useState<"desc" | "asc">("desc");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const toast = useToast();

  const activeDef = catalogs.find((c) => c.key === activeKey) ?? catalogs[0];
  const draftKey = `catalog:${activeDef.key}`;
  const initialDraft: Record<string, unknown> = {};
  for (const f of activeDef.fields) {
    initialDraft[f.key] = f.defaultValue ?? (f.type === "boolean" ? false : "");
  }

  const { value: formState, setValue: setFormState, clearDraft, isDirty } =
    useFormDraft<Record<string, unknown>>(draftKey, initialDraft);

  async function load(key: string) {
    setLoading(true);
    const res = await fetch(`/api/v1/masters/catalog/${key}`);
    if (res.ok) {
      const data = await res.json();
      setItems(data.items);
    }
    setLoading(false);
  }

  useEffect(() => {
    let active = true;
    fetch(`/api/v1/masters/catalog/${activeDef.key}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (active && data) setItems(data.items);
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeKey]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const payload: Record<string, unknown> = {};
      for (const f of activeDef.fields) {
        const val = formState[f.key];
        if (f.type === "number") {
          payload[f.key] = val === "" || val === undefined ? 0 : Number(val);
        } else if (f.type === "select" && typeof val === "string" && /^\d+$/.test(val)) {
          payload[f.key] = Number(val);
        } else if (val !== "") {
          payload[f.key] = val;
        }
      }

      const res = await fetch(`/api/v1/masters/catalog/${activeDef.key}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error ?? "Failed to create item");
        return;
      }
      toast.success(`Added ${activeDef.label} entry.`);
      clearDraft();
      setMode("records");
      await load(activeDef.key);
    } finally {
      setSaving(false);
    }
  }

  async function toggleActive(item: Record<string, unknown>) {
    if (typeof item.isActive !== "boolean") return;
    const res = await fetch(`/api/v1/masters/catalog/${activeDef.key}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: item.id, isActive: !item.isActive }),
    });
    if (res.ok) {
      toast.success(`Updated status to ${!item.isActive ? "Active" : "Inactive"}`);
      await load(activeDef.key);
    } else {
      toast.error("Failed to update record status");
    }
  }

  const filtered = items
    .filter((item) => {
      if (!search.trim()) return true;
      return JSON.stringify(item).toLowerCase().includes(search.toLowerCase());
    })
    .sort((a, b) => {
      const diff = Number(a.id ?? 0) - Number(b.id ?? 0);
      return sortDir === "asc" ? diff : -diff;
    });

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title={mode === "entry" ? `Add ${activeDef.label}` : title}
        description={
          mode === "entry"
            ? `Create a new ${activeDef.label.toLowerCase()} master record. Unsaved entries persist if you switch back to view records.`
            : subtitle
        }
        leading={
          mode === "entry" ? (
            <Button
              variant="outline"
              size="icon-sm"
              aria-label="Back to records"
              onClick={() => setMode("records")}
            >
              <ArrowLeft />
            </Button>
          ) : undefined
        }
        actions={
          mode === "records" ? (
            <Button size="sm" onClick={() => setMode("entry")}>
              <Plus data-icon="inline-start" />
              {isDirty ? `Resume ${activeDef.label} Draft` : `Add ${activeDef.label}`}
            </Button>
          ) : (
            <Button variant="outline" size="sm" onClick={() => setMode("records")}>
              View {activeDef.label} Records ({items.length})
            </Button>
          )
        }
      />

      {/* Category Switcher */}
      <div
        role="tablist"
        aria-label="Master categories"
        className="flex flex-wrap gap-1.5 border-b border-border pb-4"
      >
        {catalogs.map((c) => {
          const active = c.key === activeKey;
          return (
            <button
              key={c.key}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => {
                setActiveKey(c.key);
                setSearch("");
                setLoading(true);
              }}
              className={cn(
                "rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer",
                active
                  ? "border-primary bg-accent text-accent-foreground font-semibold"
                  : "border-border bg-card text-muted-foreground hover:text-foreground hover:bg-muted/60"
              )}
            >
              {c.label}
            </button>
          );
        })}
      </div>

      {mode === "entry" ? (
        <form onSubmit={handleCreate} className="flex flex-col gap-6 max-w-4xl">
          <FormSection
            first
            title={`${activeDef.label} Details`}
            description="Complete the required fields and save to add to Master Data."
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {activeDef.fields.map((f) => {
                const fieldId = `cat-${activeDef.key}-${f.key}`;
                return (
                  <div key={f.key}>
                    {f.type === "boolean" ? (
                      <label
                        htmlFor={fieldId}
                        className="flex h-9 items-center gap-2 text-sm text-foreground cursor-pointer sm:mt-5"
                      >
                        <Checkbox
                          id={fieldId}
                          checked={Boolean(formState[f.key])}
                          onChange={(e) =>
                            setFormState({ ...formState, [f.key]: e.target.checked })
                          }
                        />
                        {f.label}
                      </label>
                    ) : f.type === "select" ? (
                      <Field>
                        <FieldLabel htmlFor={fieldId}>
                          {f.label}
                          {f.required ? " *" : ""}
                        </FieldLabel>
                        <SmartSelect
                          id={fieldId}
                          value={String(formState[f.key] ?? "")}
                          allowEmpty={!f.required}
                          emptyOptionLabel="None"
                          placeholder="Select..."
                          options={(f.options ?? []).map((o) => ({
                            value: o.value,
                            label: o.label,
                          }))}
                          onChange={(val) =>
                            setFormState({ ...formState, [f.key]: String(val) })
                          }
                        />
                      </Field>
                    ) : (
                      <Field>
                        <FieldLabel htmlFor={fieldId}>
                          {f.label}
                          {f.required ? " *" : ""}
                        </FieldLabel>
                        <Input
                          id={fieldId}
                          type={f.type}
                          step="any"
                          required={f.required}
                          value={String(formState[f.key] ?? "")}
                          onChange={(e) =>
                            setFormState({
                              ...formState,
                              [f.key]:
                                f.type === "number"
                                  ? sanitizeNumericInput(e.target.value, true)
                                  : e.target.value,
                            })
                          }
                        />
                      </Field>
                    )}
                  </div>
                );
              })}
            </div>
          </FormSection>

          <FormActionBar onReset={isDirty ? clearDraft : undefined}>
            <Button variant="outline" size="sm" onClick={() => setMode("records")}>
              Back to Records
            </Button>
            <Button type="submit" size="sm" disabled={saving}>
              <Save data-icon="inline-start" /> Save {activeDef.label}
            </Button>
          </FormActionBar>
        </form>
      ) : (
        <>
          <RecordsToolbar
            search={search}
            onSearchChange={setSearch}
            searchPlaceholder={`Search ${activeDef.label.toLowerCase()}...`}
            count={filtered.length}
            sortDir={sortDir}
            onToggleSort={() => setSortDir((d) => (d === "asc" ? "desc" : "asc"))}
          />

          <TableContainer>
            {loading ? (
              <TableSkeleton rows={5} cols={Math.min(activeDef.fields.length + 2, 6)} />
            ) : filtered.length === 0 ? (
              <Empty
                icon={<BookOpen />}
                title={`No ${activeDef.label.toLowerCase()} found`}
                description={
                  search
                    ? "Try clearing the search filter."
                    : "Click Add above to create the first entry."
                }
                action={
                  <Button size="sm" onClick={() => setMode("entry")}>
                    <Plus data-icon="inline-start" /> Add {activeDef.label}
                  </Button>
                }
              />
            ) : (
              <Table>
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead className="w-16">ID</TableHead>
                    {activeDef.fields.map((f) => (
                      <TableHead
                        key={f.key}
                        className={f.type === "number" ? "text-right" : undefined}
                      >
                        {f.label}
                      </TableHead>
                    ))}
                    <TableHead className="w-28">Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filtered.map((item) => (
                    <TableRow key={String(item.id)}>
                      <TableCell className="text-xs text-muted-foreground font-mono tabular-nums">
                        #{String(item.id)}
                      </TableCell>
                      {activeDef.fields.map((f) => (
                        <TableCell
                          key={f.key}
                          className={cn(
                            f.type === "number" && "text-right tabular-nums"
                          )}
                        >
                          {typeof item[f.key] === "boolean"
                            ? item[f.key]
                              ? "Yes"
                              : "No"
                            : String(item[f.key] ?? "—")}
                        </TableCell>
                      ))}
                      <TableCell>
                        {typeof item.isActive === "boolean" ? (
                          <button
                            type="button"
                            onClick={() => toggleActive(item)}
                            className={cn(
                              "inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-medium cursor-pointer transition-colors",
                              item.isActive
                                ? "border-success-border bg-success-subtle text-success-subtle-foreground hover:opacity-85"
                                : "border-border bg-muted text-muted-foreground hover:text-foreground"
                            )}
                          >
                            {item.isActive ? (
                              <>
                                <Check className="size-3" /> Active
                              </>
                            ) : (
                              <>
                                <X className="size-3" /> Inactive
                              </>
                            )}
                          </button>
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </TableContainer>
        </>
      )}
    </div>
  );
}
