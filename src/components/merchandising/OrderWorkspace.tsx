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
import { formatDate, formatNumber, sanitizeNumericInput } from "@/lib/utils";
import { filterProcessesByCategory } from "@/lib/masterFilters";
import { SmartSelect } from "@/components/ui/SmartSelect";
import { useToast } from "@/components/ui/ToastProvider";

interface LookupItem {
  id: number;
  name: string;
  code?: string;
  category?: string;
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
  colorComboName?: string;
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
  const [conflict, setConflict] = useState(false);
  const toast = useToast();

  function addMasterItem(
    key: keyof BootstrapLookups,
    created: { id: number; name: string }
  ) {
    setLookups((prev) => {
      if (!prev) return prev;
      const list = prev[key];
      if (list.some((x) => x.id === created.id)) return prev;
      return { ...prev, [key]: [...list, created] };
    });
  }

  async function loadAll() {
    setLoading(true);
    setConflict(false);
    const [bRes, oRes] = await Promise.all([
      fetch("/api/v1/masters/bootstrap"),
      fetch(`/api/v1/merchandising/orders/${orderId}`),
    ]);

    let loadedCombos: LookupItem[] = [];
    if (bRes.ok) {
      const bData = await bRes.json();
      loadedCombos = bData.colorCombos ?? [];
      setLookups(bData);
    }
    if (oRes.ok) {
      const d = await oRes.json();
      const comboNameMap = new Map(loadedCombos.map((c) => [c.id, c.name]));
      setOrder(d.order);
      setAttachments(d.attachments ?? []);
      setQtyRows(
        (d.qtyMatrix ?? []).map((r: QtyRow) => ({
          ...r,
          colorComboName: comboNameMap.get(r.colorComboId) ?? "",
        }))
      );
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
        const comboNameMap = new Map<number, string>(
          (bData?.colorCombos ?? []).map((c: LookupItem) => [c.id, c.name])
        );
        setOrder(d.order);
        setAttachments(d.attachments ?? []);
        setQtyRows(
          (d.qtyMatrix ?? []).map((r: QtyRow) => ({
            ...r,
            colorComboName: comboNameMap.get(r.colorComboId) ?? "",
          }))
        );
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
        toast.error(data.error);
        return;
      }
      if (!res.ok) throw new Error(data.error ?? "Save failed");
      toast.success(`${label} saved.`);
      await loadAll();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Failed to save");
    } finally {
      setSaving(false);
    }
  }

  async function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file || !order) return;
    const fd = new FormData();
    fd.append("file", file);
    fd.append("isPrimaryImage", String(attachments.length === 0));
    const res = await fetch(`/api/v1/merchandising/orders/${order.id}/attachments`, {
      method: "POST",
      body: fd,
    });
    const data = await res.json();
    if (!res.ok) {
      toast.error(data.error ?? "Upload failed");
      return;
    }
    toast.success(`Uploaded ${data.attachment.fileName}`);
    await loadAll();
  }

  async function deleteAttachment(attachmentId: number) {
    if (!order) return;
    await fetch(
      `/api/v1/merchandising/orders/${order.id}/attachments?attachmentId=${attachmentId}`,
      { method: "DELETE" }
    );
    toast.info("Attachment removed.");
    await loadAll();
  }

  async function saveBudget() {
    if (!order) return;
    setSaving(true);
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
        toast.error(data.error);
        return;
      }
      if (!res.ok) throw new Error(data.error ?? "Failed to save budget");
      toast.success("Costing & budget saved.");
      await loadAll();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Error");
    } finally {
      setSaving(false);
    }
  }

  async function budgetWorkflow(action: "SUBMIT" | "APPROVE" | "REJECT" | "REOPEN") {
    if (!order) return;
    const res = await fetch("/api/v1/merchandising/budgets", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ orderId: order.id, action }),
    });
    const data = await res.json();
    if (!res.ok) {
      toast.error(data.error ?? "Budget action failed");
      return;
    }
    toast.success(`Budget ${data.budget.status}.`);
    await loadAll();
  }

  if (loading || !order || !lookups) {
    return <div className="p-8 text-sm text-slate-500">Loading order workspace...</div>;
  }

  const buyers = lookups.parties.filter((p) => p.isBuyer);
  const yarnFabProcesses = filterProcessesByCategory(lookups.processes, "YARN_FABRIC");
  const cmtProcesses = filterProcessesByCategory(lookups.processes, "GARMENT_CMT");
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
  const buyerName = buyers.find((b) => b.id === order.buyerId)?.name ?? "—";
  const orderCurrency =
    lookups.currencies.find((c) => c.id === order.currencyId)?.symbol ?? "₹";
  const consumptionFabricIds = Array.from(
    new Set(consumptions.map((c) => c.fabricId).filter((id) => id > 0))
  );
  const consumptionFabrics = lookups.fabrics.filter((f) =>
    consumptionFabricIds.includes(f.id)
  );

  return (
    <div className="space-y-4">
      {/* Unified Order Header & Key Specs Bar */}
      <div className="rounded-lg border border-slate-200 bg-white overflow-hidden">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 px-4 py-3 border-b border-slate-200">
          <div className="flex items-center gap-3 min-w-0">
            <Link
              href="/merchandising/orders"
              className="rounded border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-50 shrink-0"
              title="Back to Orders"
            >
              <ArrowLeft className="h-4 w-4" />
            </Link>
            <div className="min-w-0">
              <div className="flex flex-wrap items-baseline gap-2.5">
                <h1 className="text-lg font-bold text-slate-900">{order.orderNo}</h1>
                <span className="text-xs font-medium text-slate-500">{order.status}</span>
              </div>
              {order.buyerRefNo && (
                <div className="text-xs text-slate-500 truncate">PO Ref: {order.buyerRefNo}</div>
              )}
            </div>
          </div>
          <Link
            href={`/merchandising/orders/${order.id}/print`}
            className="inline-flex items-center gap-1.5 rounded border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 shrink-0"
          >
            <Printer className="h-3.5 w-3.5" /> Print A4 Sheet
          </Link>
        </div>

        {/* Single-Row Tabular Key Metrics */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 divide-y sm:divide-y-0 sm:divide-x divide-slate-200 bg-slate-50 text-xs">
          <div className="px-3.5 py-2 min-w-0">
            <div className="text-[11px] text-slate-500">Buyer / Style</div>
            <div className="font-semibold text-slate-900 truncate">{buyerName}</div>
            <div className="text-[11px] text-slate-500 truncate">{order.styleNo}</div>
          </div>
          <div className="px-3.5 py-2">
            <div className="text-[11px] text-slate-500">Order → Delivery</div>
            <div className="font-semibold text-slate-900">{formatDate(order.deliveryDate)}</div>
            <div className="text-[11px] text-slate-500">Ord {formatDate(order.orderDate)}</div>
          </div>
          <div className="px-3.5 py-2">
            <div className="text-[11px] text-slate-500">Order / Prod Qty</div>
            <div className="font-semibold text-slate-900">
              {formatNumber(order.totalOrderQty || totalOrd, 0)} /{" "}
              {formatNumber(order.totalProdQty || totalProd, 0)} pcs
            </div>
            <div className="text-[11px] text-slate-500">Excess +{order.prodExcessPct}%</div>
          </div>
          <div className="px-3.5 py-2">
            <div className="text-[11px] text-slate-500">Est. Total Fabric Wt</div>
            <div className="font-bold text-blue-700">{formatNumber(totalFabKg, 2)} kg</div>
            <div className="text-[11px] text-slate-500">
              {consumptionFabrics.length} fabric{consumptionFabrics.length === 1 ? "" : "s"}
            </div>
          </div>
          <div className="px-3.5 py-2">
            <div className="text-[11px] text-slate-500">Sale Value</div>
            <div className="font-semibold text-slate-900">₹{formatNumber(salesInr, 0)}</div>
            <div className="text-[11px] text-slate-500">
              {orderCurrency}
              {formatNumber(order.saleRate)}/pc
            </div>
          </div>
          <div className="px-3.5 py-2">
            <div className="text-[11px] text-slate-500">Est. Profit</div>
            <div className={`font-bold ${estProfit >= 0 ? "text-emerald-700" : "text-red-700"}`}>
              ₹{formatNumber(estProfit, 0)}
            </div>
            <div className="text-[11px] text-slate-500">Cost ₹{formatNumber(totalBudCost, 0)}</div>
          </div>
        </div>
      </div>

      {/* Optimistic Concurrency Conflict Warning */}
      {conflict && (
        <div className="rounded-lg border border-red-300 bg-red-50 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-sm font-medium text-red-800">
            <AlertTriangle className="h-5 w-5 shrink-0" />
            <span>
              Version Conflict: Another user updated this record while you were editing. Your changes were NOT overwritten.
            </span>
          </div>
          <button
            onClick={loadAll}
            className="inline-flex items-center gap-1.5 rounded bg-red-700 px-3 py-1.5 text-xs font-semibold text-white cursor-pointer"
          >
            <RefreshCw className="h-3.5 w-3.5" /> Refresh Latest Data
          </button>
        </div>
      )}

      {/* Clean Underline Tabs */}
      <div className="flex overflow-x-auto border-b border-slate-200 gap-1">
        {TABS.map((t) => (
          <button
            key={t.key}
            onClick={() => setTab(t.key)}
            className={`whitespace-nowrap px-3.5 py-2 text-xs font-semibold border-b-2 -mb-px transition-colors cursor-pointer ${
              tab === t.key
                ? "border-slate-900 text-slate-900"
                : "border-transparent text-slate-500 hover:text-slate-800 hover:border-slate-300"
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
                <SmartSelect
                  value={order.buyerId}
                  allowEmpty={false}
                  options={buyers.map((b) => ({ value: b.id, label: b.name }))}
                  onChange={(val) => setOrder({ ...order, buyerId: Number(val) })}
                  placeholder="Select Buyer..."
                />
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
                <SmartSelect
                  value={order.status}
                  allowEmpty={false}
                  options={["DRAFT", "CONFIRMED", "IN_PRODUCTION", "CLOSED", "CANCELLED"].map((s) => ({
                    value: s,
                    label: s,
                  }))}
                  onChange={(val) => setOrder({ ...order, status: String(val) })}
                />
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
                      colorComboId: 0,
                      colorComboName: "",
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
                    <td className="py-1.5 pr-3 min-w-[180px]">
                      <SmartSelect
                        compact
                        value={row.colorComboId}
                        options={lookups.colorCombos.map((c) => ({ value: c.id, label: c.name }))}
                        placeholder="Color Combo..."
                        emptyOptionLabel="Select Combo..."
                        onChange={(val) => {
                          const id = Number(val);
                          const matched = lookups.colorCombos.find((c) => c.id === id);
                          const next = [...qtyRows];
                          next[idx] = {
                            ...row,
                            colorComboId: id,
                            colorComboName: matched?.name ?? "",
                          };
                          setQtyRows(next);
                        }}
                        quickAdd={{
                          catalogType: "color_combos",
                          placeholderLabel: "Color Combos",
                          onCreated: (created) => addMasterItem("colorCombos", created),
                        }}
                      />
                    </td>
                    <td className="py-1.5 pr-3 min-w-[120px]">
                      <SmartSelect
                        compact
                        value={row.sizeId}
                        options={lookups.sizes.map((s) => ({ value: s.id, label: s.name }))}
                        placeholder="Size..."
                        emptyOptionLabel="Select Size..."
                        onChange={(val) => {
                          const next = [...qtyRows];
                          next[idx] = { ...row, sizeId: Number(val) };
                          setQtyRows(next);
                        }}
                        quickAdd={{
                          catalogType: "sizes",
                          placeholderLabel: "Sizes",
                          onCreated: (created) => addMasterItem("sizes", created),
                        }}
                      />
                    </td>
                    <td className="py-1.5 pr-3">
                      <input
                        type="number"
                        min={0}
                        placeholder="0"
                        value={row.orderQty === 0 ? "" : String(row.orderQty)}
                        onChange={(e) => {
                          const clean = sanitizeNumericInput(e.target.value, false);
                          const oq = clean === "" ? 0 : Number(clean);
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
                        placeholder="0"
                        value={row.prodQty === 0 ? "" : String(row.prodQty)}
                        onChange={(e) => {
                          const clean = sanitizeNumericInput(e.target.value, false);
                          const next = [...qtyRows];
                          next[idx] = { ...row, prodQty: clean === "" ? 0 : Number(clean) };
                          setQtyRows(next);
                        }}
                        className="w-24 rounded border border-slate-300 px-2 py-1.5 text-sm"
                      />
                    </td>
                    <td className="py-1.5 pr-3">
                      <input
                        type="number"
                        min={0}
                        placeholder="0"
                        value={row.packQty === 0 ? "" : String(row.packQty)}
                        onChange={(e) => {
                          const clean = sanitizeNumericInput(e.target.value, false);
                          const next = [...qtyRows];
                          next[idx] = { ...row, packQty: clean === "" ? 0 : Number(clean) };
                          setQtyRows(next);
                        }}
                        className="w-24 rounded border border-slate-300 px-2 py-1.5 text-sm"
                      />
                    </td>
                    <td className="py-1.5 pr-3">
                      <input
                        type="number"
                        step="0.01"
                        placeholder="0.00"
                        value={row.saleRate}
                        onChange={(e) => {
                          const next = [...qtyRows];
                          next[idx] = { ...row, saleRate: sanitizeNumericInput(e.target.value, true) };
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
                    <td className="py-1.5 pr-2 min-w-[140px]">
                      <SmartSelect
                        compact
                        value={row.portionId ?? ""}
                        options={lookups.portions.map((p) => ({ value: p.id, label: p.name }))}
                        placeholder="All"
                        emptyOptionLabel="All Portions"
                        onChange={(val) => {
                          const next = [...consumptions];
                          next[idx] = { ...row, portionId: val ? Number(val) : null };
                          setConsumptions(next);
                        }}
                        quickAdd={{
                          catalogType: "portions",
                          placeholderLabel: "Portions",
                          onCreated: (created) => addMasterItem("portions", created),
                        }}
                      />
                    </td>
                    <td className="py-1.5 pr-2 min-w-[170px]">
                      <SmartSelect
                        compact
                        allowEmpty={false}
                        value={row.fabricId}
                        options={lookups.fabrics.map((f) => ({ value: f.id, label: f.name }))}
                        placeholder="Select Fabric..."
                        onChange={(val) => {
                          const next = [...consumptions];
                          next[idx] = { ...row, fabricId: Number(val) };
                          setConsumptions(next);
                        }}
                        quickAdd={{
                          catalogType: "fabrics",
                          placeholderLabel: "Fabrics",
                          onCreated: (created) => addMasterItem("fabrics", created),
                        }}
                      />
                    </td>
                    <td className="py-1.5 pr-2 min-w-[110px]">
                      <SmartSelect
                        compact
                        value={row.knitDiaId ?? ""}
                        options={lookups.diameters.map((d) => ({ value: d.id, label: d.name }))}
                        placeholder="—"
                        emptyOptionLabel="—"
                        onChange={(val) => {
                          const next = [...consumptions];
                          next[idx] = { ...row, knitDiaId: val ? Number(val) : null };
                          setConsumptions(next);
                        }}
                        quickAdd={{
                          catalogType: "diameters",
                          placeholderLabel: "Diameters",
                          onCreated: (created) => addMasterItem("diameters", created),
                        }}
                      />
                    </td>
                    <td className="py-1.5 pr-2 min-w-[110px]">
                      <SmartSelect
                        compact
                        value={row.finishDiaId ?? ""}
                        options={lookups.diameters.map((d) => ({ value: d.id, label: d.name }))}
                        placeholder="—"
                        emptyOptionLabel="—"
                        onChange={(val) => {
                          const next = [...consumptions];
                          next[idx] = { ...row, finishDiaId: val ? Number(val) : null };
                          setConsumptions(next);
                        }}
                        quickAdd={{
                          catalogType: "diameters",
                          placeholderLabel: "Diameters",
                          onCreated: (created) => addMasterItem("diameters", created),
                        }}
                      />
                    </td>
                    <td className="py-1.5 pr-2">
                      <input
                        type="number"
                        placeholder="160"
                        value={row.greyGsm ?? ""}
                        onChange={(e) => {
                          const clean = sanitizeNumericInput(e.target.value, false);
                          const next = [...consumptions];
                          next[idx] = { ...row, greyGsm: clean ? Number(clean) : null };
                          setConsumptions(next);
                        }}
                        className="w-16 rounded border border-slate-300 px-2 py-1"
                      />
                    </td>
                    <td className="py-1.5 pr-2">
                      <input
                        type="number"
                        placeholder="180"
                        value={row.finishGsm ?? ""}
                        onChange={(e) => {
                          const clean = sanitizeNumericInput(e.target.value, false);
                          const next = [...consumptions];
                          next[idx] = { ...row, finishGsm: clean ? Number(clean) : null };
                          setConsumptions(next);
                        }}
                        className="w-16 rounded border border-slate-300 px-2 py-1"
                      />
                    </td>
                    <td className="py-1.5 pr-2">
                      <input
                        type="number"
                        step="0.01"
                        placeholder="150"
                        value={row.pieceWeightGm}
                        onChange={(e) => {
                          const next = [...consumptions];
                          next[idx] = { ...row, pieceWeightGm: sanitizeNumericInput(e.target.value, true) };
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
                      processId: yarnFabProcesses[0]?.id ?? 0,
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
                      <td className="py-1.5 pr-2 min-w-[160px]">
                        <SmartSelect
                          compact
                          allowEmpty={false}
                          value={p.processId}
                          options={yarnFabProcesses.map((pr) => ({ value: pr.id, label: pr.name }))}
                          placeholder="Process..."
                          onChange={(val) => {
                            const next = [...programs];
                            next[idx] = { ...p, processId: Number(val) };
                            setPrograms(next);
                          }}
                        />
                      </td>
                      <td className="py-1.5 pr-2 min-w-[160px]">
                        <SmartSelect
                          compact
                          value={p.fabricId ?? ""}
                          options={(consumptionFabrics.length > 0 ? consumptionFabrics : lookups.fabrics).map((f) => ({
                            value: f.id,
                            label: f.name,
                          }))}
                          placeholder="Fabric..."
                          emptyOptionLabel="—"
                          onChange={(val) => {
                            const next = [...programs];
                            next[idx] = { ...p, fabricId: val ? Number(val) : null };
                            setPrograms(next);
                          }}
                        />
                      </td>
                      <td className="py-1.5 pr-2 min-w-[150px]">
                        <SmartSelect
                          compact
                          value={p.yarnCountId ?? ""}
                          options={lookups.yarnCounts.map((y) => ({ value: y.id, label: y.name }))}
                          placeholder="Yarn Count..."
                          emptyOptionLabel="—"
                          onChange={(val) => {
                            const next = [...programs];
                            next[idx] = { ...p, yarnCountId: val ? Number(val) : null };
                            setPrograms(next);
                          }}
                          quickAdd={{
                            catalogType: "yarn_counts",
                            placeholderLabel: "Yarn Counts",
                            onCreated: (created) => addMasterItem("yarnCounts", created),
                          }}
                        />
                      </td>
                      <td className="py-1.5 pr-2 min-w-[130px]">
                        <SmartSelect
                          compact
                          value={p.colorId ?? ""}
                          options={lookups.colors.map((c) => ({ value: c.id, label: c.name }))}
                          placeholder="Grey"
                          emptyOptionLabel="Grey"
                          onChange={(val) => {
                            const next = [...programs];
                            next[idx] = { ...p, colorId: val ? Number(val) : null };
                            setPrograms(next);
                          }}
                          quickAdd={{
                            catalogType: "colors",
                            placeholderLabel: "Colors",
                            onCreated: (created) => addMasterItem("colors", created),
                          }}
                        />
                      </td>
                      <td className="py-1.5 pr-2">
                        <input
                          type="number"
                          step="0.001"
                          placeholder="0"
                          value={p.reqKgs === "0" ? "" : p.reqKgs}
                          onChange={(e) => {
                            const next = [...programs];
                            next[idx] = { ...p, reqKgs: sanitizeNumericInput(e.target.value, true) };
                            setPrograms(next);
                          }}
                          className="w-20 rounded border border-slate-300 px-2 py-1"
                        />
                      </td>
                      <td className="py-1.5 pr-2">
                        <input
                          type="number"
                          step="0.01"
                          placeholder="0"
                          value={p.lossPct === "0" ? "" : p.lossPct}
                          onChange={(e) => {
                            const next = [...programs];
                            next[idx] = { ...p, lossPct: sanitizeNumericInput(e.target.value, true) };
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
                      processId: cmtProcesses[0]?.id ?? 0,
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
                          value={c.seqNo === 0 ? "" : String(c.seqNo)}
                          onChange={(e) => {
                            const clean = sanitizeNumericInput(e.target.value, false);
                            const next = [...cmtSeq];
                            next[idx] = { ...c, seqNo: clean === "" ? 0 : Number(clean) };
                            setCmtSeq(next);
                          }}
                          className="w-14 rounded border border-slate-300 px-2 py-1"
                        />
                      </td>
                      <td className="py-1.5 pr-2 min-w-[160px]">
                        <SmartSelect
                          compact
                          allowEmpty={false}
                          value={c.processId}
                          options={cmtProcesses.map((pr) => ({ value: pr.id, label: pr.name }))}
                          onChange={(val) => {
                            const next = [...cmtSeq];
                            next[idx] = { ...c, processId: Number(val) };
                            setCmtSeq(next);
                          }}
                          placeholder="Process..."
                        />
                      </td>
                      <td className="py-1.5 pr-2">
                        <input
                          type="number"
                          step="0.01"
                          placeholder="0"
                          value={c.excessPct === "0" ? "" : c.excessPct}
                          onChange={(e) => {
                            const next = [...cmtSeq];
                            next[idx] = { ...c, excessPct: sanitizeNumericInput(e.target.value, true) };
                            setCmtSeq(next);
                          }}
                          className="w-20 rounded border border-slate-300 px-2 py-1"
                        />
                      </td>
                      <td className="py-1.5 pr-2">
                        <input
                          type="number"
                          step="0.01"
                          placeholder="0"
                          value={c.ratePerPcs === "0" ? "" : c.ratePerPcs}
                          onChange={(e) => {
                            const next = [...cmtSeq];
                            next[idx] = { ...c, ratePerPcs: sanitizeNumericInput(e.target.value, true) };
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
                      consumption: "",
                      perPcs: 1,
                      excessPct: "",
                      budgetRate: "",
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
                  saveSection(
                    {
                      section: "accessories",
                      rows: accRows.map((r) => ({
                        ...r,
                        perPcs: 1,
                        consumption: r.consumption || "0",
                        excessPct: r.excessPct || "0",
                        budgetRate: r.budgetRate || "0",
                      })),
                    },
                    "Accessory BOM"
                  )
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
                    baseQty *
                    Number(a.consumption || 0) *
                    (1 + Number(a.excessPct || 0) / 100);
                  return (
                    <tr key={idx}>
                      <td className="py-1.5 pr-2 min-w-[180px]">
                        <SmartSelect
                          compact
                          allowEmpty={false}
                          value={a.accessoryId}
                          options={lookups.accessories.map((acc) => ({ value: acc.id, label: acc.name }))}
                          placeholder="Select Accessory..."
                          onChange={(val) => {
                            const next = [...accRows];
                            next[idx] = { ...a, accessoryId: Number(val) };
                            setAccRows(next);
                          }}
                          quickAdd={{
                            catalogType: "accessories",
                            placeholderLabel: "Accessories",
                            onCreated: (created) => addMasterItem("accessories", created),
                          }}
                        />
                      </td>
                      <td className="py-1.5 pr-2">
                        <input
                          type="number"
                          step="0.0001"
                          placeholder="e.g. 1"
                          value={a.consumption}
                          onChange={(e) => {
                            const next = [...accRows];
                            next[idx] = { ...a, consumption: e.target.value };
                            setAccRows(next);
                          }}
                          className="w-24 rounded border border-slate-300 px-2 py-1"
                        />
                      </td>
                      <td className="py-1.5 pr-2">
                        <input
                          type="number"
                          step="0.01"
                          placeholder="e.g. 2"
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
                          placeholder="e.g. 5.00"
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
                <div>
                  <h3 className="text-xs font-semibold uppercase text-slate-700">Yarn &amp; Fabric Budget</h3>
                  <p className="text-[11px] text-slate-500">
                    {consumptionFabrics.length > 0
                      ? `Showing ${consumptionFabrics.length} fabric(s) used in this order's Fabric Consumption.`
                      : "No fabrics added in Fabric Consumption tab yet — add fabrics there first."}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setFabBudLines([
                      ...fabBudLines,
                      {
                        processId: null,
                        fabricId: consumptionFabrics[0]?.id ?? null,
                        yarnCountId: null,
                        colorId: null,
                        budgetQty: "",
                        rate: "",
                        perUnit: 1,
                      },
                    ])
                  }
                  className="text-xs font-medium text-blue-700 hover:underline cursor-pointer"
                >
                  + Add Line
                </button>
              </div>
              {fabBudLines.length > 0 && (
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 text-left text-slate-500">
                        <th className="py-1.5 pr-2">Process</th>
                        <th className="py-1.5 pr-2">Fabric (Order Consumption)</th>
                        <th className="py-1.5 pr-2">Qty</th>
                        <th className="py-1.5 pr-2">Rate</th>
                        <th className="py-1.5 pr-2">Amount</th>
                        <th className="py-1.5"></th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {fabBudLines.map((l, idx) => (
                        <tr key={idx}>
                          <td className="py-1.5 pr-2 min-w-[160px]">
                            <SmartSelect
                              compact
                              value={l.processId ?? ""}
                              options={yarnFabProcesses.map((pr) => ({ value: pr.id, label: pr.name }))}
                              placeholder="Process..."
                              emptyOptionLabel="—"
                              onChange={(val) => {
                                const next = [...fabBudLines];
                                next[idx] = { ...l, processId: val ? Number(val) : null };
                                setFabBudLines(next);
                              }}
                            />
                          </td>
                          <td className="py-1.5 pr-2 min-w-[180px]">
                            <SmartSelect
                              compact
                              value={l.fabricId ?? ""}
                              options={consumptionFabrics.map((f) => ({ value: f.id, label: f.name }))}
                              placeholder={consumptionFabrics.length > 0 ? "Order Fabric..." : "Add in Consumption tab"}
                              emptyOptionLabel="—"
                              onChange={(val) => {
                                const next = [...fabBudLines];
                                next[idx] = { ...l, fabricId: val ? Number(val) : null };
                                setFabBudLines(next);
                              }}
                            />
                          </td>
                          <td className="py-1.5 pr-2">
                            <input
                              type="number"
                              step="0.01"
                              placeholder="0"
                              value={l.budgetQty}
                              onChange={(e) => {
                                const next = [...fabBudLines];
                                next[idx] = { ...l, budgetQty: sanitizeNumericInput(e.target.value, true) };
                                setFabBudLines(next);
                              }}
                              className="w-20 rounded border border-slate-300 px-2 py-1"
                            />
                          </td>
                          <td className="py-1.5 pr-2">
                            <input
                              type="number"
                              step="0.01"
                              placeholder="0"
                              value={l.rate}
                              onChange={(e) => {
                                const next = [...fabBudLines];
                                next[idx] = { ...l, rate: sanitizeNumericInput(e.target.value, true) };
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
              )}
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
                          processId: cmtProcesses[0]?.id ?? 0,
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
                    <div className="flex-1 min-w-[150px]">
                      <SmartSelect
                        compact
                        allowEmpty={false}
                        value={c.processId}
                        options={cmtProcesses.map((pr) => ({ value: pr.id, label: pr.name }))}
                        onChange={(val) => {
                          const next = [...cmtBudLines];
                          next[idx] = { ...c, processId: Number(val) };
                          setCmtBudLines(next);
                        }}
                        placeholder="Process..."
                      />
                    </div>
                    <input
                      type="number"
                      placeholder="0"
                      value={c.qty === 0 ? "" : String(c.qty)}
                      onChange={(e) => {
                        const clean = sanitizeNumericInput(e.target.value, false);
                        const next = [...cmtBudLines];
                        next[idx] = { ...c, qty: clean === "" ? 0 : Number(clean) };
                        setCmtBudLines(next);
                      }}
                      className="w-20 rounded border border-slate-300 px-2 py-1 text-xs"
                    />
                    <input
                      type="number"
                      step="0.01"
                      placeholder="Rate"
                      value={c.rate === "0" ? "" : c.rate}
                      onChange={(e) => {
                        const next = [...cmtBudLines];
                        next[idx] = { ...c, rate: sanitizeNumericInput(e.target.value, true) };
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
                      <SmartSelect
                        compact
                        allowEmpty={false}
                        value={c.commercialHeadId}
                        options={lookups.commercialHeads.map((h) => ({ value: h.id, label: h.name }))}
                        placeholder="Commercial Head..."
                        onChange={(val) => {
                          const next = [...comBudLines];
                          next[idx] = { ...c, commercialHeadId: Number(val) };
                          setComBudLines(next);
                        }}
                        quickAdd={{
                          catalogType: "commercial_heads",
                          extraPayload: { headType: "EXPENSE" },
                          placeholderLabel: "Commercial Heads",
                          onCreated: (created) => addMasterItem("commercialHeads", created),
                        }}
                      />
                    <input
                      type="number"
                      step="0.01"
                      placeholder="Amount ₹"
                      value={c.amount === "0" ? "" : c.amount}
                      onChange={(e) => {
                        const next = [...comBudLines];
                        next[idx] = { ...c, amount: sanitizeNumericInput(e.target.value, true) };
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
                    <td className="py-1.5 pr-2 min-w-[140px]">
                      <SmartSelect
                        compact
                        allowEmpty={false}
                        value={t.category}
                        options={[
                          { value: "YARN_TO_FABRIC", label: "Yarn to Fabric" },
                          { value: "ACCESSORIES", label: "Accessories" },
                          { value: "PRODUCTION", label: "Production" },
                        ]}
                        onChange={(val) => {
                          const next = [...taRows];
                          next[idx] = { ...t, category: String(val) as TaRow["category"] };
                          setTaRows(next);
                        }}
                      />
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
                    <td className="py-1.5 pr-2 min-w-[125px]">
                      <SmartSelect
                        compact
                        allowEmpty={false}
                        value={t.status}
                        options={["PENDING", "IN_PROGRESS", "COMPLETED", "DELAYED"].map((st) => ({
                          value: st,
                          label: st,
                        }))}
                        onChange={(val) => {
                          const next = [...taRows];
                          next[idx] = { ...t, status: String(val) as TaRow["status"] };
                          setTaRows(next);
                        }}
                      />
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
