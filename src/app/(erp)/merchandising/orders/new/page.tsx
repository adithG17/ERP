"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Save, Loader2, AlertTriangle } from "lucide-react";
import { MasterSuggestionInput } from "@/components/MasterSuggestionInput";
import { SmartSelect } from "@/components/ui/SmartSelect";
import { useToast } from "@/components/ui/ToastProvider";
import { sanitizeNumericInput } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field, FieldLabel } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Skeleton } from "@/components/ui/skeleton";
import {
  EntryPageShell,
  FormActionBar,
  FormSection,
} from "@/components/erp/EntryLayout";
import { useFormDraft } from "@/hooks/useFormDraft";

interface BootstrapData {
  parties: { id: number; name: string; isBuyer: boolean }[];
  merchandisers: { id: number; name: string }[];
  styles: { id: number; name: string; code: string | null }[];
  currencies: { id: number; code: string; symbol: string; exchangeRate: string }[];
}

const INITIAL_ORDER_FORM = {
  orderNo: "",
  buyerRefNo: "",
  styleNo: "",
  orderDate: new Date().toISOString().slice(0, 10),
  deliveryDate: "",
  buyerId: 0,
  merchandiserId: 0,
  styleId: 0,
  styleDescription: "",
  orderType: "CONFIRMED",
  classification: "EXPORT",
  deliveryTerms: "FOB",
  prodExcessPct: "",
  cuffCollarExcessPct: "0",
  cmtLossPct: "0",
  saleRate: "",
  currencyId: 0,
  conversionRate: "1",
  remarks: "",
};

