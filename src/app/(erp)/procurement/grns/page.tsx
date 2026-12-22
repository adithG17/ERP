"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { PackageCheck, Printer } from "lucide-react";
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

interface GrnRow {
  id: number;
  grnNo: string;
  grnDate: string;
  grnType: string;
  stockDomain: string;
  partyName: string | null;
  poNo: string | null;
  orderNo: string | null;
  styleNo: string | null;
  buyerCode: string | null;
  buyerName: string | null;
  partyDcNo: string | null;
  items: { physicalQty: string }[];
}

export default function GrnsPage() {
  const [grns, setGrns] = useState<GrnRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [sortDir, setSortDir] = useState<"desc" | "asc">("desc");

  useEffect(() => {
    fetch("/api/v1/procurement/grns")
      .then((r) => (r.ok ? r.json() : null))
      .then((gData) => {
        if (gData) setGrns(gData.grns ?? []);
        setLoading(false);
      });
  }, []);

  const filtered = grns
    .filter((g) => {
      if (!search.trim()) return true;
      const s = search.toLowerCase();
      return (
        g.grnNo.toLowerCase().includes(s) ||
        (g.partyName ?? "").toLowerCase().includes(s) ||
        (g.poNo ?? "").toLowerCase().includes(s) ||
        (g.partyDcNo ?? "").toLowerCase().includes(s) ||
        orderSearchText(g).includes(s)
      );
    })
    .sort((a, b) => {
      const cmp = a.grnDate.localeCompare(b.grnDate) || a.id - b.id;
      return sortDir === "asc" ? cmp : -cmp;
    });

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Goods Receipt Notes (GRN)"
        actions={<NewEntryLink href="/procurement/grns/new" label="New GRN" />}
      />

      <RecordsToolbar
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search GRN no, party, PO, party DC..."
        count={filtered.length}
        sortDir={sortDir}
        onToggleSort={() => setSortDir((d) => (d === "asc" ? "desc" : "asc"))}
      />

      <TableContainer>
        {loading ? (
          <TableSkeleton rows={5} cols={7} />
        ) : filtered.length === 0 ? (
          <Empty
            icon={<PackageCheck />}
            title="No GRNs posted yet"
            description="Record an inbound GRN to credit received stock to the ledger."
            action={<NewEntryLink href="/procurement/grns/new" label="New GRN" />}
          />
        ) : (
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead>GRN No</TableHead>
                <TableHead>Date</TableHead>
                <TableHead>Type / Domain</TableHead>
                <TableHead>Party</TableHead>
                <TableHead>Party DC / PO</TableHead>
                <TableHead className="text-right">Physical Qty</TableHead>
                <TableHead className="text-right">Print</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((g) => {
                const total = g.items.reduce((s, i) => s + Number(i.physicalQty || 0), 0);
                return (
                  <TableRow key={g.id}>
                    <TableCell className="font-mono text-xs font-semibold">{g.grnNo}</TableCell>
                    <TableCell className="text-xs text-muted-foreground tabular-nums whitespace-nowrap">
                      {formatDate(g.grnDate)}
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {formatErpLabel(g.grnType)} · {formatErpLabel(g.stockDomain)}
                    </TableCell>
                    <TableCell className="font-medium">{g.partyName ?? "—"}</TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {g.partyDcNo ?? "—"}
                      {g.poNo ? ` · ${g.poNo}` : ""}
                      {g.orderNo || g.styleNo ? ` · ${formatOrderDisplay(g)}` : ""}
                    </TableCell>
                    <TableCell className="text-right font-semibold tabular-nums text-success-subtle-foreground">
                      +{formatNumber(total, 3)}
                    </TableCell>
                    <TableCell className="text-right">
                      <Link
                        href={`/procurement/grns/${g.id}/print`}
                        className={buttonVariants({ variant: "outline", size: "xs" })}
                      >
                        <Printer data-icon="inline-start" /> A4 GRN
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
