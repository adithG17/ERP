"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  Save,
  Plus,
  Trash2,
  Printer,
  Upload,
  AlertTriangle,
  RefreshCw,
  Check,
  X,
  ArrowLeft,
} from "lucide-react";
import { formatNumber } from "@/lib/utils";

interface LookupItem {
  id: number;
  name: string;
  code?: string;
  symbol?: string;
  exchangeRate?: string;
  isBuyer?: boolean;
  groupId?: number;
}

interface BootstrapLookups {
  parties: LookupItem[];
  merchandisers: LookupItem[];
  styles: LookupItem[];
  currencies: LookupItem[];
  sizes: LookupItem[];
  garmentTypes: LookupItem[];
  colorCombos: LookupItem[];
  colors: LookupItem[];
  portions: LookupItem[];
  fabrics: LookupItem[];
  yarnCounts: LookupItem[];
  diameters: LookupItem[];
  processes: LookupItem[];
  accessoryGroups: LookupItem[];
  accessories: LookupItem[];
  commercialHeads: LookupItem[];
  uoms: LookupItem[];
}

interface OrderHeader {
  id: number;
  orderNo: string;
  buyerRefNo: string | null;
  styleNo: string;
  orderDate: string;
  deliveryDate: string;
  buyerId: number;
  merchandiserId: number | null;
  styleId: number | null;
  orderType: string;
  classification: string;
  deliveryTerms: string | null;
  totalOrderQty: number;
  totalProdQty: number;
  prodExcessPct: string;
  cuffCollarExcessPct: string;
  cmtLossPct: string;
  saleRate: string;
  currencyId: number | null;
  conversionRate: string;
  status: string;
  budgetStatus: string;
  remarks: string | null;
  version: number;
}

interface QtyRow {
  colorComboId: number;
  sizeId: number;
  orderQty: number;
  prodQty: number;
  packQty: number;
  saleRate: string;
}

interface ConsumptionRow {
  garmentTypeId: number | null;
  portionId: number | null;
  fabricId: number;
  sizeId: number | null;
  knitDiaId: number | null;
  finishDiaId: number | null;
  greyGsm: number | null;
  finishGsm: number | null;
  pieceWeightGm: string;
  collarPieceWeightGm: string;
}

interface ProgramRow {
  processId: number;
  portionId: number | null;
  fabricId: number | null;
  yarnCountId: number | null;
  colorId: number | null;
  knitDiaId: number | null;
  finishDiaId: number | null;
  reqKgs: string;
  lossPct: string;
}

interface CmtRow {
  garmentTypeId: number | null;
  seqNo: number;
  processId: number;
  excessPct: string;
  ratePerPcs: string;
  rateType: string;
}

interface AccRow {
  garmentTypeId: number | null;
  accessoryGroupId: number | null;
  accessoryId: number;
  isSizeWise: boolean;
  isColorWise: boolean;
  consumption: string;
  perPcs: number;
  excessPct: string;
  budgetRate: string;
}

interface TaRow {
  category: "YARN_TO_FABRIC" | "ACCESSORIES" | "PRODUCTION";
  seqNo: number;
  processId: number | null;
  description: string;
  requiredQty: string;
  plannedStart: string;
  plannedEnd: string;
  status: "PENDING" | "IN_PROGRESS" | "COMPLETED" | "DELAYED";
  remarks: string;
}

interface AttachmentRow {
  id: number;
  fileName: string;
  filePath: string;
  mimeType: string;
  isPrimaryImage: boolean;
}

const TABS = [
  { key: "overview", label: "Overview & Photos" },
  { key: "matrix", label: "Qty Matrix" },
  { key: "consumption", label: "Fabric Consumption" },
  { key: "programs", label: "Programs & CMT" },
  { key: "accessories", label: "Accessory BOM" },
  { key: "budget", label: "Costing & Budget" },
  { key: "ta", label: "Time & Action" },
] as const;

