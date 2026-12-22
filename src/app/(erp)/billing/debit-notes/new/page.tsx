"use client";

import { useRouter } from "next/navigation";
import { EntryPageShell, FormActionBar, FormSection, LineItemsSection } from "@/components/erp/EntryLayout";
import { useFormDraft } from "@/hooks/useFormDraft";

import { useEffect, useState } from "react";
import { Plus, Save, Trash2 } from "lucide-react";
import { formatNumber, sanitizeNumericInput } from "@/lib/utils";
import { filterPartiesByRole, type PartyLookup } from "@/lib/masterFilters";
import { SmartSelect } from "@/components/ui/SmartSelect";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/ToastProvider";
import { orderToSmartOption, type OrderOptionItem } from "@/lib/orderOptions";

interface Lookup {
  id: number;
  name: string;
}

export default function DebitNotesPage() {
  const [parties, setParties] = useState<PartyLookup[]>([]);
  const [orders, setOrders] = useState<OrderOptionItem[]>([]);
  const [bills, setBills] = useState<{ id: number; billNo: string; billType?: string; partyId?: number }[]>([]);
  const [reasons, setReasons] = useState<Lookup[]>([]);
  const [uoms, setUoms] = useState<{ id: number; code: string }[]>([]);
  const toast = useToast();
  const router = useRouter();

  const [initialForm] = useState(() => ({
    debitDate: new Date().toISOString().slice(0, 10),
    partyId: 0,
    orderId: 0,
    billId: 0,
    debitReasonId: 0,
    remarks: "",
    items: [{ description: "", qty: "", uomId: 0, rate: "" }],
  }));
  const { value: form, setValue: setForm, clearDraft, isDirty } = useFormDraft("/billing/debit-notes/new", initialForm);

  useEffect(() => {
    Promise.all([
      fetch("/api/v1/masters/bootstrap").then((r) => (r.ok ? r.json() : null)),
      fetch("/api/v1/merchandising/orders").then((r) => (r.ok ? r.json() : null)),
      fetch("/api/v1/billing/bills").then((r) => (r.ok ? r.json() : null)),
    ]).then(([bData, oData, billData]) => {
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
    clearDraft();
    router.push("/billing/debit-notes");
  }

  const totalAmount = form.items.reduce(
    (sum, i) => sum + Number(i.qty || 0) * Number(i.rate || 0),
    0
  );

  return (
    <EntryPageShell
      title="Issue Debit Note"
      recordsHref="/billing/debit-notes"
      recordsLabel="Debit Notes"
      isDirty={isDirty}
      onDiscardDraft={clearDraft}
      maxWidth="max-w-5xl"
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-5">
        <FormSection first title="Debit Note Header">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">Date</label>
              <input
                type="date"
                value={form.debitDate}
                onChange={(e) => setForm({ ...form, debitDate: e.target.value })}
                className="h-9 w-full px-3 py-1.5 border border-input bg-card text-foreground rounded-md text-sm focus-visible:outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/25"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">Party *</label>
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
              <label className="block text-xs font-medium text-muted-foreground mb-1">Debit Reason</label>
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
              <label className="block text-xs font-medium text-muted-foreground mb-1">Against Bill</label>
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
              <label className="block text-xs font-medium text-muted-foreground mb-1">Remarks</label>
              <input
                value={form.remarks}
                onChange={(e) => setForm({ ...form, remarks: e.target.value })}
                className="h-9 w-full px-3 py-1.5 border border-input bg-card text-foreground rounded-md text-sm focus-visible:outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/25"
              />
            </div>
          </div>
        </FormSection>

        <LineItemsSection
          title="Debit Items"
          count={form.items.length}
          action={
            <Button
              type="button"
              variant="outline"
              size="xs"
              onClick={() =>
                setForm({
                  ...form,
                  items: [...form.items, { description: "", qty: "", uomId: 0, rate: "" }],
                })
              }
            >
              <Plus data-icon="inline-start" /> Add Line
            </Button>
          }
          footer={
            <span>Total Debit Amount: <strong className="text-foreground font-semibold">₹{formatNumber(totalAmount, 2)}</strong></span>
          }
        >
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-border bg-muted/25 text-left text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                <th className="py-2 pl-3 pr-1.5 w-8 text-center">#</th>
                <th className="py-2 px-1.5 min-w-[220px]">Particulars *</th>
                <th className="py-2 px-1.5 w-[120px] text-right">Debit Qty *</th>
                <th className="py-2 px-1.5 w-[116px]">UOM</th>
                <th className="py-2 px-1.5 w-[120px] text-right">Rate (₹) *</th>
                <th className="py-2 px-1.5 w-[120px] text-right">Amount</th>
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
                        aria-label={`Particulars line ${idx + 1}`}
                        value={item.description}
                        onChange={(e) => {
                          const next = [...form.items];
                          next[idx] = { ...item, description: e.target.value };
                          setForm({ ...form, items: next });
                        }}
                        placeholder="Excess shrinkage"
                        className="h-8 text-xs"
                        required
                      />
                    </td>
                    <td className="py-2 px-1.5">
                      <Input
                        aria-label={`Debit Qty line ${idx + 1}`}
                        type="number"
                        step="0.001"
                        value={item.qty}
                        onChange={(e) => {
                          const next = [...form.items];
                          next[idx] = { ...item, qty: sanitizeNumericInput(e.target.value, true) };
                          setForm({ ...form, items: next });
                        }}
                        placeholder="12.500"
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
                        placeholder="320.00"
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
          cancelHref="/billing/debit-notes"
          cancelLabel="Back to Debit Notes"
          onReset={isDirty ? clearDraft : undefined}
          summary={`${form.items.length} ${form.items.length === 1 ? "line" : "lines"} · ₹${formatNumber(totalAmount, 2)}`}
        >
          <Button type="submit">
            <Save data-icon="inline-start" /> Raise Debit Note
          </Button>
        </FormActionBar>
      </form>
    </EntryPageShell>
  );
}
