"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Save, Loader2 } from "lucide-react";
import { MasterSuggestionInput } from "@/components/MasterSuggestionInput";
import { SmartSelect } from "@/components/ui/SmartSelect";
import { useToast } from "@/components/ui/ToastProvider";
import { sanitizeNumericInput } from "@/lib/utils";

interface BootstrapData {
  parties: { id: number; name: string; isBuyer: boolean }[];
  merchandisers: { id: number; name: string }[];
  styles: { id: number; name: string; code: string | null }[];
  currencies: { id: number; code: string; symbol: string; exchangeRate: string }[];
}

export default function NewOrderPage() {
  const router = useRouter();
  const toast = useToast();
  const [lookups, setLookups] = useState<BootstrapData | null>(null);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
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
  });

  useEffect(() => {
    fetch("/api/v1/masters/bootstrap")
      .then((r) => r.json())
      .then((d: BootstrapData) => {
        setLookups(d);
        const buyers = d.parties.filter((p) => p.isBuyer);
        const usd = d.currencies.find((c) => c.code === "USD") ?? d.currencies[0];
        setForm((prev) => ({
          ...prev,
          buyerId: buyers[0]?.id ?? 0,
          currencyId: usd?.id ?? 0,
          conversionRate: usd?.exchangeRate ?? "1",
        }));
      });
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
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
      toast.success(`Order ${data.order.orderNo} created!`);
      router.push(`/merchandising/orders/${data.order.id}`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Error creating order");
      setSaving(false);
    }
  }

  if (!lookups) {
    return <div className="p-8 text-sm text-slate-500">Loading master catalogs...</div>;
  }

  const buyers = lookups.parties.filter((p) => p.isBuyer);

  return (
    <div className="space-y-5 max-w-4xl">
      <div className="flex items-center gap-3">
        <Link
          href="/merchandising/orders"
          className="rounded-lg border border-slate-200 bg-white p-2 text-slate-600 hover:bg-slate-50"
        >
          <ArrowLeft className="h-4 w-4" />
        </Link>
        <div>
          <h1 className="text-xl font-bold text-slate-900">New Buyer Order</h1>
          <p className="text-sm text-slate-500">
            Leave Order No blank to auto-generate using the active Financial Year prefix.
          </p>
        </div>
      </div>

      {buyers.length === 0 && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-2.5 text-sm text-amber-800">
          No Buyers found yet.{" "}
          <Link href="/masters/parties" className="font-semibold underline">
            Add a Buyer in Master Data
          </Link>{" "}
          first.
        </div>
      )}

      <form onSubmit={handleSubmit} className="rounded-xl border border-slate-200 bg-white p-5 space-y-5">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">
              Order No (auto if blank)
            </label>
            <input
              value={form.orderNo}
              onChange={(e) => setForm({ ...form, orderNo: e.target.value })}
              placeholder="Auto (e.g. ORD/26-27/0001)"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Buyer *</label>
            <SmartSelect
              value={form.buyerId}
              allowEmpty={false}
              options={buyers.map((b) => ({ value: b.id, label: b.name }))}
              onChange={(val) => setForm({ ...form, buyerId: Number(val) })}
              placeholder="Select Buyer..."
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Style No *</label>
            <input
              required
              value={form.styleNo}
              onChange={(e) => setForm({ ...form, styleNo: e.target.value })}
              placeholder="e.g. SS26-TSHIRT-01"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Style Description</label>
            <MasterSuggestionInput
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
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Merchandiser</label>
            <SmartSelect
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
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Buyer PO Ref</label>
            <input
              value={form.buyerRefNo}
              onChange={(e) => setForm({ ...form, buyerRefNo: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Order Date *</label>
            <input
              type="date"
              required
              value={form.orderDate}
              onChange={(e) => setForm({ ...form, orderDate: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Delivery Date *</label>
            <input
              type="date"
              required
              value={form.deliveryDate}
              onChange={(e) => setForm({ ...form, deliveryDate: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Classification</label>
            <SmartSelect
              value={form.classification}
              allowEmpty={false}
              options={[
                { value: "EXPORT", label: "Export" },
                { value: "DOMESTIC", label: "Domestic" },
              ]}
              onChange={(val) => setForm({ ...form, classification: String(val) })}
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Currency</label>
            <SmartSelect
              value={form.currencyId}
              allowEmpty={false}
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
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Sale Rate / Pc</label>
            <input
              type="number"
              step="0.01"
              placeholder="e.g. 4.50"
              value={form.saleRate}
              onChange={(e) =>
                setForm({ ...form, saleRate: sanitizeNumericInput(e.target.value, true) })
              }
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Prod Excess %</label>
            <input
              type="number"
              step="0.01"
              placeholder="e.g. 5"
              value={form.prodExcessPct}
              onChange={(e) =>
                setForm({ ...form, prodExcessPct: sanitizeNumericInput(e.target.value, true) })
              }
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <Link
            href="/merchandising/orders"
            className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700"
          >
            Cancel
          </Link>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 cursor-pointer"
          >
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            Create &amp; Open Order Matrix
          </button>
        </div>
      </form>
    </div>
  );
}
