"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Plus, Printer, Save, X } from "lucide-react";
import { formatDate, formatNumber } from "@/lib/utils";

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
  const [parties, setParties] = useState<Lookup[]>([]);
  const [orders, setOrders] = useState<{ id: number; orderNo: string }[]>([]);
  const [bills, setBills] = useState<{ id: number; billNo: string }[]>([]);
  const [reasons, setReasons] = useState<Lookup[]>([]);
  const [uoms, setUoms] = useState<{ id: number; code: string }[]>([]);

  const [creating, setCreating] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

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
    setErr(null);
    setMsg(null);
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
      setErr(data.error ?? "Failed to create debit note");
      return;
    }
    setMsg(`Debit Note ${data.debitNote.debitNo} posted to Party Ledger`);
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

      {msg && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-700 px-4 py-2 rounded-lg text-sm">
          {msg}
        </div>
      )}
      {err && (
        <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-2 rounded-lg text-sm">
          {err}
        </div>
      )}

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
              <select
                value={form.partyId}
                onChange={(e) => setForm({ ...form, partyId: Number(e.target.value) })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                required
              >
                <option value={0}>Select Party...</option>
                {parties.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Debit Reason</label>
              <select
                value={form.debitReasonId}
                onChange={(e) => setForm({ ...form, debitReasonId: Number(e.target.value) })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
              >
                <option value={0}>Select Reason...</option>
                {reasons.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Order Ref</label>
              <select
                value={form.orderId}
                onChange={(e) => setForm({ ...form, orderId: Number(e.target.value) })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
              >
                <option value={0}>Optional</option>
                {orders.map((o) => <option key={o.id} value={o.id}>{o.orderNo}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Against Bill</label>
              <select
                value={form.billId}
                onChange={(e) => setForm({ ...form, billId: Number(e.target.value) })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
              >
                <option value={0}>Optional</option>
                {bills.map((b) => <option key={b.id} value={b.id}>{b.billNo}</option>)}
              </select>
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
            <span className="text-xs font-semibold text-slate-600">Debit Items</span>
            {form.items.map((item, idx) => (
              <div key={idx} className="grid grid-cols-2 sm:grid-cols-4 gap-2">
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
                      next[idx].qty = e.target.value;
                      setForm({ ...form, items: next });
                    }}
                    placeholder="e.g. 12.500"
                    className="w-full px-2 py-1.5 border border-slate-300 rounded text-xs"
                    required
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-0.5">UOM</label>
                  <select
                    value={item.uomId}
                    onChange={(e) => {
                      const next = [...form.items];
                      next[idx].uomId = Number(e.target.value);
                      setForm({ ...form, items: next });
                    }}
                    className="w-full px-2 py-1.5 border border-slate-300 rounded text-xs"
                  >
                    <option value={0}>Select UOM...</option>
                    {uoms.map((u) => <option key={u.id} value={u.id}>{u.code}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-0.5">Rate (₹) *</label>
                  <input
                    type="number"
                    step="0.01"
                    value={item.rate}
                    onChange={(e) => {
                      const next = [...form.items];
                      next[idx].rate = e.target.value;
                      setForm({ ...form, items: next });
                    }}
                    placeholder="e.g. 320.00"
                    className="w-full px-2 py-1.5 border border-slate-300 rounded text-xs"
                    required
                  />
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
