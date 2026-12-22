"use client";

import { useEffect, useState } from "react";
import { Plus, Check, Save, Trash2, X } from "lucide-react";
import { formatDate, formatNumber, sanitizeNumericInput } from "@/lib/utils";
import {
  filterProcessesByCategory,
  filterQuotationParties,
  type PartyLookup,
  type ProcessLookup,
} from "@/lib/masterFilters";
import { SmartSelect } from "@/components/ui/SmartSelect";
import { useToast } from "@/components/ui/ToastProvider";
import {
  filterFabricsForOrder,
  orderToSmartOption,
  type OrderOptionItem,
} from "@/lib/orderOptions";

interface Lookup {
  id: number;
  name: string;
}

interface QuoteRow {
  id: number;
  quoteNo: string;
  quoteDate: string;
  partyName: string | null;
  processName: string | null;
  orderNo: string | null;
  quoteDomain: string;
  status: string;
  items: { fabricId: number | null; yarnCountId: number | null; rate: string; provRate: string }[];
}

export default function RateQuotationsPage() {
  const [quotes, setQuotes] = useState<QuoteRow[]>([]);
  const [parties, setParties] = useState<PartyLookup[]>([]);
  const [processes, setProcesses] = useState<ProcessLookup[]>([]);
  const [fabrics, setFabrics] = useState<Lookup[]>([]);
  const [yarnCounts, setYarnCounts] = useState<Lookup[]>([]);
  const [orders, setOrders] = useState<OrderOptionItem[]>([]);
  const [creating, setCreating] = useState(false);
  const toast = useToast();

  const [form, setForm] = useState({
    quoteDate: new Date().toISOString().slice(0, 10),
    partyId: 0,
    processId: 0,
    orderId: 0,
    partyQuoteRef: "",
    quoteDomain: "YARN_FABRIC",
    items: [{ fabricId: 0, yarnCountId: 0, rate: "", provRate: "", perUnit: 1 }],
  });

  async function reload() {
    const res = await fetch("/api/v1/yarn-fabric/quotations");
    if (res.ok) setQuotes((await res.json()).quotations);
  }

  useEffect(() => {
    Promise.all([
      fetch("/api/v1/yarn-fabric/quotations").then((r) => (r.ok ? r.json() : null)),
      fetch("/api/v1/masters/bootstrap").then((r) => (r.ok ? r.json() : null)),
      fetch("/api/v1/merchandising/orders").then((r) => (r.ok ? r.json() : null)),
    ]).then(([qData, bData, oData]) => {
      if (qData) setQuotes(qData.quotations);
      if (bData) {
        setParties(bData.parties ?? []);
        setProcesses(filterProcessesByCategory(bData.processes ?? [], ["YARN_FABRIC", "ACCESSORY"]));
        setFabrics(bData.fabrics);
        setYarnCounts(bData.yarnCounts);
      }
      if (oData) setOrders(oData.orders);
    });
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/v1/yarn-fabric/quotations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...form,
        processId: form.processId || null,
        orderId: form.orderId || null,
        items: form.items.map((i) => ({
          ...i,
          fabricId: i.fabricId || null,
          yarnCountId: i.yarnCountId || null,
        })),
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      toast.error(data.error ?? "Failed to create quotation");
      return;
    }
    toast.success(`Created quotation ${data.quotation.quoteNo}`);
    setCreating(false);
    await reload();
  }

  async function approveQuote(id: number) {
    const res = await fetch("/api/v1/yarn-fabric/quotations", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, status: "APPROVED" }),
    });
    if (res.ok) {
      toast.success("Quotation approved");
      await reload();
    } else {
      toast.error("Failed to approve quotation");
    }
  }

  const orderFabrics = filterFabricsForOrder(fabrics, orders, form.orderId);

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Rate Quotations</h1>
          <p className="text-sm text-slate-500">
            Supplier &amp; job-worker rate quotations for Yarn, Knitting, Dyeing, and Accessories.
          </p>
        </div>
        <button
          onClick={() => setCreating(true)}
          className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-sm font-semibold text-white cursor-pointer"
        >
          <Plus className="h-4 w-4" /> New Quotation
        </button>
      </div>

      {creating && (
        <form onSubmit={handleSubmit} className="rounded-xl border border-blue-200 bg-white p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-200 pb-2">
            <h2 className="text-sm font-semibold text-slate-900">New Rate Quotation</h2>
            <button type="button" onClick={() => setCreating(false)}><X className="h-4 w-4" /></button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-5 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Process</label>
              <SmartSelect
                value={form.processId}
                emptyOptionLabel="None"
                placeholder="Select Process..."
                options={processes.map((p) => ({ value: p.id, label: p.name }))}
                onChange={(val) => {
                  const nextProcessId = Number(val) || 0;
                  const validParties = filterQuotationParties(parties, processes, nextProcessId);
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
              <label className="block text-xs font-medium text-slate-600 mb-1">Party / Job Worker *</label>
              <SmartSelect
                value={form.partyId}
                allowEmpty={false}
                placeholder="Select Party..."
                options={filterQuotationParties(parties, processes, form.processId).map((p) => ({
                  value: p.id,
                  label: p.name,
                }))}
                onChange={(val) => setForm({ ...form, partyId: Number(val) })}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Order Ref</label>
              <SmartSelect
                value={form.orderId}
                emptyOptionLabel="General / All Orders"
                placeholder="General / All Orders"
                options={orders.map(orderToSmartOption)}
                onChange={(val) => setForm({ ...form, orderId: Number(val) || 0 })}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Date</label>
              <input type="date" required value={form.quoteDate} onChange={(e) => setForm({ ...form, quoteDate: e.target.value })} className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Party Quote Ref</label>
              <input value={form.partyQuoteRef} onChange={(e) => setForm({ ...form, partyQuoteRef: e.target.value })} className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-sm" />
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex justify-between items-center">
              <span className="text-xs font-semibold text-slate-700">Rate Lines</span>
              <button type="button" onClick={() => setForm({ ...form, items: [...form.items, { fabricId: 0, yarnCountId: 0, rate: "", provRate: "", perUnit: 1 }] })} className="text-xs font-medium text-blue-700">+ Add Line</button>
            </div>
            {form.items.map((item, idx) => (
              <div key={idx} className="grid grid-cols-2 sm:grid-cols-[1fr_1fr_0.8fr_0.8fr_auto] gap-2 items-end">
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-0.5">Fabric</label>
                  <SmartSelect
                    compact
                    value={item.fabricId}
                    emptyOptionLabel="None"
                    placeholder="Select Fabric..."
                    options={orderFabrics.map((f) => ({ value: f.id, label: f.name }))}
                    onChange={(val) => {
                      const n = [...form.items];
                      n[idx] = { ...item, fabricId: Number(val) || 0 };
                      setForm({ ...form, items: n });
                    }}
                    quickAdd={{
                      catalogType: "fabrics",
                      placeholderLabel: "fabric",
                      onCreated: (c) => {
                        setFabrics((prev) => (prev.some((x) => x.id === c.id) ? prev : [...prev, c]));
                        const n = [...form.items];
                        n[idx] = { ...item, fabricId: c.id };
                        setForm({ ...form, items: n });
                      },
                    }}
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-0.5">Yarn Count</label>
                  <SmartSelect
                    compact
                    value={item.yarnCountId}
                    emptyOptionLabel="None"
                    placeholder="Select Count..."
                    options={yarnCounts.map((y) => ({ value: y.id, label: y.name }))}
                    onChange={(val) => {
                      const n = [...form.items];
                      n[idx] = { ...item, yarnCountId: Number(val) || 0 };
                      setForm({ ...form, items: n });
                    }}
                    quickAdd={{
                      catalogType: "yarn_counts",
                      placeholderLabel: "yarn count",
                      onCreated: (c) => {
                        setYarnCounts((prev) => (prev.some((x) => x.id === c.id) ? prev : [...prev, c]));
                        const n = [...form.items];
                        n[idx] = { ...item, yarnCountId: c.id };
                        setForm({ ...form, items: n });
                      },
                    }}
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-0.5">Rate (₹) *</label>
                  <input type="number" step="0.01" required placeholder="e.g. 28.00" value={item.rate} onChange={(e) => { const n = [...form.items]; n[idx] = { ...item, rate: sanitizeNumericInput(e.target.value, true) }; setForm({ ...form, items: n }); }} className="w-full rounded border border-slate-300 px-2 py-1.5 text-xs" />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-0.5">Provisional Rate (₹)</label>
                  <input type="number" step="0.01" placeholder="e.g. 30.00" value={item.provRate} onChange={(e) => { const n = [...form.items]; n[idx] = { ...item, provRate: sanitizeNumericInput(e.target.value, true) }; setForm({ ...form, items: n }); }} className="w-full rounded border border-slate-300 px-2 py-1.5 text-xs" />
                </div>
                <div className="pb-1">
                  <button
                    type="button"
                    title="Delete Line"
                    onClick={() => setForm({ ...form, items: form.items.filter((_, i) => i !== idx) })}
                    className="text-slate-400 hover:text-red-600 cursor-pointer p-1"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setCreating(false)} className="rounded-lg border border-slate-300 px-4 py-2 text-sm">Cancel</button>
            <button type="submit" className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white cursor-pointer"><Save className="h-4 w-4" /> Save Quotation</button>
          </div>
        </form>
      )}

      <div className="rounded-xl border border-slate-200 bg-white overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50 text-left text-xs text-slate-500">
              <th className="py-2.5 px-4">Quote No</th>
              <th className="py-2.5 px-4">Date</th>
              <th className="py-2.5 px-4">Party</th>
              <th className="py-2.5 px-4">Process / Order</th>
              <th className="py-2.5 px-4">First Rate</th>
              <th className="py-2.5 px-4">Status</th>
              <th className="py-2.5 px-4">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {quotes.map((q) => (
              <tr key={q.id} className="hover:bg-slate-50">
                <td className="py-2.5 px-4 font-semibold text-slate-900">{q.quoteNo}</td>
                <td className="py-2.5 px-4 text-slate-600">{formatDate(q.quoteDate)}</td>
                <td className="py-2.5 px-4">{q.partyName ?? "—"}</td>
                <td className="py-2.5 px-4 text-xs text-slate-600">{q.processName ?? "—"} {q.orderNo ? `• ${q.orderNo}` : ""}</td>
                <td className="py-2.5 px-4 font-medium">₹{formatNumber(q.items[0]?.rate ?? 0)}</td>
                <td className="py-2.5 px-4"><span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold">{q.status}</span></td>
                <td className="py-2.5 px-4">
                  {q.status !== "APPROVED" && (
                    <button onClick={() => approveQuote(q.id)} className="inline-flex items-center gap-1 rounded bg-emerald-700 px-2.5 py-1 text-xs font-semibold text-white cursor-pointer">
                      <Check className="h-3 w-3" /> Approve
                    </button>
                  )}
                </td>
              </tr>
            ))}
            {quotes.length === 0 && (
              <tr><td colSpan={7} className="py-8 text-center text-slate-500">No rate quotations recorded yet.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
