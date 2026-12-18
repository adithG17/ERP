"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { CheckCircle2, Plus, Printer, Save, X } from "lucide-react";
import { formatDate, formatNumber } from "@/lib/utils";

interface Lookup {
  id: number;
  name: string;
}

interface BillRow {
  id: number;
  billNo: string;
  billDate: string;
  dueDate: string | null;
  billType: string;
  partyName: string | null;
  orderNo: string | null;
  processName: string | null;
  partyBillNo: string | null;
  grossAmount: string;
  cgstAmount: string;
  sgstAmount: string;
  igstAmount: string;
  tdsAmount: string;
  netAmount: string;
  paidAmount: string;
  status: string;
  version: number;
}

export default function BillsPage() {
  const [bills, setBills] = useState<BillRow[]>([]);
  const [parties, setParties] = useState<Lookup[]>([]);
  const [orders, setOrders] = useState<{ id: number; orderNo: string }[]>([]);
  const [processes, setProcesses] = useState<Lookup[]>([]);
  const [taxTypes, setTaxTypes] = useState<Lookup[]>([]);
  const [uoms, setUoms] = useState<{ id: number; code: string }[]>([]);

  const [creating, setCreating] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const [form, setForm] = useState({
    billDate: new Date().toISOString().slice(0, 10),
    dueDate: "",
    billType: "JOB_WORK_BILL",
    partyId: 0,
    orderId: 0,
    processId: 0,
    taxTypeId: 0,
    isInterstate: false,
    partyBillNo: "",
    deductionAmount: "",
    tdsPct: "",
    passImmediately: true,
    remarks: "",
    items: [{ description: "", hsnSacCode: "", refDcNo: "", qty: "", uomId: 0, rate: "" }],
  });

  async function reload() {
    const res = await fetch("/api/v1/billing/bills");
    if (res.ok) setBills((await res.json()).bills);
  }

  useEffect(() => {
    Promise.all([
      fetch("/api/v1/billing/bills").then((r) => (r.ok ? r.json() : null)),
      fetch("/api/v1/masters/bootstrap").then((r) => (r.ok ? r.json() : null)),
      fetch("/api/v1/merchandising/orders").then((r) => (r.ok ? r.json() : null)),
    ]).then(([bRes, mData, oData]) => {
      if (bRes) setBills(bRes.bills);
      if (mData) {
        setParties(mData.parties ?? []);
        setProcesses(mData.processes ?? []);
        setTaxTypes(mData.taxTypes ?? []);
        setUoms(mData.uoms ?? []);
      }
      if (oData) setOrders(oData.orders ?? []);
    });
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setErr(null);
    setMsg(null);
    const res = await fetch("/api/v1/billing/bills", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...form,
        dueDate: form.dueDate || null,
        orderId: form.orderId || null,
        processId: form.processId || null,
        taxTypeId: form.taxTypeId || null,
        partyBillNo: form.partyBillNo || null,
        deductionAmount: form.deductionAmount || "0",
        tdsPct: form.tdsPct || "0",
        remarks: form.remarks || null,
        items: form.items.map((i) => ({
          ...i,
          hsnSacCode: i.hsnSacCode || null,
          refDcNo: i.refDcNo || null,
          uomId: i.uomId || null,
        })),
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setErr(data.error ?? "Failed to create bill");
      return;
    }
    setMsg(`Bill ${data.bill.billNo} created (${data.bill.status})`);
    setCreating(false);
    await reload();
  }

  async function handlePass(bill: BillRow) {
    setErr(null);
    setMsg(null);
    const res = await fetch("/api/v1/billing/bills", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: bill.id, version: bill.version, action: "PASS" }),
    });
    const data = await res.json();
    if (!res.ok) {
      setErr(data.error ?? "Failed to pass bill");
      return;
    }
    setMsg(`Bill ${bill.billNo} passed & posted to Party Ledger`);
    await reload();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Purchase, Job-Work & Sales Billing</h1>
          <p className="text-sm text-slate-500">
            Pass knitting/dyeing/CMT/purchase bills, generate export sales invoices with GST & TDS
          </p>
        </div>
        <button
          onClick={() => setCreating(true)}
          className="inline-flex items-center gap-1.5 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-medium"
        >
          <Plus className="w-4 h-4" /> New Bill / Invoice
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
            <h2 className="text-base font-semibold">Create Bill / Invoice</h2>
            <button type="button" onClick={() => setCreating(false)} className="text-slate-400">
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Bill Type</label>
              <select
                value={form.billType}
                onChange={(e) => setForm({ ...form, billType: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
              >
                <option value="JOB_WORK_BILL">JOB_WORK_BILL (Knit / Dye / Print)</option>
                <option value="CMT_BILL">CMT_BILL (Stitching / Cutting)</option>
                <option value="PURCHASE_BILL">PURCHASE_BILL (Yarn / Fabric / Acc)</option>
                <option value="EXPENSE_BILL">EXPENSE_BILL (Freight / Testing)</option>
                <option value="SALES_INVOICE">SALES_INVOICE (Buyer Receivable)</option>
              </select>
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
              <label className="block text-xs font-medium text-slate-600 mb-1">Bill Date</label>
              <input
                type="date"
                value={form.billDate}
                onChange={(e) => setForm({ ...form, billDate: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Due Date</label>
              <input
                type="date"
                value={form.dueDate}
                onChange={(e) => setForm({ ...form, dueDate: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
              />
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
              <label className="block text-xs font-medium text-slate-600 mb-1">Process</label>
              <select
                value={form.processId}
                onChange={(e) => setForm({ ...form, processId: Number(e.target.value) })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
              >
                <option value={0}>Optional</option>
                {processes.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Party Bill No</label>
              <input
                value={form.partyBillNo}
                onChange={(e) => setForm({ ...form, partyBillNo: e.target.value })}
                placeholder="Supplier Ref No"
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">GST Slab</label>
              <select
                value={form.taxTypeId}
                onChange={(e) => setForm({ ...form, taxTypeId: Number(e.target.value) })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
              >
                <option value={0}>No GST / Exempt</option>
                {taxTypes.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">TDS (%)</label>
              <input
                type="number"
                step="0.01"
                value={form.tdsPct}
                onChange={(e) => setForm({ ...form, tdsPct: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Wastage / Deduction (₹)</label>
              <input
                type="number"
                step="0.01"
                value={form.deductionAmount}
                onChange={(e) => setForm({ ...form, deductionAmount: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
              />
            </div>
            <div className="flex items-center gap-2 pt-5">
              <input
                type="checkbox"
                checked={form.isInterstate}
                onChange={(e) => setForm({ ...form, isInterstate: e.target.checked })}
                id="igstChk"
              />
              <label htmlFor="igstChk" className="text-xs font-medium text-slate-700">Interstate (IGST)</label>
            </div>
            <div className="flex items-center gap-2 pt-5">
              <input
                type="checkbox"
                checked={form.passImmediately}
                onChange={(e) => setForm({ ...form, passImmediately: e.target.checked })}
                id="passChk"
              />
              <label htmlFor="passChk" className="text-xs font-medium text-slate-700">Pass & Post to Ledger</label>
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex justify-between items-center">
              <span className="text-xs font-semibold text-slate-600">Bill Particulars</span>
              <button
                type="button"
                onClick={() =>
                  setForm({
                    ...form,
                    items: [...form.items, { description: "", hsnSacCode: "", refDcNo: "", qty: "", uomId: 0, rate: "" }],
                  })
                }
                className="text-xs text-blue-600 hover:underline"
              >
                + Add Line
              </button>
            </div>
            {form.items.map((item, idx) => (
              <div key={idx} className="grid grid-cols-2 sm:grid-cols-6 gap-2">
                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-medium text-slate-600 mb-0.5">Description *</label>
                  <input
                    value={item.description}
                    onChange={(e) => {
                      const next = [...form.items];
                      next[idx].description = e.target.value;
                      setForm({ ...form, items: next });
                    }}
                    placeholder="e.g. Knitting Charges"
                    className="w-full px-2 py-1.5 border border-slate-300 rounded text-xs"
                    required
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-0.5">HSN / SAC</label>
                  <input
                    value={item.hsnSacCode}
                    onChange={(e) => {
                      const next = [...form.items];
                      next[idx].hsnSacCode = e.target.value;
                      setForm({ ...form, items: next });
                    }}
                    placeholder="e.g. 998821"
                    className="w-full px-2 py-1.5 border border-slate-300 rounded text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-0.5">Party DC Ref</label>
                  <input
                    value={item.refDcNo}
                    onChange={(e) => {
                      const next = [...form.items];
                      next[idx].refDcNo = e.target.value;
                      setForm({ ...form, items: next });
                    }}
                    placeholder="e.g. DC-408"
                    className="w-full px-2 py-1.5 border border-slate-300 rounded text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-0.5">Bill Qty & UOM *</label>
                  <div className="flex gap-1">
                    <input
                      type="number"
                      step="0.001"
                      value={item.qty}
                      onChange={(e) => {
                        const next = [...form.items];
                        next[idx].qty = e.target.value;
                        setForm({ ...form, items: next });
                      }}
                      placeholder="e.g. 500"
                      className="w-1/2 px-2 py-1.5 border border-slate-300 rounded text-xs"
                      required
                    />
                    <select
                      value={item.uomId}
                      onChange={(e) => {
                        const next = [...form.items];
                        next[idx].uomId = Number(e.target.value);
                        setForm({ ...form, items: next });
                      }}
                      className="w-1/2 px-1 py-1.5 border border-slate-300 rounded text-xs"
                    >
                      <option value={0}>UOM</option>
                      {uoms.map((u) => <option key={u.id} value={u.id}>{u.code}</option>)}
                    </select>
                  </div>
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
                    placeholder="e.g. 28.00"
                    className="w-full px-2 py-1.5 border border-slate-300 rounded text-xs"
                    required
                  />
                </div>
              </div>
            ))}
          </div>

          <button type="submit" className="inline-flex items-center gap-1.5 px-4 py-2 bg-blue-600 text-white rounded-lg text-sm font-medium">
            <Save className="w-4 h-4" /> Save Bill
          </button>
        </form>
      )}

      <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-slate-600">
            <tr>
              <th className="px-4 py-2.5 text-left">Bill / Inv No</th>
              <th className="px-4 py-2.5 text-left">Date</th>
              <th className="px-4 py-2.5 text-left">Type</th>
              <th className="px-4 py-2.5 text-left">Party</th>
              <th className="px-4 py-2.5 text-left">Party Bill</th>
              <th className="px-4 py-2.5 text-right">Gross (₹)</th>
              <th className="px-4 py-2.5 text-right">GST (₹)</th>
              <th className="px-4 py-2.5 text-right">TDS (₹)</th>
              <th className="px-4 py-2.5 text-right">Net (₹)</th>
              <th className="px-4 py-2.5 text-right">Paid (₹)</th>
              <th className="px-4 py-2.5 text-left">Status</th>
              <th className="px-4 py-2.5 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {bills.map((b) => {
              const totalGst = Number(b.cgstAmount) + Number(b.sgstAmount) + Number(b.igstAmount);
              return (
                <tr key={b.id} className="hover:bg-slate-50">
                  <td className="px-4 py-2.5 font-mono font-medium text-blue-700">{b.billNo}</td>
                  <td className="px-4 py-2.5">{formatDate(b.billDate)}</td>
                  <td className="px-4 py-2.5 text-xs">{b.billType}</td>
                  <td className="px-4 py-2.5">{b.partyName}</td>
                  <td className="px-4 py-2.5">{b.partyBillNo ?? "—"}</td>
                  <td className="px-4 py-2.5 text-right">{formatNumber(b.grossAmount, 2)}</td>
                  <td className="px-4 py-2.5 text-right">{formatNumber(totalGst, 2)}</td>
                  <td className="px-4 py-2.5 text-right">{formatNumber(b.tdsAmount, 2)}</td>
                  <td className="px-4 py-2.5 text-right font-semibold">{formatNumber(b.netAmount, 2)}</td>
                  <td className="px-4 py-2.5 text-right">{formatNumber(b.paidAmount, 2)}</td>
                  <td className="px-4 py-2.5 font-medium">{b.status}</td>
                  <td className="px-4 py-2.5 text-right space-x-2 whitespace-nowrap">
                    {b.status === "DRAFT" && (
                      <button
                        onClick={() => handlePass(b)}
                        className="inline-flex items-center gap-1 text-xs text-emerald-700 hover:underline"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" /> Pass
                      </button>
                    )}
                    <Link
                      href={`/billing/bills/${b.id}/print`}
                      className="inline-flex items-center gap-1 text-xs text-slate-700 hover:text-blue-700"
                    >
                      <Printer className="w-3.5 h-3.5" /> A4 Slip
                    </Link>
                  </td>
                </tr>
              );
            })}
            {bills.length === 0 && (
              <tr>
                <td colSpan={12} className="px-4 py-8 text-center text-slate-400">
                  No bills or invoices created yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
