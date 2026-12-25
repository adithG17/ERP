"use client";

import { Fragment, useEffect, useState } from "react";
import Link from "next/link";
import { ChevronDown, ChevronRight, Users, AlertTriangle } from "lucide-react";
import { formatDate, formatErpLabel, formatNumber } from "@/lib/utils";
import { formatOrderDisplay } from "@/lib/orderOptions";
import { PageHeader } from "@/components/ui/page-header";
import { buttonVariants } from "@/components/ui/button";
import { Badge, StatusBadge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { TableSkeleton } from "@/components/ui/skeleton";
import { Empty } from "@/components/ui/empty";
import { RecordsToolbar } from "@/components/erp/RecordsToolbar";

interface BreakdownRow {
  key: string;
  orderId: number | null;
  orderNo: string;
  styleNo: string | null;
  buyerCode: string | null;
  buyerName: string | null;
  processId: number | null;
  processName: string;
  jobOrderQty: number;
  issuedPcs: number;
  producedGoodPcs: number;
  mistakePcs: number;
  billedPcs: number;
  paidPcs: number;
  unbilledGoodPcs: number;
  overBilledPcs: number;
  billedAmount: number;
  paidAmount: number;
}

interface ContractorBillRow {
  id: number;
  billNo: string;
  billDate: string;
  billType: string;
  orderNo: string | null;
  processName: string | null;
  billedPcs: number;
  paidPcs: number;
  netAmount: number;
  paidAmount: number;
  status: string;
}

interface ContractorSummary {
  partyId: number;
  partyCode: string | null;
  partyName: string;
  jobOrderQty: number;
  issuedPcs: number;
  producedGoodPcs: number;
  mistakePcs: number;
  billedPcs: number;
  paidPcs: number;
  unbilledGoodPcs: number;
  overBilledPcs: number;
  totalBilledAmount: number;
  totalPaidAmount: number;
  balancePayable: number;
  breakdown: BreakdownRow[];
  bills: ContractorBillRow[];
}

export default function ContractorPaymentsPage() {
  const [contractors, setContractors] = useState<ContractorSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [sortDir, setSortDir] = useState<"desc" | "asc">("desc");
  const [expandedId, setExpandedId] = useState<number | null>(null);

  useEffect(() => {
    fetch("/api/v1/billing/contractor-payments")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d) setContractors(d.contractors ?? []);
        setLoading(false);
      });
  }, []);

  const filtered = contractors
    .filter((c) => {
      if (!search.trim()) return true;
      const q = search.toLowerCase();
      return (
        c.partyName.toLowerCase().includes(q) ||
        (c.partyCode ?? "").toLowerCase().includes(q) ||
        c.breakdown.some(
          (b) =>
            b.orderNo.toLowerCase().includes(q) ||
            (b.styleNo ?? "").toLowerCase().includes(q) ||
            (b.buyerCode ?? "").toLowerCase().includes(q) ||
            b.processName.toLowerCase().includes(q)
        )
      );
    })
    .sort((a, b) => {
      const cmp = a.producedGoodPcs - b.producedGoodPcs || a.partyName.localeCompare(b.partyName);
      return sortDir === "asc" ? cmp : -cmp;
    });

  const totProduced = filtered.reduce((s, c) => s + c.producedGoodPcs, 0);
  const totBilled = filtered.reduce((s, c) => s + c.billedPcs, 0);
  const totPaid = filtered.reduce((s, c) => s + c.paidPcs, 0);
  const totPayable = filtered.reduce((s, c) => s + c.balancePayable, 0);

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Contractor Piece & Payment Reconciliation"
        actions={
          <div className="flex items-center gap-2">
            <Link
              href="/billing/bills"
              className={buttonVariants({ variant: "outline", size: "sm" })}
            >
              All Bills
            </Link>
            <Link
              href="/billing/bills/new"
              className={buttonVariants({ variant: "default", size: "sm" })}
            >
              New CMT / Job Bill
            </Link>
          </div>
        }
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="rounded-lg border border-border bg-card p-3.5">
          <div className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
            Produced Good Pcs
          </div>
          <div className="mt-1 text-xl font-bold text-foreground tabular-nums">
            {formatNumber(totProduced, 0)}
          </div>
        </div>
        <div className="rounded-lg border border-border bg-card p-3.5">
          <div className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
            Billed Pcs
          </div>
          <div className="mt-1 text-xl font-bold text-foreground tabular-nums">
            {formatNumber(totBilled, 0)}
          </div>
        </div>
        <div className="rounded-lg border border-border bg-card p-3.5">
          <div className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
            Paid Pcs
          </div>
          <div className="mt-1 text-xl font-bold text-success-subtle-foreground tabular-nums">
            {formatNumber(totPaid, 0)}
          </div>
        </div>
        <div className="rounded-lg border border-border bg-card p-3.5">
          <div className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
            Balance Payable (₹)
          </div>
          <div className="mt-1 text-xl font-bold text-warning-subtle-foreground tabular-nums">
            ₹{formatNumber(totPayable, 2)}
          </div>
        </div>
      </div>

      <RecordsToolbar
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search contractor, order, style, process..."
        count={filtered.length}
        sortDir={sortDir}
        sortLabel={sortDir === "desc" ? "Produced High–Low" : "Produced Low–High"}
        onToggleSort={() => setSortDir((d) => (d === "asc" ? "desc" : "asc"))}
      />

      <TableContainer>
        {loading ? (
          <TableSkeleton rows={5} cols={9} />
        ) : filtered.length === 0 ? (
          <Empty
            icon={<Users />}
            title="No contractor piece or payment activity yet"
            action={
              <Link href="/production/pieces" className={buttonVariants({ size: "sm" })}>
                Go to Piece Movements
              </Link>
            }
          />
        ) : (
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead className="w-8"></TableHead>
                <TableHead>Contractor</TableHead>
                <TableHead className="text-right">Issued Pcs</TableHead>
                <TableHead className="text-right">Produced Good</TableHead>
                <TableHead className="text-right">Mistake</TableHead>
                <TableHead className="text-right">Billed Pcs</TableHead>
                <TableHead className="text-right">Paid Pcs</TableHead>
                <TableHead className="text-right">Unbilled Good</TableHead>
                <TableHead className="text-right">Billed / Paid (₹)</TableHead>
                <TableHead className="text-right">Balance (₹)</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((c) => {
                const isOpen = expandedId === c.partyId;
                return (
                  <Fragment key={c.partyId}>
                    <TableRow
                      onClick={() => setExpandedId(isOpen ? null : c.partyId)}
                      className="cursor-pointer"
                    >
                      <TableCell className="text-muted-foreground">
                        {isOpen ? (
                          <ChevronDown className="size-4" />
                        ) : (
                          <ChevronRight className="size-4" />
                        )}
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-foreground">{c.partyName}</span>
                          {c.overBilledPcs > 0 && (
                            <Badge variant="destructive" className="gap-1">
                              <AlertTriangle className="size-3" />
                              +{formatNumber(c.overBilledPcs, 0)} Over-billed
                            </Badge>
                          )}
                        </div>
                        {c.jobOrderQty > 0 && (
                          <div className="text-[11px] text-muted-foreground tabular-nums">
                            Job Order Target: {formatNumber(c.jobOrderQty, 0)} pcs
                          </div>
                        )}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {formatNumber(c.issuedPcs, 0)}
                      </TableCell>
                      <TableCell className="text-right font-semibold tabular-nums">
                        {formatNumber(c.producedGoodPcs, 0)}
                      </TableCell>
                      <TableCell className="text-right text-muted-foreground tabular-nums">
                        {formatNumber(c.mistakePcs, 0)}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {formatNumber(c.billedPcs, 0)}
                      </TableCell>
                      <TableCell className="text-right font-semibold text-success-subtle-foreground tabular-nums">
                        {formatNumber(c.paidPcs, 0)}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {c.unbilledGoodPcs > 0 ? (
                          <span className="font-medium text-link">
                            {formatNumber(c.unbilledGoodPcs, 0)}
                          </span>
                        ) : (
                          "0"
                        )}
                      </TableCell>
                      <TableCell className="text-right text-xs tabular-nums">
                        <div>₹{formatNumber(c.totalBilledAmount, 0)}</div>
                        <div className="text-muted-foreground">
                          Paid ₹{formatNumber(c.totalPaidAmount, 0)}
                        </div>
                      </TableCell>
                      <TableCell className="text-right font-semibold tabular-nums">
                        ₹{formatNumber(c.balancePayable, 2)}
                      </TableCell>
                    </TableRow>
                    {isOpen && (
                      <TableRow className="bg-muted/20 hover:bg-muted/20">
                        <TableCell colSpan={10} className="p-4">
                          <div className="flex flex-col gap-4">
                            <div>
                              <div className="text-xs font-semibold text-foreground mb-2">
                                Order &amp; Process Breakdown
                              </div>
                              <div className="overflow-x-auto rounded border border-border bg-card">
                                <table className="w-full text-xs">
                                  <thead>
                                    <tr className="border-b border-border bg-muted/25 text-left text-[11px] text-muted-foreground">
                                      <th className="py-1.5 px-3">Order / Style</th>
                                      <th className="py-1.5 px-3">Process</th>
                                      <th className="py-1.5 px-3 text-right">Issued</th>
                                      <th className="py-1.5 px-3 text-right">Produced</th>
                                      <th className="py-1.5 px-3 text-right">Billed Pcs</th>
                                      <th className="py-1.5 px-3 text-right">Paid Pcs</th>
                                      <th className="py-1.5 px-3 text-right">Unbilled</th>
                                    </tr>
                                  </thead>
                                  <tbody className="divide-y divide-border/60">
                                    {c.breakdown.map((b) => (
                                      <tr key={b.key}>
                                        <td className="py-1.5 px-3 font-medium">
                                          {b.orderId ? (
                                            <Link
                                              href={`/merchandising/orders/${b.orderId}`}
                                              className="text-link hover:underline"
                                            >
                                              {formatOrderDisplay(b, b.orderNo)}
                                            </Link>
                                          ) : (
                                            "General"
                                          )}
                                        </td>
                                        <td className="py-1.5 px-3 text-muted-foreground">
                                          {b.processName}
                                        </td>
                                        <td className="py-1.5 px-3 text-right tabular-nums">
                                          {formatNumber(b.issuedPcs, 0)}
                                        </td>
                                        <td className="py-1.5 px-3 text-right font-semibold tabular-nums">
                                          {formatNumber(b.producedGoodPcs, 0)}
                                        </td>
                                        <td className="py-1.5 px-3 text-right tabular-nums">
                                          {formatNumber(b.billedPcs, 0)}
                                        </td>
                                        <td className="py-1.5 px-3 text-right font-semibold text-success-subtle-foreground tabular-nums">
                                          {formatNumber(b.paidPcs, 0)}
                                        </td>
                                        <td className="py-1.5 px-3 text-right tabular-nums">
                                          {formatNumber(b.unbilledGoodPcs, 0)}
                                        </td>
                                      </tr>
                                    ))}
                                  </tbody>
                                </table>
                              </div>
                            </div>

                            {c.bills.length > 0 && (
                              <div>
                                <div className="text-xs font-semibold text-foreground mb-2">
                                  Contractor Bills ({c.bills.length})
                                </div>
                                <div className="overflow-x-auto rounded border border-border bg-card">
                                  <table className="w-full text-xs">
                                    <thead>
                                      <tr className="border-b border-border bg-muted/25 text-left text-[11px] text-muted-foreground">
                                        <th className="py-1.5 px-3">Bill No</th>
                                        <th className="py-1.5 px-3">Date</th>
                                        <th className="py-1.5 px-3">Type</th>
                                        <th className="py-1.5 px-3 text-right">Billed Pcs</th>
                                        <th className="py-1.5 px-3 text-right">Paid Pcs</th>
                                        <th className="py-1.5 px-3 text-right">Net ₹</th>
                                        <th className="py-1.5 px-3 text-right">Paid ₹</th>
                                        <th className="py-1.5 px-3">Status</th>
                                      </tr>
                                    </thead>
                                    <tbody className="divide-y divide-border/60">
                                      {c.bills.map((b) => (
                                        <tr key={b.id}>
                                          <td className="py-1.5 px-3 font-mono font-semibold">
                                            <Link
                                              href={`/billing/bills/${b.id}/print`}
                                              className="text-link hover:underline"
                                            >
                                              {b.billNo}
                                            </Link>
                                          </td>
                                          <td className="py-1.5 px-3 text-muted-foreground tabular-nums">
                                            {formatDate(b.billDate)}
                                          </td>
                                          <td className="py-1.5 px-3">{formatErpLabel(b.billType)}</td>
                                          <td className="py-1.5 px-3 text-right tabular-nums">
                                            {formatNumber(b.billedPcs, 0)}
                                          </td>
                                          <td className="py-1.5 px-3 text-right font-semibold tabular-nums">
                                            {formatNumber(b.paidPcs, 0)}
                                          </td>
                                          <td className="py-1.5 px-3 text-right tabular-nums">
                                            ₹{formatNumber(b.netAmount, 2)}
                                          </td>
                                          <td className="py-1.5 px-3 text-right tabular-nums">
                                            ₹{formatNumber(b.paidAmount, 2)}
                                          </td>
                                          <td className="py-1.5 px-3">
                                            <StatusBadge status={b.status} />
                                          </td>
                                        </tr>
                                      ))}
                                    </tbody>
                                  </table>
                                </div>
                              </div>
                            )}
                          </div>
                        </TableCell>
                      </TableRow>
                    )}
                  </Fragment>
                );
              })}
            </TableBody>
          </Table>
        )}
      </TableContainer>
    </div>
  );
}
