"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { FlaskConical } from "lucide-react";
import { formatDate } from "@/lib/utils";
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

interface SampleOrder {
  id: number;
  sampleNo: string;
  sampleDate: string;
  buyerName: string | null;
  styleName: string | null;
  styleNo: string | null;
  status: string;
}

export default function SamplesRegisterPage() {
  const [samples, setSamples] = useState<SampleOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [sortDir, setSortDir] = useState<"desc" | "asc">("desc");

  useEffect(() => {
    fetch("/api/v1/merchandising/samples")
      .then((r) => (r.ok ? r.json() : null))
      .then((sData) => {
        if (sData) setSamples(sData.samples ?? []);
        setLoading(false);
      });
  }, []);

  const filtered = samples
    .filter((s) => {
      if (!search.trim()) return true;
      const q = search.toLowerCase();
      return (
        s.sampleNo.toLowerCase().includes(q) ||
        (s.buyerName ?? "").toLowerCase().includes(q) ||
        (s.styleNo ?? "").toLowerCase().includes(q) ||
        (s.styleName ?? "").toLowerCase().includes(q)
      );
    })
    .sort((a, b) => {
      const cmp = a.sampleDate.localeCompare(b.sampleDate) || a.id - b.id;
      return sortDir === "asc" ? cmp : -cmp;
    });

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Sample Orders"
        actions={
          <NewEntryLink
            href="/merchandising/samples/new"
            label="New Sample Order"
          />
        }
      />

      <RecordsToolbar
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search sample no, buyer, style..."
        count={filtered.length}
        sortDir={sortDir}
        onToggleSort={() => setSortDir((d) => (d === "asc" ? "desc" : "asc"))}
      />

      <TableContainer>
        {loading ? (
          <TableSkeleton rows={5} cols={6} />
        ) : filtered.length === 0 ? (
          <Empty
            icon={<FlaskConical />}
            title="No sample orders found"
            description="Create a new sample order to track buyer development and fabric requirements."
            action={
              <Link
                href="/merchandising/samples/new"
                className={buttonVariants({ size: "sm" })}
              >
                New Sample Order
              </Link>
            }
          />
        ) : (
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead>Sample No</TableHead>
                <TableHead>Date</TableHead>
                <TableHead>Buyer</TableHead>
                <TableHead>Style</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((s) => (
                <TableRow key={s.id}>
                  <TableCell className="font-mono text-xs font-semibold">
                    {s.sampleNo}
                  </TableCell>
                  <TableCell className="text-xs text-muted-foreground tabular-nums whitespace-nowrap">
                    {formatDate(s.sampleDate)}
                  </TableCell>
                  <TableCell className="font-medium">{s.buyerName ?? "—"}</TableCell>
                  <TableCell className="text-muted-foreground">
                    {s.styleNo || s.styleName || "—"}
                  </TableCell>
                  <TableCell>
                    <StatusBadge status={s.status} />
                  </TableCell>
                  <TableCell className="text-right">
                    <Link
                      href={`/merchandising/samples/new?id=${s.id}`}
                      className={buttonVariants({ variant: "outline", size: "xs" })}
                    >
                      Open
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