export default function NewOrderPage() {
  const router = useRouter();
  const toast = useToast();
  const [lookups, setLookups] = useState<BootstrapData | null>(null);
  const [saving, setSaving] = useState(false);

  const { value: form, setValue: setForm, clearDraft, isDirty } = useFormDraft(
    "/merchandising/orders/new",
    INITIAL_ORDER_FORM
  );

  useEffect(() => {
    try {
      const migrationKey = "erp_draft_clean:/merchandising/orders/new:v2";
      if (!window.sessionStorage.getItem(migrationKey)) {
        const rawDraft = window.sessionStorage.getItem("erp_draft:/merchandising/orders/new");
        if (rawDraft) {
          const parsed = JSON.parse(rawDraft) as Partial<typeof INITIAL_ORDER_FORM>;
          const hasUserInputs = Boolean(
            parsed.orderNo ||
              parsed.buyerRefNo ||
              parsed.styleNo ||
              parsed.deliveryDate ||
              parsed.styleDescription ||
              parsed.saleRate ||
              parsed.prodExcessPct ||
              parsed.remarks ||
              parsed.merchandiserId
          );
          if (!hasUserInputs) {
            clearDraft();
          }
        }
        window.sessionStorage.setItem(migrationKey, "1");
      }
    } catch {
      // ignore storage access errors
    }
  }, [clearDraft]);

  useEffect(() => {
    fetch("/api/v1/masters/bootstrap")
      .then((r) => r.json())
      .then((d: BootstrapData) => {
        setLookups(d);
      });
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.buyerId) {
      toast.error("Please select a Buyer.");
      return;
    }
    setSaving(true);
    try {
      const res = await fetch("/api/v1/merchandising/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          saleRate: form.saleRate || "0",
          prodExcessPct: form.prodExcessPct || "0",
          merchandiserId: form.merchandiserId || null,
          styleId: form.styleId || null,
          styleDescription: form.styleDescription.trim() || null,
          currencyId: form.currencyId || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Failed to create order");
      clearDraft();
      toast.success(`Order ${data.order.orderNo} created.`);
      router.push(`/merchandising/orders/${data.order.id}`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Error creating order");
      setSaving(false);
    }
  }

  if (!lookups) {
    return (
      <EntryPageShell
        title="New Buyer Order"
        recordsHref="/merchandising/orders"
        recordsLabel="Buyer Orders"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {Array.from({ length: 12 }).map((_, i) => (
            <div key={i} className="flex flex-col gap-1.5">
              <Skeleton className="h-3 w-24" />
              <Skeleton className="h-9 w-full" />
            </div>
          ))}
        </div>
      </EntryPageShell>
    );
  }

  const buyers = lookups.parties.filter((p) => p.isBuyer);

  return (
    <EntryPageShell
      title="New Buyer Order"
      recordsHref="/merchandising/orders"
      recordsLabel="Buyer Orders"
      isDirty={isDirty}
      onDiscardDraft={clearDraft}
    >
      {buyers.length === 0 && (
        <Alert variant="warning">
          <AlertTriangle />
          <AlertDescription>
            No buyers found yet.{" "}
            <Link href="/masters/parties/new" className="font-semibold underline">
              Add a Buyer in Master Data
            </Link>{" "}
            first.
          </AlertDescription>
        </Alert>
      )}

      <form onSubmit={handleSubmit} className="flex flex-col gap-6">
        <FormSection
          first
          title="Order Identity"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <Field>
              <FieldLabel htmlFor="order-no">Order No (auto if blank)</FieldLabel>
              <Input
                id="order-no"
                value={form.orderNo}
                onChange={(e) => setForm({ ...form, orderNo: e.target.value })}
                placeholder="Auto (e.g. ORD/26-27/0001)"
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="order-buyer">Buyer *</FieldLabel>
              <SmartSelect
                id="order-buyer"
                value={form.buyerId}
                allowEmpty={false}
                options={buyers.map((b) => ({ value: b.id, label: b.name }))}
                onChange={(val) => setForm({ ...form, buyerId: Number(val) })}
                placeholder="Select Buyer..."
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="order-style">Style No *</FieldLabel>
              <Input
                id="order-style"
                required
                value={form.styleNo}
                onChange={(e) => setForm({ ...form, styleNo: e.target.value })}
                placeholder="e.g. SS26-TSHIRT-01"
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="order-style-desc">Style Description</FieldLabel>
              <MasterSuggestionInput
                id="order-style-desc"
                value={form.styleDescription}
                options={lookups.styles}
                placeholder="Type style description..."
                onChange={(nextValue, matchedId) =>
                  setForm({
                    ...form,
                    styleDescription: nextValue,
                    styleId: matchedId,
                  })
                }
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="order-merchandiser">Merchandiser</FieldLabel>
              <SmartSelect
                id="order-merchandiser"
                value={form.merchandiserId}
                emptyOptionLabel="None"
                placeholder="Select Merchandiser..."
                options={lookups.merchandisers.map((m) => ({ value: m.id, label: m.name }))}
                onChange={(val) => setForm({ ...form, merchandiserId: Number(val) || 0 })}
                quickAdd={{
                  catalogType: "merchandisers",
                  placeholderLabel: "merchandiser",
                  onCreated: (c) => {
                    setLookups((prev) =>
                      prev && !prev.merchandisers.some((x) => x.id === c.id)
                        ? { ...prev, merchandisers: [...prev.merchandisers, c] }
                        : prev
                    );
                    setForm((prev) => ({ ...prev, merchandiserId: c.id }));
                  },
                }}
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="order-ref">Buyer PO Ref</FieldLabel>
              <Input
                id="order-ref"
                value={form.buyerRefNo}
                onChange={(e) => setForm({ ...form, buyerRefNo: e.target.value })}
              />
            </Field>
          </div>
        </FormSection>

        <FormSection
          title="Schedule & Commercial Terms"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <Field>
              <FieldLabel htmlFor="order-date">Order Date *</FieldLabel>
              <Input
                id="order-date"
                type="date"
                required
                value={form.orderDate}
                onChange={(e) => setForm({ ...form, orderDate: e.target.value })}
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="order-delivery-date">Delivery Date *</FieldLabel>
              <Input
                id="order-delivery-date"
                type="date"
                required
                value={form.deliveryDate}
                onChange={(e) => setForm({ ...form, deliveryDate: e.target.value })}
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="order-classification">Classification</FieldLabel>
              <SmartSelect
                id="order-classification"
                value={form.classification}
                allowEmpty={false}
                options={[
                  { value: "EXPORT", label: "Export" },
                  { value: "DOMESTIC", label: "Domestic" },
                ]}
                onChange={(val) => setForm({ ...form, classification: String(val) })}
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="order-currency">Currency</FieldLabel>
              <SmartSelect
                id="order-currency"
                value={form.currencyId}
                placeholder="Select Currency..."
                options={lookups.currencies.map((c) => ({
                  value: c.id,
                  label: `${c.code} (${c.symbol})`,
                }))}
                onChange={(val) => {
                  const cId = Number(val);
                  const cur = lookups.currencies.find((c) => c.id === cId);
                  setForm({
                    ...form,
                    currencyId: cId,
                    conversionRate: cur?.exchangeRate ?? "1",
                  });
                }}
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="order-rate">Sale Rate / Pc</FieldLabel>
              <Input
                id="order-rate"
                type="number"
                step="0.01"
                placeholder="e.g. 4.50"
                value={form.saleRate}
                onChange={(e) =>
                  setForm({ ...form, saleRate: sanitizeNumericInput(e.target.value, true) })
                }
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="order-excess">Prod Excess %</FieldLabel>
              <Input
                id="order-excess"
                type="number"
                step="0.01"
                placeholder="e.g. 5"
                value={form.prodExcessPct}
                onChange={(e) =>
                  setForm({
                    ...form,
                    prodExcessPct: sanitizeNumericInput(e.target.value, true),
                  })
                }
              />
            </Field>
          </div>
        </FormSection>

        <FormActionBar
          cancelHref="/merchandising/orders"
          cancelLabel="Back to Orders"
          onReset={isDirty ? clearDraft : undefined}
        >
          <Button type="submit" disabled={saving}>
            {saving ? (
              <Loader2 className="animate-spin" data-icon="inline-start" />
            ) : (
              <Save data-icon="inline-start" />
            )}
            Create &amp; Open Order Matrix
          </Button>
        </FormActionBar>
      </form>
    </EntryPageShell>
  );
}
