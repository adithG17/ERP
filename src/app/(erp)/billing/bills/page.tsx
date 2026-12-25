"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { CheckCircle2, Printer, Receipt } from "lucide-react";
import { formatDate, formatErpLabel, formatNumber } from "@/lib/utils";
import { formatOrderDisplay, orderSearchText } from "@/lib/orderOptions";
import { useToast } from "@/components/ui/ToastProvider";
import { PageHeader } from "@/components/ui/page-header";
import { Button, buttonVariants } from "@/components/ui/button";
import { StatusBadge } from "@/components/ui/badge";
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
import { NewEntryLink } from "@/components/erp/NewEntryLink";

interface BillRow {
  id: number;
  billNo: string;
  billDate: string;
  dueDate: string | null;
  billType: string;
  partyName: string | null;
  orderNo: string | null;
  styleNo: string | null;
  buyerCode: string | null;
  buyerName: string | null;
  processName: string | null;
  partyBillNo: string | null;
  grossAmount: string;
  cgstAmount: string;
  sgstAmount: string;
  igstAmount: string;
  tdsAmount: string;
  netAmount: string;
  paidAmount: string;
  status: string;
  version: number;
}

export default function BillsPage() {
  const [bills, setBills] = useState<BillRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [sortDir, setSortDir] = useState<"desc" | "asc">("desc");
  const toast = useToast();

  async function reload() {
    const res = await fetch("/api/v1/billing/bills");
    if (res.ok) setBills((await res.json()).bills);
  }

  useEffect(() => {
    fetch("/api/v1/billing/bills")
      .then((r) => (r.ok ? r.json() : null))
      .then((bRes) => {
        if (bRes) setBills(bRes.bills ?? []);
        setLoading(false);
      });
  }, []);

  async function handlePass(bill: BillRow) {
    const res = await fetch("/api/v1/billing/bills", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: bill.id, version: bill.version, action: "PASS" }),
    });
    const data = await res.json();
    if (!res.ok) {
      toast.error(data.error ?? "Failed to pass bill");
      return;
    }
    toast.success(`Bill ${bill.billNo} passed & posted to Party Ledger`);
    await reload();
  }

  const filtered = bills
    .filter((b) => {
      if (!search.trim()) return true;
      const s = search.toLowerCase();
      return (
        b.billNo.toLowerCase().includes(s) ||
        (b.partyName ?? "").toLowerCase().includes(s) ||
        (b.partyBillNo ?? "").toLowerCase().includes(s) ||
        orderSearchText(b).includes(s) ||
        b.billType.toLowerCase().includes(s)
      );
    })
    .sort((a, b) => {
      const cmp = a.billDate.localeCompare(b.billDate) || a.id - b.id;
      return sortDir === "asc" ? cmp : -cmp;
    });

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Purchase, Job-Work & Sales Billing"
        actions={
          <div className="flex items-center gap-2">
            <Link
              href="/billing/contractor-payments"
              className={buttonVariants({ variant: "outline", size: "sm" })}
            >
              Contractor Payments
            </Link>
            <NewEntryLink href="/billing/bills/new" label="New Bill / Invoice" />
          </div>
        }
      />

      <RecordsToolbar
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search bill no, party, party bill no, type..."
        count={filtered.length}
        sortDir={sortDir}
        onToggleSort={() => setSortDir((d) => (d === "asc" ? "desc" : "asc"))}
      />

      <TableContainer>
        {loading ? (
          <TableSkeleton rows={5} cols={10} />
        ) : filtered.length === 0 ? (
          <Empty
            icon={<Receipt />}
            title="No bills or invoices found"
            action={<NewEntryLink href="/billing/bills/new" label="New Bill / Invoice" />}
          />
        ) : (
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead>Bill / Inv No</TableHead>
                <TableHead>Date</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Party</TableHead>
                <TableHead>Party Bill</TableHead>
                <TableHead className="text-right">Gross (₹)</TableHead>
                <TableHead className="text-right">GST (₹)</TableHead>
                <TableHead className="text-right">TDS (₹)</TableHead>
                <TableHead className="text-right">Net (₹)</TableHead>
                <TableHead className="text-right">Paid (₹)</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((b) => {
                const totalGst =
                  Number(b.cgstAmount) + Number(b.sgstAmount) + Number(b.igstAmount);
                return (
                  <TableRow key={b.id}>
                    <TableCell className="font-mono text-xs font-semibold whitespace-nowrap">
                      {b.billNo}
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground tabular-nums whitespace-nowrap">
                      {formatDate(b.billDate)}
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground whitespace-nowrap">
                      {formatErpLabel(b.billType)}
                    </TableCell>
                    <TableCell className="font-medium">{b.partyName}</TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {b.partyBillNo ?? "—"}
                      {b.orderNo || b.styleNo ? ` · ${formatOrderDisplay(b)}` : ""}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatNumber(b.grossAmount, 2)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatNumber(totalGst, 2)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatNumber(b.tdsAmount, 2)}
                    </TableCell>
                    <TableCell className="text-right font-semibold tabular-nums">
                      {formatNumber(b.netAmount, 2)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatNumber(b.paidAmount, 2)}
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={b.status} />
                    </TableCell>
                    <TableCell className="text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        {b.status === "DRAFT" && (
                          <Button variant="success" size="xs" onClick={() => handlePass(b)}>
                            <CheckCircle2 data-icon="inline-start" /> Pass
                          </Button>
                        )}
                        <Link
                          href={`/billing/bills/${b.id}/print`}
                          className={buttonVariants({ variant: "outline", size: "xs" })}
                        >
                          <Printer data-icon="inline-start" /> A4 Slip
                        </Link>
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        )}
      </TableContainer>
    </div>
  );
}
