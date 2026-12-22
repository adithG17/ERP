"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Plus, Printer, Save, Trash2, X } from "lucide-react";
import { formatDate, formatNumber, sanitizeNumericInput } from "@/lib/utils";
import { filterStoreIssueParties, type PartyLookup } from "@/lib/masterFilters";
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

interface IssueRow {
  id: number;
  issueNo: string;
  issueDate: string;
  issueType: string;
  stockDomain: string;
  partyName: string | null;
  orderNo: string | null;
  items: { qty: string }[];
}

export default function StoreIssuesPage() {
  const [issues, setIssues] = useState<IssueRow[]>([]);
  const [parties, setParties] = useState<PartyLookup[]>([]);
  const [orders, setOrders] = useState<OrderOptionItem[]>([]);
  const [locations, setLocations] = useState<Lookup[]>([]);
  const [yarnCounts, setYarnCounts] = useState<Lookup[]>([]);
  const [fabrics, setFabrics] = useState<Lookup[]>([]);
  const [accessories, setAccessories] = useState<Lookup[]>([]);
  const [colors, setColors] = useState<Lookup[]>([]);
  const [creating, setCreating] = useState(false);
  const toast = useToast();

  const [form, setForm] = useState({
    issueDate: new Date().toISOString().slice(0, 10),
    issueType: "STORE_ISSUE",
    stockDomain: "ACCESSORY",
    partyId: 0,
    orderId: 0,
    locationId: 0,
    remarks: "",
    items: [{ yarnCountId: 0, fabricId: 0, accessoryId: 0, colorId: 0, lotNo: "", itemDescription: "", qty: "" }],
  });

  async function reload() {
    const res = await fetch("/api/v1/procurement/issues");
    if (res.ok) setIssues((await res.json()).issues);
  }

  useEffect(() => {
    Promise.all([
      fetch("/api/v1/procurement/issues").then((r) => (r.ok ? r.json() : null)),
      fetch("/api/v1/masters/bootstrap").then((r) => (r.ok ? r.json() : null)),
      fetch("/api/v1/merchandising/orders").then((r) => (r.ok ? r.json() : null)),
    ]).then(([iData, bData, oData]) => {
      if (iData) setIssues(iData.issues);
      if (bData) {
        setParties(bData.parties);
        setLocations(bData.locations ?? []);
        setYarnCounts(bData.yarnCounts);
        setFabrics(bData.fabrics);
        setAccessories(bData.accessories);
        setColors(bData.colors);
      }
      if (oData) setOrders(oData.orders);
    });
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/v1/procurement/issues", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...form,
        partyId: form.partyId || null,
        orderId: form.orderId || null,
        locationId: form.locationId || null,
        items: form.items.map((i) => ({
          ...i,
          yarnCountId: i.yarnCountId || null,
          fabricId: i.fabricId || null,
          accessoryId: i.accessoryId || null,
          colorId: i.colorId || null,
        })),
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      toast.error(data.error ?? "Failed to post entry");
      return;
    }
    toast.success(`Posted ${data.issue.issueType} (${data.issue.issueNo}) to Stock Ledger.`);
    setCreating(false);
    await reload();
  }

  const orderFabrics = filterFabricsForOrder(fabrics, orders, form.orderId);

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Store Issues, Returns &amp; Opening Stock</h1>
          <p className="text-sm text-slate-500">
            Issue Accessories/Fabric/Consumables to production, record Purchase Returns, or enter Opening Stock.
          </p>
        </div>
        <button
          onClick={() => setCreating(true)}
          className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-sm font-semibold text-white cursor-pointer"
        >
          <Plus className="h-4 w-4" /> New Issue / Opening
        </button>
      </div>

      {creating && (
        <form onSubmit={handleSubmit} className="rounded-xl border border-blue-200 bg-white p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-200 pb-2">
            <h2 className="text-sm font-semibold text-slate-900">Store Issue / Return / Opening Entry</h2>
            <button type="button" onClick={() => setCreating(false)}><X className="h-4 w-4" /></button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-5 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Transaction Type</label>
              <SmartSelect
                value={form.issueType}
                allowEmpty={false}
                options={[
                  { value: "STORE_ISSUE", label: "Store Issue (Out)" },
                  { value: "PURCHASE_RETURN", label: "Purchase Return (Out)" },
                  { value: "JOB_RETURN", label: "Job Return (Out)" },
                  { value: "OPENING", label: "Opening Stock (In +)" },
                  { value: "ADJUSTMENT", label: "Stock Adjustment (+/-)" },
                ]}
                onChange={(val) => {
                  const nextType = String(val);
                  const validParties = filterStoreIssueParties(parties, nextType, form.stockDomain);
                  const partyValid = validParties.some((p) => p.id === form.partyId);
                  setForm({
                    ...form,
                    issueType: nextType,
                    partyId: partyValid ? form.partyId : 0,
                  });
                }}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Store Domain</label>
              <SmartSelect
                value={form.stockDomain}
                allowEmpty={false}
                options={[
                  { value: "ACCESSORY", label: "Accessory Store" },
                  { value: "YARN", label: "Yarn Store" },
                  { value: "GREY_FABRIC", label: "Grey Fabric Store" },
                  { value: "DYED_FABRIC", label: "Dyed Fabric Store" },
                  { value: "GENERAL", label: "General Store" },
                ]}
                onChange={(val) => {
                  const nextDomain = String(val);
                  const validParties = filterStoreIssueParties(parties, form.issueType, nextDomain);
                  const partyValid = validParties.some((p) => p.id === form.partyId);
                  setForm({
                    ...form,
                    stockDomain: nextDomain,
                    partyId: partyValid ? form.partyId : 0,
                  });
                }}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Buyer Order</label>
              <SmartSelect
                value={form.orderId}
                emptyOptionLabel="General"
                placeholder="General"
                options={orders.map(orderToSmartOption)}
                onChange={(val) => setForm({ ...form, orderId: Number(val) || 0 })}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Party (if Return/Job)</label>
              <SmartSelect
                value={form.partyId}
                emptyOptionLabel="Internal / None"
                placeholder="Internal / None"
                options={filterStoreIssueParties(parties, form.issueType, form.stockDomain).map((p) => ({
                  value: p.id,
                  label: p.name,
                }))}
                onChange={(val) => setForm({ ...form, partyId: Number(val) || 0 })}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Store Location</label>
              <SmartSelect
                value={form.locationId}
                emptyOptionLabel="Default Store"
                placeholder="Default Store"
                options={locations.map((l) => ({ value: l.id, label: l.name }))}
                onChange={(val) => setForm({ ...form, locationId: Number(val) || 0 })}
                quickAdd={{
                  catalogType: "locations",
                  placeholderLabel: "store location",
                  onCreated: (c) => {
                    setLocations((prev) => (prev.some((x) => x.id === c.id) ? prev : [...prev, c]));
                    setForm((prev) => ({ ...prev, locationId: c.id }));
                  },
                }}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Date</label>
              <input type="date" required value={form.issueDate} onChange={(e) => setForm({ ...form, issueDate: e.target.value })} className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-sm" />
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex justify-between items-center">
              <span className="text-xs font-semibold text-slate-700">Line Items</span>
              <button type="button" onClick={() => setForm({ ...form, items: [...form.items, { yarnCountId: 0, fabricId: 0, accessoryId: 0, colorId: 0, lotNo: "", itemDescription: "", qty: "" }] })} className="text-xs font-medium text-blue-700">+ Add Line</button>
            </div>
            {form.items.map((item, idx) => (
              <div key={idx} className="grid grid-cols-2 sm:grid-cols-[repeat(auto-fit,minmax(130px,1fr))] gap-2 items-end">
                {form.stockDomain === "ACCESSORY" ? (
                  <div>
                    <label className="block text-[11px] font-medium text-slate-600 mb-0.5">Accessory</label>
                    <SmartSelect
                      compact
                      value={item.accessoryId}
                      emptyOptionLabel="None"
                      placeholder="Select Accessory..."
                      options={accessories.map((a) => ({ value: a.id, label: a.name }))}
                      onChange={(val) => {
                        const n = [...form.items];
                        n[idx] = { ...item, accessoryId: Number(val) || 0 };
                        setForm({ ...form, items: n });
                      }}
                      quickAdd={{
                        catalogType: "accessories",
                        placeholderLabel: "accessory",
                        onCreated: (c) => {
                          setAccessories((prev) => (prev.some((x) => x.id === c.id) ? prev : [...prev, c]));
                          const n = [...form.items];
                          n[idx] = { ...item, accessoryId: c.id };
                          setForm({ ...form, items: n });
                        },
                      }}
                    />
                  </div>
                ) : form.stockDomain === "YARN" ? (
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
                ) : (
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
                )}
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-0.5">Color</label>
                  <SmartSelect
                    compact
                    value={item.colorId}
                    emptyOptionLabel="None"
                    placeholder="Select Color..."
                    options={colors.map((c) => ({ value: c.id, label: c.name }))}
                    onChange={(val) => {
                      const n = [...form.items];
                      n[idx] = { ...item, colorId: Number(val) || 0 };
                      setForm({ ...form, items: n });
                    }}
                    quickAdd={{
                      catalogType: "colors",
                      placeholderLabel: "color",
                      onCreated: (c) => {
                        setColors((prev) => (prev.some((x) => x.id === c.id) ? prev : [...prev, c]));
                        const n = [...form.items];
                        n[idx] = { ...item, colorId: c.id };
                        setForm({ ...form, items: n });
                      },
                    }}
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-0.5">Lot No</label>
                  <input placeholder="e.g. LOT-12" value={item.lotNo} onChange={(e) => { const n = [...form.items]; n[idx] = { ...item, lotNo: e.target.value }; setForm({ ...form, items: n }); }} className="w-full rounded border border-slate-300 px-2 py-1.5 text-xs" />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-0.5">Description</label>
                  <input placeholder="e.g. Poly Thread" value={item.itemDescription} onChange={(e) => { const n = [...form.items]; n[idx] = { ...item, itemDescription: e.target.value }; setForm({ ...form, items: n }); }} className="w-full rounded border border-slate-300 px-2 py-1.5 text-xs" />
                </div>
                <div className="flex items-end gap-1.5">
                  <div className="flex-1">
                    <label className="block text-[11px] font-medium text-slate-600 mb-0.5">Issue / Return Qty *</label>
                    <input type="number" step="0.001" required placeholder="e.g. 50.000" value={item.qty} onChange={(e) => { const n = [...form.items]; n[idx] = { ...item, qty: sanitizeNumericInput(e.target.value, true) }; setForm({ ...form, items: n }); }} className="w-full rounded border border-slate-300 px-2 py-1.5 text-xs" />
                  </div>
                  <button
                    type="button"
                    title="Delete Line"
                    onClick={() => setForm({ ...form, items: form.items.filter((_, i) => i !== idx) })}
                    className="text-slate-400 hover:text-red-600 cursor-pointer p-1.5"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setCreating(false)} className="rounded-lg border border-slate-300 px-4 py-2 text-sm">Cancel</button>
            <button type="submit" className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white cursor-pointer"><Save className="h-4 w-4" /> Post Entry</button>
          </div>
        </form>
      )}

      <div className="rounded-xl border border-slate-200 bg-white overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50 text-left text-xs text-slate-500">
              <th className="py-2.5 px-4">Doc No</th>
              <th className="py-2.5 px-4">Date</th>
              <th className="py-2.5 px-4">Type / Domain</th>
              <th className="py-2.5 px-4">Party / Order</th>
              <th className="py-2.5 px-4 text-right">Qty</th>
              <th className="py-2.5 px-4 text-right">Print</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {issues.map((r) => {
              const total = r.items.reduce((s, i) => s + Number(i.qty || 0), 0);
              return (
                <tr key={r.id} className="hover:bg-slate-50">
                  <td className="py-2.5 px-4 font-semibold text-slate-900">{r.issueNo}</td>
                  <td className="py-2.5 px-4 text-slate-600">{formatDate(r.issueDate)}</td>
                  <td className="py-2.5 px-4 text-xs">{r.issueType} ({r.stockDomain})</td>
                  <td className="py-2.5 px-4 text-xs text-slate-600">{r.partyName ?? "Internal"} {r.orderNo ? `• ${r.orderNo}` : ""}</td>
                  <td className="py-2.5 px-4 text-right font-semibold">{formatNumber(total, 3)}</td>
                  <td className="py-2.5 px-4 text-right">
                    <Link
                      href={`/procurement/issues/${r.id}/print`}
                      className="inline-flex items-center gap-1 text-xs text-blue-700 hover:underline"
                    >
                      <Printer className="w-3.5 h-3.5" /> A4 DC
                    </Link>
                  </td>
                </tr>
              );
            })}
            {issues.length === 0 && (
              <tr><td colSpan={6} className="py-8 text-center text-slate-500">No store issues or returns posted yet.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
