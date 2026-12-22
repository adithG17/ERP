"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Landmark, Plus, Printer, Save, X } from "lucide-react";
import { formatDate, formatNumber, sanitizeNumericInput } from "@/lib/utils";
import { filterVoucherParties, type PartyLookup } from "@/lib/masterFilters";
import { SmartSelect } from "@/components/ui/SmartSelect";
import { useToast } from "@/components/ui/ToastProvider";

interface BankRow {
  id: number;
  code: string;
  name: string;
  isCashAccount: boolean;
}

interface VoucherRow {
  id: number;
  voucherNo: string;
  voucherDate: string;
  voucherType: string;
  bankName: string | null;
  partyName: string | null;
  chequeOrUtrNo: string | null;
  amount: string;
  tdsAmount: string;
  debitNoteAmount: string;
  narration: string | null;
}

interface BillOption {
  id: number;
  billNo: string;
  partyId: number;
  netAmount: string;
  paidAmount: string;
  status: string;
}

export default function VouchersPage() {
  const [vouchers, setVouchers] = useState<VoucherRow[]>([]);
  const [banks, setBanks] = useState<BankRow[]>([]);
  const [parties, setParties] = useState<PartyLookup[]>([]);
  const [bills, setBills] = useState<BillOption[]>([]);

  const [creatingVch, setCreatingVch] = useState(false);
  const [creatingBank, setCreatingBank] = useState(false);
  const toast = useToast();

  const [vchForm, setVchForm] = useState({
    voucherDate: new Date().toISOString().slice(0, 10),
    voucherType: "BANK_PAYMENT",
    bankAccountId: 0,
    partyId: 0,
    chequeOrUtrNo: "",
    amount: "",
    tdsAmount: "",
    debitNoteAmount: "",
    narration: "",
    adjustBillId: 0,
  });

  const [bankForm, setBankForm] = useState({
    code: "",
    name: "",
    accountNo: "",
    ifscCode: "",
    branch: "",
    isCashAccount: false,
    openingBalance: "",
  });

  async function reload() {
    const [vRes, bRes, billRes] = await Promise.all([
      fetch("/api/v1/accounting/vouchers"),
      fetch("/api/v1/accounting/banks"),
      fetch("/api/v1/billing/bills"),
    ]);
    if (vRes.ok) setVouchers((await vRes.json()).vouchers);
    if (bRes.ok) setBanks((await bRes.json()).bankAccounts);
    if (billRes.ok) setBills((await billRes.json()).bills);
  }

  useEffect(() => {
    Promise.all([
      fetch("/api/v1/accounting/vouchers").then((r) => (r.ok ? r.json() : null)),
      fetch("/api/v1/accounting/banks").then((r) => (r.ok ? r.json() : null)),
      fetch("/api/v1/masters/bootstrap").then((r) => (r.ok ? r.json() : null)),
      fetch("/api/v1/billing/bills").then((r) => (r.ok ? r.json() : null)),
    ]).then(([vData, bankData, mData, billData]) => {
      if (vData) setVouchers(vData.vouchers);
      if (bankData) setBanks(bankData.bankAccounts);
      if (mData) setParties(mData.parties ?? []);
      if (billData) setBills(billData.bills ?? []);
    });
  }, []);

  async function handleVoucherSubmit(e: React.FormEvent) {
    e.preventDefault();
    const adjustments =
      vchForm.adjustBillId > 0
        ? [
            {
              billId: vchForm.adjustBillId,
              adjustedAmount: vchForm.amount || "0",
              tdsDeducted: vchForm.tdsAmount || "0",
              debitAdjusted: vchForm.debitNoteAmount || "0",
            },
          ]
        : [];

    const res = await fetch("/api/v1/accounting/vouchers", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        voucherDate: vchForm.voucherDate,
        voucherType: vchForm.voucherType,
        bankAccountId: vchForm.bankAccountId || null,
        partyId: vchForm.partyId,
        chequeOrUtrNo: vchForm.chequeOrUtrNo || null,
        amount: vchForm.amount || "0",
        tdsAmount: vchForm.tdsAmount || "0",
        debitNoteAmount: vchForm.debitNoteAmount || "0",
        narration: vchForm.narration || null,
        adjustments,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      toast.error(data.error ?? "Failed to post voucher");
      return;
    }
    toast.success(`Voucher ${data.voucher.voucherNo} posted to Party Ledger`);
    setCreatingVch(false);
    await reload();
  }

  async function handleBankSubmit(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/v1/accounting/banks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...bankForm,
        openingBalance: bankForm.openingBalance || "0",
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      toast.error(data.error ?? "Failed to add bank account");
      return;
    }
    toast.success(`Account ${data.bankAccount.code} added`);
    setCreatingBank(false);
    await reload();
  }

  const partyOpenBills = bills.filter(
    (b) =>
      b.partyId === vchForm.partyId &&
      b.status !== "DRAFT" &&
      b.status !== "PAID"
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Cash & Bank Vouchers</h1>
          <p className="text-sm text-slate-500">
            Post supplier payments, buyer receipts, bill-wise settlements, and TDS deductions
          </p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => {
              setCreatingBank(true);
              setCreatingVch(false);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2 bg-slate-800 hover:bg-slate-900 text-white rounded-lg text-sm font-medium"
          >
            <Landmark className="w-4 h-4" /> Add Bank/Cash A/C
          </button>
          <button
            onClick={() => {
              setCreatingVch(true);
              setCreatingBank(false);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-medium"
          >
            <Plus className="w-4 h-4" /> New Voucher
          </button>
        </div>
      </div>

      {creatingBank && (
        <form onSubmit={handleBankSubmit} className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold">Add Bank / Cash Account</h2>
            <button type="button" onClick={() => setCreatingBank(false)} className="text-slate-400">
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Account Code *</label>
              <input
                value={bankForm.code}
                onChange={(e) => setBankForm({ ...bankForm, code: e.target.value })}
                placeholder="e.g. HDFC-CA"
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Account Name *</label>
              <input
                value={bankForm.name}
                onChange={(e) => setBankForm({ ...bankForm, name: e.target.value })}
                placeholder="e.g. HDFC Current Account"
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Account Number</label>
              <input
                value={bankForm.accountNo}
                onChange={(e) => setBankForm({ ...bankForm, accountNo: e.target.value })}
                placeholder="e.g. 502000123456"
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">IFSC Code</label>
              <input
                value={bankForm.ifscCode}
                onChange={(e) => setBankForm({ ...bankForm, ifscCode: e.target.value })}
                placeholder="e.g. HDFC0000123"
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Opening Balance (₹)</label>
              <input
                type="number"
                step="0.01"
                value={bankForm.openingBalance}
                onChange={(e) =>
                  setBankForm({
                    ...bankForm,
                    openingBalance: sanitizeNumericInput(e.target.value, true),
                  })
                }
                placeholder="e.g. 50000.00"
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
              />
            </div>
            <label className="flex items-center gap-2 text-sm pt-5">
              <input
                type="checkbox"
                checked={bankForm.isCashAccount}
                onChange={(e) => setBankForm({ ...bankForm, isCashAccount: e.target.checked })}
              />
              Cash-in-Hand Account
            </label>
          </div>
          <button type="submit" className="inline-flex items-center gap-1.5 px-4 py-2 bg-slate-800 text-white rounded-lg text-sm font-medium">
            <Save className="w-4 h-4" /> Save Account
          </button>
        </form>
      )}

      {creatingVch && (
        <form onSubmit={handleVoucherSubmit} className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold">Post Payment / Receipt Voucher</h2>
            <button type="button" onClick={() => setCreatingVch(false)} className="text-slate-400">
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Voucher Date</label>
              <input
                type="date"
                value={vchForm.voucherDate}
                onChange={(e) => setVchForm({ ...vchForm, voucherDate: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Type</label>
              <SmartSelect
                value={vchForm.voucherType}
                allowEmpty={false}
                options={[
                  { value: "BANK_PAYMENT", label: "BANK_PAYMENT" },
                  { value: "BANK_RECEIPT", label: "BANK_RECEIPT" },
                  { value: "CASH_PAYMENT", label: "CASH_PAYMENT" },
                  { value: "CASH_RECEIPT", label: "CASH_RECEIPT" },
                  { value: "JOURNAL", label: "JOURNAL" },
                ]}
                onChange={(val) => {
                  const nextType = String(val);
                  const validParties = filterVoucherParties(parties, nextType);
                  const partyValid = validParties.some((p) => p.id === vchForm.partyId);
                  const isCash = nextType === "CASH_PAYMENT" || nextType === "CASH_RECEIPT";
                  const isBank = nextType === "BANK_PAYMENT" || nextType === "BANK_RECEIPT";
                  const validBanks = banks.filter((b) =>
                    isCash ? b.isCashAccount : isBank ? !b.isCashAccount : true
                  );
                  const bankValid = validBanks.some((b) => b.id === vchForm.bankAccountId);
                  setVchForm({
                    ...vchForm,
                    voucherType: nextType,
                    partyId: partyValid ? vchForm.partyId : 0,
                    adjustBillId: partyValid ? vchForm.adjustBillId : 0,
                    bankAccountId: bankValid ? vchForm.bankAccountId : 0,
                  });
                }}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Bank / Cash Account</label>
              <SmartSelect
                value={vchForm.bankAccountId}
                emptyOptionLabel="None"
                placeholder="Select Account..."
                options={banks
                  .filter((b) => {
                    if (vchForm.voucherType === "CASH_PAYMENT" || vchForm.voucherType === "CASH_RECEIPT") {
                      return b.isCashAccount;
                    }
                    if (vchForm.voucherType === "BANK_PAYMENT" || vchForm.voucherType === "BANK_RECEIPT") {
                      return !b.isCashAccount;
                    }
                    return true;
                  })
                  .map((b) => ({ value: b.id, label: b.name }))}
                onChange={(val) => setVchForm({ ...vchForm, bankAccountId: Number(val) || 0 })}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Party *</label>
              <SmartSelect
                value={vchForm.partyId}
                allowEmpty={false}
                placeholder="Select Party..."
                options={filterVoucherParties(parties, vchForm.voucherType).map((p) => ({
                  value: p.id,
                  label: p.name,
                }))}
                onChange={(val) =>
                  setVchForm({ ...vchForm, partyId: Number(val), adjustBillId: 0 })
                }
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Against Bill</label>
              <SmartSelect
                value={vchForm.adjustBillId}
                emptyOptionLabel="On-Account / Advance"
                placeholder="On-Account / Advance"
                options={partyOpenBills.map((b) => {
                  const bal = Number(b.netAmount) - Number(b.paidAmount);
                  return {
                    value: b.id,
                    label: `${b.billNo} (Bal ₹${bal.toFixed(2)})`,
                  };
                })}
                onChange={(val) => setVchForm({ ...vchForm, adjustBillId: Number(val) || 0 })}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Cheque / UTR No</label>
              <input
                value={vchForm.chequeOrUtrNo}
                onChange={(e) => setVchForm({ ...vchForm, chequeOrUtrNo: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Paid / Recd Amount (₹) *</label>
              <input
                type="number"
                step="0.01"
                placeholder="e.g. 40100.00"
                value={vchForm.amount}
                onChange={(e) =>
                  setVchForm({ ...vchForm, amount: sanitizeNumericInput(e.target.value, true) })
                }
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Extra TDS (₹)</label>
              <input
                type="number"
                step="0.01"
                placeholder="e.g. 900.00"
                value={vchForm.tdsAmount}
                onChange={(e) =>
                  setVchForm({ ...vchForm, tdsAmount: sanitizeNumericInput(e.target.value, true) })
                }
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
              />
            </div>
            <div className="sm:col-span-4">
              <label className="block text-xs font-medium text-slate-600 mb-1">Narration</label>
              <input
                value={vchForm.narration}
                onChange={(e) => setVchForm({ ...vchForm, narration: e.target.value })}
                placeholder="Payment remarks"
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
              />
            </div>
          </div>
          <button type="submit" className="inline-flex items-center gap-1.5 px-4 py-2 bg-blue-600 text-white rounded-lg text-sm font-medium">
            <Save className="w-4 h-4" /> Post Voucher
          </button>
        </form>
      )}

      <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-slate-600">
            <tr>
              <th className="px-4 py-2.5 text-left">Voucher No</th>
              <th className="px-4 py-2.5 text-left">Date</th>
              <th className="px-4 py-2.5 text-left">Type</th>
              <th className="px-4 py-2.5 text-left">Bank / Cash</th>
              <th className="px-4 py-2.5 text-left">Party</th>
              <th className="px-4 py-2.5 text-left">Cheque / UTR</th>
              <th className="px-4 py-2.5 text-right">Amount (₹)</th>
              <th className="px-4 py-2.5 text-right">Print</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {vouchers.map((v) => (
              <tr key={v.id} className="hover:bg-slate-50">
                <td className="px-4 py-2.5 font-mono font-medium text-blue-700">{v.voucherNo}</td>
                <td className="px-4 py-2.5">{formatDate(v.voucherDate)}</td>
                <td className="px-4 py-2.5 text-xs">{v.voucherType}</td>
                <td className="px-4 py-2.5">{v.bankName ?? "—"}</td>
                <td className="px-4 py-2.5">{v.partyName}</td>
                <td className="px-4 py-2.5">{v.chequeOrUtrNo ?? "—"}</td>
                <td className="px-4 py-2.5 text-right font-semibold">{formatNumber(v.amount, 2)}</td>
                <td className="px-4 py-2.5 text-right">
                  <Link
                    href={`/accounting/vouchers/${v.id}/print`}
                    className="inline-flex items-center gap-1 text-xs text-slate-700 hover:text-blue-700"
                  >
                    <Printer className="w-3.5 h-3.5" /> A4 Voucher
                  </Link>
                </td>
              </tr>
            ))}
            {vouchers.length === 0 && (
              <tr>
                <td colSpan={8} className="px-4 py-8 text-center text-slate-400">
                  No vouchers posted yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
