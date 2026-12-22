"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ClipboardList, Printer } from "lucide-react";
import { formatDate, formatNumber } from "@/lib/utils";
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

interface DebitNoteRow {
  id: number;
  debitNo: string;
  debitDate: string;
  partyName: string | null;
  orderNo: string | null;
  styleNo: string | null;
  buyerCode: string | null;
  buyerName: string | null;
  billNo: string | null;
  reasonName: string | null;
  totalAmount: string;
  remarks: string | null;
}

export default function DebitNotesPage() {
  const [debitNotes, setDebitNotes] = useState<DebitNoteRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [sortDir, setSortDir] = useState<"desc" | "asc">("desc");

  useEffect(() => {
    fetch("/api/v1/billing/debit-notes")
      .then((r) => (r.ok ? r.json() : null))
      .then((dData) => {
        if (dData) setDebitNotes(dData.debitNotes ?? []);
        setLoading(false);
      });
  }, []);

  const filtered = debitNotes
    .filter((d) => {
      if (!search.trim()) return true;
      const s = search.toLowerCase();
      return (
        d.debitNo.toLowerCase().includes(s) ||
        (d.partyName ?? "").toLowerCase().includes(s) ||
        (d.reasonName ?? "").toLowerCase().includes(s) ||
        orderSearchText(d).includes(s) ||
        (d.billNo ?? "").toLowerCase().includes(s)
      );
    })
    .sort((a, b) => {
      const cmp = a.debitDate.localeCompare(b.debitDate) || a.id - b.id;
      return sortDir === "asc" ? cmp : -cmp;
    });

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Debit Notes"
        actions={<NewEntryLink href="/billing/debit-notes/new" label="New Debit Note" />}
      />

      <RecordsToolbar
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search debit note no, party, reason, order..."
        count={filtered.length}
        sortDir={sortDir}
        onToggleSort={() => setSortDir((d) => (d === "asc" ? "desc" : "asc"))}
      />

      <TableContainer>
        {loading ? (
          <TableSkeleton rows={5} cols={7} />
        ) : filtered.length === 0 ? (
          <Empty
            icon={<ClipboardList />}
            title="No debit notes raised yet"
            description="Issue a debit note for shortages, damage, shade variation, or rate differences."
            action={<NewEntryLink href="/billing/debit-notes/new" label="New Debit Note" />}
          />
        ) : (
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead>Debit Note No</TableHead>
                <TableHead>Date</TableHead>
                <TableHead>Party</TableHead>
                <TableHead>Reason</TableHead>
                <TableHead>Order / Bill</TableHead>
                <TableHead className="text-right">Amount (₹)</TableHead>
                <TableHead className="text-right">Print</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((d) => (
                <TableRow key={d.id}>
                  <TableCell className="font-mono text-xs font-semibold">
                    {d.debitNo}
                  </TableCell>
                  <TableCell className="text-xs text-muted-foreground tabular-nums whitespace-nowrap">
                    {formatDate(d.debitDate)}
                  </TableCell>
                  <TableCell className="font-medium">{d.partyName}</TableCell>
                  <TableCell>{d.reasonName ?? "—"}</TableCell>
                  <TableCell className="text-xs text-muted-foreground">
                    {[
                      d.orderNo || d.styleNo ? formatOrderDisplay(d) : null,
                      d.billNo,
                    ]
                      .filter(Boolean)
                      .join(" / ") || "—"}
                  </TableCell>
                  <TableCell className="text-right font-semibold tabular-nums">
                    {formatNumber(d.totalAmount, 2)}
                  </TableCell>
                  <TableCell className="text-right whitespace-nowrap">
                    <Link
                      href={`/billing/debit-notes/${d.id}/print`}
                      className={buttonVariants({ variant: "outline", size: "xs" })}
                    >
                      <Printer data-icon="inline-start" /> A4 DN
                    </Link>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </TableContainer>
    </div>
  );
}