export function OrderWorkspace({ orderId }: { orderId: number }) {
  const searchParams = useSearchParams();
  const initialTab = (searchParams.get("tab") as (typeof TABS)[number]["key"]) || "overview";

  const [tab, setTab] = useState<(typeof TABS)[number]["key"]>(initialTab);
  const [lookups, setLookups] = useState<BootstrapLookups | null>(null);
  const [order, setOrder] = useState<OrderHeader | null>(null);
  const [attachments, setAttachments] = useState<AttachmentRow[]>([]);
  const [qtyRows, setQtyRows] = useState<QtyRow[]>([]);
  const [consumptions, setConsumptions] = useState<ConsumptionRow[]>([]);
  const [programs, setPrograms] = useState<ProgramRow[]>([]);
  const [cmtSeq, setCmtSeq] = useState<CmtRow[]>([]);
  const [accRows, setAccRows] = useState<AccRow[]>([]);
  const [taRows, setTaRows] = useState<TaRow[]>([]);

  const [budgetStatus, setBudgetStatus] = useState("DRAFT");
  const [budgetVersion, setBudgetVersion] = useState<number | undefined>(undefined);
  const [fabBudLines, setFabBudLines] = useState<
    { processId: number | null; fabricId: number | null; yarnCountId: number | null; colorId: number | null; budgetQty: string; rate: string; perUnit: number }[]
  >([]);
  const [cmtBudLines, setCmtBudLines] = useState<
    { processId: number; qty: number; rate: string }[]
  >([]);
  const [comBudLines, setComBudLines] = useState<
    { commercialHeadId: number; ratePerPcs: string; amount: string }[]
  >([]);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [conflict, setConflict] = useState(false);

  async function loadAll() {
    setLoading(true);
    setConflict(false);
    const [bRes, oRes] = await Promise.all([
      fetch("/api/v1/masters/bootstrap"),
      fetch(`/api/v1/merchandising/orders/${orderId}`),
    ]);

    if (bRes.ok) {
      setLookups(await bRes.json());
    }
    if (oRes.ok) {
      const d = await oRes.json();
      setOrder(d.order);
      setAttachments(d.attachments ?? []);
      setQtyRows(d.qtyMatrix ?? []);
      setConsumptions(d.consumptions ?? []);
      setPrograms(d.programs ?? []);
      setCmtSeq(d.cmtSequence ?? []);
      setAccRows(d.accessories ?? []);
      setTaRows(
        (d.taTasks ?? []).map((t: TaRow) => ({
          ...t,
          plannedStart: t.plannedStart ?? "",
          plannedEnd: t.plannedEnd ?? "",
          remarks: t.remarks ?? "",
        }))
      );
      if (d.budget) {
        setBudgetStatus(d.budget.status);
        setBudgetVersion(d.budget.version);
        setFabBudLines(d.budget.fabricLines ?? []);
        setCmtBudLines(d.budget.cmtLines ?? []);
        setComBudLines(d.budget.commercialLines ?? []);
      }
    }
    setLoading(false);
  }

  useEffect(() => {
    let active = true;
    Promise.all([
      fetch("/api/v1/masters/bootstrap").then((r) => (r.ok ? r.json() : null)),
      fetch(`/api/v1/merchandising/orders/${orderId}`).then((r) => (r.ok ? r.json() : null)),
    ]).then(([bData, d]) => {
      if (!active) return;
      if (bData) setLookups(bData);
      if (d) {
        setOrder(d.order);
        setAttachments(d.attachments ?? []);
        setQtyRows(d.qtyMatrix ?? []);
        setConsumptions(d.consumptions ?? []);
        setPrograms(d.programs ?? []);
        setCmtSeq(d.cmtSequence ?? []);
        setAccRows(d.accessories ?? []);
        setTaRows(
          (d.taTasks ?? []).map((t: TaRow) => ({
            ...t,
            plannedStart: t.plannedStart ?? "",
            plannedEnd: t.plannedEnd ?? "",
            remarks: t.remarks ?? "",
          }))
        );
        if (d.budget) {
          setBudgetStatus(d.budget.status);
          setBudgetVersion(d.budget.version);
          setFabBudLines(d.budget.fabricLines ?? []);
          setCmtBudLines(d.budget.cmtLines ?? []);
          setComBudLines(d.budget.commercialLines ?? []);
        }
      }
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [orderId]);

  async function saveSection(sectionPayload: Record<string, unknown>, label: string) {
    if (!order) return;
    setSaving(true);
    setMsg(null);
    setErr(null);
    setConflict(false);
    try {
      const res = await fetch(`/api/v1/merchandising/orders/${order.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...sectionPayload, version: order.version }),
      });
      const data = await res.json();
      if (res.status === 409) {
        setConflict(true);
        setErr(data.error);
        return;
      }
      if (!res.ok) throw new Error(data.error ?? "Save failed");
      setMsg(`${label} saved (rev v${data.order.version}).`);
      await loadAll();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Failed to save");
    } finally {
      setSaving(false);
    }
  }

  async function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file || !order) return;
    setErr(null);
    setMsg(null);
    const fd = new FormData();
    fd.append("file", file);
    fd.append("isPrimaryImage", String(attachments.length === 0));
    const res = await fetch(`/api/v1/merchandising/orders/${order.id}/attachments`, {
      method: "POST",
      body: fd,
    });
    const data = await res.json();
    if (!res.ok) {
      setErr(data.error ?? "Upload failed");
      return;
    }
    setMsg(`Uploaded ${data.attachment.fileName}`);
    await loadAll();
  }

  async function deleteAttachment(attachmentId: number) {
    if (!order) return;
    await fetch(
      `/api/v1/merchandising/orders/${order.id}/attachments?attachmentId=${attachmentId}`,
      { method: "DELETE" }
    );
    await loadAll();
  }

  async function saveBudget() {
    if (!order) return;
    setSaving(true);
    setErr(null);
    setMsg(null);
    try {
      const res = await fetch("/api/v1/merchandising/budgets", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderId: order.id,
          version: budgetVersion,
          fabricLines: fabBudLines,
          cmtLines: cmtBudLines,
          commercialLines: comBudLines,
        }),
      });
      const data = await res.json();
      if (res.status === 409) {
        setConflict(true);
        setErr(data.error);
        return;
      }
      if (!res.ok) throw new Error(data.error ?? "Failed to save budget");
      setMsg("Costing & budget saved.");
      await loadAll();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Error");
    } finally {
      setSaving(false);
    }
  }

  async function budgetWorkflow(action: "SUBMIT" | "APPROVE" | "REJECT" | "REOPEN") {
    if (!order) return;
    setErr(null);
    setMsg(null);
    const res = await fetch("/api/v1/merchandising/budgets", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ orderId: order.id, action }),
    });
    const data = await res.json();
    if (!res.ok) {
      setErr(data.error ?? "Budget action failed");
      return;
    }
    setMsg(`Budget ${data.budget.status}.`);
    await loadAll();
  }

  if (loading || !order || !lookups) {
    return <div className="p-8 text-sm text-slate-500">Loading order workspace...</div>;
  }

  const buyers = lookups.parties.filter((p) => p.isBuyer);
  const totalOrd = qtyRows.reduce((s, r) => s + Number(r.orderQty || 0), 0);
  const totalProd = qtyRows.reduce((s, r) => s + Number(r.prodQty || 0), 0);
  const totalFabKg = consumptions.reduce(
    (s, r) => s + (Number(r.pieceWeightGm || 0) * (totalProd || order.totalProdQty || order.totalOrderQty)) / 1000,
    0
  );

  const salesInr =
    (order.totalOrderQty || totalOrd) *
    Number(order.saleRate || 0) *
    Number(order.conversionRate || 1);
  const fabCost = fabBudLines.reduce(
    (s, l) => s + (Number(l.budgetQty || 0) * Number(l.rate || 0)) / (l.perUnit || 1),
    0
  );
  const cmtCost = cmtBudLines.reduce(
    (s, l) => s + Number(l.qty || 0) * Number(l.rate || 0),
    0
  );
  const comCost = comBudLines.reduce(
    (s, l) =>
      s +
      (Number(l.amount || 0) > 0
        ? Number(l.amount)
        : (order.totalOrderQty || totalOrd) * Number(l.ratePerPcs || 0)),
    0
  );
  const totalBudCost = fabCost + cmtCost + comCost;
  const estProfit = salesInr - totalBudCost;

  return (
    <div className="space-y-5">
      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link
            href="/merchandising/orders"
            className="rounded-lg border border-slate-200 bg-white p-2 text-slate-600 hover:bg-slate-50"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl font-bold text-slate-900">{order.orderNo}</h1>
              <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
                {order.status}
              </span>
              <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-semibold text-blue-700">
                Budget: {budgetStatus}
              </span>
              <span className="text-xs text-slate-400">v{order.version}</span>
            </div>
            <p className="text-xs text-slate-500">
              Style: {order.styleNo} • Ord Qty: {formatNumber(order.totalOrderQty, 0)} pcs • Prod Qty:{" "}
              {formatNumber(order.totalProdQty, 0)} pcs
            </p>
          </div>
        </div>
        <Link
          href={`/merchandising/orders/${order.id}/print`}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
        >
          <Printer className="h-4 w-4" /> Print A4 Order Sheet
        </Link>
      </div>

      {/* Optimistic Concurrency Conflict Warning */}
      {conflict && (
        <div className="rounded-xl border border-red-300 bg-red-50 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-sm font-medium text-red-800">
            <AlertTriangle className="h-5 w-5 shrink-0" />
            <span>
              Version Conflict: Another user updated this record while you were editing. Your changes were NOT overwritten.
            </span>
          </div>
          <button
            onClick={loadAll}
            className="inline-flex items-center gap-1.5 rounded-lg bg-red-700 px-3 py-1.5 text-xs font-semibold text-white cursor-pointer"
          >
            <RefreshCw className="h-3.5 w-3.5" /> Refresh Latest Data
          </button>
        </div>
      )}

      {msg && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2 text-sm text-emerald-800">
          {msg}
        </div>
      )}
      {err && !conflict && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-2 text-sm text-red-700">
          {err}
        </div>
      )}

      {/* Navigation Tabs */}
      <div className="flex overflow-x-auto gap-1.5 pb-1">
        {TABS.map((t) => (
          <button
            key={t.key}
            onClick={() => setTab(t.key)}
            className={`whitespace-nowrap rounded-lg px-3.5 py-2 text-xs font-semibold cursor-pointer ${
              tab === t.key
                ? "bg-slate-900 text-white"
                : "bg-white border border-slate-200 text-slate-700 hover:bg-slate-100"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* TAB 1: Overview & Photos */}
      {tab === "overview" && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 rounded-xl border border-slate-200 bg-white p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-900">Order Header Details</h2>
              <button
                disabled={saving}
                onClick={() =>
                  saveSection(
                    {
                      section: "header",
                      buyerRefNo: order.buyerRefNo,
                      styleNo: order.styleNo,
                      orderDate: order.orderDate,
                      deliveryDate: order.deliveryDate,
                      buyerId: order.buyerId,
                      merchandiserId: order.merchandiserId,
                      styleId: order.styleId,
                      orderType: order.orderType,
                      classification: order.classification,
                      deliveryTerms: order.deliveryTerms,
                      prodExcessPct: order.prodExcessPct,
                      cuffCollarExcessPct: order.cuffCollarExcessPct,
                      cmtLossPct: order.cmtLossPct,
                      saleRate: order.saleRate,
                      currencyId: order.currencyId,
                      conversionRate: order.conversionRate,
                      status: order.status,
                      remarks: order.remarks,
                    },
                    "Order header"
                  )
                }
                className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white cursor-pointer"
              >
                <Save className="h-3.5 w-3.5" /> Save Header
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Buyer</label>
                <select
                  value={order.buyerId}
                  onChange={(e) => setOrder({ ...order, buyerId: Number(e.target.value) })}
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-sm"
                >
                  {buyers.map((b) => (
                    <option key={b.id} value={b.id}>{b.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Style No</label>
                <input
                  value={order.styleNo}
                  onChange={(e) => setOrder({ ...order, styleNo: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Status</label>
                <select
                  value={order.status}
                  onChange={(e) => setOrder({ ...order, status: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-sm"
                >
                  {["DRAFT", "CONFIRMED", "IN_PRODUCTION", "CLOSED", "CANCELLED"].map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Order Date</label>
                <input
                  type="date"
                  value={order.orderDate}
                  onChange={(e) => setOrder({ ...order, orderDate: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Delivery Date</label>
                <input
                  type="date"
                  value={order.deliveryDate}
                  onChange={(e) => setOrder({ ...order, deliveryDate: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Prod Excess %</label>
                <input
                  type="number"
                  step="0.01"
                  value={order.prodExcessPct}
                  onChange={(e) => setOrder({ ...order, prodExcessPct: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Sale Rate / Pc</label>
                <input
                  type="number"
                  step="0.01"
                  value={order.saleRate}
                  onChange={(e) => setOrder({ ...order, saleRate: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Exchange Rate</label>
                <input
                  type="number"
                  step="0.01"
                  value={order.conversionRate}
                  onChange={(e) => setOrder({ ...order, conversionRate: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">Remarks</label>
                <input
                  value={order.remarks ?? ""}
                  onChange={(e) => setOrder({ ...order, remarks: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-sm"
                />
              </div>
            </div>
          </div>

          {/* Style Photos & Tech Packs */}
          <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-900">Style Photos &amp; Tech Packs</h2>
              <label className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer">
                <Upload className="h-3.5 w-3.5" /> Upload
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp,application/pdf"
                  onChange={handleFileUpload}
                  className="hidden"
                />
              </label>
            </div>
            {attachments.length === 0 ? (
              <p className="text-xs text-slate-500 py-6 text-center">
                No style photos or tech-pack PDFs uploaded yet.
              </p>
            ) : (
              <div className="space-y-3">
                {attachments.map((att) => (
                  <div
                    key={att.id}
                    className="rounded-lg border border-slate-200 p-2 flex items-center justify-between gap-2"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      {att.mimeType.startsWith("image/") && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={`/api/v1/files/${att.filePath}`}
                          alt={att.fileName}
                          className="h-12 w-12 rounded object-cover border border-slate-200"
                        />
                      )}
                      <a
                        href={`/api/v1/files/${att.filePath}`}
                        target="_blank"
                        rel="noreferrer"
                        className="truncate text-xs font-medium text-blue-700 hover:underline"
                      >
                        {att.fileName}
                      </a>
                    </div>
                    <button
                      onClick={() => deleteAttachment(att.id)}
                      className="p-1 text-slate-400 hover:text-red-600 cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: Qty Matrix */}
      {tab === "matrix" && (
        <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Color Combo × Size Quantity Matrix
              </h2>
              <p className="text-xs text-slate-500">
                Total Order: <b>{formatNumber(totalOrd, 0)}</b> pcs • Total Prod (+{order.prodExcessPct}%):{" "}
                <b>{formatNumber(totalProd, 0)}</b> pcs
              </p>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() =>
                  setQtyRows([
                    ...qtyRows,
                    {
                      colorComboId: lookups.colorCombos[0]?.id ?? 0,
                      sizeId: lookups.sizes[0]?.id ?? 0,
                      orderQty: 0,
                      prodQty: 0,
                      packQty: 0,
                      saleRate: order.saleRate,
                    },
                  ])
                }
                className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold"
              >
                <Plus className="h-3.5 w-3.5" /> Add Row
              </button>
              <button
                disabled={saving}
                onClick={() =>
                  saveSection({ section: "qty_matrix", rows: qtyRows }, "Quantity matrix")
                }
                className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-3.5 py-1.5 text-xs font-semibold text-white cursor-pointer"
              >
                <Save className="h-3.5 w-3.5" /> Save Matrix
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-left text-xs text-slate-500">
                  <th className="py-2 pr-3">Color Combo</th>
                  <th className="py-2 pr-3">Size</th>
                  <th className="py-2 pr-3">Order Qty</th>
                  <th className="py-2 pr-3">Prod Qty</th>
                  <th className="py-2 pr-3">Pack Qty</th>
                  <th className="py-2 pr-3">Sale Rate</th>
                  <th className="py-2"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {qtyRows.map((row, idx) => (
                  <tr key={idx}>
                    <td className="py-1.5 pr-3">
                      <select
                        value={row.colorComboId}
                        onChange={(e) => {
                          const next = [...qtyRows];
                          next[idx] = { ...row, colorComboId: Number(e.target.value) };
                          setQtyRows(next);
                        }}
                        className="rounded border border-slate-300 px-2 py-1.5 text-sm"
                      >
                        <option value={0}>Select Combo...</option>
                        {lookups.colorCombos.map((c) => (
                          <option key={c.id} value={c.id}>{c.name}</option>
                        ))}
                      </select>
                    </td>
                    <td className="py-1.5 pr-3">
                      <select
                        value={row.sizeId}
                        onChange={(e) => {
                          const next = [...qtyRows];
                          next[idx] = { ...row, sizeId: Number(e.target.value) };
                          setQtyRows(next);
                        }}
                        className="rounded border border-slate-300 px-2 py-1.5 text-sm"
                      >
                        <option value={0}>Size...</option>
                        {lookups.sizes.map((s) => (
                          <option key={s.id} value={s.id}>{s.name}</option>
                        ))}
                      </select>
                    </td>
                    <td className="py-1.5 pr-3">
                      <input
                        type="number"
                        min={0}
                        value={row.orderQty}
                        onChange={(e) => {
                          const oq = Number(e.target.value) || 0;
                          const pq = Math.round(oq * (1 + Number(order.prodExcessPct || 0) / 100));
                          const next = [...qtyRows];
                          next[idx] = { ...row, orderQty: oq, prodQty: pq };
                          setQtyRows(next);
                        }}
                        className="w-24 rounded border border-slate-300 px-2 py-1.5 text-sm"
                      />
                    </td>
                    <td className="py-1.5 pr-3">
                      <input
                        type="number"
                        min={0}
                        value={row.prodQty}
                        onChange={(e) => {
                          const next = [...qtyRows];
                          next[idx] = { ...row, prodQty: Number(e.target.value) || 0 };
                          setQtyRows(next);
                        }}
                        className="w-24 rounded border border-slate-300 px-2 py-1.5 text-sm"
                      />
                    </td>
                    <td className="py-1.5 pr-3">
                      <input
                        type="number"
                        min={0}
                        value={row.packQty}
                        onChange={(e) => {
                          const next = [...qtyRows];
                          next[idx] = { ...row, packQty: Number(e.target.value) || 0 };
                          setQtyRows(next);
                        }}
                        className="w-24 rounded border border-slate-300 px-2 py-1.5 text-sm"
                      />
                    </td>
                    <td className="py-1.5 pr-3">
                      <input
                        type="number"
                        step="0.01"
                        value={row.saleRate}
                        onChange={(e) => {
                          const next = [...qtyRows];
                          next[idx] = { ...row, saleRate: e.target.value };
                          setQtyRows(next);
                        }}
                        className="w-24 rounded border border-slate-300 px-2 py-1.5 text-sm"
                      />
                    </td>
                    <td className="py-1.5">
                      <button
                        type="button"
                        onClick={() => setQtyRows(qtyRows.filter((_, i) => i !== idx))}
                        className="text-slate-400 hover:text-red-600"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: Fabric Consumption */}
      {tab === "consumption" && (
        <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Portion-Wise Fabric Consumption &amp; GSM / Dia
              </h2>
              <p className="text-xs text-slate-500">
                Estimated total fabric weight: <b>{formatNumber(totalFabKg, 2)} kg</b>
              </p>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() =>
                  setConsumptions([
                    ...consumptions,
                    {
                      garmentTypeId: null,
                      portionId: lookups.portions[0]?.id ?? null,
                      fabricId: lookups.fabrics[0]?.id ?? 0,
                      sizeId: null,
                      knitDiaId: null,
                      finishDiaId: null,
                      greyGsm: 160,
                      finishGsm: 180,
                      pieceWeightGm: "150",
                      collarPieceWeightGm: "0",
                    },
                  ])
                }
                className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold"
              >
                <Plus className="h-3.5 w-3.5" /> Add Portion
              </button>
              <button
                disabled={saving}
                onClick={() =>
                  saveSection({ section: "consumption", rows: consumptions }, "Fabric consumption")
                }
                className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-3.5 py-1.5 text-xs font-semibold text-white cursor-pointer"
              >
                <Save className="h-3.5 w-3.5" /> Save Consumption
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-left text-slate-500">
                  <th className="py-2 pr-2">Portion</th>
                  <th className="py-2 pr-2">Fabric</th>
                  <th className="py-2 pr-2">Knit Dia</th>
                  <th className="py-2 pr-2">Fin Dia</th>
                  <th className="py-2 pr-2">G.GSM</th>
                  <th className="py-2 pr-2">F.GSM</th>
                  <th className="py-2 pr-2">Pcs Wgt (gm)</th>
                  <th className="py-2"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {consumptions.map((row, idx) => (
                  <tr key={idx}>
                    <td className="py-1.5 pr-2">
                      <select
                        value={row.portionId ?? ""}
                        onChange={(e) => {
                          const next = [...consumptions];
                          next[idx] = { ...row, portionId: e.target.value ? Number(e.target.value) : null };
                          setConsumptions(next);
                        }}
                        className="rounded border border-slate-300 px-2 py-1"
                      >
                        <option value="">All</option>
                        {lookups.portions.map((p) => (
                          <option key={p.id} value={p.id}>{p.name}</option>
                        ))}
                      </select>
                    </td>
                    <td className="py-1.5 pr-2">
                      <select
                        value={row.fabricId}
                        onChange={(e) => {
                          const next = [...consumptions];
                          next[idx] = { ...row, fabricId: Number(e.target.value) };
                          setConsumptions(next);
                        }}
                        className="rounded border border-slate-300 px-2 py-1"
                      >
                        {lookups.fabrics.map((f) => (
                          <option key={f.id} value={f.id}>{f.name}</option>
                        ))}
                      </select>
                    </td>
                    <td className="py-1.5 pr-2">
                      <select
                        value={row.knitDiaId ?? ""}
                        onChange={(e) => {
                          const next = [...consumptions];
                          next[idx] = { ...row, knitDiaId: e.target.value ? Number(e.target.value) : null };
                          setConsumptions(next);
                        }}
                        className="rounded border border-slate-300 px-2 py-1"
                      >
                        <option value="">—</option>
                        {lookups.diameters.map((d) => (
                          <option key={d.id} value={d.id}>{d.name}</option>
                        ))}
                      </select>
                    </td>
                    <td className="py-1.5 pr-2">
                      <select
                        value={row.finishDiaId ?? ""}
                        onChange={(e) => {
                          const next = [...consumptions];
                          next[idx] = { ...row, finishDiaId: e.target.value ? Number(e.target.value) : null };
                          setConsumptions(next);
                        }}
                        className="rounded border border-slate-300 px-2 py-1"
                      >
                        <option value="">—</option>
                        {lookups.diameters.map((d) => (
                          <option key={d.id} value={d.id}>{d.name}</option>
                        ))}
                      </select>
                    </td>
                    <td className="py-1.5 pr-2">
                      <input
                        type="number"
                        value={row.greyGsm ?? ""}
                        onChange={(e) => {
                          const next = [...consumptions];
                          next[idx] = { ...row, greyGsm: e.target.value ? Number(e.target.value) : null };
                          setConsumptions(next);
                        }}
                        className="w-16 rounded border border-slate-300 px-2 py-1"
                      />
                    </td>
                    <td className="py-1.5 pr-2">
                      <input
                        type="number"
                        value={row.finishGsm ?? ""}
                        onChange={(e) => {
                          const next = [...consumptions];
                          next[idx] = { ...row, finishGsm: e.target.value ? Number(e.target.value) : null };
                          setConsumptions(next);
                        }}
                        className="w-16 rounded border border-slate-300 px-2 py-1"
                      />
                    </td>
                    <td className="py-1.5 pr-2">
                      <input
                        type="number"
                        step="0.01"
                        value={row.pieceWeightGm}
                        onChange={(e) => {
                          const next = [...consumptions];
                          next[idx] = { ...row, pieceWeightGm: e.target.value };
                          setConsumptions(next);
                        }}
                        className="w-20 rounded border border-slate-300 px-2 py-1"
                      />
                    </td>
                    <td className="py-1.5">
                      <button
                        type="button"
                        onClick={() => setConsumptions(consumptions.filter((_, i) => i !== idx))}
                        className="text-slate-400 hover:text-red-600"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 4: Programs & CMT */}
      {tab === "programs" && (
        <div className="space-y-5">
          <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-900">
                Yarn-to-Fabric Programs &amp; Garment CMT Sequence
              </h2>
              <button
                disabled={saving}
                onClick={() =>
                  saveSection(
                    { section: "programs_and_cmt", programs, cmtSequence: cmtSeq },
                    "Programs & CMT sequence"
                  )
                }
                className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-3.5 py-1.5 text-xs font-semibold text-white cursor-pointer"
              >
                <Save className="h-3.5 w-3.5" /> Save Both
              </button>
            </div>

            <div className="flex items-center justify-between pt-2">
              <span className="text-xs font-semibold text-slate-700">Yarn / Fabric Process Programs</span>
              <button
                type="button"
                onClick={() =>
                  setPrograms([
                    ...programs,
                    {
                      processId: lookups.processes[0]?.id ?? 0,
                      portionId: null,
                      fabricId: lookups.fabrics[0]?.id ?? null,
                      yarnCountId: lookups.yarnCounts[0]?.id ?? null,
                      colorId: null,
                      knitDiaId: null,
                      finishDiaId: null,
                      reqKgs: "0",
                      lossPct: "0",
                    },
                  ])
                }
                className="text-xs font-medium text-blue-700 hover:underline"
              >
                + Add Fabric Program
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-left text-slate-500">
                    <th className="py-1.5 pr-2">Process</th>
                    <th className="py-1.5 pr-2">Fabric</th>
                    <th className="py-1.5 pr-2">Yarn Count</th>
                    <th className="py-1.5 pr-2">Color</th>
                    <th className="py-1.5 pr-2">Req Kgs</th>
                    <th className="py-1.5 pr-2">Loss %</th>
                    <th className="py-1.5"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {programs.map((p, idx) => (
                    <tr key={idx}>
                      <td className="py-1.5 pr-2">
                        <select
                          value={p.processId}
                          onChange={(e) => {
                            const next = [...programs];
                            next[idx] = { ...p, processId: Number(e.target.value) };
                            setPrograms(next);
                          }}
                          className="rounded border border-slate-300 px-2 py-1"
                        >
                          {lookups.processes.map((pr) => (
                            <option key={pr.id} value={pr.id}>{pr.name}</option>
                          ))}
                        </select>
                      </td>
                      <td className="py-1.5 pr-2">
                        <select
                          value={p.fabricId ?? ""}
                          onChange={(e) => {
                            const next = [...programs];
                            next[idx] = { ...p, fabricId: e.target.value ? Number(e.target.value) : null };
                            setPrograms(next);
                          }}
                          className="rounded border border-slate-300 px-2 py-1"
                        >
                          <option value="">—</option>
                          {lookups.fabrics.map((f) => (
                            <option key={f.id} value={f.id}>{f.name}</option>
                          ))}
                        </select>
                      </td>
                      <td className="py-1.5 pr-2">
                        <select
                          value={p.yarnCountId ?? ""}
                          onChange={(e) => {
                            const next = [...programs];
                            next[idx] = { ...p, yarnCountId: e.target.value ? Number(e.target.value) : null };
                            setPrograms(next);
                          }}
                          className="rounded border border-slate-300 px-2 py-1"
                        >
                          <option value="">—</option>
                          {lookups.yarnCounts.map((y) => (
                            <option key={y.id} value={y.id}>{y.name}</option>
                          ))}
                        </select>
                      </td>
                      <td className="py-1.5 pr-2">
                        <select
                          value={p.colorId ?? ""}
                          onChange={(e) => {
                            const next = [...programs];
                            next[idx] = { ...p, colorId: e.target.value ? Number(e.target.value) : null };
                            setPrograms(next);
                          }}
                          className="rounded border border-slate-300 px-2 py-1"
                        >
                          <option value="">Grey</option>
                          {lookups.colors.map((c) => (
                            <option key={c.id} value={c.id}>{c.name}</option>
                          ))}
                        </select>
                      </td>
                      <td className="py-1.5 pr-2">
                        <input
                          type="number"
                          step="0.001"
                          value={p.reqKgs}
                          onChange={(e) => {
                            const next = [...programs];
                            next[idx] = { ...p, reqKgs: e.target.value };
                            setPrograms(next);
                          }}
                          className="w-20 rounded border border-slate-300 px-2 py-1"
                        />
                      </td>
                      <td className="py-1.5 pr-2">
                        <input
                          type="number"
                          step="0.01"
                          value={p.lossPct}
                          onChange={(e) => {
                            const next = [...programs];
                            next[idx] = { ...p, lossPct: e.target.value };
                            setPrograms(next);
                          }}
                          className="w-16 rounded border border-slate-300 px-2 py-1"
                        />
                      </td>
                      <td className="py-1.5">
                        <button
                          type="button"
                          onClick={() => setPrograms(programs.filter((_, i) => i !== idx))}
                          className="text-slate-400 hover:text-red-600"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex items-center justify-between pt-4 border-t border-slate-200">
              <span className="text-xs font-semibold text-slate-700">Garment CMT Process Sequence</span>
              <button
                type="button"
                onClick={() =>
                  setCmtSeq([
                    ...cmtSeq,
                    {
                      garmentTypeId: null,
                      seqNo: cmtSeq.length + 1,
                      processId: lookups.processes[0]?.id ?? 0,
                      excessPct: "0",
                      ratePerPcs: "0",
                      rateType: "PCS",
                    },
                  ])
                }
                className="text-xs font-medium text-blue-700 hover:underline"
              >
                + Add CMT Step
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-left text-slate-500">
                    <th className="py-1.5 pr-2">Seq</th>
                    <th className="py-1.5 pr-2">Process</th>
                    <th className="py-1.5 pr-2">Excess %</th>
                    <th className="py-1.5 pr-2">Rate / Pc</th>
                    <th className="py-1.5"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {cmtSeq.map((c, idx) => (
                    <tr key={idx}>
                      <td className="py-1.5 pr-2">
                        <input
                          type="number"
                          value={c.seqNo}
                          onChange={(e) => {
                            const next = [...cmtSeq];
                            next[idx] = { ...c, seqNo: Number(e.target.value) };
                            setCmtSeq(next);
                          }}
                          className="w-14 rounded border border-slate-300 px-2 py-1"
                        />
                      </td>
                      <td className="py-1.5 pr-2">
                        <select
                          value={c.processId}
                          onChange={(e) => {
                            const next = [...cmtSeq];
                            next[idx] = { ...c, processId: Number(e.target.value) };
                            setCmtSeq(next);
                          }}
                          className="rounded border border-slate-300 px-2 py-1"
                        >
                          {lookups.processes.map((pr) => (
                            <option key={pr.id} value={pr.id}>{pr.name}</option>
                          ))}
                        </select>
                      </td>
                      <td className="py-1.5 pr-2">
                        <input
                          type="number"
                          step="0.01"
                          value={c.excessPct}
                          onChange={(e) => {
                            const next = [...cmtSeq];
                            next[idx] = { ...c, excessPct: e.target.value };
                            setCmtSeq(next);
                          }}
                          className="w-20 rounded border border-slate-300 px-2 py-1"
                        />
                      </td>
                      <td className="py-1.5 pr-2">
                        <input
                          type="number"
                          step="0.01"
                          value={c.ratePerPcs}
                          onChange={(e) => {
                            const next = [...cmtSeq];
                            next[idx] = { ...c, ratePerPcs: e.target.value };
                            setCmtSeq(next);
                          }}
                          className="w-24 rounded border border-slate-300 px-2 py-1"
                        />
                      </td>
                      <td className="py-1.5">
                        <button
                          type="button"
                          onClick={() => setCmtSeq(cmtSeq.filter((_, i) => i !== idx))}
                          className="text-slate-400 hover:text-red-600"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 5: Accessory BOM */}
      {tab === "accessories" && (
        <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900">Accessory Requirements (BOM)</h2>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() =>
                  setAccRows([
                    ...accRows,
                    {
                      garmentTypeId: null,
                      accessoryGroupId: null,
                      accessoryId: lookups.accessories[0]?.id ?? 0,
                      isSizeWise: false,
                      isColorWise: false,
                      consumption: "1",
                      perPcs: 1,
                      excessPct: "2",
                      budgetRate: "0",
                    },
                  ])
                }
                className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold"
              >
                <Plus className="h-3.5 w-3.5" /> Add Accessory
              </button>
              <button
                disabled={saving}
                onClick={() =>
                  saveSection({ section: "accessories", rows: accRows }, "Accessory BOM")
                }
                className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-3.5 py-1.5 text-xs font-semibold text-white cursor-pointer"
              >
                <Save className="h-3.5 w-3.5" /> Save BOM
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-left text-slate-500">
                  <th className="py-2 pr-2">Accessory Item</th>
                  <th className="py-2 pr-2">Cons / Pc</th>
                  <th className="py-2 pr-2">Per Pcs</th>
                  <th className="py-2 pr-2">Excess %</th>
                  <th className="py-2 pr-2">Est. Req Qty</th>
                  <th className="py-2 pr-2">Bud Rate</th>
                  <th className="py-2"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {accRows.map((a, idx) => {
                  const baseQty = order.totalProdQty || order.totalOrderQty || 0;
                  const reqQty =
                    (baseQty * Number(a.consumption || 0)) / (a.perPcs || 1) *
                    (1 + Number(a.excessPct || 0) / 100);
                  return (
                    <tr key={idx}>
                      <td className="py-1.5 pr-2">
                        <select
                          value={a.accessoryId}
                          onChange={(e) => {
                            const next = [...accRows];
                            next[idx] = { ...a, accessoryId: Number(e.target.value) };
                            setAccRows(next);
                          }}
                          className="rounded border border-slate-300 px-2 py-1"
                        >
                          <option value={0}>Select Accessory...</option>
                          {lookups.accessories.map((acc) => (
                            <option key={acc.id} value={acc.id}>{acc.name}</option>
                          ))}
                        </select>
                      </td>
                      <td className="py-1.5 pr-2">
                        <input
                          type="number"
                          step="0.001"
                          value={a.consumption}
                          onChange={(e) => {
                            const next = [...accRows];
                            next[idx] = { ...a, consumption: e.target.value };
                            setAccRows(next);
                          }}
                          className="w-20 rounded border border-slate-300 px-2 py-1"
                        />
                      </td>
                      <td className="py-1.5 pr-2">
                        <input
                          type="number"
                          min={1}
                          value={a.perPcs}
                          onChange={(e) => {
                            const next = [...accRows];
                            next[idx] = { ...a, perPcs: Number(e.target.value) || 1 };
                            setAccRows(next);
                          }}
                          className="w-16 rounded border border-slate-300 px-2 py-1"
                        />
                      </td>
                      <td className="py-1.5 pr-2">
                        <input
                          type="number"
                          step="0.01"
                          value={a.excessPct}
                          onChange={(e) => {
                            const next = [...accRows];
                            next[idx] = { ...a, excessPct: e.target.value };
                            setAccRows(next);
                          }}
                          className="w-16 rounded border border-slate-300 px-2 py-1"
                        />
                      </td>
                      <td className="py-1.5 pr-2 font-semibold text-slate-800">
                        {formatNumber(reqQty, 2)}
                      </td>
                      <td className="py-1.5 pr-2">
                        <input
                          type="number"
                          step="0.01"
                          value={a.budgetRate}
                          onChange={(e) => {
                            const next = [...accRows];
                            next[idx] = { ...a, budgetRate: e.target.value };
                            setAccRows(next);
                          }}
                          className="w-20 rounded border border-slate-300 px-2 py-1"
                        />
                      </td>
                      <td className="py-1.5">
                        <button
                          type="button"
                          onClick={() => setAccRows(accRows.filter((_, i) => i !== idx))}
                          className="text-slate-400 hover:text-red-600"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 6: Costing & Budget */}
      {tab === "budget" && (
        <div className="space-y-4">
          {/* Summary Banner */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="rounded-xl border border-slate-200 bg-white p-3.5">
              <div className="text-xs text-slate-500">Order Sales Value</div>
              <div className="text-lg font-bold text-slate-900">₹{formatNumber(salesInr)}</div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-3.5">
              <div className="text-xs text-slate-500">Total Budget Cost</div>
              <div className="text-lg font-bold text-slate-900">₹{formatNumber(totalBudCost)}</div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-3.5">
              <div className="text-xs text-slate-500">Estimated Profit</div>
              <div className={`text-lg font-bold ${estProfit >= 0 ? "text-emerald-700" : "text-red-700"}`}>
                ₹{formatNumber(estProfit)}
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-3.5 flex flex-col justify-between">
              <div className="text-xs text-slate-500">Workflow ({budgetStatus})</div>
              <div className="flex flex-wrap gap-1.5 mt-1">
                {budgetStatus !== "APPROVED" && (
                  <>
                    <button
                      onClick={saveBudget}
                      className="rounded bg-slate-900 px-2.5 py-1 text-[11px] font-semibold text-white cursor-pointer"
                    >
                      Save
                    </button>
                    <button
                      onClick={() => budgetWorkflow("SUBMIT")}
                      className="rounded bg-blue-700 px-2.5 py-1 text-[11px] font-semibold text-white cursor-pointer"
                    >
                      Submit
                    </button>
                  </>
                )}
                {budgetStatus === "SUBMITTED" && (
                  <>
                    <button
                      onClick={() => budgetWorkflow("APPROVE")}
                      className="inline-flex items-center gap-0.5 rounded bg-emerald-700 px-2.5 py-1 text-[11px] font-semibold text-white cursor-pointer"
                    >
                      <Check className="h-3 w-3" /> Approve
                    </button>
                    <button
                      onClick={() => budgetWorkflow("REJECT")}
                      className="inline-flex items-center gap-0.5 rounded bg-red-600 px-2.5 py-1 text-[11px] font-semibold text-white cursor-pointer"
                    >
                      <X className="h-3 w-3" /> Reject
                    </button>
                  </>
                )}
                {budgetStatus === "APPROVED" && (
                  <button
                    onClick={() => budgetWorkflow("REOPEN")}
                    className="rounded border border-slate-300 px-2.5 py-1 text-[11px] font-semibold cursor-pointer"
                  >
                    Reopen
                  </button>
                )}
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-5">
            {/* Fabric Budget */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <h3 className="text-xs font-semibold uppercase text-slate-700">Yarn &amp; Fabric Budget</h3>
                <button
                  type="button"
                  onClick={() =>
                    setFabBudLines([
                      ...fabBudLines,
                      { processId: null, fabricId: null, yarnCountId: null, colorId: null, budgetQty: "0", rate: "0", perUnit: 1 },
                    ])
                  }
                  className="text-xs font-medium text-blue-700 hover:underline"
                >
                  + Add Line
                </button>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-left text-slate-500">
                      <th className="py-1.5 pr-2">Process</th>
                      <th className="py-1.5 pr-2">Fabric</th>
                      <th className="py-1.5 pr-2">Qty</th>
                      <th className="py-1.5 pr-2">Rate</th>
                      <th className="py-1.5 pr-2">Amount</th>
                      <th className="py-1.5"></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {fabBudLines.map((l, idx) => (
                      <tr key={idx}>
                        <td className="py-1.5 pr-2">
                          <select
                            value={l.processId ?? ""}
                            onChange={(e) => {
                              const next = [...fabBudLines];
                              next[idx] = { ...l, processId: e.target.value ? Number(e.target.value) : null };
                              setFabBudLines(next);
                            }}
                            className="rounded border border-slate-300 px-2 py-1"
                          >
                            <option value="">—</option>
                            {lookups.processes.map((pr) => (
                              <option key={pr.id} value={pr.id}>{pr.name}</option>
                            ))}
                          </select>
                        </td>
                        <td className="py-1.5 pr-2">
                          <select
                            value={l.fabricId ?? ""}
                            onChange={(e) => {
                              const next = [...fabBudLines];
                              next[idx] = { ...l, fabricId: e.target.value ? Number(e.target.value) : null };
                              setFabBudLines(next);
                            }}
                            className="rounded border border-slate-300 px-2 py-1"
                          >
                            <option value="">—</option>
                            {lookups.fabrics.map((f) => (
                              <option key={f.id} value={f.id}>{f.name}</option>
                            ))}
                          </select>
                        </td>
                        <td className="py-1.5 pr-2">
                          <input
                            type="number"
                            step="0.01"
                            value={l.budgetQty}
                            onChange={(e) => {
                              const next = [...fabBudLines];
                              next[idx] = { ...l, budgetQty: e.target.value };
                              setFabBudLines(next);
                            }}
                            className="w-20 rounded border border-slate-300 px-2 py-1"
                          />
                        </td>
                        <td className="py-1.5 pr-2">
                          <input
                            type="number"
                            step="0.01"
                            value={l.rate}
                            onChange={(e) => {
                              const next = [...fabBudLines];
                              next[idx] = { ...l, rate: e.target.value };
                              setFabBudLines(next);
                            }}
                            className="w-20 rounded border border-slate-300 px-2 py-1"
                          />
                        </td>
                        <td className="py-1.5 pr-2 font-semibold">
                          ₹{formatNumber((Number(l.budgetQty) * Number(l.rate)) / (l.perUnit || 1))}
                        </td>
                        <td className="py-1.5">
                          <button onClick={() => setFabBudLines(fabBudLines.filter((_, i) => i !== idx))}>
                            <Trash2 className="h-3.5 w-3.5 text-slate-400" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* CMT & Commercial */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 border-t border-slate-200 pt-4">
              <div>
                <div className="flex items-center justify-between mb-2">
                  <h3 className="text-xs font-semibold uppercase text-slate-700">CMT / Stitching Budget</h3>
                  <button
                    type="button"
                    onClick={() =>
                      setCmtBudLines([
                        ...cmtBudLines,
                        {
                          processId: lookups.processes[0]?.id ?? 0,
                          qty: order.totalProdQty || order.totalOrderQty,
                          rate: "0",
                        },
                      ])
                    }
                    className="text-xs font-medium text-blue-700 hover:underline"
                  >
                    + Add CMT
                  </button>
                </div>
                {cmtBudLines.map((c, idx) => (
                  <div key={idx} className="flex items-center gap-2 mb-2">
                    <select
                      value={c.processId}
                      onChange={(e) => {
                        const next = [...cmtBudLines];
                        next[idx] = { ...c, processId: Number(e.target.value) };
                        setCmtBudLines(next);
                      }}
                      className="flex-1 rounded border border-slate-300 px-2 py-1 text-xs"
                    >
                      {lookups.processes.map((pr) => (
                        <option key={pr.id} value={pr.id}>{pr.name}</option>
                      ))}
                    </select>
                    <input
                      type="number"
                      value={c.qty}
                      onChange={(e) => {
                        const next = [...cmtBudLines];
                        next[idx] = { ...c, qty: Number(e.target.value) || 0 };
                        setCmtBudLines(next);
                      }}
                      className="w-20 rounded border border-slate-300 px-2 py-1 text-xs"
                    />
                    <input
                      type="number"
                      step="0.01"
                      value={c.rate}
                      onChange={(e) => {
                        const next = [...cmtBudLines];
                        next[idx] = { ...c, rate: e.target.value };
                        setCmtBudLines(next);
                      }}
                      className="w-20 rounded border border-slate-300 px-2 py-1 text-xs"
                    />
                    <button onClick={() => setCmtBudLines(cmtBudLines.filter((_, i) => i !== idx))}>
                      <Trash2 className="h-3.5 w-3.5 text-slate-400" />
                    </button>
                  </div>
                ))}
              </div>

              <div>
                <div className="flex items-center justify-between mb-2">
                  <h3 className="text-xs font-semibold uppercase text-slate-700">Commercial Overheads</h3>
                  <button
                    type="button"
                    onClick={() =>
                      setComBudLines([
                        ...comBudLines,
                        {
                          commercialHeadId: lookups.commercialHeads[0]?.id ?? 0,
                          ratePerPcs: "0",
                          amount: "0",
                        },
                      ])
                    }
                    className="text-xs font-medium text-blue-700 hover:underline"
                  >
                    + Add Head
                  </button>
                </div>
                {comBudLines.map((c, idx) => (
                  <div key={idx} className="flex items-center gap-2 mb-2">
                    <select
                      value={c.commercialHeadId}
                      onChange={(e) => {
                        const next = [...comBudLines];
                        next[idx] = { ...c, commercialHeadId: Number(e.target.value) };
                        setComBudLines(next);
                      }}
                      className="flex-1 rounded border border-slate-300 px-2 py-1 text-xs"
                    >
                      {lookups.commercialHeads.map((h) => (
                        <option key={h.id} value={h.id}>{h.name}</option>
                      ))}
                    </select>
                    <input
                      type="number"
                      step="0.01"
                      placeholder="Amount ₹"
                      value={c.amount}
                      onChange={(e) => {
                        const next = [...comBudLines];
                        next[idx] = { ...c, amount: e.target.value };
                        setComBudLines(next);
                      }}
                      className="w-24 rounded border border-slate-300 px-2 py-1 text-xs"
                    />
                    <button onClick={() => setComBudLines(comBudLines.filter((_, i) => i !== idx))}>
                      <Trash2 className="h-3.5 w-3.5 text-slate-400" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 7: Time & Action */}
      {tab === "ta" && (
        <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900">Order Time &amp; Action Schedule</h2>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() =>
                  setTaRows([
                    ...taRows,
                    {
                      category: "YARN_TO_FABRIC",
                      seqNo: taRows.length + 1,
                      processId: null,
                      description: "",
                      requiredQty: "0",
                      plannedStart: order.orderDate,
                      plannedEnd: order.deliveryDate,
                      status: "PENDING",
                      remarks: "",
                    },
                  ])
                }
                className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold"
              >
                <Plus className="h-3.5 w-3.5" /> Add Milestone
              </button>
              <button
                disabled={saving}
                onClick={() => saveSection({ section: "ta", rows: taRows }, "T&A schedule")}
                className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-3.5 py-1.5 text-xs font-semibold text-white cursor-pointer"
              >
                <Save className="h-3.5 w-3.5" /> Save T&amp;A
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-left text-slate-500">
                  <th className="py-2 pr-2">Category</th>
                  <th className="py-2 pr-2">Description</th>
                  <th className="py-2 pr-2">Planned Start</th>
                  <th className="py-2 pr-2">Planned End</th>
                  <th className="py-2 pr-2">Status</th>
                  <th className="py-2"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {taRows.map((t, idx) => (
                  <tr key={idx}>
                    <td className="py-1.5 pr-2">
                      <select
                        value={t.category}
                        onChange={(e) => {
                          const next = [...taRows];
                          next[idx] = { ...t, category: e.target.value as TaRow["category"] };
                          setTaRows(next);
                        }}
                        className="rounded border border-slate-300 px-2 py-1"
                      >
                        <option value="YARN_TO_FABRIC">Yarn to Fabric</option>
                        <option value="ACCESSORIES">Accessories</option>
                        <option value="PRODUCTION">Production</option>
                      </select>
                    </td>
                    <td className="py-1.5 pr-2">
                      <input
                        value={t.description}
                        onChange={(e) => {
                          const next = [...taRows];
                          next[idx] = { ...t, description: e.target.value };
                          setTaRows(next);
                        }}
                        placeholder="e.g. Knitting Complete"
                        className="w-48 rounded border border-slate-300 px-2 py-1"
                      />
                    </td>
                    <td className="py-1.5 pr-2">
                      <input
                        type="date"
                        value={t.plannedStart}
                        onChange={(e) => {
                          const next = [...taRows];
                          next[idx] = { ...t, plannedStart: e.target.value };
                          setTaRows(next);
                        }}
                        className="rounded border border-slate-300 px-2 py-1"
                      />
                    </td>
                    <td className="py-1.5 pr-2">
                      <input
                        type="date"
                        value={t.plannedEnd}
                        onChange={(e) => {
                          const next = [...taRows];
                          next[idx] = { ...t, plannedEnd: e.target.value };
                          setTaRows(next);
                        }}
                        className="rounded border border-slate-300 px-2 py-1"
                      />
                    </td>
                    <td className="py-1.5 pr-2">
                      <select
                        value={t.status}
                        onChange={(e) => {
                          const next = [...taRows];
                          next[idx] = { ...t, status: e.target.value as TaRow["status"] };
                          setTaRows(next);
                        }}
                        className="rounded border border-slate-300 px-2 py-1"
                      >
                        {["PENDING", "IN_PROGRESS", "COMPLETED", "DELAYED"].map((st) => (
                          <option key={st} value={st}>{st}</option>
                        ))}
                      </select>
                    </td>
                    <td className="py-1.5">
                      <button
                        type="button"
                        onClick={() => setTaRows(taRows.filter((_, i) => i !== idx))}
                        className="text-slate-400 hover:text-red-600"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
