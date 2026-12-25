"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowUpRight, ClipboardList, RefreshCw } from "lucide-react";
import { formatDate, formatErpLabel, formatNumber } from "@/lib/utils";
import { formatOrderDisplay, orderToSmartOption, type OrderOptionItem } from "@/lib/orderOptions";
import { PageHeader } from "@/components/ui/page-header";
import { SmartSelect } from "@/components/ui/SmartSelect";
import { Button, buttonVariants } from "@/components/ui/button";
import { StatusBadge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { UnderlineTabs } from "@/components/ui/tabs";
import { Empty } from "@/components/ui/empty";
import {
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

interface OrderOverviewData {
  order: {
    id: number;
    orderNo: string;
    buyerRefNo: string | null;
    styleNo: string;
    orderDate: string;
    deliveryDate: string;
    buyerCode: string | null;
    buyerName: string | null;
    totalOrderQty: number;
    totalProdQty: number;
    status: string;
    budgetStatus: string;
    totalBudgetCost: number;
    totalSalesValue: number;
  };
  yfPrograms: {
    id: number;
    programNo: string;
    programDate: string;
    processName: string | null;
    partyName: string | null;
    status: string;
    plannedKgs: number;
    linkedDcs: { id: number; dcNo: string; direction: string }[];
    linkedClosures: { id: number; closureNo: string; lossPct: string }[];
  }[];
  processSequence: {
    id: number;
    seqNo: number;
    processId: number;
    processName: string | null;
    ratePerPcs: string;
    rateType: string;
    wipPcs: number;
    status: string;
    linkedJobs: {
      id: number;
      jobNo: string;
      partyName: string | null;
      qtyPcs: number;
      status: string;
    }[];
  }[];
  pos: {
    id: number;
    poNo: string;
    poDate: string;
    poDomain: string;
    supplierName: string | null;
    netAmount: string;
    status: string;
    reqNo: string | null;
    linkedGrns: string[];
  }[];
  grns: {
    id: number;
    grnNo: string;
    grnDate: string;
    stockDomain: string;
    partyName: string | null;
    partyDcNo: string | null;
    poNo: string | null;
    dcNo: string | null;
  }[];
  dcs: {
    id: number;
    dcNo: string;
    dcDate: string;
    direction: string;
    stockDomain: string;
    processName: string | null;
    fromProcessName: string | null;
    partyName: string | null;
    fromPartyName: string | null;
    status: string;
    totalKgs: number;
    programNo: string | null;
    toProgramNo: string | null;
    partyDcNo: string | null;
  }[];
  closures: {
    id: number;
    closureNo: string;
    closureDate: string;
    processName: string | null;
    partyName: string | null;
    sentKgs: string;
    receivedKgs: string;
    lossPct: string;
  }[];
  issues: {
    id: number;
    issueNo: string;
    issueDate: string;
    issueType: string;
    stockDomain: string;
    partyName: string | null;
    totalQty: number;
  }[];
  stockBalances: {
    stockDomain: string;
    locationName: string | null;
    partyName: string | null;
    yarnCountName: string | null;
    fabricName: string | null;
    accessoryName: string | null;
    colorName: string | null;
    sizeName: string | null;
    diaName: string | null;
    lotNo: string | null;
    itemDescription: string | null;
    balanceQty: string;
  }[];
  bills: {
    id: number;
    billNo: string;
    billDate: string;
    billType: string;
    partyBillNo: string | null;
    partyName: string | null;
    processName: string | null;
    netAmount: string;
    paidAmount: string;
    status: string;
    refDcs: string[];
    refJobs: string[];
    linkedDebits: string[];
  }[];
  debitNotes: {
    id: number;
    debitNo: string;
    debitDate: string;
    partyName: string | null;
    processName: string | null;
    billNo: string | null;
    totalAmount: string;
  }[];
  cuttings: {
    id: number;
    cutNo: string;
    cutDate: string;
    partyName: string | null;
    totalCutPcs: number;
  }[];
  jobOrders: {
    id: number;
    jobNo: string;
    jobDate: string;
    jobType: string;
    partyName: string | null;
    processName: string | null;
    ratePerPc: string;
    qtyPcs: number;
    status: string;
  }[];
  pieceMovements: {
    id: number;
    docNo: string;
    docDate: string;
    movementType: string;
    fromPartyName: string | null;
    partyName: string | null;
    fromProcessName: string | null;
    toProcessName: string | null;
    partyDcNo: string | null;
    goodQty: number;
    mistakeQty: number;
  }[];
  qcRows: {
    id: number;
    inspectionNo: string;
    inspectionDate: string;
    inspectionType: string;
    checkedQty: number;
    passedQty: number;
    rejectedQty: number;
    result: string;
  }[];
  schedules: {
    id: number;
    scheduleNo: string;
    plannedShipDate: string;
    mode: string;
    plannedQty: number;
    status: string;
  }[];
  shipments: {
    id: number;
    dispatchNo: string;
    dispatchDate: string;
    totalCartons: number;
    totalPcs: number;
    lrNo: string | null;
    status: string;
  }[];
  taTasks: {
    id: number;
    category: string;
    description: string;
    plannedStart: string;
    plannedEnd: string;
    status: string;
  }[];
  totals: {
    totalCutPcs: number;
    totalShippedPcs: number;
    totalBilledSpend: number;
    totalPaidSpend: number;
    totalDebitRecoveries: number;
    netActualSpend: number;
    totalSalesInvoiced: number;
    poCount: number;
    dcCount: number;
    issueCount: number;
    programCount: number;
    closedProgramCount: number;
    taCompleted: number;
    taDelayed: number;
    taTotal: number;
  };
}

function itemLabel(row: {
  yarnCountName?: string | null;
  fabricName?: string | null;
  accessoryName?: string | null;
  itemDescription?: string | null;
  colorName?: string | null;
  sizeName?: string | null;
  diaName?: string | null;
}) {
  const base =
    row.accessoryName ||
    row.fabricName ||
    row.yarnCountName ||
    row.itemDescription ||
    "Item";
  const attrs = [row.colorName, row.sizeName, row.diaName].filter(Boolean).join(" · ");
  return attrs ? `${base} (${attrs})` : base;
}

function OrderOverviewInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const urlOrderId = Number(searchParams.get("orderId") || 0);

  const [orders, setOrders] = useState<OrderOptionItem[]>([]);
  const [selectedOrderId, setSelectedOrderId] = useState<number>(urlOrderId);
  const [data, setData] = useState<OrderOverviewData | null>(null);
  const [loading, setLoading] = useState(false);
  const [tab, setTab] = useState<"programs" | "materials" | "spend" | "production">("programs");

  useEffect(() => {
    let active = true;
    fetch("/api/v1/merchandising/orders")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!active || !d) return;
        const list = (d.orders ?? []) as OrderOptionItem[];
        setOrders(list);
        if (!urlOrderId && list.length > 0) {
          setSelectedOrderId(list[0].id);
        }
      });
    return () => {
      active = false;
    };
  }, [urlOrderId]);

  const fetchSummary = useCallback(async (oid: number) => {
    if (!oid) return;
    setLoading(true);
    try {
      const res = await fetch(`/api/v1/merchandising/orders/${oid}/summary`);
      if (res.ok) setData(await res.json());
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!selectedOrderId) return;
    let active = true;
    fetch(`/api/v1/merchandising/orders/${selectedOrderId}/summary`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (active && d) setData(d);
      });
    return () => {
      active = false;
    };
  }, [selectedOrderId]);

  function handleSelectOrder(nextId: number) {
    setSelectedOrderId(nextId);
    router.replace(nextId ? `/order-overview?orderId=${nextId}` : "/order-overview");
  }

  const order = data?.order;
  const totals = data?.totals;

  const docsChain = data
    ? [
        ...data.pos.map((p) => ({
          key: `po-${p.id}`,
          date: p.poDate,
          docNo: p.poNo,
          type: `PO (${formatErpLabel(p.poDomain)})`,
          party: p.supplierName ?? "—",
          crossRef: [
            p.reqNo ? `Req: ${p.reqNo}` : "",
            p.linkedGrns.length > 0 ? `GRN: ${p.linkedGrns.join(", ")}` : "",
          ]
            .filter(Boolean)
            .join(" · ") || "—",
          valQty: `₹${formatNumber(p.netAmount, 0)}`,
          status: p.status,
          href: `/procurement/pos/${p.id}/print`,
        })),
        ...data.grns.map((g) => ({
          key: `grn-${g.id}`,
          date: g.grnDate,
          docNo: g.grnNo,
          type: `GRN (${formatErpLabel(g.stockDomain)})`,
          party: g.partyName ?? "—",
          crossRef: [
            g.poNo ? `PO: ${g.poNo}` : "",
            g.dcNo ? `DC: ${g.dcNo}` : "",
            g.partyDcNo ? `Party DC: ${g.partyDcNo}` : "",
          ]
            .filter(Boolean)
            .join(" · ") || "—",
          valQty: "—",
          status: "RECEIVED",
          href: `/procurement/grns/${g.id}/print`,
        })),
        ...data.dcs.map((d) => ({
          key: `dc-${d.id}`,
          date: d.dcDate,
          docNo: d.dcNo,
          type: `${formatErpLabel(d.direction)} · ${d.processName ?? "Job Work"}`,
          party:
            d.direction === "INTER_PROCESS"
              ? `${d.fromPartyName ?? "—"} → ${d.partyName ?? "—"}`
              : d.partyName ?? "—",
          crossRef: [
            d.programNo ? `Prg: ${d.programNo}` : "",
            d.toProgramNo ? `To Prg: ${d.toProgramNo}` : "",
            d.partyDcNo ? `Party DC: ${d.partyDcNo}` : "",
          ]
            .filter(Boolean)
            .join(" · ") || "—",
          valQty: `${formatNumber(d.totalKgs, 2)} kg`,
          status: d.status,
          href: `/yarn-fabric/dcs/${d.id}/print`,
        })),
        ...data.issues.map((i) => ({
          key: `iss-${i.id}`,
          date: i.issueDate,
          docNo: i.issueNo,
          type: `${formatErpLabel(i.issueType)} (${formatErpLabel(i.stockDomain)})`,
          party: i.partyName ?? "Floor",
          crossRef: "—",
          valQty: formatNumber(i.totalQty, 2),
          status: i.issueType === "STORE_RETURN" ? "RECEIVED" : "POSTED",
          href: `/procurement/issues/${i.id}/print`,
        })),
      ].sort((a, b) => b.date.localeCompare(a.date))
    : [];

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Order Overview"
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <div className="w-72">
              <SmartSelect
                compact
                value={selectedOrderId}
                allowEmpty={false}
                placeholder="Select Buyer Order..."
                options={orders.map(orderToSmartOption)}
                onChange={(val) => handleSelectOrder(Number(val))}
              />
            </div>
            {selectedOrderId > 0 && (
              <>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => void fetchSummary(selectedOrderId)}
                  disabled={loading}
                >
                  <RefreshCw className={`size-3.5 ${loading ? "animate-spin" : ""}`} />
                </Button>
                <Link
                  href={`/merchandising/orders/${selectedOrderId}`}
                  className={buttonVariants({ variant: "outline", size: "sm" })}
                >
                  Order Sheet <ArrowUpRight className="size-3.5" />
                </Link>
              </>
            )}
          </div>
        }
      />

      {!selectedOrderId ? (
        <Card>
          <Empty icon={<ClipboardList />} title="Select an order to view its overview" />
        </Card>
      ) : !data || !order || !totals ? (
        <Card className="p-6 text-xs text-muted-foreground">Loading order data...</Card>
      ) : (
        <>
          {/* Crisp 4 KPI Cards (title + primary figure + compact status) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            <Card className="p-4 flex flex-col gap-1">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                  {formatOrderDisplay(order, order.orderNo)}
                </span>
                <StatusBadge status={order.status} />
              </div>
              <div className="text-xl font-bold text-foreground tabular-nums">
                {formatNumber(order.totalOrderQty, 0)} pcs
              </div>
              <div className="text-xs text-muted-foreground tabular-nums">
                Cut {formatNumber(totals.totalCutPcs, 0)} · Shipped{" "}
                {formatNumber(totals.totalShippedPcs, 0)} · Del {formatDate(order.deliveryDate)}
              </div>
            </Card>

            <Card className="p-4 flex flex-col gap-1">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                  Programs &amp; Processes
                </span>
                <span className="text-[11px] text-muted-foreground tabular-nums">
                  {totals.dcCount} DCs
                </span>
              </div>
              <div className="text-xl font-bold text-foreground tabular-nums">
                {totals.closedProgramCount} / {totals.programCount} closed
              </div>
              <div className="text-xs text-muted-foreground tabular-nums">
                {data.processSequence.length} CMT stages · {data.jobOrders.length} work orders
              </div>
            </Card>

            <Card className="p-4 flex flex-col gap-1">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                  Net Spend
                </span>
                <StatusBadge status={order.budgetStatus} />
              </div>
              <div className="text-xl font-bold text-foreground tabular-nums">
                ₹{formatNumber(totals.netActualSpend, 0)}
              </div>
              <div className="text-xs text-muted-foreground tabular-nums">
                Budget ₹{formatNumber(order.totalBudgetCost, 0)} · Paid ₹
                {formatNumber(totals.totalPaidSpend, 0)}
              </div>
            </Card>

            <Card className="p-4 flex flex-col gap-1">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                  Stock &amp; T&amp;A
                </span>
                {totals.taDelayed > 0 && (
                  <span className="text-[11px] font-semibold text-destructive-subtle-foreground">
                    {totals.taDelayed} delayed
                  </span>
                )}
              </div>
              <div className="text-xl font-bold text-foreground tabular-nums">
                {data.stockBalances.length} active items
              </div>
              <div className="text-xs text-muted-foreground tabular-nums">
                {totals.poCount} POs · {totals.issueCount} issues · T&amp;A {totals.taCompleted}/
                {totals.taTotal}
              </div>
            </Card>
          </div>

          <UnderlineTabs
            value={tab}
            onChange={(v) => setTab(v as typeof tab)}
            options={[
              {
                value: "programs",
                label: "Programs & Processes",
                count: data.yfPrograms.length + data.processSequence.length,
              },
              {
                value: "materials",
                label: "DCs, POs & Stock",
                count: docsChain.length + data.stockBalances.length,
              },
              {
                value: "spend",
                label: "Bills & Spend",
                count: data.bills.length + data.debitNotes.length,
              },
              {
                value: "production",
                label: "Production, QC & T&A",
                count:
                  data.jobOrders.length +
                  data.pieceMovements.length +
                  data.shipments.length +
                  data.taTasks.length,
              },
            ]}
          />

          {tab === "programs" && (
            <div className="flex flex-col gap-5">
              <TableContainer>
                <Table>
                  <TableHeader>
                    <TableRow className="hover:bg-transparent">
                      <TableHead>Program No</TableHead>
                      <TableHead>Date</TableHead>
                      <TableHead>Process</TableHead>
                      <TableHead>Job Worker</TableHead>
                      <TableHead className="text-right">Planned Kgs</TableHead>
                      <TableHead>Linked DCs</TableHead>
                      <TableHead>Closures</TableHead>
                      <TableHead>Status</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {data.yfPrograms.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={8} className="text-center text-muted-foreground py-6">
                          No Knit / Dye programs for this order.
                        </TableCell>
                      </TableRow>
                    ) : (
                      data.yfPrograms.map((p) => (
                        <TableRow key={p.id}>
                          <TableCell className="font-mono font-semibold">{p.programNo}</TableCell>
                          <TableCell className="tabular-nums text-muted-foreground">
                            {formatDate(p.programDate)}
                          </TableCell>
                          <TableCell>{p.processName ?? "—"}</TableCell>
                          <TableCell>{p.partyName ?? "—"}</TableCell>
                          <TableCell className="text-right font-semibold tabular-nums">
                            {formatNumber(p.plannedKgs, 2)}
                          </TableCell>
                          <TableCell className="text-xs font-mono">
                            {p.linkedDcs.length > 0 ? (
                              <div className="flex flex-wrap gap-1.5">
                                {p.linkedDcs.map((d) => (
                                  <Link
                                    key={d.id}
                                    href={`/yarn-fabric/dcs/${d.id}/print`}
                                    className="text-link hover:underline"
                                  >
                                    {d.dcNo}
                                  </Link>
                                ))}
                              </div>
                            ) : (
                              "—"
                            )}
                          </TableCell>
                          <TableCell className="text-xs font-mono">
                            {p.linkedClosures.length > 0
                              ? p.linkedClosures
                                  .map((c) => `${c.closureNo} (${c.lossPct}%)`)
                                  .join(", ")
                              : "—"}
                          </TableCell>
                          <TableCell>
                            <StatusBadge status={p.status} />
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </TableContainer>

              <TableContainer>
                <Table>
                  <TableHeader>
                    <TableRow className="hover:bg-transparent">
                      <TableHead>Seq</TableHead>
                      <TableHead>Garment Process</TableHead>
                      <TableHead className="text-right">Planned Rate</TableHead>
                      <TableHead>CMT Work Orders</TableHead>
                      <TableHead className="text-right">Live WIP</TableHead>
                      <TableHead>Status</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {data.processSequence.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={6} className="text-center text-muted-foreground py-6">
                          No garment process sequence defined on this order.
                        </TableCell>
                      </TableRow>
                    ) : (
                      data.processSequence.map((ps) => (
                        <TableRow key={ps.id}>
                          <TableCell className="tabular-nums text-muted-foreground">
                            {ps.seqNo}
                          </TableCell>
                          <TableCell className="font-medium text-foreground">
                            {ps.processName ?? "—"}
                          </TableCell>
                          <TableCell className="text-right tabular-nums">
                            ₹{formatNumber(ps.ratePerPcs, 2)} / {ps.rateType}
                          </TableCell>
                          <TableCell className="text-xs">
                            {ps.linkedJobs.length > 0 ? (
                              <div className="flex flex-wrap gap-2">
                                {ps.linkedJobs.map((j) => (
                                  <Link
                                    key={j.id}
                                    href={`/production/job-orders/${j.id}/print`}
                                    className="font-mono text-link hover:underline"
                                  >
                                    {j.jobNo} ({j.partyName ?? "Line"} · {j.qtyPcs})
                                  </Link>
                                ))}
                              </div>
                            ) : (
                              "—"
                            )}
                          </TableCell>
                          <TableCell className="text-right font-semibold tabular-nums">
                            {formatNumber(ps.wipPcs, 0)} pcs
                          </TableCell>
                          <TableCell>
                            <StatusBadge status={ps.status} />
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </TableContainer>
            </div>
          )}

          {tab === "materials" && (
            <div className="flex flex-col gap-5">
              <TableContainer>
                <Table>
                  <TableHeader>
                    <TableRow className="hover:bg-transparent">
                      <TableHead>Date</TableHead>
                      <TableHead>Doc No</TableHead>
                      <TableHead>Type / Stage</TableHead>
                      <TableHead>Party</TableHead>
                      <TableHead>Cross-Ref (Prg / PO / DC)</TableHead>
                      <TableHead className="text-right">Qty / Value</TableHead>
                      <TableHead>Status</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {docsChain.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={7} className="text-center text-muted-foreground py-6">
                          No POs, GRNs, DCs, or store issues for this order.
                        </TableCell>
                      </TableRow>
                    ) : (
                      docsChain.map((d) => (
                        <TableRow key={d.key}>
                          <TableCell className="tabular-nums text-muted-foreground">
                            {formatDate(d.date)}
                          </TableCell>
                          <TableCell className="font-mono font-semibold">
                            <Link href={d.href} className="text-link hover:underline">
                              {d.docNo}
                            </Link>
                          </TableCell>
                          <TableCell>{d.type}</TableCell>
                          <TableCell>{d.party}</TableCell>
                          <TableCell className="font-mono text-xs text-muted-foreground">
                            {d.crossRef}
                          </TableCell>
                          <TableCell className="text-right font-semibold tabular-nums">
                            {d.valQty}
                          </TableCell>
                          <TableCell>
                            <StatusBadge status={d.status} />
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </TableContainer>

              <TableContainer>
                <Table>
                  <TableHeader>
                    <TableRow className="hover:bg-transparent">
                      <TableHead>Domain</TableHead>
                      <TableHead>Item / Accessory</TableHead>
                      <TableHead>Lot</TableHead>
                      <TableHead>Location / Party</TableHead>
                      <TableHead className="text-right">Balance</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {data.stockBalances.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={5} className="text-center text-muted-foreground py-6">
                          No non-zero stock balance on this order.
                        </TableCell>
                      </TableRow>
                    ) : (
                      data.stockBalances.map((s, idx) => (
                        <TableRow key={idx}>
                          <TableCell>{formatErpLabel(s.stockDomain)}</TableCell>
                          <TableCell className="font-medium text-foreground">
                            {itemLabel(s)}
                          </TableCell>
                          <TableCell className="text-muted-foreground">{s.lotNo || "—"}</TableCell>
                          <TableCell className="text-muted-foreground">
                            {[s.locationName, s.partyName].filter(Boolean).join(" · ") || "Default"}
                          </TableCell>
                          <TableCell className="text-right font-semibold tabular-nums">
                            {formatNumber(s.balanceQty, 3)}
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </TableContainer>
            </div>
          )}

          {tab === "spend" && (
            <TableContainer>
              <Table>
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead>Doc No</TableHead>
                    <TableHead>Date</TableHead>
                    <TableHead>Type / Process</TableHead>
                    <TableHead>Party</TableHead>
                    <TableHead>Cross-Ref (DC / Job / DN)</TableHead>
                    <TableHead className="text-right">Net ₹</TableHead>
                    <TableHead className="text-right">Paid ₹</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.bills.length === 0 && data.debitNotes.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={8} className="text-center text-muted-foreground py-6">
                        No bills or debit notes linked to this order.
                      </TableCell>
                    </TableRow>
                  ) : (
                    <>
                      {data.bills.map((b) => {
                        const refs = [
                          b.partyBillNo ? `Party Bill: ${b.partyBillNo}` : "",
                          b.refDcs.length > 0 ? `DC: ${b.refDcs.join(", ")}` : "",
                          b.refJobs.length > 0 ? `Job: ${b.refJobs.join(", ")}` : "",
                          b.linkedDebits.length > 0 ? `DN: ${b.linkedDebits.join(", ")}` : "",
                        ]
                          .filter(Boolean)
                          .join(" · ");
                        return (
                          <TableRow key={`bill-${b.id}`}>
                            <TableCell className="font-mono font-semibold">
                              <Link
                                href={`/billing/bills/${b.id}/print`}
                                className="text-link hover:underline"
                              >
                                {b.billNo}
                              </Link>
                            </TableCell>
                            <TableCell className="tabular-nums text-muted-foreground">
                              {formatDate(b.billDate)}
                            </TableCell>
                            <TableCell>
                              {formatErpLabel(b.billType)}
                              {b.processName ? ` · ${b.processName}` : ""}
                            </TableCell>
                            <TableCell>{b.partyName ?? "—"}</TableCell>
                            <TableCell className="font-mono text-xs text-muted-foreground">
                              {refs || "—"}
                            </TableCell>
                            <TableCell className="text-right font-semibold tabular-nums">
                              ₹{formatNumber(b.netAmount, 2)}
                            </TableCell>
                            <TableCell className="text-right tabular-nums text-muted-foreground">
                              ₹{formatNumber(b.paidAmount, 2)}
                            </TableCell>
                            <TableCell>
                              <StatusBadge status={b.status} />
                            </TableCell>
                          </TableRow>
                        );
                      })}
                      {data.debitNotes.map((dn) => (
                        <TableRow key={`dn-${dn.id}`}>
                          <TableCell className="font-mono font-semibold">
                            <Link
                              href={`/billing/debit-notes/${dn.id}/print`}
                              className="text-link hover:underline"
                            >
                              {dn.debitNo}
                            </Link>
                          </TableCell>
                          <TableCell className="tabular-nums text-muted-foreground">
                            {formatDate(dn.debitDate)}
                          </TableCell>
                          <TableCell className="text-warning-subtle-foreground">
                            Debit Note{dn.processName ? ` · ${dn.processName}` : ""}
                          </TableCell>
                          <TableCell>{dn.partyName ?? "—"}</TableCell>
                          <TableCell className="font-mono text-xs text-muted-foreground">
                            {dn.billNo ? `Bill: ${dn.billNo}` : "—"}
                          </TableCell>
                          <TableCell className="text-right font-semibold tabular-nums text-warning-subtle-foreground">
                            -₹{formatNumber(dn.totalAmount, 2)}
                          </TableCell>
                          <TableCell className="text-right">—</TableCell>
                          <TableCell>
                            <StatusBadge status="POSTED" />
                          </TableCell>
                        </TableRow>
                      ))}
                    </>
                  )}
                </TableBody>
              </Table>
            </TableContainer>
          )}

          {tab === "production" && (
            <div className="flex flex-col gap-5">
              <TableContainer>
                <Table>
                  <TableHeader>
                    <TableRow className="hover:bg-transparent">
                      <TableHead>Date</TableHead>
                      <TableHead>Doc No</TableHead>
                      <TableHead>Type / Stage</TableHead>
                      <TableHead>Party</TableHead>
                      <TableHead className="text-right">Qty / Result</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {data.cuttings.map((c) => (
                      <TableRow key={`cut-${c.id}`}>
                        <TableCell className="tabular-nums text-muted-foreground">
                          {formatDate(c.cutDate)}
                        </TableCell>
                        <TableCell className="font-mono font-semibold">{c.cutNo}</TableCell>
                        <TableCell>Cutting Production</TableCell>
                        <TableCell>{c.partyName ?? "In-House"}</TableCell>
                        <TableCell className="text-right font-semibold tabular-nums">
                          {formatNumber(c.totalCutPcs, 0)} pcs
                        </TableCell>
                      </TableRow>
                    ))}
                    {data.pieceMovements.map((pm) => (
                      <TableRow key={`pm-${pm.id}`}>
                        <TableCell className="tabular-nums text-muted-foreground">
                          {formatDate(pm.docDate)}
                        </TableCell>
                        <TableCell className="font-mono font-semibold">
                          <Link
                            href={`/production/pieces/${pm.id}/print`}
                            className="text-link hover:underline"
                          >
                            {pm.docNo}
                          </Link>
                        </TableCell>
                        <TableCell>
                          {formatErpLabel(pm.movementType)} ·{" "}
                          {pm.fromProcessName ? `${pm.fromProcessName} → ` : ""}
                          {pm.toProcessName ?? "Dept"}
                        </TableCell>
                        <TableCell>
                          {pm.fromPartyName
                            ? `${pm.fromPartyName} → ${pm.partyName ?? "—"}`
                            : pm.partyName ?? "In-House"}
                        </TableCell>
                        <TableCell className="text-right font-semibold tabular-nums">
                          {formatNumber(pm.goodQty, 0)} good
                          {pm.mistakeQty > 0 ? ` / ${pm.mistakeQty} rej` : ""}
                        </TableCell>
                      </TableRow>
                    ))}
                    {data.qcRows.map((q) => (
                      <TableRow key={`qc-${q.id}`}>
                        <TableCell className="tabular-nums text-muted-foreground">
                          {formatDate(q.inspectionDate)}
                        </TableCell>
                        <TableCell className="font-mono font-semibold">
                          {q.inspectionNo}
                        </TableCell>
                        <TableCell>QC · {formatErpLabel(q.inspectionType)}</TableCell>
                        <TableCell>
                          {q.passedQty}/{q.checkedQty} passed
                        </TableCell>
                        <TableCell className="text-right">
                          <StatusBadge status={q.result} />
                        </TableCell>
                      </TableRow>
                    ))}
                    {data.shipments.map((s) => (
                      <TableRow key={`shp-${s.id}`}>
                        <TableCell className="tabular-nums text-muted-foreground">
                          {formatDate(s.dispatchDate)}
                        </TableCell>
                        <TableCell className="font-mono font-semibold">
                          <Link
                            href={`/dispatch/shipments/${s.id}/print`}
                            className="text-link hover:underline"
                          >
                            {s.dispatchNo}
                          </Link>
                        </TableCell>
                        <TableCell>Shipment{s.lrNo ? ` · LR ${s.lrNo}` : ""}</TableCell>
                        <TableCell>{s.totalCartons} ctns</TableCell>
                        <TableCell className="text-right font-semibold tabular-nums">
                          {formatNumber(s.totalPcs, 0)} pcs
                        </TableCell>
                      </TableRow>
                    ))}
                    {data.cuttings.length === 0 &&
                      data.pieceMovements.length === 0 &&
                      data.qcRows.length === 0 &&
                      data.shipments.length === 0 && (
                        <TableRow>
                          <TableCell colSpan={5} className="text-center text-muted-foreground py-6">
                            No cutting, piece movement, QC, or shipment entries yet.
                          </TableCell>
                        </TableRow>
                      )}
                  </TableBody>
                </Table>
              </TableContainer>

              {data.taTasks.length > 0 && (
                <TableContainer>
                  <Table>
                    <TableHeader>
                      <TableRow className="hover:bg-transparent">
                        <TableHead>T&amp;A Category</TableHead>
                        <TableHead>Milestone</TableHead>
                        <TableHead>Planned Window</TableHead>
                        <TableHead>Status</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {data.taTasks.map((t) => (
                        <TableRow key={t.id}>
                          <TableCell>{formatErpLabel(t.category)}</TableCell>
                          <TableCell className="font-medium text-foreground">
                            {t.description}
                          </TableCell>
                          <TableCell className="tabular-nums text-muted-foreground">
                            {formatDate(t.plannedStart)} → {formatDate(t.plannedEnd)}
                          </TableCell>
                          <TableCell>
                            <StatusBadge status={t.status} />
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </TableContainer>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}

export default function OrderOverviewPage() {
  return (
    <Suspense fallback={<div className="p-6 text-xs text-muted-foreground">Loading...</div>}>
      <OrderOverviewInner />
    </Suspense>
  );
}
