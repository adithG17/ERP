"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Save, Loader2 } from "lucide-react";

interface BootstrapData {
  parties: { id: number; name: string; isBuyer: boolean }[];
  merchandisers: { id: number; name: string }[];
  styles: { id: number; name: string; code: string | null }[];
  currencies: { id: number; code: string; symbol: string; exchangeRate: string }[];
  sizes: { id: number; name: string }[];
  garmentTypes: { id: number; name: string }[];
  countries: { id: number; name: string }[];
}

export default function NewOrderPage() {
  const router = useRouter();
  const [lookups, setLookups] = useState<BootstrapData | null>(null);
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const [form, setForm] = useState({
    orderNo: "",
    buyerRefNo: "",
    styleNo: "",
    orderDate: new Date().toISOString().slice(0, 10),
    deliveryDate: "",
    buyerId: 0,
    merchandiserId: 0,
    styleId: 0,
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
    garmentTypeIds: [] as number[],
    sizeIds: [] as number[],
    countryIds: [] as number[],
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

  function toggleId(field: "garmentTypeIds" | "sizeIds" | "countryIds", id: number) {
    setForm((prev) => {
      const list = prev[field];
      return {
        ...prev,
        [field]: list.includes(id) ? list.filter((x) => x !== id) : [...list, id],
      };
    });
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErr(null);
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
          currencyId: form.currencyId || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Failed to create order");
      router.push(`/merchandising/orders/${data.order.id}`);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Error");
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

      {err && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-2 text-sm text-red-700">
          {err}
        </div>
      )}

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
            <select
              required
              value={form.buyerId}
              onChange={(e) => setForm({ ...form, buyerId: Number(e.target.value) })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            >
              <option value={0}>Select Buyer...</option>
              {buyers.map((b) => (
                <option key={b.id} value={b.id}>{b.name}</option>
              ))}
            </select>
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
            <select
              value={form.styleId}
              onChange={(e) => setForm({ ...form, styleId: Number(e.target.value) })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            >
              <option value={0}>Select Style...</option>
              {lookups.styles.map((s) => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Merchandiser</label>
            <select
              value={form.merchandiserId}
              onChange={(e) => setForm({ ...form, merchandiserId: Number(e.target.value) })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            >
              <option value={0}>Select Merchandiser...</option>
              {lookups.merchandisers.map((m) => (
                <option key={m.id} value={m.id}>{m.name}</option>
              ))}
            </select>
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
            <select
              value={form.classification}
              onChange={(e) => setForm({ ...form, classification: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            >
              <option value="EXPORT">Export</option>
              <option value="DOMESTIC">Domestic</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Currency</label>
            <select
              value={form.currencyId}
              onChange={(e) => {
                const cId = Number(e.target.value);
                const cur = lookups.currencies.find((c) => c.id === cId);
                setForm({
                  ...form,
                  currencyId: cId,
                  conversionRate: cur?.exchangeRate ?? "1",
                });
              }}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            >
              {lookups.currencies.map((c) => (
                <option key={c.id} value={c.id}>{c.code} ({c.symbol})</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1">Sale Rate / Pc</label>
            <input
              type="number"
              step="0.01"
              placeholder="e.g. 4.50"
              value={form.saleRate}
              onChange={(e) => setForm({ ...form, saleRate: e.target.value })}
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
              onChange={(e) => setForm({ ...form, prodExcessPct: e.target.value })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
        </div>

        {/* Multi-select Garment Types & Sizes */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-slate-200">
          <div>
            <p className="text-xs font-semibold text-slate-700 mb-2">Garment Types in Order</p>
            <div className="flex flex-wrap gap-1.5">
              {lookups.garmentTypes.map((g) => {
                const selected = form.garmentTypeIds.includes(g.id);
                return (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => toggleId("garmentTypeIds", g.id)}
                    className={`rounded-lg px-2.5 py-1 text-xs font-medium border cursor-pointer ${
                      selected
                        ? "bg-slate-900 text-white border-slate-900"
                        : "bg-white text-slate-700 border-slate-300"
                    }`}
                  >
                    {g.name}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <p className="text-xs font-semibold text-slate-700 mb-2">Order Sizes</p>
            <div className="flex flex-wrap gap-1.5">
              {lookups.sizes.map((s) => {
                const selected = form.sizeIds.includes(s.id);
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => toggleId("sizeIds", s.id)}
                    className={`rounded-lg px-2.5 py-1 text-xs font-medium border cursor-pointer ${
                      selected
                        ? "bg-blue-700 text-white border-blue-700"
                        : "bg-white text-slate-700 border-slate-300"
                    }`}
                  >
                    {s.name}
                  </button>
                );
              })}
            </div>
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
