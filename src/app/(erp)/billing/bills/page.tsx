"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { CheckCircle2, Plus, Printer, Save, Trash2, X } from "lucide-react";
import { formatDate, formatNumber, sanitizeNumericInput } from "@/lib/utils";
import {
  filterBillParties,
  filterBillProcesses,
  type PartyLookup,
  type ProcessLookup,
} from "@/lib/masterFilters";
import { SmartSelect } from "@/components/ui/SmartSelect";
import { useToast } from "@/components/ui/ToastProvider";
import { orderToSmartOption, type OrderOptionItem } from "@/lib/orderOptions";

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
  const [parties, setParties] = useState<PartyLookup[]>([]);
  const [orders, setOrders] = useState<OrderOptionItem[]>([]);
  const [processes, setProcesses] = useState<ProcessLookup[]>([]);
  const [taxTypes, setTaxTypes] = useState<Lookup[]>([]);
  const [uoms, setUoms] = useState<{ id: number; code: string }[]>([]);

  const [creating, setCreating] = useState(false);
  const toast = useToast();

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
      toast.error(data.error ?? "Failed to create bill");
      return;
    }
    toast.success(`Bill ${data.bill.billNo} created (${data.bill.status})`);
    setCreating(false);
    await reload();
  }

  async function handlePass(bill: BillRow) {
    const res = await fetch("/api/v1/billing/bills", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: bill.id, version: bill.version, action: "PASS" }),
    });
    const data = await res.json();
    if (!res.ok) {
      toast.error(data.error ?? "Failed to pass bill");
      return;
    }
    toast.success(`Bill ${bill.billNo} passed & posted to Party Ledger`);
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
              <SmartSelect
                value={form.billType}
                allowEmpty={false}
                options={[
                  { value: "JOB_WORK_BILL", label: "JOB_WORK_BILL (Knit / Dye / Print)" },
                  { value: "CMT_BILL", label: "CMT_BILL (Stitching / Cutting)" },
                  { value: "PURCHASE_BILL", label: "PURCHASE_BILL (Yarn / Fabric / Acc)" },
                  { value: "EXPENSE_BILL", label: "EXPENSE_BILL (Freight / Testing)" },
                  { value: "SALES_INVOICE", label: "SALES_INVOICE (Buyer Receivable)" },
                ]}
                onChange={(val) => {
                  const nextType = String(val);
                  const validProcesses = filterBillProcesses(processes, nextType);
                  const nextProcessId = validProcesses.some((p) => p.id === form.processId)
                    ? form.processId
                    : 0;
                  const validParties = filterBillParties(parties, nextType, nextProcessId);
                  const nextPartyId = validParties.some((p) => p.id === form.partyId)
                    ? form.partyId
                    : 0;
                  setForm({
                    ...form,
                    billType: nextType,
                    processId: nextProcessId,
                    partyId: nextPartyId,
                  });
                }}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Party *</label>
              <SmartSelect
                value={form.partyId}
                allowEmpty={false}
                placeholder="Select Party..."
                options={filterBillParties(parties, form.billType, form.processId).map((p) => ({
                  value: p.id,
                  label: p.name,
                }))}
                onChange={(val) => setForm({ ...form, partyId: Number(val) })}
              />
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
              <SmartSelect
                value={form.orderId}
                emptyOptionLabel="None"
                placeholder="Optional"
                options={orders.map(orderToSmartOption)}
                onChange={(val) => setForm({ ...form, orderId: Number(val) || 0 })}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Process</label>
              <SmartSelect
                value={form.processId}
                emptyOptionLabel="None"
                placeholder="Optional"
                options={filterBillProcesses(processes, form.billType).map((p) => ({
                  value: p.id,
                  label: p.name,
                }))}
                onChange={(val) => {
                  const nextProcessId = Number(val) || 0;
                  const validParties = filterBillParties(parties, form.billType, nextProcessId);
                  const partyValid = validParties.some((p) => p.id === form.partyId);
                  setForm({
                    ...form,
                    processId: nextProcessId,
                    partyId: partyValid ? form.partyId : 0,
                  });
                }}
                quickAdd={{
                  catalogType: "processes",
                  placeholderLabel: "process",
                  onCreated: (c) => {
                    setProcesses((prev) =>
                      prev.some((x) => x.id === c.id)
                        ? prev
                        : [...prev, { ...c, category: "ALL" }]
                    );
                    setForm((prev) => ({ ...prev, processId: c.id }));
                  },
                }}
              />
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
              <SmartSelect
                value={form.taxTypeId}
                emptyOptionLabel="No GST / Exempt"
                placeholder="No GST / Exempt"
                options={taxTypes.map((t) => ({ value: t.id, label: t.name }))}
                onChange={(val) => setForm({ ...form, taxTypeId: Number(val) || 0 })}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">TDS (%)</label>
              <input
                type="number"
                step="0.01"
                placeholder="0"
                value={form.tdsPct}
                onChange={(e) =>
                  setForm({ ...form, tdsPct: sanitizeNumericInput(e.target.value, true) })
                }
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Wastage / Deduction (₹)</label>
              <input
                type="number"
                step="0.01"
                placeholder="0"
                value={form.deductionAmount}
                onChange={(e) =>
                  setForm({ ...form, deductionAmount: sanitizeNumericInput(e.target.value, true) })
                }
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
              <div key={idx} className="grid grid-cols-2 sm:grid-cols-[1.5fr_0.8fr_0.8fr_1.1fr_0.8fr_auto] gap-2 items-end">
                <div>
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
                        next[idx].qty = sanitizeNumericInput(e.target.value, true);
                        setForm({ ...form, items: next });
                      }}
                      placeholder="e.g. 500"
                      className="w-1/2 px-2 py-1.5 border border-slate-300 rounded text-xs"
                      required
                    />
                    <div className="w-1/2">
                      <SmartSelect
                        compact
                        value={item.uomId}
                        emptyOptionLabel="None"
                        placeholder="UOM"
                        options={uoms.map((u) => ({ value: u.id, label: u.code }))}
                        onChange={(val) => {
                          const next = [...form.items];
                          next[idx].uomId = Number(val) || 0;
                          setForm({ ...form, items: next });
                        }}
                      />
                    </div>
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
                      next[idx].rate = sanitizeNumericInput(e.target.value, true);
                      setForm({ ...form, items: next });
                    }}
                    placeholder="e.g. 28.00"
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
