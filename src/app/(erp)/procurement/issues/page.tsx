"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Printer, Warehouse } from "lucide-react";
import { formatDate, formatErpLabel, formatNumber } from "@/lib/utils";
import { formatOrderDisplay, orderSearchText } from "@/lib/orderOptions";
import { PageHeader } from "@/components/ui/page-header";
import { buttonVariants } from "@/components/ui/button";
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

interface IssueRow {
  id: number;
  issueNo: string;
  issueDate: string;
  issueType: string;
  stockDomain: string;
  partyName: string | null;
  orderNo: string | null;
  styleNo: string | null;
  buyerCode: string | null;
  buyerName: string | null;
  items: { qty: string }[];
}

export default function StoreIssuesPage() {
  const [issues, setIssues] = useState<IssueRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [sortDir, setSortDir] = useState<"desc" | "asc">("desc");

  useEffect(() => {
    fetch("/api/v1/procurement/issues")
      .then((r) => (r.ok ? r.json() : null))
      .then((iData) => {
        if (iData) setIssues(iData.issues ?? []);
        setLoading(false);
      });
  }, []);

  const filtered = issues
    .filter((r) => {
      if (!search.trim()) return true;
      const s = search.toLowerCase();
      return (
        r.issueNo.toLowerCase().includes(s) ||
        (r.partyName ?? "").toLowerCase().includes(s) ||
        orderSearchText(r).includes(s) ||
        r.issueType.toLowerCase().includes(s)
      );
    })
    .sort((a, b) => {
      const cmp = a.issueDate.localeCompare(b.issueDate) || a.id - b.id;
      return sortDir === "asc" ? cmp : -cmp;
    });

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Store Issues, Returns & Opening Stock"
        actions={<NewEntryLink href="/procurement/issues/new" label="New Store Issue" />}
      />

      <RecordsToolbar
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search doc no, party, order, type..."
        count={filtered.length}
        sortDir={sortDir}
        onToggleSort={() => setSortDir((d) => (d === "asc" ? "desc" : "asc"))}
      />

      <TableContainer>
        {loading ? (
          <TableSkeleton rows={5} cols={6} />
        ) : filtered.length === 0 ? (
          <Empty
            icon={<Warehouse />}
            title="No store issues or returns posted"
            description="Record an issue, return, or opening stock balance to update the store ledger."
            action={<NewEntryLink href="/procurement/issues/new" label="New Store Issue" />}
          />
        ) : (
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead>Doc No</TableHead>
                <TableHead>Date</TableHead>
                <TableHead>Type / Domain</TableHead>
                <TableHead>Party / Order</TableHead>
                <TableHead className="text-right">Qty</TableHead>
                <TableHead className="text-right">Print</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((r) => {
                const total = r.items.reduce((s, i) => s + Number(i.qty || 0), 0);
                return (
                  <TableRow key={r.id}>
                    <TableCell className="font-mono text-xs font-semibold">{r.issueNo}</TableCell>
                    <TableCell className="text-xs text-muted-foreground tabular-nums whitespace-nowrap">
                      {formatDate(r.issueDate)}
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {formatErpLabel(r.issueType)} · {formatErpLabel(r.stockDomain)}
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {r.partyName ?? "Internal"}
                      {r.orderNo || r.styleNo ? ` · ${formatOrderDisplay(r)}` : ""}
                    </TableCell>
                    <TableCell className="text-right font-semibold tabular-nums">
                      {formatNumber(total, 3)}
                    </TableCell>
                    <TableCell className="text-right">
                      <Link
                        href={`/procurement/issues/${r.id}/print`}
                        className={buttonVariants({ variant: "outline", size: "xs" })}
                      >
                        <Printer data-icon="inline-start" /> A4 DC
                      </Link>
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
