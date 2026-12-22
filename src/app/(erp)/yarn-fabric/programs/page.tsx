"use client";

import { useEffect, useState } from "react";
import { Layers } from "lucide-react";
import { formatDate, formatNumber } from "@/lib/utils";
import { formatOrderDisplay, orderSearchText } from "@/lib/orderOptions";
import { PageHeader } from "@/components/ui/page-header";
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

interface ProgramRow {
  id: number;
  programNo: string;
  programDate: string;
  orderNo: string | null;
  styleNo: string | null;
  buyerCode: string | null;
  buyerName: string | null;
  processName: string | null;
  partyName: string | null;
  isSpecialReq: boolean;
  status: string;
  items: { progKgs: string; progPcs: number }[];
}

export default function ProgramsPage() {
  const [programs, setPrograms] = useState<ProgramRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [sortDir, setSortDir] = useState<"desc" | "asc">("desc");

  useEffect(() => {
    fetch("/api/v1/yarn-fabric/programs")
      .then((r) => (r.ok ? r.json() : null))
      .then((pData) => {
        if (pData) setPrograms(pData.programs ?? []);
        setLoading(false);
      });
  }, []);

  const filtered = programs
    .filter((p) => {
      if (!search.trim()) return true;
      const s = search.toLowerCase();
      return (
        p.programNo.toLowerCase().includes(s) ||
        (p.processName ?? "").toLowerCase().includes(s) ||
        orderSearchText(p).includes(s) ||
        (p.partyName ?? "").toLowerCase().includes(s)
      );
    })
    .sort((a, b) => {
      const cmp = a.programDate.localeCompare(b.programDate) || a.id - b.id;
      return sortDir === "asc" ? cmp : -cmp;
    });

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Knitting & Dyeing Programs"
        actions={<NewEntryLink href="/yarn-fabric/programs/new" label="New Program" />}
      />

      <RecordsToolbar
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search program no, process, order, party..."
        count={filtered.length}
        sortDir={sortDir}
        onToggleSort={() => setSortDir((d) => (d === "asc" ? "desc" : "asc"))}
      />

      <TableContainer>
        {loading ? (
          <TableSkeleton rows={5} cols={6} />
        ) : filtered.length === 0 ? (
          <Empty
            icon={<Layers />}
            title="No programs created yet"
            description="Create a knitting or dyeing program to schedule yarn and fabric processing."
            action={<NewEntryLink href="/yarn-fabric/programs/new" label="New Program" />}
          />
        ) : (
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead>Program No</TableHead>
                <TableHead>Date</TableHead>
                <TableHead>Process</TableHead>
                <TableHead>Order / Party</TableHead>
                <TableHead className="text-right">Total Kgs</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((p) => {
                const totalKg = p.items.reduce((s, i) => s + Number(i.progKgs || 0), 0);
                return (
                  <TableRow key={p.id}>
                    <TableCell className="font-mono text-xs font-semibold">{p.programNo}</TableCell>
                    <TableCell className="text-xs text-muted-foreground tabular-nums whitespace-nowrap">
                      {formatDate(p.programDate)}
                    </TableCell>
                    <TableCell>{p.processName ?? "—"}</TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {formatOrderDisplay(p, "General")} · {p.partyName ?? "Unassigned"}
                    </TableCell>
                    <TableCell className="text-right font-semibold tabular-nums">
                      {formatNumber(totalKg, 3)}
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={p.status} />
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
