"use client";

import { useRouter } from "next/navigation";
import { EntryPageShell, FormActionBar, FormSection, LineItemsSection } from "@/components/erp/EntryLayout";
import { useFormDraft } from "@/hooks/useFormDraft";

import { useEffect, useState } from "react";
import { Plus, Save, Trash2 } from "lucide-react";
import { formatNumber, sanitizeNumericInput } from "@/lib/utils";
import {
  filterBillParties,
  filterBillProcesses,
  type PartyLookup,
  type ProcessLookup,
} from "@/lib/masterFilters";
import { SmartSelect } from "@/components/ui/SmartSelect";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/ToastProvider";
import { orderToSmartOption, type OrderOptionItem } from "@/lib/orderOptions";

interface Lookup {
  id: number;
  name: string;
}

export default function BillsPage() {
  const [parties, setParties] = useState<PartyLookup[]>([]);
  const [orders, setOrders] = useState<OrderOptionItem[]>([]);
  const [processes, setProcesses] = useState<ProcessLookup[]>([]);
  const [taxTypes, setTaxTypes] = useState<Lookup[]>([]);
  const [uoms, setUoms] = useState<{ id: number; code: string }[]>([]);
  const toast = useToast();
  const router = useRouter();

  const [initialForm] = useState(() => ({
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
  }));
  const { value: form, setValue: setForm, clearDraft, isDirty } = useFormDraft("/billing/bills/new", initialForm);

  useEffect(() => {
    Promise.all([
      fetch("/api/v1/masters/bootstrap").then((r) => (r.ok ? r.json() : null)),
      fetch("/api/v1/merchandising/orders").then((r) => (r.ok ? r.json() : null)),
    ]).then(([mData, oData]) => {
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
    clearDraft();
    router.push("/billing/bills");
  }

  const grossTotal = form.items.reduce(
    (sum, i) => sum + Number(i.qty || 0) * Number(i.rate || 0),
    0
  );
  const netPreview = Math.max(0, grossTotal - Number(form.deductionAmount || 0));

  return (
    <EntryPageShell
      title="Create Bill / Invoice"
      recordsHref="/billing/bills"
      recordsLabel="Bills & Invoices"
      isDirty={isDirty}
      onDiscardDraft={clearDraft}
      maxWidth="max-w-6xl"
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-5">
        <FormSection first title="Bill Header">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">Bill Type</label>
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
              <label className="block text-xs font-medium text-muted-foreground mb-1">Party *</label>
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
              <label className="block text-xs font-medium text-muted-foreground mb-1">Bill Date</label>
              <input
                type="date"
                value={form.billDate}
                onChange={(e) => setForm({ ...form, billDate: e.target.value })}
                className="h-9 w-full px-3 py-1.5 border border-input bg-card text-foreground rounded-md text-sm focus-visible:outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/25"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">Due Date</label>
              <input
                type="date"
                value={form.dueDate}
                onChange={(e) => setForm({ ...form, dueDate: e.target.value })}
                className="h-9 w-full px-3 py-1.5 border border-input bg-card text-foreground rounded-md text-sm focus-visible:outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/25"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">Order Ref</label>
              <SmartSelect
                value={form.orderId}
                emptyOptionLabel="None"
                placeholder="Optional"
                options={orders.map(orderToSmartOption)}
                onChange={(val) => setForm({ ...form, orderId: Number(val) || 0 })}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">Process</label>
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
              <label className="block text-xs font-medium text-muted-foreground mb-1">Party Bill No</label>
              <input
                value={form.partyBillNo}
                onChange={(e) => setForm({ ...form, partyBillNo: e.target.value })}
                placeholder="Supplier Ref No"
                className="h-9 w-full px-3 py-1.5 border border-input bg-card text-foreground rounded-md text-sm focus-visible:outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/25"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">GST Slab</label>
              <SmartSelect
                value={form.taxTypeId}
                emptyOptionLabel="No GST / Exempt"
                placeholder="No GST / Exempt"
                options={taxTypes.map((t) => ({ value: t.id, label: t.name }))}
                onChange={(val) => setForm({ ...form, taxTypeId: Number(val) || 0 })}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">TDS (%)</label>
              <input
                type="number"
                step="0.01"
                placeholder="0"
                value={form.tdsPct}
                onChange={(e) =>
                  setForm({ ...form, tdsPct: sanitizeNumericInput(e.target.value, true) })
                }
                className="h-9 w-full px-3 py-1.5 border border-input bg-card text-foreground rounded-md text-sm focus-visible:outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/25"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">Wastage / Deduction (₹)</label>
              <input
                type="number"
                step="0.01"
                placeholder="0"
                value={form.deductionAmount}
                onChange={(e) =>
                  setForm({ ...form, deductionAmount: sanitizeNumericInput(e.target.value, true) })
                }
                className="h-9 w-full px-3 py-1.5 border border-input bg-card text-foreground rounded-md text-sm focus-visible:outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/25"
              />
            </div>
            <div className="flex items-center gap-2 pt-5">
              <input
                type="checkbox"
                checked={form.isInterstate}
                onChange={(e) => setForm({ ...form, isInterstate: e.target.checked })}
                id="igstChk"
              />
              <label htmlFor="igstChk" className="text-xs font-medium text-foreground/90">Interstate (IGST)</label>
            </div>
            <div className="flex items-center gap-2 pt-5">
              <input
                type="checkbox"
                checked={form.passImmediately}
                onChange={(e) => setForm({ ...form, passImmediately: e.target.checked })}
                id="passChk"
              />
              <label htmlFor="passChk" className="text-xs font-medium text-foreground/90">Pass & Post to Ledger</label>
            </div>
          </div>
        </FormSection>

        <LineItemsSection
          title="Bill Particulars"
          count={form.items.length}
          action={
            <Button
              type="button"
              variant="outline"
              size="xs"
              onClick={() =>
                setForm({
                  ...form,
                  items: [
                    ...form.items,
                    { description: "", hsnSacCode: "", refDcNo: "", qty: "", uomId: 0, rate: "" },
                  ],
                })
              }
            >
              <Plus data-icon="inline-start" /> Add Line
            </Button>
          }
          footer={
            <>
              <span>Gross Subtotal: <strong className="text-foreground font-semibold">₹{formatNumber(grossTotal, 2)}</strong></span>
              <span>After Deduction (pre-tax): <strong className="text-foreground font-semibold">₹{formatNumber(netPreview, 2)}</strong></span>
            </>
          }
        >
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-border bg-muted/25 text-left text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                <th className="py-2 pl-3 pr-1.5 w-8 text-center">#</th>
                <th className="py-2 px-1.5 min-w-[200px]">Description *</th>
                <th className="py-2 px-1.5 w-[112px]">HSN / SAC</th>
                <th className="py-2 px-1.5 w-[112px]">Party DC Ref</th>
                <th className="py-2 px-1.5 w-[104px] text-right">Qty *</th>
                <th className="py-2 px-1.5 w-[108px]">UOM</th>
                <th className="py-2 px-1.5 w-[112px] text-right">Rate (₹) *</th>
                <th className="py-2 px-1.5 w-[112px] text-right">Amount</th>
                <th className="py-2 pl-1 pr-2.5 w-9"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/70">
              {form.items.map((item, idx) => {
                const lineAmt = Number(item.qty || 0) * Number(item.rate || 0);
                return (
                  <tr key={idx} className="hover:bg-muted/20">
                    <td className="py-2 pl-3 pr-1.5 text-center text-[11px] text-muted-foreground tabular-nums">
                      {idx + 1}
                    </td>
                    <td className="py-2 px-1.5">
                      <Input
                        aria-label={`Description line ${idx + 1}`}
                        value={item.description}
                        onChange={(e) => {
                          const next = [...form.items];
                          next[idx] = { ...item, description: e.target.value };
                          setForm({ ...form, items: next });
                        }}
                        placeholder="Knitting Charges"
                        className="h-8 text-xs"
                        required
                      />
                    </td>
                    <td className="py-2 px-1.5">
                      <Input
                        aria-label={`HSN or SAC line ${idx + 1}`}
                        value={item.hsnSacCode}
                        onChange={(e) => {
                          const next = [...form.items];
                          next[idx] = { ...item, hsnSacCode: e.target.value };
                          setForm({ ...form, items: next });
                        }}
                        placeholder="998821"
                        className="h-8 text-xs font-mono"
                      />
                    </td>
                    <td className="py-2 px-1.5">
                      <Input
                        aria-label={`Party DC Ref line ${idx + 1}`}
                        value={item.refDcNo}
                        onChange={(e) => {
                          const next = [...form.items];
                          next[idx] = { ...item, refDcNo: e.target.value };
                          setForm({ ...form, items: next });
                        }}
                        placeholder="DC-408"
                        className="h-8 text-xs font-mono"
                      />
                    </td>
                    <td className="py-2 px-1.5">
                      <Input
                        aria-label={`Bill Qty line ${idx + 1}`}
                        type="number"
                        step="0.001"
                        value={item.qty}
                        onChange={(e) => {
                          const next = [...form.items];
                          next[idx] = { ...item, qty: sanitizeNumericInput(e.target.value, true) };
                          setForm({ ...form, items: next });
                        }}
                        placeholder="500"
                        className="h-8 text-xs text-right tabular-nums"
                        required
                      />
                    </td>
                    <td className="py-2 px-1.5">
                      <SmartSelect
                        compact
                        value={item.uomId}
                        emptyOptionLabel="None"
                        placeholder="UOM"
                        options={uoms.map((u) => ({ value: u.id, label: u.code }))}
                        onChange={(val) => {
                          const next = [...form.items];
                          next[idx] = { ...item, uomId: Number(val) || 0 };
                          setForm({ ...form, items: next });
                        }}
                      />
                    </td>
                    <td className="py-2 px-1.5">
                      <Input
                        aria-label={`Rate line ${idx + 1}`}
                        type="number"
                        step="0.01"
                        value={item.rate}
                        onChange={(e) => {
                          const next = [...form.items];
                          next[idx] = { ...item, rate: sanitizeNumericInput(e.target.value, true) };
                          setForm({ ...form, items: next });
                        }}
                        placeholder="28.00"
                        className="h-8 text-xs text-right tabular-nums"
                        required
                      />
                    </td>
                    <td className="py-2 px-1.5 text-right font-medium text-foreground tabular-nums whitespace-nowrap">
                      ₹{formatNumber(lineAmt, 2)}
                    </td>
                    <td className="py-2 pl-1 pr-2.5 text-center">
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-xs"
                        title="Delete Line"
                        aria-label={`Delete line ${idx + 1}`}
                        disabled={form.items.length === 1}
                        onClick={() =>
                          setForm({ ...form, items: form.items.filter((_, i) => i !== idx) })
                        }
                        className="text-muted-foreground hover:text-destructive hover:bg-destructive-subtle"
                      >
                        <Trash2 />
                      </Button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </LineItemsSection>

        <FormActionBar
          cancelHref="/billing/bills"
          cancelLabel="Back to Bills & Invoices"
          onReset={isDirty ? clearDraft : undefined}
          summary={`${form.items.length} ${form.items.length === 1 ? "line" : "lines"} · ₹${formatNumber(grossTotal, 2)}`}
        >
          <Button type="submit">
            <Save data-icon="inline-start" /> Save Bill
          </Button>
        </FormActionBar>
      </form>
    </EntryPageShell>
  );
}
