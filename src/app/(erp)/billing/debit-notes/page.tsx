"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Plus, Printer, Save, Trash2, X } from "lucide-react";
import { formatDate, formatNumber, sanitizeNumericInput } from "@/lib/utils";
import { filterPartiesByRole, type PartyLookup } from "@/lib/masterFilters";
import { SmartSelect } from "@/components/ui/SmartSelect";
import { useToast } from "@/components/ui/ToastProvider";
import { orderToSmartOption, type OrderOptionItem } from "@/lib/orderOptions";

interface Lookup {
  id: number;
  name: string;
}

interface DebitNoteRow {
  id: number;
  debitNo: string;
  debitDate: string;
  partyName: string | null;
  orderNo: string | null;
  billNo: string | null;
  reasonName: string | null;
  totalAmount: string;
  remarks: string | null;
}

export default function DebitNotesPage() {
  const [debitNotes, setDebitNotes] = useState<DebitNoteRow[]>([]);
  const [parties, setParties] = useState<PartyLookup[]>([]);
  const [orders, setOrders] = useState<OrderOptionItem[]>([]);
  const [bills, setBills] = useState<{ id: number; billNo: string; billType?: string; partyId?: number }[]>([]);
  const [reasons, setReasons] = useState<Lookup[]>([]);
  const [uoms, setUoms] = useState<{ id: number; code: string }[]>([]);

  const [creating, setCreating] = useState(false);
  const toast = useToast();

  const [form, setForm] = useState({
    debitDate: new Date().toISOString().slice(0, 10),
    partyId: 0,
    orderId: 0,
    billId: 0,
    debitReasonId: 0,
    remarks: "",
    items: [{ description: "", qty: "", uomId: 0, rate: "" }],
  });

  async function reload() {
    const res = await fetch("/api/v1/billing/debit-notes");
    if (res.ok) setDebitNotes((await res.json()).debitNotes);
  }

  useEffect(() => {
    Promise.all([
      fetch("/api/v1/billing/debit-notes").then((r) => (r.ok ? r.json() : null)),
      fetch("/api/v1/masters/bootstrap").then((r) => (r.ok ? r.json() : null)),
      fetch("/api/v1/merchandising/orders").then((r) => (r.ok ? r.json() : null)),
      fetch("/api/v1/billing/bills").then((r) => (r.ok ? r.json() : null)),
    ]).then(([dData, bData, oData, billData]) => {
      if (dData) setDebitNotes(dData.debitNotes);
      if (bData) {
        setParties(bData.parties ?? []);
        setReasons(bData.debitReasons ?? []);
        setUoms(bData.uoms ?? []);
      }
      if (oData) setOrders(oData.orders ?? []);
      if (billData) setBills(billData.bills ?? []);
    });
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/v1/billing/debit-notes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...form,
        orderId: form.orderId || null,
        billId: form.billId || null,
        debitReasonId: form.debitReasonId || null,
        remarks: form.remarks || null,
        items: form.items.map((i) => ({ ...i, uomId: i.uomId || null })),
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      toast.error(data.error ?? "Failed to create debit note");
      return;
    }
    toast.success(`Debit Note ${data.debitNote.debitNo} posted to Party Ledger`);
    setCreating(false);
    await reload();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Debit Notes (Cross-Module Adjustments)</h1>
          <p className="text-sm text-slate-500">
            Raise shortage, excess wastage, shade variation, or rate difference debits against suppliers
          </p>
        </div>
        <button
          onClick={() => setCreating(true)}
          className="inline-flex items-center gap-1.5 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-medium"
        >
          <Plus className="w-4 h-4" /> Raise Debit Note
        </button>
      </div>

      {creating && (
        <form onSubmit={handleSubmit} className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold">New Debit Note</h2>
            <button type="button" onClick={() => setCreating(false)} className="text-slate-400">
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Date</label>
              <input
                type="date"
                value={form.debitDate}
                onChange={(e) => setForm({ ...form, debitDate: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Party *</label>
              <SmartSelect
                value={form.partyId}
                allowEmpty={false}
                placeholder="Select Party..."
                options={filterPartiesByRole(parties, "VENDOR").map((p) => ({
                  value: p.id,
                  label: p.name,
                }))}
                onChange={(val) => setForm({ ...form, partyId: Number(val) })}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Debit Reason</label>
              <SmartSelect
                value={form.debitReasonId}
                emptyOptionLabel="None"
                placeholder="Select Reason..."
                options={reasons.map((r) => ({ value: r.id, label: r.name }))}
                onChange={(val) => setForm({ ...form, debitReasonId: Number(val) || 0 })}
                quickAdd={{
                  catalogType: "debit_reasons",
                  placeholderLabel: "debit reason",
                  onCreated: (c) => {
                    setReasons((prev) => (prev.some((x) => x.id === c.id) ? prev : [...prev, c]));
                    setForm((prev) => ({ ...prev, debitReasonId: c.id }));
                  },
                }}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Order Ref</label>
              <SmartSelect
                value={form.orderId}
                emptyOptionLabel="None"
                placeholder="Optional"
                options={orders.map(orderToSmartOption)}
                onChange={(val) => setForm({ ...form, orderId: Number(val) || 0 })}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Against Bill</label>
              <SmartSelect
                value={form.billId}
                emptyOptionLabel="None"
                placeholder="Optional"
                options={bills
                  .filter(
                    (b) =>
                      b.billType !== "SALES_INVOICE" &&
                      (!form.partyId || b.partyId === form.partyId)
                  )
                  .map((b) => ({ value: b.id, label: b.billNo }))}
                onChange={(val) => {
                  const nextBillId = Number(val) || 0;
                  const matchedBill = bills.find((b) => b.id === nextBillId);
                  setForm({
                    ...form,
                    billId: nextBillId,
                    partyId: matchedBill?.partyId ?? form.partyId,
                  });
                }}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Remarks</label>
              <input
                value={form.remarks}
                onChange={(e) => setForm({ ...form, remarks: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
              />
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex justify-between items-center">
              <span className="text-xs font-semibold text-slate-600">Debit Items</span>
              <button
                type="button"
                onClick={() =>
                  setForm({
                    ...form,
                    items: [...form.items, { description: "", qty: "", uomId: 0, rate: "" }],
                  })
                }
                className="text-xs text-blue-600 hover:underline"
              >
                + Add Line
              </button>
            </div>
            {form.items.map((item, idx) => (
              <div key={idx} className="grid grid-cols-2 sm:grid-cols-[1.4fr_0.8fr_0.8fr_0.8fr_auto] gap-2 items-end">
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-0.5">Particulars *</label>
                  <input
                    value={item.description}
                    onChange={(e) => {
                      const next = [...form.items];
                      next[idx].description = e.target.value;
                      setForm({ ...form, items: next });
                    }}
                    placeholder="e.g. Excess shrinkage"
                    className="w-full px-2 py-1.5 border border-slate-300 rounded text-xs"
                    required
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-0.5">Debit Qty *</label>
                  <input
                    type="number"
                    step="0.001"
                    value={item.qty}
                    onChange={(e) => {
                      const next = [...form.items];
                      next[idx].qty = sanitizeNumericInput(e.target.value, true);
                      setForm({ ...form, items: next });
                    }}
                    placeholder="e.g. 12.500"
                    className="w-full px-2 py-1.5 border border-slate-300 rounded text-xs"
                    required
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-0.5">UOM</label>
                  <SmartSelect
                    compact
                    value={item.uomId}
                    emptyOptionLabel="None"
                    placeholder="Select UOM..."
                    options={uoms.map((u) => ({ value: u.id, label: u.code }))}
                    onChange={(val) => {
                      const next = [...form.items];
                      next[idx].uomId = Number(val) || 0;
                      setForm({ ...form, items: next });
                    }}
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-0.5">Rate (₹) *</label>
                  <input
                    type="number"
                    step="0.01"
                    value={item.rate}
                    onChange={(e) => {
                      const next = [...form.items];
                      next[idx].rate = sanitizeNumericInput(e.target.value, true);
                      setForm({ ...form, items: next });
                    }}
                    placeholder="e.g. 320.00"
                    className="w-full px-2 py-1.5 border border-slate-300 rounded text-xs"
                    required
                  />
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

          <button type="submit" className="inline-flex items-center gap-1.5 px-4 py-2 bg-blue-600 text-white rounded-lg text-sm font-medium">
            <Save className="w-4 h-4" /> Raise Debit Note
          </button>
        </form>
      )}

      <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-slate-600">
            <tr>
              <th className="px-4 py-2.5 text-left">Debit Note No</th>
              <th className="px-4 py-2.5 text-left">Date</th>
              <th className="px-4 py-2.5 text-left">Party</th>
              <th className="px-4 py-2.5 text-left">Reason</th>
              <th className="px-4 py-2.5 text-left">Order / Bill</th>
              <th className="px-4 py-2.5 text-right">Amount (₹)</th>
              <th className="px-4 py-2.5 text-right">Print</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {debitNotes.map((d) => (
              <tr key={d.id} className="hover:bg-slate-50">
                <td className="px-4 py-2.5 font-mono font-medium text-blue-700">{d.debitNo}</td>
                <td className="px-4 py-2.5">{formatDate(d.debitDate)}</td>
                <td className="px-4 py-2.5">{d.partyName}</td>
                <td className="px-4 py-2.5">{d.reasonName ?? "—"}</td>
                <td className="px-4 py-2.5">{[d.orderNo, d.billNo].filter(Boolean).join(" / ") || "—"}</td>
                <td className="px-4 py-2.5 text-right font-semibold">{formatNumber(d.totalAmount, 2)}</td>
                <td className="px-4 py-2.5 text-right">
                  <Link
                    href={`/billing/debit-notes/${d.id}/print`}
                    className="inline-flex items-center gap-1 text-xs text-slate-700 hover:text-blue-700"
                  >
                    <Printer className="w-3.5 h-3.5" /> A4 DN
                  </Link>
                </td>
              </tr>
            ))}
            {debitNotes.length === 0 && (
              <tr>
                <td colSpan={7} className="px-4 py-8 text-center text-slate-400">
                  No debit notes raised yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
