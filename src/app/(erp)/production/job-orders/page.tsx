"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Plus, Printer, Save, Trash2, X } from "lucide-react";
import { formatDate, formatNumber, sanitizeNumericInput } from "@/lib/utils";
import {
  filterPartiesByRole,
  filterProcessesByCategory,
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

interface JobOrderRow {
  id: number;
  jobNo: string;
  jobDate: string;
  agreedDeliveryDate: string | null;
  jobType: string;
  isInside: boolean;
  partyName: string | null;
  lineName: string | null;
  orderNo: string | null;
  processName: string | null;
  ratePerPc: string;
  status: string;
  version: number;
  items: { qtyPcs: number }[];
}

export default function ProductionJobOrdersPage() {
  const [jobOrders, setJobOrders] = useState<JobOrderRow[]>([]);
  const [orders, setOrders] = useState<OrderOptionItem[]>([]);
  const [parties, setParties] = useState<PartyLookup[]>([]);
  const [lines, setLines] = useState<Lookup[]>([]);
  const [processes, setProcesses] = useState<ProcessLookup[]>([]);
  const [garmentTypes, setGarmentTypes] = useState<Lookup[]>([]);
  const [colorCombos, setColorCombos] = useState<Lookup[]>([]);
  const [sizes, setSizes] = useState<Lookup[]>([]);

  const [creating, setCreating] = useState(false);
  const toast = useToast();

  const [form, setForm] = useState({
    jobDate: new Date().toISOString().slice(0, 10),
    agreedDeliveryDate: "",
    jobType: "STITCHING_CMT",
    isInside: true,
    partyId: 0,
    productionLineId: 0,
    orderId: 0,
    garmentTypeId: 0,
    processId: 0,
    ratePerPc: "",
    paymentTerms: "15 Days After Receipt",
    deliveryTerms: "Door Delivery",
    remarks: "",
    items: [{ colorComboId: 0, sizeId: 0, qtyPcs: "", ratePerPc: "" }],
  });

  async function reload() {
    const res = await fetch("/api/v1/production/job-orders");
    if (res.ok) setJobOrders((await res.json()).jobOrders);
  }

  useEffect(() => {
    Promise.all([
      fetch("/api/v1/production/job-orders").then((r) => (r.ok ? r.json() : null)),
      fetch("/api/v1/masters/bootstrap").then((r) => (r.ok ? r.json() : null)),
      fetch("/api/v1/merchandising/orders").then((r) => (r.ok ? r.json() : null)),
    ]).then(([jData, bData, oData]) => {
      if (jData) setJobOrders(jData.jobOrders);
      if (bData) {
        setParties(bData.parties ?? []);
        setLines(bData.productionLines ?? []);
        setProcesses(filterProcessesByCategory(bData.processes ?? [], "GARMENT_CMT"));
        setGarmentTypes(bData.garmentTypes ?? []);
        setColorCombos(bData.colorCombos ?? []);
        setSizes(bData.sizes ?? []);
      }
      if (oData) setOrders(oData.orders ?? []);
    });
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/v1/production/job-orders", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...form,
        agreedDeliveryDate: form.agreedDeliveryDate || null,
        partyId: form.partyId || null,
        productionLineId: form.productionLineId || null,
        garmentTypeId: form.garmentTypeId || null,
        ratePerPc: form.ratePerPc || "0",
        items: form.items.map((i) => ({
          colorComboId: i.colorComboId || null,
          sizeId: i.sizeId || null,
          qtyPcs: Number(i.qtyPcs),
          ratePerPc: i.ratePerPc || form.ratePerPc || "0",
        })),
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      toast.error(data.error ?? "Failed to create job order");
      return;
    }
    toast.success(`Production Work Order ${data.jobOrder.jobNo} created`);
    setCreating(false);
    await reload();
  }

  async function updateStatus(job: JobOrderRow, status: string) {
    const res = await fetch("/api/v1/production/job-orders", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: job.id, version: job.version, status }),
    });
    const data = await res.json();
    if (!res.ok) {
      toast.error(data.error ?? "Failed to update status");
      return;
    }
    toast.success(`${job.jobNo} updated to ${status}`);
    await reload();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Cutting & CMT Work Orders</h1>
          <p className="text-sm text-slate-500">
            Inside line targets & outside job-work stitching/printing/embroidery contracts
          </p>
        </div>
        <button
          onClick={() => setCreating(true)}
          className="inline-flex items-center gap-1.5 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-medium"
        >
          <Plus className="w-4 h-4" /> New Work Order
        </button>
      </div>

      {creating && (
        <form onSubmit={handleSubmit} className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold">Issue Production Work Order</h2>
            <button type="button" onClick={() => setCreating(false)} className="text-slate-400">
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Job Date</label>
              <input
                type="date"
                value={form.jobDate}
                onChange={(e) => setForm({ ...form, jobDate: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Job Type</label>
              <SmartSelect
                value={form.jobType}
                allowEmpty={false}
                options={[
                  { value: "CUTTING", label: "CUTTING" },
                  { value: "STITCHING_CMT", label: "STITCHING_CMT" },
                  { value: "PRINTING", label: "PRINTING" },
                  { value: "EMBROIDERY", label: "EMBROIDERY" },
                  { value: "FINISHING", label: "FINISHING" },
                ]}
                onChange={(val) => setForm({ ...form, jobType: String(val) })}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Order *</label>
              <SmartSelect
                value={form.orderId}
                allowEmpty={false}
                placeholder="Select Order..."
                options={orders.map(orderToSmartOption)}
                onChange={(val) => setForm({ ...form, orderId: Number(val) })}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Process *</label>
              <SmartSelect
                value={form.processId}
                allowEmpty={false}
                placeholder="Select Process..."
                options={processes.map((p) => ({ value: p.id, label: p.name }))}
                onChange={(val) => {
                  const nextProcessId = Number(val);
                  const validParties = filterPartiesByRole(parties, "JOB_WORKER", nextProcessId);
                  const partyValid = validParties.some((p) => p.id === form.partyId);
                  setForm({
                    ...form,
                    processId: nextProcessId,
                    partyId: partyValid ? form.partyId : 0,
                  });
                }}
                quickAdd={{
                  catalogType: "processes",
                  extraPayload: { category: "GARMENT_CMT" },
                  placeholderLabel: "process",
                  onCreated: (c) => {
                    setProcesses((prev) =>
                      prev.some((x) => x.id === c.id)
                        ? prev
                        : [...prev, { ...c, category: "GARMENT_CMT" }]
                    );
                    setForm((prev) => ({ ...prev, processId: c.id }));
                  },
                }}
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Execution Mode</label>
              <SmartSelect
                value={form.isInside ? "IN" : "OUT"}
                allowEmpty={false}
                options={[
                  { value: "IN", label: "Inside Production Line" },
                  { value: "OUT", label: "Outside Job-Work Party" },
                ]}
                onChange={(val) => setForm({ ...form, isInside: val === "IN" })}
              />
            </div>
            {form.isInside ? (
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Production Line</label>
                <SmartSelect
                  value={form.productionLineId}
                  emptyOptionLabel="None"
                  placeholder="Select Line..."
                  options={lines.map((l) => ({ value: l.id, label: l.name }))}
                  onChange={(val) => setForm({ ...form, productionLineId: Number(val) || 0 })}
                  quickAdd={{
                    catalogType: "production_lines",
                    placeholderLabel: "line",
                    onCreated: (c) => {
                      setLines((prev) => (prev.some((x) => x.id === c.id) ? prev : [...prev, c]));
                      setForm((prev) => ({ ...prev, productionLineId: c.id }));
                    },
                  }}
                />
              </div>
            ) : (
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">CMT Contractor</label>
                <SmartSelect
                  value={form.partyId}
                  emptyOptionLabel="None"
                  placeholder="Select Party..."
                  options={filterPartiesByRole(parties, "JOB_WORKER", form.processId).map((p) => ({
                    value: p.id,
                    label: p.name,
                  }))}
                  onChange={(val) => setForm({ ...form, partyId: Number(val) || 0 })}
                />
              </div>
            )}
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Garment Type</label>
              <SmartSelect
                value={form.garmentTypeId}
                emptyOptionLabel="None"
                placeholder="Optional"
                options={garmentTypes.map((g) => ({ value: g.id, label: g.name }))}
                onChange={(val) => setForm({ ...form, garmentTypeId: Number(val) || 0 })}
                quickAdd={{
                  catalogType: "garment_types",
                  placeholderLabel: "garment type",
                  onCreated: (c) => {
                    setGarmentTypes((prev) => (prev.some((x) => x.id === c.id) ? prev : [...prev, c]));
                    setForm((prev) => ({ ...prev, garmentTypeId: c.id }));
                  },
                }}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Default Rate/Pc (₹)</label>
              <input
                type="number"
                step="0.01"
                placeholder="e.g. 25.00"
                value={form.ratePerPc}
                onChange={(e) => setForm({ ...form, ratePerPc: sanitizeNumericInput(e.target.value, true) })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
              />
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex justify-between items-center">
              <span className="text-xs font-semibold text-slate-600">Quantity Breakdown</span>
              <button
                type="button"
                onClick={() =>
                  setForm({
                    ...form,
                    items: [...form.items, { colorComboId: 0, sizeId: 0, qtyPcs: "", ratePerPc: form.ratePerPc }],
                  })
                }
                className="text-xs text-blue-600 hover:underline"
              >
                + Add Line
              </button>
            </div>
            {form.items.map((item, idx) => (
              <div key={idx} className="grid grid-cols-2 sm:grid-cols-[1fr_1fr_0.9fr_0.9fr_auto] gap-2 items-end">
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-0.5">Color Combo</label>
                  <SmartSelect
                    compact
                    value={item.colorComboId}
                    emptyOptionLabel="None"
                    placeholder="Select Combo..."
                    options={colorCombos.map((c) => ({ value: c.id, label: c.name }))}
                    onChange={(val) => {
                      const next = [...form.items];
                      next[idx].colorComboId = Number(val) || 0;
                      setForm({ ...form, items: next });
                    }}
                    quickAdd={{
                      catalogType: "color_combos",
                      placeholderLabel: "color combo",
                      onCreated: (c) => {
                        setColorCombos((prev) => (prev.some((x) => x.id === c.id) ? prev : [...prev, c]));
                        const next = [...form.items];
                        next[idx].colorComboId = c.id;
                        setForm({ ...form, items: next });
                      },
                    }}
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-0.5">Size</label>
                  <SmartSelect
                    compact
                    value={item.sizeId}
                    emptyOptionLabel="None"
                    placeholder="Select Size..."
                    options={sizes.map((s) => ({ value: s.id, label: s.name }))}
                    onChange={(val) => {
                      const next = [...form.items];
                      next[idx].sizeId = Number(val) || 0;
                      setForm({ ...form, items: next });
                    }}
                    quickAdd={{
                      catalogType: "sizes",
                      placeholderLabel: "size",
                      onCreated: (c) => {
                        setSizes((prev) => (prev.some((x) => x.id === c.id) ? prev : [...prev, c]));
                        const next = [...form.items];
                        next[idx].sizeId = c.id;
                        setForm({ ...form, items: next });
                      },
                    }}
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-0.5">Order Qty (Pcs) *</label>
                  <input
                    type="number"
                    min={1}
                    value={item.qtyPcs}
                    onChange={(e) => {
                      const next = [...form.items];
                      next[idx].qtyPcs = sanitizeNumericInput(e.target.value, false);
                      setForm({ ...form, items: next });
                    }}
                    placeholder="e.g. 250"
                    className="w-full px-2 py-1.5 border border-slate-300 rounded text-xs"
                    required
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-0.5">Rate / Pc (₹)</label>
                  <input
                    type="number"
                    step="0.01"
                    value={item.ratePerPc}
                    onChange={(e) => {
                      const next = [...form.items];
                      next[idx].ratePerPc = sanitizeNumericInput(e.target.value, true);
                      setForm({ ...form, items: next });
                    }}
                    placeholder="e.g. 25.00"
                    className="w-full px-2 py-1.5 border border-slate-300 rounded text-xs"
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
            <Save className="w-4 h-4" /> Issue Work Order
          </button>
        </form>
      )}

      <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-slate-600">
            <tr>
              <th className="px-4 py-2.5 text-left">Job No</th>
              <th className="px-4 py-2.5 text-left">Date</th>
              <th className="px-4 py-2.5 text-left">Type</th>
              <th className="px-4 py-2.5 text-left">Line / Party</th>
              <th className="px-4 py-2.5 text-left">Order</th>
              <th className="px-4 py-2.5 text-left">Process</th>
              <th className="px-4 py-2.5 text-right">Qty Pcs</th>
              <th className="px-4 py-2.5 text-right">Rate/Pc</th>
              <th className="px-4 py-2.5 text-left">Status</th>
              <th className="px-4 py-2.5 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {jobOrders.map((j) => {
              const totalPcs = j.items.reduce((s, i) => s + i.qtyPcs, 0);
              return (
                <tr key={j.id} className="hover:bg-slate-50">
                  <td className="px-4 py-2.5 font-mono font-medium text-blue-700">{j.jobNo}</td>
                  <td className="px-4 py-2.5">{formatDate(j.jobDate)}</td>
                  <td className="px-4 py-2.5">{j.jobType}</td>
                  <td className="px-4 py-2.5">{j.isInside ? j.lineName ?? "In-House" : j.partyName ?? "—"}</td>
                  <td className="px-4 py-2.5 font-mono">{j.orderNo}</td>
                  <td className="px-4 py-2.5">{j.processName}</td>
                  <td className="px-4 py-2.5 text-right font-semibold">{totalPcs}</td>
                  <td className="px-4 py-2.5 text-right">₹{formatNumber(j.ratePerPc, 2)}</td>
                  <td className="px-4 py-2.5 w-36">
                    <SmartSelect
                      compact
                      allowEmpty={false}
                      value={j.status}
                      options={[
                        { value: "OPEN", label: "OPEN" },
                        { value: "IN_PROGRESS", label: "IN_PROGRESS" },
                        { value: "COMPLETED", label: "COMPLETED" },
                        { value: "CLOSED", label: "CLOSED" },
                      ]}
                      onChange={(val) => updateStatus(j, String(val))}
                    />
                  </td>
                  <td className="px-4 py-2.5 text-right">
                    <Link
                      href={`/production/job-orders/${j.id}/print`}
                      className="inline-flex items-center gap-1 text-xs text-slate-700 hover:text-blue-700"
                    >
                      <Printer className="w-3.5 h-3.5" /> A4 Order
                    </Link>
                  </td>
                </tr>
              );
            })}
            {jobOrders.length === 0 && (
              <tr>
                <td colSpan={10} className="px-4 py-8 text-center text-slate-400">
                  No production work orders issued yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
