"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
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
  RotateCcw,
} from "lucide-react";
import { formatDate, formatNumber, sanitizeNumericInput } from "@/lib/utils";
import { filterProcessesByCategory } from "@/lib/masterFilters";
import { SmartSelect } from "@/components/ui/SmartSelect";
import { useToast } from "@/components/ui/ToastProvider";
import { useConfirm } from "@/components/ui/dialog";
import { UnderlineTabs } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/ui/badge";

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
  const router = useRouter();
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
  const confirm = useConfirm();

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

  async function handleArchiveToggle(action: "ARCHIVE" | "RESTORE") {
    if (!order) return;
    if (action === "ARCHIVE") {
      const ok = await confirm({
        title: `Archive order ${order.orderNo}?`,
        description:
          "It will be hidden from active lists and dropdowns, and can be restored from the Archived filter.",
        confirmLabel: "Archive Order",
        variant: "destructive",
      });
      if (!ok) return;
    }
    setSaving(true);
    try {
      const res = await fetch(`/api/v1/merchandising/orders/${order.id}`, {
        method: action === "ARCHIVE" ? "DELETE" : "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, version: order.version }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error ?? "Failed to update archive state");
        return;
      }
      if (action === "ARCHIVE") {
        toast.success(`Order ${order.orderNo} archived`);
        router.push("/merchandising/orders");
      } else {
        toast.success(`Order ${order.orderNo} restored`);
        await loadAll();
      }
    } finally {
      setSaving(false);
    }
  }

  if (loading || !order || !lookups) {
    return <div className="p-8 text-sm text-muted-foreground">Loading order workspace...</div>;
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
      <div className="rounded-lg border border-border bg-card overflow-hidden">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 px-4 py-3 border-b border-border">
          <div className="flex items-center gap-3 min-w-0">
            <Link
              href="/merchandising/orders"
              className="rounded border border-border p-1.5 text-muted-foreground hover:bg-muted/50 shrink-0"
              title="Back to Orders"
            >
              <ArrowLeft className="h-4 w-4" />
            </Link>
            <div className="min-w-0">
              <div className="flex flex-wrap items-baseline gap-2.5">
                <h1 className="text-lg font-bold text-foreground">{order.orderNo}</h1>
                <StatusBadge status={order.status} />
              </div>
              {order.buyerRefNo && (
                <div className="text-xs text-muted-foreground truncate">PO Ref: {order.buyerRefNo}</div>
              )}
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {order.status === "ARCHIVED" ? (
              <button
                type="button"
                disabled={saving}
                onClick={() => handleArchiveToggle("RESTORE")}
                className="inline-flex items-center gap-1.5 rounded border border-input px-3 py-1.5 text-xs font-semibold text-foreground/90 hover:bg-muted/50 cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" /> Restore Order
              </button>
            ) : (
              <button
                type="button"
                disabled={saving}
                onClick={() => handleArchiveToggle("ARCHIVE")}
                className="inline-flex items-center gap-1.5 rounded border border-input px-3 py-1.5 text-xs font-semibold text-destructive-subtle-foreground hover:bg-destructive-subtle hover:border-destructive-border cursor-pointer"
                title="Archive (Delete) Order"
              >
                <Trash2 className="h-3.5 w-3.5" /> Archive
              </button>
            )}
            <Link
              href={`/merchandising/orders/${order.id}/print`}
              className="inline-flex items-center gap-1.5 rounded border border-input px-3 py-1.5 text-xs font-semibold text-foreground/90 hover:bg-muted/50"
            >
              <Printer className="h-3.5 w-3.5" /> Print A4 Sheet
            </Link>
          </div>
        </div>

        {/* Single-Row Tabular Key Metrics */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 divide-y sm:divide-y-0 sm:divide-x divide-border bg-muted/60 text-xs">
          <div className="px-3.5 py-2 min-w-0">
            <div className="text-[11px] text-muted-foreground">Buyer / Style</div>
            <div className="font-semibold text-foreground truncate">{buyerName}</div>
            <div className="text-[11px] text-muted-foreground truncate">{order.styleNo}</div>
          </div>
          <div className="px-3.5 py-2">
            <div className="text-[11px] text-muted-foreground">Order → Delivery</div>
            <div className="font-semibold text-foreground">{formatDate(order.deliveryDate)}</div>
            <div className="text-[11px] text-muted-foreground">Ord {formatDate(order.orderDate)}</div>
          </div>
          <div className="px-3.5 py-2">
            <div className="text-[11px] text-muted-foreground">Order / Prod Qty</div>
            <div className="font-semibold text-foreground">
              {formatNumber(order.totalOrderQty || totalOrd, 0)} /{" "}
              {formatNumber(order.totalProdQty || totalProd, 0)} pcs
            </div>
            <div className="text-[11px] text-muted-foreground">Excess +{order.prodExcessPct}%</div>
          </div>
          <div className="px-3.5 py-2">
            <div className="text-[11px] text-muted-foreground">Est. Total Fabric Wt</div>
            <div className="font-bold text-link">{formatNumber(totalFabKg, 2)} kg</div>
            <div className="text-[11px] text-muted-foreground">
              {consumptionFabrics.length} fabric{consumptionFabrics.length === 1 ? "" : "s"}
            </div>
          </div>
          <div className="px-3.5 py-2">
            <div className="text-[11px] text-muted-foreground">Sale Value</div>
            <div className="font-semibold text-foreground">₹{formatNumber(salesInr, 0)}</div>
            <div className="text-[11px] text-muted-foreground">
              {orderCurrency}
              {formatNumber(order.saleRate)}/pc
            </div>
          </div>
          <div className="px-3.5 py-2">
            <div className="text-[11px] text-muted-foreground">Est. Profit</div>
            <div className={`font-bold ${estProfit >= 0 ? "text-success-subtle-foreground" : "text-destructive-subtle-foreground"}`}>
              ₹{formatNumber(estProfit, 0)}
            </div>
            <div className="text-[11px] text-muted-foreground">Cost ₹{formatNumber(totalBudCost, 0)}</div>
          </div>
        </div>
      </div>

      {/* Optimistic Concurrency Conflict Warning */}
      {conflict && (
        <div className="rounded-lg border border-destructive-border bg-destructive-subtle px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-sm font-medium text-destructive-subtle-foreground">
            <AlertTriangle className="h-5 w-5 shrink-0" />
            <span>
              Version Conflict: Another user updated this record while you were editing. Your changes were NOT overwritten.
            </span>
          </div>
          <button
            onClick={loadAll}
            className="inline-flex items-center gap-1.5 rounded bg-destructive px-3 py-1.5 text-xs font-semibold text-destructive-foreground cursor-pointer"
          >
            <RefreshCw className="h-3.5 w-3.5" /> Refresh Latest Data
          </button>
        </div>
      )}

      <UnderlineTabs
        value={tab}
        onChange={(next) => setTab(next)}
        options={TABS.map((t) => ({ value: t.key, label: t.label }))}
      />

      {/* TAB 1: Overview & Photos */}
      {tab === "overview" && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 rounded-lg border border-border bg-card p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-foreground">Order Header Details</h2>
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
                className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3.5 py-2 text-xs font-semibold text-primary-foreground cursor-pointer"
              >
                <Save className="h-3.5 w-3.5" /> Save Header
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-medium text-muted-foreground mb-1">Buyer</label>
                <SmartSelect
                  value={order.buyerId}
                  allowEmpty={false}
                  options={buyers.map((b) => ({ value: b.id, label: b.name }))}
                  onChange={(val) => setOrder({ ...order, buyerId: Number(val) })}
                  placeholder="Select Buyer..."
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-muted-foreground mb-1">Style No</label>
                <input
                  value={order.styleNo}
                  onChange={(e) => setOrder({ ...order, styleNo: e.target.value })}
                  className="w-full rounded-lg border border-input px-2.5 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-muted-foreground mb-1">Status</label>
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
                <label className="block text-xs font-medium text-muted-foreground mb-1">Order Date</label>
                <input
                  type="date"
                  value={order.orderDate}
                  onChange={(e) => setOrder({ ...order, orderDate: e.target.value })}
                  className="w-full rounded-lg border border-input px-2.5 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-muted-foreground mb-1">Delivery Date</label>
                <input
                  type="date"
                  value={order.deliveryDate}
                  onChange={(e) => setOrder({ ...order, deliveryDate: e.target.value })}
                  className="w-full rounded-lg border border-input px-2.5 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-muted-foreground mb-1">Prod Excess %</label>
                <input
                  type="number"
                  step="0.01"
                  value={order.prodExcessPct}
                  onChange={(e) => setOrder({ ...order, prodExcessPct: e.target.value })}
                  className="w-full rounded-lg border border-input px-2.5 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-muted-foreground mb-1">Sale Rate / Pc</label>
                <input
                  type="number"
                  step="0.01"
                  value={order.saleRate}
                  onChange={(e) => setOrder({ ...order, saleRate: e.target.value })}
                  className="w-full rounded-lg border border-input px-2.5 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-muted-foreground mb-1">Exchange Rate</label>
                <input
                  type="number"
                  step="0.01"
                  value={order.conversionRate}
                  onChange={(e) => setOrder({ ...order, conversionRate: e.target.value })}
                  className="w-full rounded-lg border border-input px-2.5 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-muted-foreground mb-1">Remarks</label>
                <input
                  value={order.remarks ?? ""}
                  onChange={(e) => setOrder({ ...order, remarks: e.target.value })}
                  className="w-full rounded-lg border border-input px-2.5 py-2 text-sm"
                />
              </div>
            </div>
          </div>

          {/* Style Photos & Tech Packs */}
          <div className="rounded-lg border border-border bg-card p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-foreground">Style Photos &amp; Tech Packs</h2>
              <label className="inline-flex items-center gap-1 rounded-lg border border-input px-2.5 py-1.5 text-xs font-semibold text-foreground/90 hover:bg-muted/50 cursor-pointer">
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
              <p className="text-xs text-muted-foreground py-6 text-center">
                No style photos or tech-pack PDFs uploaded yet.
              </p>
            ) : (
              <div className="space-y-3">
                {attachments.map((att) => (
                  <div
                    key={att.id}
                    className="rounded-lg border border-border p-2 flex items-center justify-between gap-2"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      {att.mimeType.startsWith("image/") && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={`/api/v1/files/${att.filePath}`}
                          alt={att.fileName}
                          className="h-12 w-12 rounded object-cover border border-border"
                        />
                      )}
                      <a
                        href={`/api/v1/files/${att.filePath}`}
                        target="_blank"
                        rel="noreferrer"
                        className="truncate text-xs font-medium text-link hover:underline"
                      >
                        {att.fileName}
                      </a>
                    </div>
                    <button
                      onClick={() => deleteAttachment(att.id)}
                      className="p-1 text-muted-foreground hover:text-destructive cursor-pointer"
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
        <div className="rounded-lg border border-border bg-card p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-foreground">
                Color Combo × Size Quantity Matrix
              </h2>
              <p className="text-xs text-muted-foreground">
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
                className="inline-flex items-center gap-1 rounded-lg border border-input px-3 py-1.5 text-xs font-semibold"
              >
                <Plus className="h-3.5 w-3.5" /> Add Row
              </button>
              <button
                disabled={saving}
                onClick={() =>
                  saveSection({ section: "qty_matrix", rows: qtyRows }, "Quantity matrix")
                }
                className="inline-flex items-center gap-1 rounded-lg bg-primary px-3.5 py-1.5 text-xs font-semibold text-primary-foreground cursor-pointer"
              >
                <Save className="h-3.5 w-3.5" /> Save Matrix
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border text-left text-xs text-muted-foreground">
                  <th className="py-2 pr-3">Color Combo</th>
                  <th className="py-2 pr-3">Size</th>
                  <th className="py-2 pr-3">Order Qty</th>
                  <th className="py-2 pr-3">Prod Qty</th>
                  <th className="py-2 pr-3">Pack Qty</th>
                  <th className="py-2 pr-3">Sale Rate</th>
                  <th className="py-2"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/70">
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
                        className="w-24 rounded border border-input px-2 py-1.5 text-sm"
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
                        className="w-24 rounded border border-input px-2 py-1.5 text-sm"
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
                        className="w-24 rounded border border-input px-2 py-1.5 text-sm"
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
                        className="w-24 rounded border border-input px-2 py-1.5 text-sm"
                      />
                    </td>
                    <td className="py-1.5">
                      <button
                        type="button"
                        onClick={() => setQtyRows(qtyRows.filter((_, i) => i !== idx))}
                        className="text-muted-foreground hover:text-destructive"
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
        <div className="rounded-lg border border-border bg-card p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-foreground">
                Portion-Wise Fabric Consumption &amp; GSM / Dia
              </h2>
              <p className="text-xs text-muted-foreground">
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
                className="inline-flex items-center gap-1 rounded-lg border border-input px-3 py-1.5 text-xs font-semibold"
              >
                <Plus className="h-3.5 w-3.5" /> Add Portion
              </button>
              <button
                disabled={saving}
                onClick={() =>
                  saveSection({ section: "consumption", rows: consumptions }, "Fabric consumption")
                }
                className="inline-flex items-center gap-1 rounded-lg bg-primary px-3.5 py-1.5 text-xs font-semibold text-primary-foreground cursor-pointer"
              >
                <Save className="h-3.5 w-3.5" /> Save Consumption
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-border text-left text-muted-foreground">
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
              <tbody className="divide-y divide-border/70">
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
                        className="w-16 rounded border border-input px-2 py-1"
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
                        className="w-16 rounded border border-input px-2 py-1"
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
                        className="w-20 rounded border border-input px-2 py-1"
                      />
                    </td>
                    <td className="py-1.5">
                      <button
                        type="button"
                        onClick={() => setConsumptions(consumptions.filter((_, i) => i !== idx))}
                        className="text-muted-foreground hover:text-destructive"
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
          <div className="rounded-lg border border-border bg-card p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-foreground">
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
                className="inline-flex items-center gap-1 rounded-lg bg-primary px-3.5 py-1.5 text-xs font-semibold text-primary-foreground cursor-pointer"
              >
                <Save className="h-3.5 w-3.5" /> Save Both
              </button>
            </div>

            <div className="flex items-center justify-between pt-2">
              <span className="text-xs font-semibold text-foreground/90">Yarn / Fabric Process Programs</span>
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
                className="text-xs font-medium text-link hover:underline"
              >
                + Add Fabric Program
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-border text-left text-muted-foreground">
                    <th className="py-1.5 pr-2">Process</th>
                    <th className="py-1.5 pr-2">Fabric</th>
                    <th className="py-1.5 pr-2">Yarn Count</th>
                    <th className="py-1.5 pr-2">Color</th>
                    <th className="py-1.5 pr-2">Req Kgs</th>
                    <th className="py-1.5 pr-2">Loss %</th>
                    <th className="py-1.5"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/70">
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
                          className="w-20 rounded border border-input px-2 py-1"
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
                          className="w-16 rounded border border-input px-2 py-1"
                        />
                      </td>
                      <td className="py-1.5">
                        <button
                          type="button"
                          onClick={() => setPrograms(programs.filter((_, i) => i !== idx))}
                          className="text-muted-foreground hover:text-destructive"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex items-center justify-between pt-4 border-t border-border">
              <span className="text-xs font-semibold text-foreground/90">Garment CMT Process Sequence</span>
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
                className="text-xs font-medium text-link hover:underline"
              >
                + Add CMT Step
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-border text-left text-muted-foreground">
                    <th className="py-1.5 pr-2">Seq</th>
                    <th className="py-1.5 pr-2">Process</th>
                    <th className="py-1.5 pr-2">Excess %</th>
                    <th className="py-1.5 pr-2">Rate / Pc</th>
                    <th className="py-1.5"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/70">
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
                          className="w-14 rounded border border-input px-2 py-1"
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
                          className="w-20 rounded border border-input px-2 py-1"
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
                          className="w-24 rounded border border-input px-2 py-1"
                        />
                      </td>
                      <td className="py-1.5">
                        <button
                          type="button"
                          onClick={() => setCmtSeq(cmtSeq.filter((_, i) => i !== idx))}
                          className="text-muted-foreground hover:text-destructive"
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
        <div className="rounded-lg border border-border bg-card p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-foreground">Accessory Requirements (BOM)</h2>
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
                className="inline-flex items-center gap-1 rounded-lg border border-input px-3 py-1.5 text-xs font-semibold"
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
                className="inline-flex items-center gap-1 rounded-lg bg-primary px-3.5 py-1.5 text-xs font-semibold text-primary-foreground cursor-pointer"
              >
                <Save className="h-3.5 w-3.5" /> Save BOM
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-border text-left text-muted-foreground">
                  <th className="py-2 pr-2">Accessory Item</th>
                  <th className="py-2 pr-2">Cons / Pc</th>
                  <th className="py-2 pr-2">Excess %</th>
                  <th className="py-2 pr-2">Est. Req Qty</th>
                  <th className="py-2 pr-2">Bud Rate</th>
                  <th className="py-2"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/70">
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
                          value={a.consumption}
                          onChange={(e) => {
                            const next = [...accRows];
                            next[idx] = { ...a, consumption: e.target.value };
                            setAccRows(next);
                          }}
                          className="w-24 rounded border border-input px-2 py-1 text-right"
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
                          className="w-16 rounded border border-input px-2 py-1 text-right"
                        />
                      </td>
                      <td className="py-1.5 pr-2 font-semibold text-foreground">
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
                          className="w-20 rounded border border-input px-2 py-1 text-right"
                        />
                      </td>
                      <td className="py-1.5">
                        <button
                          type="button"
                          onClick={() => setAccRows(accRows.filter((_, i) => i !== idx))}
                          className="text-muted-foreground hover:text-destructive"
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
            <div className="rounded-lg border border-border bg-card p-3.5">
              <div className="text-xs text-muted-foreground">Order Sales Value</div>
              <div className="text-lg font-bold text-foreground">₹{formatNumber(salesInr)}</div>
            </div>
            <div className="rounded-lg border border-border bg-card p-3.5">
              <div className="text-xs text-muted-foreground">Total Budget Cost</div>
              <div className="text-lg font-bold text-foreground">₹{formatNumber(totalBudCost)}</div>
            </div>
            <div className="rounded-lg border border-border bg-card p-3.5">
              <div className="text-xs text-muted-foreground">Estimated Profit</div>
              <div className={`text-lg font-bold ${estProfit >= 0 ? "text-success-subtle-foreground" : "text-destructive-subtle-foreground"}`}>
                ₹{formatNumber(estProfit)}
              </div>
            </div>
            <div className="rounded-lg border border-border bg-card p-3.5 flex flex-col justify-between">
              <div className="text-xs text-muted-foreground">Workflow ({budgetStatus})</div>
              <div className="flex flex-wrap gap-1.5 mt-1">
                {budgetStatus !== "APPROVED" && (
                  <>
                    <Button size="xs" variant="outline" onClick={saveBudget}>
                      Save
                    </Button>
                    <Button size="xs" onClick={() => budgetWorkflow("SUBMIT")}>
                      Submit
                    </Button>
                  </>
                )}
                {budgetStatus === "SUBMITTED" && (
                  <>
                    <Button
                      size="xs"
                      variant="success"
                      onClick={() => budgetWorkflow("APPROVE")}
                    >
                      <Check data-icon="inline-start" /> Approve
                    </Button>
                    <Button
                      size="xs"
                      variant="destructive"
                      onClick={() => budgetWorkflow("REJECT")}
                    >
                      <X data-icon="inline-start" /> Reject
                    </Button>
                  </>
                )}
                {budgetStatus === "APPROVED" && (
                  <Button
                    size="xs"
                    variant="outline"
                    onClick={() => budgetWorkflow("REOPEN")}
                  >
                    Reopen
                  </Button>
                )}
              </div>
            </div>
          </div>

          <div className="rounded-lg border border-border bg-card p-5 space-y-5">
            {/* Fabric Budget */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <div>
                  <h3 className="text-xs font-semibold uppercase text-foreground/90">Yarn &amp; Fabric Budget</h3>
                  <p className="text-[11px] text-muted-foreground">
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
                  className="text-xs font-medium text-link hover:underline cursor-pointer"
                >
                  + Add Line
                </button>
              </div>
              {fabBudLines.length > 0 && (
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="border-b border-border text-left text-muted-foreground">
                        <th className="py-1.5 pr-2">Process</th>
                        <th className="py-1.5 pr-2">Fabric (Order Consumption)</th>
                        <th className="py-1.5 pr-2">Qty</th>
                        <th className="py-1.5 pr-2">Rate</th>
                        <th className="py-1.5 pr-2">Amount</th>
                        <th className="py-1.5"></th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border/70">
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
                              className="w-20 rounded border border-input px-2 py-1"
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
                              className="w-20 rounded border border-input px-2 py-1"
                            />
                          </td>
                          <td className="py-1.5 pr-2 font-semibold">
                            ₹{formatNumber((Number(l.budgetQty) * Number(l.rate)) / (l.perUnit || 1))}
                          </td>
                          <td className="py-1.5">
                            <button onClick={() => setFabBudLines(fabBudLines.filter((_, i) => i !== idx))}>
                              <Trash2 className="h-3.5 w-3.5 text-muted-foreground" />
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
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 border-t border-border pt-4">
              <div>
                <div className="flex items-center justify-between mb-2">
                  <h3 className="text-xs font-semibold uppercase text-foreground/90">CMT / Stitching Budget</h3>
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
                    className="text-xs font-medium text-link hover:underline"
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
                      className="w-20 rounded border border-input px-2 py-1 text-xs"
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
                      className="w-20 rounded border border-input px-2 py-1 text-xs"
                    />
                    <button onClick={() => setCmtBudLines(cmtBudLines.filter((_, i) => i !== idx))}>
                      <Trash2 className="h-3.5 w-3.5 text-muted-foreground" />
                    </button>
                  </div>
                ))}
              </div>

              <div>
                <div className="flex items-center justify-between mb-2">
                  <h3 className="text-xs font-semibold uppercase text-foreground/90">Commercial Overheads</h3>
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
                    className="text-xs font-medium text-link hover:underline"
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
                      className="w-24 rounded border border-input px-2 py-1 text-xs"
                    />
                    <button onClick={() => setComBudLines(comBudLines.filter((_, i) => i !== idx))}>
                      <Trash2 className="h-3.5 w-3.5 text-muted-foreground" />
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
        <div className="rounded-lg border border-border bg-card p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-foreground">Order Time &amp; Action Schedule</h2>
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
                className="inline-flex items-center gap-1 rounded-lg border border-input px-3 py-1.5 text-xs font-semibold"
              >
                <Plus className="h-3.5 w-3.5" /> Add Milestone
              </button>
              <button
                disabled={saving}
                onClick={() => saveSection({ section: "ta", rows: taRows }, "T&A schedule")}
                className="inline-flex items-center gap-1 rounded-lg bg-primary px-3.5 py-1.5 text-xs font-semibold text-primary-foreground cursor-pointer"
              >
                <Save className="h-3.5 w-3.5" /> Save T&amp;A
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-border text-left text-muted-foreground">
                  <th className="py-2 pr-2">Category</th>
                  <th className="py-2 pr-2">Description</th>
                  <th className="py-2 pr-2">Planned Start</th>
                  <th className="py-2 pr-2">Planned End</th>
                  <th className="py-2 pr-2">Status</th>
                  <th className="py-2"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/70">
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
                        className="w-48 rounded border border-input px-2 py-1"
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
                        className="rounded border border-input px-2 py-1"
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
                        className="rounded border border-input px-2 py-1"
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
                        className="text-muted-foreground hover:text-destructive"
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
