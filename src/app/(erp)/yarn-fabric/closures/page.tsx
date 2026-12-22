"use client";

import { useEffect, useState } from "react";
import { ClipboardList } from "lucide-react";
import { formatDate, formatNumber } from "@/lib/utils";
import { orderSearchText } from "@/lib/orderOptions";
import { PageHeader } from "@/components/ui/page-header";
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

interface ClosureRow {
  id: number;
  closureNo: string;
  closureDate: string;
  partyName: string | null;
  processName: string | null;
  orderNo: string | null;
  styleNo: string | null;
  buyerCode: string | null;
  buyerName: string | null;
  sentKgs: string;
  receivedKgs: string;
  returnedKgs: string;
  processLossKgs: string;
  lossPct: string;
}

export default function JobWorkClosuresPage() {
  const [closures, setClosures] = useState<ClosureRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [sortDir, setSortDir] = useState<"desc" | "asc">("desc");

  useEffect(() => {
    fetch("/api/v1/yarn-fabric/closures")
      .then((r) => (r.ok ? r.json() : null))
      .then((cData) => {
        if (cData) setClosures(cData.closures ?? []);
        setLoading(false);
      });
  }, []);

  const filtered = closures
    .filter((c) => {
      if (!search.trim()) return true;
      const s = search.toLowerCase();
      return (
        c.closureNo.toLowerCase().includes(s) ||
        (c.partyName ?? "").toLowerCase().includes(s) ||
        (c.processName ?? "").toLowerCase().includes(s) ||
        orderSearchText(c).includes(s)
      );
    })
    .sort((a, b) => {
      const cmp = a.closureDate.localeCompare(b.closureDate) || a.id - b.id;
      return sortDir === "asc" ? cmp : -cmp;
    });

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Job-Work Closures & Process Loss"
        actions={<NewEntryLink href="/yarn-fabric/closures/new" label="New Job Closure" />}
      />

      <RecordsToolbar
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search closure no, party, process..."
        count={filtered.length}
        sortDir={sortDir}
        onToggleSort={() => setSortDir((d) => (d === "asc" ? "desc" : "asc"))}
      />

      <TableContainer>
        {loading ? (
          <TableSkeleton rows={5} cols={6} />
        ) : filtered.length === 0 ? (
          <Empty
            icon={<ClipboardList />}
            title="No closures recorded yet"
            description="Record a job closure to reconcile issued vs received weights and process loss."
            action={<NewEntryLink href="/yarn-fabric/closures/new" label="New Job Closure" />}
          />
        ) : (
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead>Closure No</TableHead>
                <TableHead>Date</TableHead>
                <TableHead>Party / Process</TableHead>
                <TableHead className="text-right">Sent Kgs</TableHead>
                <TableHead className="text-right">Recd Kgs</TableHead>
                <TableHead className="text-right">Loss Kgs (%)</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((c) => (
                <TableRow key={c.id}>
                  <TableCell className="font-mono text-xs font-semibold">{c.closureNo}</TableCell>
                  <TableCell className="text-xs text-muted-foreground tabular-nums whitespace-nowrap">
                    {formatDate(c.closureDate)}
                  </TableCell>
                  <TableCell className="text-xs">
                    {c.partyName} · {c.processName}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {formatNumber(c.sentKgs, 3)}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {formatNumber(c.receivedKgs, 3)}
                  </TableCell>
                  <TableCell className="text-right font-semibold tabular-nums text-warning-subtle-foreground">
                    {formatNumber(c.processLossKgs, 3)} ({formatNumber(c.lossPct, 2)}%)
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
