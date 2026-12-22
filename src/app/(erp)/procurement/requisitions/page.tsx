"use client";

import { useEffect, useState } from "react";
import { ClipboardList } from "lucide-react";
import { formatDate, formatErpLabel, formatNumber } from "@/lib/utils";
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

interface ReqRow {
  id: number;
  reqNo: string;
  reqDate: string;
  reqDomain: string;
  orderNo: string | null;
  styleNo: string | null;
  buyerCode: string | null;
  buyerName: string | null;
  isSpecialReq: boolean;
  status: string;
  items: { reqQty: string }[];
}

export default function RequisitionsPage() {
  const [reqs, setReqs] = useState<ReqRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [sortDir, setSortDir] = useState<"desc" | "asc">("desc");

  useEffect(() => {
    fetch("/api/v1/procurement/requisitions")
      .then((r) => (r.ok ? r.json() : null))
      .then((rData) => {
        if (rData) setReqs(rData.requisitions ?? []);
        setLoading(false);
      });
  }, []);

  const filtered = reqs
    .filter((r) => {
      if (!search.trim()) return true;
      const s = search.toLowerCase();
      return (
        r.reqNo.toLowerCase().includes(s) ||
        r.reqDomain.toLowerCase().includes(s) ||
        orderSearchText(r).includes(s)
      );
    })
    .sort((a, b) => {
      const cmp = a.reqDate.localeCompare(b.reqDate) || a.id - b.id;
      return sortDir === "asc" ? cmp : -cmp;
    });

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Material Requisitions"
        actions={<NewEntryLink href="/procurement/requisitions/new" label="New Requisition" />}
      />

      <RecordsToolbar
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search req no, domain, order..."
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
            title="No requisitions created yet"
            description="Create a material requisition to request yarn, fabric, or accessories."
            action={<NewEntryLink href="/procurement/requisitions/new" label="New Requisition" />}
          />
        ) : (
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead>Req No</TableHead>
                <TableHead>Date</TableHead>
                <TableHead>Domain</TableHead>
                <TableHead>Order</TableHead>
                <TableHead className="text-right">Total Qty</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((r) => {
                const total = r.items.reduce((s, i) => s + Number(i.reqQty || 0), 0);
                return (
                  <TableRow key={r.id}>
                    <TableCell className="font-mono text-xs font-semibold">{r.reqNo}</TableCell>
                    <TableCell className="text-xs text-muted-foreground tabular-nums whitespace-nowrap">
                      {formatDate(r.reqDate)}
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {formatErpLabel(r.reqDomain)}
                    </TableCell>
                    <TableCell className="text-xs">{formatOrderDisplay(r, "General")}</TableCell>
                    <TableCell className="text-right font-semibold tabular-nums">
                      {formatNumber(total, 2)}
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={r.status} />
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
