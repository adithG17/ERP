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

interface MovementRow {
  id: number;
  docNo: string;
  docDate: string;
  movementType: string;
  isInside: boolean;
  partyName: string | null;
  lineName: string | null;
  orderNo: string | null;
  toProcessName: string | null;
  bundles: number;
  weightKgs: string;
  bundleCode: string | null;
  items: { goodQty: number; mistakeQty: number }[];
}

interface WipBalanceRow {
  orderNo: string | null;
  styleNo: string | null;
  processName: string | null;
  colorComboName: string | null;
  sizeName: string | null;
  isBitPcs: boolean;
  isRejected: boolean;
  balancePcs: number;
}

export default function PieceMovementsPage() {
  const [tab, setTab] = useState<"MOVEMENTS" | "WIP">("MOVEMENTS");
  const [movements, setMovements] = useState<MovementRow[]>([]);
  const [wipBalances, setWipBalances] = useState<WipBalanceRow[]>([]);

  const [orders, setOrders] = useState<OrderOptionItem[]>([]);
  const [parties, setParties] = useState<PartyLookup[]>([]);
  const [lines, setLines] = useState<Lookup[]>([]);
  const [shifts, setShifts] = useState<Lookup[]>([]);
  const [processes, setProcesses] = useState<ProcessLookup[]>([]);
  const [colorCombos, setColorCombos] = useState<Lookup[]>([]);
  const [sizes, setSizes] = useState<Lookup[]>([]);

  const [creating, setCreating] = useState(false);
  const toast = useToast();

  const [form, setForm] = useState({
    docDate: new Date().toISOString().slice(0, 10),
    movementType: "PIECE_DELIVERY",
    isInside: true,
    partyId: 0,
    productionLineId: 0,
    shiftId: 0,
    orderId: 0,
    fromProcessId: 0,
    toProcessId: 0,
    bundles: "",
    weightKgs: "",
    partyDcNo: "",
    vehicleNo: "",
    bundleCode: "",
    remarks: "",
    items: [{ colorComboId: 0, sizeId: 0, goodQty: "", mistakeQty: "", ratePerPc: "" }],
  });

  async function reload() {
    const res = await fetch("/api/v1/production/pieces");
    if (res.ok) {
      const data = await res.json();
      setMovements(data.movements);
      setWipBalances(data.wipBalances);
    }
  }

  useEffect(() => {
    Promise.all([
      fetch("/api/v1/production/pieces").then((r) => (r.ok ? r.json() : null)),
      fetch("/api/v1/masters/bootstrap").then((r) => (r.ok ? r.json() : null)),
      fetch("/api/v1/merchandising/orders").then((r) => (r.ok ? r.json() : null)),
    ]).then(([pData, bData, oData]) => {
      if (pData) {
        setMovements(pData.movements);
        setWipBalances(pData.wipBalances);
      }
      if (bData) {
        setParties(bData.parties ?? []);
        setLines(bData.productionLines ?? []);
        setShifts(bData.shifts ?? []);
        setProcesses(filterProcessesByCategory(bData.processes ?? [], "GARMENT_CMT"));
        setColorCombos(bData.colorCombos ?? []);
        setSizes(bData.sizes ?? []);
      }
      if (oData) setOrders(oData.orders ?? []);
    });
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/v1/production/pieces", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...form,
        partyId: form.partyId || null,
        productionLineId: form.productionLineId || null,
        shiftId: form.shiftId || null,
        fromProcessId: form.fromProcessId || null,
        bundles: Number(form.bundles || 0),
        weightKgs: form.weightKgs || "0",
        partyDcNo: form.partyDcNo || null,
        vehicleNo: form.vehicleNo || null,
        bundleCode: form.bundleCode || null,
        remarks: form.remarks || null,
        items: form.items.map((i) => ({
          colorComboId: i.colorComboId || null,
          sizeId: i.sizeId || null,
          goodQty: Number(i.goodQty || 0),
          mistakeQty: Number(i.mistakeQty || 0),
          ratePerPc: i.ratePerPc || "0",
        })),
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      toast.error(data.error ?? "Failed to post piece movement");
      return;
    }
    toast.success(`Piece Document ${data.movement.docNo} posted to WIP ledger`);
    setCreating(false);
    await reload();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Piece Movements & WIP Stock</h1>
          <p className="text-sm text-slate-500">
            Track piece/bit deliveries, floor receipts, bundle tags, and process-wise WIP balance
          </p>
        </div>
        <button
          onClick={() => setCreating(true)}
          className="inline-flex items-center gap-1.5 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-medium"
        >
          <Plus className="w-4 h-4" /> New Piece Entry
        </button>
      </div>

      {creating && (
        <form onSubmit={handleSubmit} className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold">Post Piece / Bit Movement</h2>
            <button type="button" onClick={() => setCreating(false)} className="text-slate-400">
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Doc Date</label>
              <input
                type="date"
                value={form.docDate}
                onChange={(e) => setForm({ ...form, docDate: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Movement Type</label>
              <SmartSelect
                value={form.movementType}
                allowEmpty={false}
                options={[
                  { value: "PIECE_DELIVERY", label: "PIECE_DELIVERY (Issue to Dept/Party)" },
                  { value: "PIECE_RECEIPT", label: "PIECE_RECEIPT (Receive Completed)" },
                  { value: "BIT_DELIVERY", label: "BIT_DELIVERY (Cut Panel Issue)" },
                  { value: "BIT_RECEIPT", label: "BIT_RECEIPT (Panel Receipt)" },
                ]}
                onChange={(val) => setForm({ ...form, movementType: String(val) })}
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
              <label className="block text-xs font-medium text-slate-600 mb-1">From Process</label>
              <SmartSelect
                value={form.fromProcessId}
                emptyOptionLabel="None"
                placeholder="Optional (e.g. Cutting)"
                options={processes.map((p) => ({ value: p.id, label: p.name }))}
                onChange={(val) => setForm({ ...form, fromProcessId: Number(val) || 0 })}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">To Process *</label>
              <SmartSelect
                value={form.toProcessId}
                allowEmpty={false}
                placeholder="Select Process..."
                options={processes.map((p) => ({ value: p.id, label: p.name }))}
                onChange={(val) => {
                  const nextProcessId = Number(val);
                  const validParties = filterPartiesByRole(parties, "JOB_WORKER", nextProcessId);
                  const partyValid = validParties.some((p) => p.id === form.partyId);
                  setForm({
                    ...form,
                    toProcessId: nextProcessId,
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
                    setForm((prev) => ({ ...prev, toProcessId: c.id }));
                  },
                }}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Mode</label>
              <SmartSelect
                value={form.isInside ? "IN" : "OUT"}
                allowEmpty={false}
                options={[
                  { value: "IN", label: "Inside Line" },
                  { value: "OUT", label: "Outside Job-Work" },
                ]}
                onChange={(val) => setForm({ ...form, isInside: val === "IN" })}
              />
            </div>
            {form.isInside ? (
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Line</label>
                <SmartSelect
                  value={form.productionLineId}
                  emptyOptionLabel="None"
                  placeholder="Optional"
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
                <label className="block text-xs font-medium text-slate-600 mb-1">Party</label>
                <SmartSelect
                  value={form.partyId}
                  emptyOptionLabel="None"
                  placeholder="Select Party..."
                  options={filterPartiesByRole(parties, "JOB_WORKER", form.toProcessId).map((p) => ({
                    value: p.id,
                    label: p.name,
                  }))}
                  onChange={(val) => setForm({ ...form, partyId: Number(val) || 0 })}
                />
              </div>
            )}
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Shift</label>
              <SmartSelect
                value={form.shiftId}
                emptyOptionLabel="None"
                placeholder="Optional"
                options={shifts.map((s) => ({ value: s.id, label: s.name }))}
                onChange={(val) => setForm({ ...form, shiftId: Number(val) || 0 })}
                quickAdd={{
                  catalogType: "shifts",
                  placeholderLabel: "shift",
                  onCreated: (c) => {
                    setShifts((prev) => (prev.some((x) => x.id === c.id) ? prev : [...prev, c]));
                    setForm((prev) => ({ ...prev, shiftId: c.id }));
                  },
                }}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Bundles</label>
              <input
                type="number"
                placeholder="e.g. 5"
                value={form.bundles}
                onChange={(e) => setForm({ ...form, bundles: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Bundle / PMS Tag</label>
              <input
                value={form.bundleCode}
                onChange={(e) => setForm({ ...form, bundleCode: e.target.value })}
                placeholder="e.g. BDL-001"
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Party DC No</label>
              <input
                value={form.partyDcNo}
                onChange={(e) => setForm({ ...form, partyDcNo: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Vehicle No</label>
              <input
                value={form.vehicleNo}
                onChange={(e) => setForm({ ...form, vehicleNo: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
              />
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex justify-between items-center">
              <span className="text-xs font-semibold text-slate-600">Piece Lines</span>
              <button
                type="button"
                onClick={() =>
                  setForm({
                    ...form,
                    items: [...form.items, { colorComboId: 0, sizeId: 0, goodQty: "", mistakeQty: "", ratePerPc: "" }],
                  })
                }
                className="text-xs text-blue-600 hover:underline"
              >
                + Add Line
              </button>
            </div>
            {form.items.map((item, idx) => (
              <div key={idx} className="grid grid-cols-2 sm:grid-cols-[1fr_0.9fr_0.9fr_0.9fr_0.9fr_auto] gap-2 items-end">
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
                  <label className="block text-[11px] font-medium text-slate-600 mb-0.5">Good Qty (Pcs) *</label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={item.goodQty}
                    onChange={(e) => {
                      const next = [...form.items];
                      next[idx].goodQty = sanitizeNumericInput(e.target.value, false);
                      setForm({ ...form, items: next });
                    }}
                    placeholder="e.g. 200"
                    className="w-full px-2 py-1.5 border border-slate-300 rounded text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-0.5">Mistake Qty (Pcs)</label>
                  <input
                    type="number"
                    min={0}
                    value={item.mistakeQty}
                    onChange={(e) => {
                      const next = [...form.items];
                      next[idx].mistakeQty = sanitizeNumericInput(e.target.value, false);
                      setForm({ ...form, items: next });
                    }}
                    placeholder="e.g. 0"
                    className="w-full px-2 py-1.5 border border-slate-300 rounded text-xs"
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
                    placeholder="e.g. 18.00"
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
            <Save className="w-4 h-4" /> Post Movement
          </button>
        </form>
      )}

      <div className="flex gap-2 border-b border-slate-200">
        <button
          onClick={() => setTab("MOVEMENTS")}
          className={`px-4 py-2 text-sm font-medium border-b-2 ${
            tab === "MOVEMENTS" ? "border-blue-600 text-blue-700" : "border-transparent text-slate-500"
          }`}
        >
          Piece DCs & Receipts ({movements.length})
        </button>
        <button
          onClick={() => setTab("WIP")}
          className={`px-4 py-2 text-sm font-medium border-b-2 ${
            tab === "WIP" ? "border-blue-600 text-blue-700" : "border-transparent text-slate-500"
          }`}
        >
          Live Process WIP Stock ({wipBalances.length})
        </button>
      </div>

      {tab === "MOVEMENTS" ? (
        <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-slate-600">
              <tr>
                <th className="px-4 py-2.5 text-left">Doc No</th>
                <th className="px-4 py-2.5 text-left">Date</th>
                <th className="px-4 py-2.5 text-left">Type</th>
                <th className="px-4 py-2.5 text-left">Order</th>
                <th className="px-4 py-2.5 text-left">Process</th>
                <th className="px-4 py-2.5 text-left">Line / Party</th>
                <th className="px-4 py-2.5 text-right">Good Pcs</th>
                <th className="px-4 py-2.5 text-right">Mistake</th>
                <th className="px-4 py-2.5 text-right">Wgt (Kg)</th>
                <th className="px-4 py-2.5 text-right">Print</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {movements.map((m) => {
                const good = m.items.reduce((s, i) => s + i.goodQty, 0);
                const mistake = m.items.reduce((s, i) => s + i.mistakeQty, 0);
                return (
                  <tr key={m.id} className="hover:bg-slate-50">
                    <td className="px-4 py-2.5 font-mono font-medium text-blue-700">{m.docNo}</td>
                    <td className="px-4 py-2.5">{formatDate(m.docDate)}</td>
                    <td className="px-4 py-2.5">{m.movementType}</td>
                    <td className="px-4 py-2.5 font-mono">{m.orderNo}</td>
                    <td className="px-4 py-2.5">{m.toProcessName}</td>
                    <td className="px-4 py-2.5">{m.isInside ? m.lineName ?? "In-House" : m.partyName ?? "—"}</td>
                    <td className="px-4 py-2.5 text-right font-semibold">{good}</td>
                    <td className="px-4 py-2.5 text-right text-amber-700">{mistake}</td>
                    <td className="px-4 py-2.5 text-right">{formatNumber(m.weightKgs, 2)}</td>
                    <td className="px-4 py-2.5 text-right">
                      <Link
                        href={`/production/pieces/${m.id}/print`}
                        className="inline-flex items-center gap-1 text-xs text-slate-700 hover:text-blue-700"
                      >
                        <Printer className="w-3.5 h-3.5" /> A4 DC
                      </Link>
                    </td>
                  </tr>
                );
              })}
              {movements.length === 0 && (
                <tr>
                  <td colSpan={10} className="px-4 py-8 text-center text-slate-400">
                    No piece movements recorded yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-slate-600">
              <tr>
                <th className="px-4 py-2.5 text-left">Order</th>
                <th className="px-4 py-2.5 text-left">Style</th>
                <th className="px-4 py-2.5 text-left">Department / Process</th>
                <th className="px-4 py-2.5 text-left">Color Combo</th>
                <th className="px-4 py-2.5 text-left">Size</th>
                <th className="px-4 py-2.5 text-left">Classification</th>
                <th className="px-4 py-2.5 text-right">WIP Balance Pcs</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {wipBalances.map((w, idx) => (
                <tr key={idx} className="hover:bg-slate-50">
                  <td className="px-4 py-2.5 font-mono">{w.orderNo}</td>
                  <td className="px-4 py-2.5">{w.styleNo ?? "—"}</td>
                  <td className="px-4 py-2.5 font-medium">{w.processName ?? "CUTTING_FLOOR"}</td>
                  <td className="px-4 py-2.5">{w.colorComboName ?? "Assorted"}</td>
                  <td className="px-4 py-2.5">{w.sizeName ?? "All"}</td>
                  <td className="px-4 py-2.5">
                    {w.isRejected ? "Mistake/Rej" : w.isBitPcs ? "Bit Panel" : "Good Pcs"}
                  </td>
                  <td className="px-4 py-2.5 text-right font-bold">{w.balancePcs}</td>
                </tr>
              ))}
              {wipBalances.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-slate-400">
                    WIP piece ledger is empty.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
