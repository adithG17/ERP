"use client";

import { Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { EntryPageShell, FormActionBar } from "@/components/erp/EntryLayout";
import { WorkspaceTabs } from "@/components/ui/tabs";
import { useFormDraft } from "@/hooks/useFormDraft";

import { useEffect, useState } from "react";
import { Landmark, Receipt, Save } from "lucide-react";
import { sanitizeNumericInput } from "@/lib/utils";
import { filterVoucherParties, type PartyLookup } from "@/lib/masterFilters";
import { SmartSelect } from "@/components/ui/SmartSelect";
import { useToast } from "@/components/ui/ToastProvider";

interface BankRow {
  id: number;
  code: string;
  name: string;
  isCashAccount: boolean;
}

interface BillOption {
  id: number;
  billNo: string;
  partyId: number;
  netAmount: string;
  paidAmount: string;
  status: string;
}

function VouchersPageInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialKind = searchParams.get("kind") === "BANK" ? "BANK" : "VOUCHER";
  const [kind, setKind] = useState<"VOUCHER" | "BANK">(initialKind);
  const [banks, setBanks] = useState<BankRow[]>([]);
  const [parties, setParties] = useState<PartyLookup[]>([]);
  const [bills, setBills] = useState<BillOption[]>([]);
  const toast = useToast();

  const [initial_vchForm] = useState(() => ({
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
  }));
  const draft_vchForm = useFormDraft("/accounting/vouchers/new:VOUCHER", initial_vchForm);
  const { value: vchForm, setValue: setVchForm } = draft_vchForm;

  const [initial_bankForm] = useState(() => ({
    code: "",
    name: "",
    accountNo: "",
    ifscCode: "",
    branch: "",
    isCashAccount: false,
    openingBalance: "",
  }));
  const draft_bankForm = useFormDraft("/accounting/vouchers/new:BANK", initial_bankForm);
  const { value: bankForm, setValue: setBankForm } = draft_bankForm;

  useEffect(() => {
    Promise.all([
      fetch("/api/v1/accounting/banks").then((r) => (r.ok ? r.json() : null)),
      fetch("/api/v1/masters/bootstrap").then((r) => (r.ok ? r.json() : null)),
      fetch("/api/v1/billing/bills").then((r) => (r.ok ? r.json() : null)),
    ]).then(([bankData, mData, billData]) => {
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
    clearAllDrafts();
    router.push("/accounting/vouchers");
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
    clearAllDrafts();
    router.push("/accounting/vouchers");
  }

  const partyOpenBills = bills.filter(
    (b) =>
      b.partyId === vchForm.partyId &&
      b.status !== "DRAFT" &&
      b.status !== "PAID"
  );

  const isDirty = draft_vchForm.isDirty || draft_bankForm.isDirty;
  function clearAllDrafts() {
    draft_vchForm.clearDraft();
    draft_bankForm.clearDraft();
  }

  function handleSelectKind(next: "VOUCHER" | "BANK") {
    setKind(next);
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      url.searchParams.set("kind", next);
      window.history.replaceState(null, "", url.toString());
    }
  }

  return (
    <EntryPageShell
      title="Cash & Bank Entry"
      recordsHref="/accounting/vouchers"
      recordsLabel="Vouchers & Banks"
      isDirty={isDirty}
      onDiscardDraft={clearAllDrafts}
      maxWidth="max-w-5xl"
    >
      <WorkspaceTabs
        ariaLabel="Cash or bank entry type"
        value={kind}
        onChange={handleSelectKind}
        className="-mt-1"
        options={[
          {
            value: "VOUCHER",
            label: "Cash / Bank Voucher",
            icon: Receipt,
            hasDraft: draft_vchForm.isDirty,
          },
          {
            value: "BANK",
            label: "Bank / Cash Account",
            icon: Landmark,
            hasDraft: draft_bankForm.isDirty,
          },
        ]}
      />

      {kind === "VOUCHER" ? (
        <form onSubmit={handleVoucherSubmit} className="flex flex-col gap-5">
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">Voucher Date</label>
              <input
                type="date"
                value={vchForm.voucherDate}
                onChange={(e) => setVchForm({ ...vchForm, voucherDate: e.target.value })}
                className="h-9 w-full px-3 py-1.5 border border-input bg-card text-foreground rounded-md text-sm focus-visible:outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/25"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">Type</label>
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
              <label className="block text-xs font-medium text-muted-foreground mb-1">Bank / Cash Account</label>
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
              <label className="block text-xs font-medium text-muted-foreground mb-1">Party *</label>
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
              <label className="block text-xs font-medium text-muted-foreground mb-1">Against Bill</label>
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
              <label className="block text-xs font-medium text-muted-foreground mb-1">Cheque / UTR No</label>
              <input
                value={vchForm.chequeOrUtrNo}
                onChange={(e) => setVchForm({ ...vchForm, chequeOrUtrNo: e.target.value })}
                className="h-9 w-full px-3 py-1.5 border border-input bg-card text-foreground rounded-md text-sm focus-visible:outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/25"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">Paid / Recd Amount (₹) *</label>
              <input
                type="number"
                step="0.01"
                value={vchForm.amount}
                onChange={(e) =>
                  setVchForm({ ...vchForm, amount: sanitizeNumericInput(e.target.value, true) })
                }
                className="w-full px-3 py-2 border border-input rounded-lg text-sm text-right"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">Extra TDS (₹)</label>
              <input
                type="number"
                step="0.01"
                value={vchForm.tdsAmount}
                onChange={(e) =>
                  setVchForm({ ...vchForm, tdsAmount: sanitizeNumericInput(e.target.value, true) })
                }
                className="w-full px-3 py-2 border border-input rounded-lg text-sm text-right"
              />
            </div>
            <div className="sm:col-span-4">
              <label className="block text-xs font-medium text-muted-foreground mb-1">Narration</label>
              <input
                value={vchForm.narration}
                onChange={(e) => setVchForm({ ...vchForm, narration: e.target.value })}
                placeholder="Payment remarks"
                className="h-9 w-full px-3 py-1.5 border border-input bg-card text-foreground rounded-md text-sm focus-visible:outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/25"
              />
            </div>
          </div>
          <FormActionBar cancelHref="/accounting/vouchers" cancelLabel="Back to Vouchers & Banks" onReset={isDirty ? clearAllDrafts : undefined}>
            <button type="submit" className="inline-flex items-center gap-1.5 h-9 px-4 bg-primary text-primary-foreground hover:bg-primary/90 rounded-md text-sm font-medium cursor-pointer">
            <Save className="w-4 h-4" /> Post Voucher
          </button>
          </FormActionBar>
        </form>
      ) : (
        <form onSubmit={handleBankSubmit} className="flex flex-col gap-5">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">Account Code *</label>
              <input
                value={bankForm.code}
                onChange={(e) => setBankForm({ ...bankForm, code: e.target.value })}
                className="h-9 w-full px-3 py-1.5 border border-input bg-card text-foreground rounded-md text-sm focus-visible:outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/25"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">Account Name *</label>
              <input
                value={bankForm.name}
                onChange={(e) => setBankForm({ ...bankForm, name: e.target.value })}
                className="h-9 w-full px-3 py-1.5 border border-input bg-card text-foreground rounded-md text-sm focus-visible:outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/25"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">Account Number</label>
              <input
                value={bankForm.accountNo}
                onChange={(e) => setBankForm({ ...bankForm, accountNo: e.target.value })}
                className="h-9 w-full px-3 py-1.5 border border-input bg-card text-foreground rounded-md text-sm focus-visible:outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/25"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">IFSC Code</label>
              <input
                value={bankForm.ifscCode}
                onChange={(e) => setBankForm({ ...bankForm, ifscCode: e.target.value })}
                className="h-9 w-full px-3 py-1.5 border border-input bg-card text-foreground rounded-md text-sm focus-visible:outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/25"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">Opening Balance (₹)</label>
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
                className="w-full px-3 py-2 border border-input rounded-lg text-sm text-right"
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
          <FormActionBar cancelHref="/accounting/vouchers" cancelLabel="Back to Vouchers & Banks" onReset={isDirty ? clearAllDrafts : undefined}>
            <button type="submit" className="inline-flex items-center gap-1.5 h-9 px-4 bg-primary text-primary-foreground hover:bg-primary/90 rounded-md text-sm font-medium cursor-pointer">
            <Save className="w-4 h-4" /> Save Account
          </button>
          </FormActionBar>
        </form>
      )}
    </EntryPageShell>
  );
}

export default function VouchersPage() {
  return (
    <Suspense fallback={<div className="p-6 text-xs text-muted-foreground">Loading entry form...</div>}>
      <VouchersPageInner />
    </Suspense>
  );
}
