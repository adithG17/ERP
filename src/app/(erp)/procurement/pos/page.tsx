"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Plus, Check, X, Printer, Save, Trash2 } from "lucide-react";
import { formatDate, formatNumber, sanitizeNumericInput } from "@/lib/utils";
import { filterPoSuppliers, type PartyLookup } from "@/lib/masterFilters";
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
  code?: string;
}

interface PoRow {
  id: number;
  poNo: string;
  poDate: string;
  poDomain: string;
  supplierName: string | null;
  orderNo: string | null;
  netAmount: string;
  status: string;
  version: number;
}

export default function PurchaseOrdersPage() {
  const [pos, setPos] = useState<PoRow[]>([]);
  const [domainFilter, setDomainFilter] = useState("");
  const [suppliers, setSuppliers] = useState<PartyLookup[]>([]);
  const [orders, setOrders] = useState<OrderOptionItem[]>([]);
  const [yarnCounts, setYarnCounts] = useState<Lookup[]>([]);
  const [fabrics, setFabrics] = useState<Lookup[]>([]);
  const [accessories, setAccessories] = useState<Lookup[]>([]);
  const [taxTypes, setTaxTypes] = useState<Lookup[]>([]);
  const [uoms, setUoms] = useState<Lookup[]>([]);
  const [creating, setCreating] = useState(false);
  const toast = useToast();

  const [form, setForm] = useState({
    poDate: new Date().toISOString().slice(0, 10),
    poDomain: "YARN_FABRIC",
    supplierId: 0,
    orderId: 0,
    deliveryDate: "",
    paymentTerms: "30 Days",
    taxTypeId: 0,
    freightAmount: "",
    items: [{ yarnCountId: 0, fabricId: 0, accessoryId: 0, itemDescription: "", uomId: 0, poQty: "", rate: "", perUnit: 1 }],
  });

  async function reload(dom = domainFilter) {
    const q = dom ? `?domain=${dom}` : "";
    const res = await fetch(`/api/v1/procurement/pos${q}`);
    if (res.ok) setPos((await res.json()).pos);
  }

  useEffect(() => {
    Promise.all([
      fetch(`/api/v1/procurement/pos${domainFilter ? `?domain=${domainFilter}` : ""}`).then((r) => (r.ok ? r.json() : null)),
      fetch("/api/v1/masters/bootstrap").then((r) => (r.ok ? r.json() : null)),
      fetch("/api/v1/merchandising/orders").then((r) => (r.ok ? r.json() : null)),
    ]).then(([pData, bData, oData]) => {
      if (pData) setPos(pData.pos);
      if (bData) {
        setSuppliers(bData.parties ?? []);
        setYarnCounts(bData.yarnCounts);
        setFabrics(bData.fabrics);
        setAccessories(bData.accessories);
        setTaxTypes(bData.taxTypes ?? []);
        setUoms(bData.uoms);
      }
      if (oData) setOrders(oData.orders);
    });
  }, [domainFilter]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/v1/procurement/pos", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...form,
        orderId: form.orderId || null,
        taxTypeId: form.taxTypeId || null,
        deliveryDate: form.deliveryDate || null,
        freightAmount: form.freightAmount || "0",
        items: form.items.map((i) => ({
          ...i,
          poQty: i.poQty || "0",
          rate: i.rate || "0",
          yarnCountId: i.yarnCountId || null,
          fabricId: i.fabricId || null,
          accessoryId: i.accessoryId || null,
          uomId: i.uomId || null,
        })),
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      toast.error(data.error ?? "Failed to create PO");
      return;
    }
    toast.success(`Created PO ${data.po.poNo}`);
    setCreating(false);
    await reload();
  }

  async function act(po: PoRow, action: "SUBMIT" | "APPROVE" | "REJECT" | "CLOSE") {
    const res = await fetch("/api/v1/procurement/pos", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: po.id, version: po.version, action }),
    });
    const data = await res.json();
    if (!res.ok) {
      toast.error(data.error ?? "PO action failed");
      return;
    }
    toast.success(`PO ${data.po.poNo} → ${data.po.status}`);
    await reload();
  }

  const orderFabrics = filterFabricsForOrder(fabrics, orders, form.orderId);

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Purchase Orders (Yarn, Fabric, Accessories)</h1>
          <p className="text-sm text-slate-500">
            Unified PO entry, GST calculation, management approval workflow, and A4 PDF printing.
          </p>
        </div>
        <button
          onClick={() => setCreating(true)}
          className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-sm font-semibold text-white cursor-pointer"
        >
          <Plus className="h-4 w-4" /> New Purchase Order
        </button>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {[
          { key: "", label: "All POs" },
          { key: "YARN_FABRIC", label: "Yarn & Fabric" },
          { key: "ACCESSORY", label: "Accessories" },
          { key: "GENERAL", label: "General" },
        ].map((t) => (
          <button
            key={t.key}
            onClick={() => setDomainFilter(t.key)}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer ${
              domainFilter === t.key ? "bg-slate-900 text-white" : "bg-white border border-slate-200 text-slate-700"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {creating && (
        <form onSubmit={handleSubmit} className="rounded-xl border border-blue-200 bg-white p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-200 pb-2">
            <h2 className="text-sm font-semibold text-slate-900">New Purchase Order</h2>
            <button type="button" onClick={() => setCreating(false)}><X className="h-4 w-4" /></button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Domain</label>
              <SmartSelect
                value={form.poDomain}
                allowEmpty={false}
                options={[
                  { value: "YARN_FABRIC", label: "Yarn / Fabric" },
                  { value: "ACCESSORY", label: "Accessory" },
                  { value: "GENERAL", label: "General" },
                ]}
                onChange={(val) => {
                  const nextDomain = String(val);
                  const validSuppliers = filterPoSuppliers(suppliers, nextDomain);
                  const supplierValid = validSuppliers.some((s) => s.id === form.supplierId);
                  setForm({
                    ...form,
                    poDomain: nextDomain,
                    supplierId: supplierValid ? form.supplierId : 0,
                  });
                }}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Supplier *</label>
              <SmartSelect
                value={form.supplierId}
                allowEmpty={false}
                placeholder="Select Supplier..."
                options={filterPoSuppliers(suppliers, form.poDomain).map((s) => ({
                  value: s.id,
                  label: s.name,
                }))}
                onChange={(val) => setForm({ ...form, supplierId: Number(val) })}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Order Ref</label>
              <SmartSelect
                value={form.orderId}
                emptyOptionLabel="General"
                placeholder="General"
                options={orders.map(orderToSmartOption)}
                onChange={(val) => setForm({ ...form, orderId: Number(val) || 0 })}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">PO Date</label>
              <input type="date" required value={form.poDate} onChange={(e) => setForm({ ...form, poDate: e.target.value })} className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">GST Slab</label>
              <SmartSelect
                value={form.taxTypeId}
                emptyOptionLabel="No Tax / 0%"
                placeholder="No Tax / 0%"
                options={taxTypes.map((t) => ({ value: t.id, label: t.name }))}
                onChange={(val) => setForm({ ...form, taxTypeId: Number(val) || 0 })}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Freight ₹</label>
              <input type="number" step="0.01" placeholder="e.g. 500.00" value={form.freightAmount} onChange={(e) => setForm({ ...form, freightAmount: sanitizeNumericInput(e.target.value, true) })} className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-sm" />
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex justify-between items-center">
              <span className="text-xs font-semibold text-slate-700">PO Items</span>
              <button type="button" onClick={() => setForm({ ...form, items: [...form.items, { yarnCountId: 0, fabricId: 0, accessoryId: 0, itemDescription: "", uomId: 0, poQty: "", rate: "", perUnit: 1 }] })} className="text-xs font-medium text-blue-700">+ Add Item</button>
            </div>
            {form.items.map((item, idx) => (
              <div key={idx} className="grid grid-cols-2 sm:grid-cols-[repeat(auto-fit,minmax(120px,1fr))] gap-2 items-end">
                {form.poDomain === "ACCESSORY" ? (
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
                ) : form.poDomain === "YARN_FABRIC" ? (
                  <>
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
                  </>
                ) : null}
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-0.5">Item Spec</label>
                  <input placeholder="e.g. Spec / Shade" value={item.itemDescription} onChange={(e) => { const n = [...form.items]; n[idx] = { ...item, itemDescription: e.target.value }; setForm({ ...form, items: n }); }} className="w-full rounded border border-slate-300 px-2 py-1.5 text-xs" />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-0.5">UOM</label>
                  <SmartSelect
                    compact
                    value={item.uomId}
                    emptyOptionLabel="None"
                    placeholder="Select UOM..."
                    options={uoms.map((u) => ({ value: u.id, label: u.code || u.name }))}
                    onChange={(val) => {
                      const n = [...form.items];
                      n[idx] = { ...item, uomId: Number(val) || 0 };
                      setForm({ ...form, items: n });
                    }}
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-0.5">PO Qty *</label>
                  <input type="number" step="0.001" required placeholder="e.g. 500.000" value={item.poQty} onChange={(e) => { const n = [...form.items]; n[idx] = { ...item, poQty: sanitizeNumericInput(e.target.value, true) }; setForm({ ...form, items: n }); }} className="w-full rounded border border-slate-300 px-2 py-1.5 text-xs" />
                </div>
                <div className="flex items-end gap-1.5">
                  <div className="flex-1">
                    <label className="block text-[11px] font-medium text-slate-600 mb-0.5">Rate (₹) *</label>
                    <input type="number" step="0.01" required placeholder="e.g. 295.00" value={item.rate} onChange={(e) => { const n = [...form.items]; n[idx] = { ...item, rate: sanitizeNumericInput(e.target.value, true) }; setForm({ ...form, items: n }); }} className="w-full rounded border border-slate-300 px-2 py-1.5 text-xs" />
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
            <button type="submit" className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white cursor-pointer"><Save className="h-4 w-4" /> Create PO</button>
          </div>
        </form>
      )}

      <div className="rounded-xl border border-slate-200 bg-white overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50 text-left text-xs text-slate-500">
              <th className="py-2.5 px-4">PO No</th>
              <th className="py-2.5 px-4">Date</th>
              <th className="py-2.5 px-4">Supplier</th>
              <th className="py-2.5 px-4">Domain / Order</th>
              <th className="py-2.5 px-4 text-right">Net Amount</th>
              <th className="py-2.5 px-4">Status</th>
              <th className="py-2.5 px-4">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {pos.map((p) => (
              <tr key={p.id} className="hover:bg-slate-50">
                <td className="py-2.5 px-4 font-semibold text-slate-900">{p.poNo}</td>
                <td className="py-2.5 px-4 text-slate-600">{formatDate(p.poDate)}</td>
                <td className="py-2.5 px-4">{p.supplierName ?? "—"}</td>
                <td className="py-2.5 px-4 text-xs text-slate-600">{p.poDomain} {p.orderNo ? `• ${p.orderNo}` : ""}</td>
                <td className="py-2.5 px-4 text-right font-semibold">₹{formatNumber(p.netAmount)}</td>
                <td className="py-2.5 px-4"><span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold">{p.status}</span></td>
                <td className="py-2.5 px-4">
                  <div className="flex items-center gap-1.5">
                    {p.status === "DRAFT" && (
                      <button onClick={() => act(p, "SUBMIT")} className="rounded bg-blue-700 px-2 py-1 text-[11px] font-semibold text-white cursor-pointer">Submit</button>
                    )}
                    {p.status === "SUBMITTED" && (
                      <>
                        <button onClick={() => act(p, "APPROVE")} className="inline-flex items-center gap-0.5 rounded bg-emerald-700 px-2 py-1 text-[11px] font-semibold text-white cursor-pointer"><Check className="h-3 w-3" /> Approve</button>
                        <button onClick={() => act(p, "REJECT")} className="rounded bg-red-600 px-2 py-1 text-[11px] font-semibold text-white cursor-pointer">Reject</button>
                      </>
                    )}
                    <Link href={`/procurement/pos/${p.id}/print`} className="inline-flex items-center gap-1 rounded border border-slate-300 px-2 py-1 text-[11px] hover:bg-slate-50">
                      <Printer className="h-3 w-3" /> A4 PO
                    </Link>
                  </div>
                </td>
              </tr>
            ))}
            {pos.length === 0 && (
              <tr><td colSpan={7} className="py-8 text-center text-slate-500">No purchase orders yet.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
