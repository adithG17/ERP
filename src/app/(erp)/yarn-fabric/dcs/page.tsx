"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Printer, Truck } from "lucide-react";
import { formatDate, formatErpLabel, formatNumber } from "@/lib/utils";
import { formatOrderDisplay, orderSearchText } from "@/lib/orderOptions";
import { PageHeader } from "@/components/ui/page-header";
import { buttonVariants } from "@/components/ui/button";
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

interface DcRow {
  id: number;
  dcNo: string;
  dcDate: string;
  processName: string | null;
  partyName: string | null;
  orderNo: string | null;
  styleNo: string | null;
  buyerCode: string | null;
  buyerName: string | null;
  stockDomain: string;
  vehicleNo: string | null;
  status: string;
  items: { netWeightKgs: string; bagsOrRolls: number }[];
}

export default function JobWorkDcsPage() {
  const [dcs, setDcs] = useState<DcRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [sortDir, setSortDir] = useState<"desc" | "asc">("desc");

  useEffect(() => {
    fetch("/api/v1/yarn-fabric/dcs")
      .then((r) => (r.ok ? r.json() : null))
      .then((dcData) => {
        if (dcData) setDcs(dcData.dcs ?? []);
        setLoading(false);
      });
  }, []);

  const filtered = dcs
    .filter((d) => {
      if (!search.trim()) return true;
      const s = search.toLowerCase();
      return (
        d.dcNo.toLowerCase().includes(s) ||
        (d.partyName ?? "").toLowerCase().includes(s) ||
        (d.processName ?? "").toLowerCase().includes(s) ||
        orderSearchText(d).includes(s)
      );
    })
    .sort((a, b) => {
      const cmp = a.dcDate.localeCompare(b.dcDate) || a.id - b.id;
      return sortDir === "asc" ? cmp : -cmp;
    });

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Job-Work Delivery Challans"
        actions={<NewEntryLink href="/yarn-fabric/dcs/new" label="New Job-Work DC" />}
      />

      <RecordsToolbar
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search DC no, job worker, process, order..."
        count={filtered.length}
        sortDir={sortDir}
        onToggleSort={() => setSortDir((d) => (d === "asc" ? "desc" : "asc"))}
      />

      <TableContainer>
        {loading ? (
          <TableSkeleton rows={5} cols={7} />
        ) : filtered.length === 0 ? (
          <Empty
            icon={<Truck />}
            title="No job-work DCs issued yet"
            description="Issue a yarn or fabric job-work DC to print A4 / Form JJ challans."
            action={<NewEntryLink href="/yarn-fabric/dcs/new" label="New Job-Work DC" />}
          />
        ) : (
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead>DC No</TableHead>
                <TableHead>Date</TableHead>
                <TableHead>Process / Domain</TableHead>
                <TableHead>Job Worker</TableHead>
                <TableHead className="text-right">Net Kgs</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Print</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((d) => {
                const kg = d.items.reduce((s, i) => s + Number(i.netWeightKgs || 0), 0);
                return (
                  <TableRow key={d.id}>
                    <TableCell className="font-mono text-xs font-semibold">{d.dcNo}</TableCell>
                    <TableCell className="text-xs text-muted-foreground tabular-nums whitespace-nowrap">
                      {formatDate(d.dcDate)}
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {d.processName ?? "—"} · {formatErpLabel(d.stockDomain)}
                      {d.orderNo || d.styleNo ? ` · ${formatOrderDisplay(d)}` : ""}
                    </TableCell>
                    <TableCell className="font-medium">{d.partyName ?? "—"}</TableCell>
                    <TableCell className="text-right font-semibold tabular-nums">
                      {formatNumber(kg, 3)}
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={d.status} />
                    </TableCell>
                    <TableCell className="text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <Link
                          href={`/yarn-fabric/dcs/${d.id}/print`}
                          className={buttonVariants({ variant: "outline", size: "xs" })}
                        >
                          <Printer data-icon="inline-start" /> A4 DC
                        </Link>
                        <Link
                          href={`/yarn-fabric/dcs/${d.id}/form-jj`}
                          className={buttonVariants({ variant: "ghost", size: "xs" })}
                        >
                          Form JJ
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
