"use client";

import { useEffect, useState } from "react";
import { Check, FileSpreadsheet } from "lucide-react";
import { formatDate, formatNumber } from "@/lib/utils";
import { formatOrderDisplay, orderSearchText } from "@/lib/orderOptions";
import { useToast } from "@/components/ui/ToastProvider";
import { PageHeader } from "@/components/ui/page-header";
import { Button } from "@/components/ui/button";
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

interface QuoteRow {
  id: number;
  quoteNo: string;
  quoteDate: string;
  partyName: string | null;
  processName: string | null;
  orderNo: string | null;
  styleNo: string | null;
  buyerCode: string | null;
  buyerName: string | null;
  quoteDomain: string;
  status: string;
  items: { fabricId: number | null; yarnCountId: number | null; rate: string; provRate: string }[];
}

export default function RateQuotationsPage() {
  const [quotes, setQuotes] = useState<QuoteRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [sortDir, setSortDir] = useState<"desc" | "asc">("desc");
  const toast = useToast();

  async function reload() {
    const res = await fetch("/api/v1/yarn-fabric/quotations");
    if (res.ok) setQuotes((await res.json()).quotations);
  }

  useEffect(() => {
    fetch("/api/v1/yarn-fabric/quotations")
      .then((r) => (r.ok ? r.json() : null))
      .then((qData) => {
        if (qData) setQuotes(qData.quotations ?? []);
        setLoading(false);
      });
  }, []);

  async function approveQuote(id: number) {
    const res = await fetch("/api/v1/yarn-fabric/quotations", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, status: "APPROVED" }),
    });
    if (res.ok) {
      toast.success("Quotation approved");
      await reload();
    } else {
      toast.error("Failed to approve quotation");
    }
  }

  const filtered = quotes
    .filter((q) => {
      if (!search.trim()) return true;
      const s = search.toLowerCase();
      return (
        q.quoteNo.toLowerCase().includes(s) ||
        (q.partyName ?? "").toLowerCase().includes(s) ||
        (q.processName ?? "").toLowerCase().includes(s) ||
        orderSearchText(q).includes(s)
      );
    })
    .sort((a, b) => {
      const cmp = a.quoteDate.localeCompare(b.quoteDate) || a.id - b.id;
      return sortDir === "asc" ? cmp : -cmp;
    });

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Rate Quotations"
        actions={<NewEntryLink href="/yarn-fabric/quotations/new" label="New Quotation" />}
      />

      <RecordsToolbar
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search quote no, party, process, order..."
        count={filtered.length}
        sortDir={sortDir}
        onToggleSort={() => setSortDir((d) => (d === "asc" ? "desc" : "asc"))}
      />

      <TableContainer>
        {loading ? (
          <TableSkeleton rows={5} cols={7} />
        ) : filtered.length === 0 ? (
          <Empty
            icon={<FileSpreadsheet />}
            title="No rate quotations found"
            description="Create a new quotation to capture supplier or job-work rates."
            action={<NewEntryLink href="/yarn-fabric/quotations/new" label="New Quotation" />}
          />
        ) : (
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead>Quote No</TableHead>
                <TableHead>Date</TableHead>
                <TableHead>Party</TableHead>
                <TableHead>Process / Order</TableHead>
                <TableHead className="text-right">First Rate</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((q) => (
                <TableRow key={q.id}>
                  <TableCell className="font-mono text-xs font-semibold">{q.quoteNo}</TableCell>
                  <TableCell className="text-xs text-muted-foreground tabular-nums whitespace-nowrap">
                    {formatDate(q.quoteDate)}
                  </TableCell>
                  <TableCell className="font-medium">{q.partyName ?? "—"}</TableCell>
                  <TableCell className="text-xs text-muted-foreground">
                    {q.processName ?? "—"}
                    {q.orderNo || q.styleNo ? ` · ${formatOrderDisplay(q)}` : ""}
                  </TableCell>
                  <TableCell className="text-right font-medium tabular-nums">
                    ₹{formatNumber(q.items[0]?.rate ?? 0)}
                  </TableCell>
                  <TableCell>
                    <StatusBadge status={q.status} />
                  </TableCell>
                  <TableCell className="text-right">
                    {q.status !== "APPROVED" && (
                      <Button variant="success" size="xs" onClick={() => approveQuote(q.id)}>
                        <Check data-icon="inline-start" /> Approve
                      </Button>
                    )}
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
