"use client";

import { useEffect, useState } from "react";
import { Plus, Save, Trash2, X } from "lucide-react";
import { formatDate, formatNumber, sanitizeNumericInput } from "@/lib/utils";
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

interface ReqRow {
  id: number;
  reqNo: string;
  reqDate: string;
  reqDomain: string;
  orderNo: string | null;
  isSpecialReq: boolean;
  status: string;
  items: { reqQty: string }[];
}

export default function RequisitionsPage() {
  const [reqs, setReqs] = useState<ReqRow[]>([]);
  const [orders, setOrders] = useState<OrderOptionItem[]>([]);
  const [accessories, setAccessories] = useState<Lookup[]>([]);
  const [fabrics, setFabrics] = useState<Lookup[]>([]);
  const [yarnCounts, setYarnCounts] = useState<Lookup[]>([]);
  const [uoms, setUoms] = useState<Lookup[]>([]);
  const [creating, setCreating] = useState(false);
  const toast = useToast();

  const [form, setForm] = useState({
    reqDate: new Date().toISOString().slice(0, 10),
    reqDomain: "ACCESSORY",
    orderId: 0,
    isSpecialReq: false,
    remarks: "",
    items: [{ accessoryId: 0, fabricId: 0, yarnCountId: 0, itemDescription: "", uomId: 0, reqQty: "" }],
  });

  async function reload() {
    const res = await fetch("/api/v1/procurement/requisitions");
    if (res.ok) setReqs((await res.json()).requisitions);
  }

  useEffect(() => {
    Promise.all([
      fetch("/api/v1/procurement/requisitions").then((r) => (r.ok ? r.json() : null)),
      fetch("/api/v1/masters/bootstrap").then((r) => (r.ok ? r.json() : null)),
      fetch("/api/v1/merchandising/orders").then((r) => (r.ok ? r.json() : null)),
    ]).then(([rData, bData, oData]) => {
      if (rData) setReqs(rData.requisitions);
      if (bData) {
        setAccessories(bData.accessories);
        setFabrics(bData.fabrics);
        setYarnCounts(bData.yarnCounts);
        setUoms(bData.uoms);
      }
      if (oData) setOrders(oData.orders);
    });
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/v1/procurement/requisitions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...form,
        orderId: form.orderId || null,
        items: form.items.map((i) => ({
          ...i,
          accessoryId: i.accessoryId || null,
          fabricId: i.fabricId || null,
          yarnCountId: i.yarnCountId || null,
          uomId: i.uomId || null,
        })),
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      toast.error(data.error ?? "Failed to create requisition");
      return;
    }
    toast.success(`Created requisition ${data.requisition.reqNo}`);
    setCreating(false);
    await reload();
  }

  const orderFabrics = filterFabricsForOrder(fabrics, orders, form.orderId);

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Material Requisitions</h1>
          <p className="text-sm text-slate-500">
            Internal purchase requisitions for Accessories, Yarn/Fabric, and General Consumables.
          </p>
        </div>
        <button
          onClick={() => setCreating(true)}
          className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-sm font-semibold text-white cursor-pointer"
        >
          <Plus className="h-4 w-4" /> New Requisition
        </button>
      </div>

      {creating && (
        <form onSubmit={handleSubmit} className="rounded-xl border border-blue-200 bg-white p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-200 pb-2">
            <h2 className="text-sm font-semibold text-slate-900">New Material Requisition</h2>
            <button type="button" onClick={() => setCreating(false)}><X className="h-4 w-4" /></button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Domain</label>
              <SmartSelect
                value={form.reqDomain}
                allowEmpty={false}
                options={[
                  { value: "ACCESSORY", label: "Accessory" },
                  { value: "YARN_FABRIC", label: "Yarn / Fabric" },
                  { value: "GENERAL", label: "General Store" },
                ]}
                onChange={(val) => setForm({ ...form, reqDomain: String(val) })}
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
              <label className="block text-xs font-medium text-slate-600 mb-1">Date</label>
              <input type="date" required value={form.reqDate} onChange={(e) => setForm({ ...form, reqDate: e.target.value })} className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-sm" />
            </div>
            <label className="flex items-center gap-2 text-xs font-medium text-slate-700 pt-5">
              <input type="checkbox" checked={form.isSpecialReq} onChange={(e) => setForm({ ...form, isSpecialReq: e.target.checked })} />
              Special / Excess Req
            </label>
          </div>

          <div className="space-y-2">
            <div className="flex justify-between items-center">
              <span className="text-xs font-semibold text-slate-700">Requested Items</span>
              <button type="button" onClick={() => setForm({ ...form, items: [...form.items, { accessoryId: 0, fabricId: 0, yarnCountId: 0, itemDescription: "", uomId: 0, reqQty: "" }] })} className="text-xs font-medium text-blue-700">+ Add Row</button>
            </div>
            {form.items.map((item, idx) => (
              <div key={idx} className="grid grid-cols-2 sm:grid-cols-[repeat(auto-fit,minmax(130px,1fr))] gap-2 items-end">
                {form.reqDomain === "ACCESSORY" ? (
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
                ) : form.reqDomain === "YARN_FABRIC" ? (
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
                  <label className="block text-[11px] font-medium text-slate-600 mb-0.5">Description / Spec</label>
                  <input placeholder="e.g. 30s Combed" value={item.itemDescription} onChange={(e) => { const n = [...form.items]; n[idx] = { ...item, itemDescription: e.target.value }; setForm({ ...form, items: n }); }} className="w-full rounded border border-slate-300 px-2 py-1.5 text-xs" />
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
                <div className="flex items-end gap-1.5">
                  <div className="flex-1">
                    <label className="block text-[11px] font-medium text-slate-600 mb-0.5">Required Qty *</label>
                    <input type="number" step="0.001" required placeholder="e.g. 100.000" value={item.reqQty} onChange={(e) => { const n = [...form.items]; n[idx] = { ...item, reqQty: sanitizeNumericInput(e.target.value, true) }; setForm({ ...form, items: n }); }} className="w-full rounded border border-slate-300 px-2 py-1.5 text-xs" />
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
            <button type="submit" className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white cursor-pointer"><Save className="h-4 w-4" /> Save Requisition</button>
          </div>
        </form>
      )}

      <div className="rounded-xl border border-slate-200 bg-white overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50 text-left text-xs text-slate-500">
              <th className="py-2.5 px-4">Req No</th>
              <th className="py-2.5 px-4">Date</th>
              <th className="py-2.5 px-4">Domain</th>
              <th className="py-2.5 px-4">Order</th>
              <th className="py-2.5 px-4 text-right">Total Qty</th>
              <th className="py-2.5 px-4">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {reqs.map((r) => {
              const total = r.items.reduce((s, i) => s + Number(i.reqQty || 0), 0);
              return (
                <tr key={r.id} className="hover:bg-slate-50">
                  <td className="py-2.5 px-4 font-semibold text-slate-900">{r.reqNo}</td>
                  <td className="py-2.5 px-4 text-slate-600">{formatDate(r.reqDate)}</td>
                  <td className="py-2.5 px-4 text-xs">{r.reqDomain}</td>
                  <td className="py-2.5 px-4 text-xs">{r.orderNo ?? "General"}</td>
                  <td className="py-2.5 px-4 text-right font-semibold">{formatNumber(total, 2)}</td>
                  <td className="py-2.5 px-4"><span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold">{r.status}</span></td>
                </tr>
              );
            })}
            {reqs.length === 0 && (
              <tr><td colSpan={6} className="py-8 text-center text-slate-500">No requisitions created yet.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
