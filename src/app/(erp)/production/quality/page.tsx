"use client";

import { useEffect, useState } from "react";
import { ShieldCheck } from "lucide-react";
import { formatDate, formatErpLabel } from "@/lib/utils";
import { formatOrderDisplay, orderSearchText } from "@/lib/orderOptions";
import { PageHeader } from "@/components/ui/page-header";
import { Badge } from "@/components/ui/badge";
import { UnderlineTabs } from "@/components/ui/tabs";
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

interface QcRow {
  id: number;
  inspectionNo: string;
  inspectionDate: string;
  inspectionType: string;
  orderNo: string | null;
  styleNo: string | null;
  buyerCode: string | null;
  buyerName: string | null;
  processName: string | null;
  lineName: string | null;
  checkedQty: number;
  passedQty: number;
  reworkQty: number;
  rejectedQty: number;
  defectSummary: string | null;
  result: string;
}

interface HourlyRow {
  id: number;
  logDate: string;
  hourSlot: string;
  lineName: string | null;
  shiftName: string | null;
  orderNo: string | null;
  styleNo: string | null;
  buyerCode: string | null;
  buyerName: string | null;
  targetPcs: number;
  actualPcs: number;
  reworkPcs: number;
}

export default function QualityAndPmsPage() {
  const [tab, setTab] = useState<"QC" | "HOURLY">("QC");
  const [inspections, setInspections] = useState<QcRow[]>([]);
  const [hourlyLogs, setHourlyLogs] = useState<HourlyRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [sortDir, setSortDir] = useState<"desc" | "asc">("desc");

  useEffect(() => {
    fetch("/api/v1/production/quality")
      .then((r) => (r.ok ? r.json() : null))
      .then((qData) => {
        if (qData) {
          setInspections(qData.inspections ?? []);
          setHourlyLogs(qData.hourlyLogs ?? []);
        }
        setLoading(false);
      });
  }, []);

  const filteredQc = inspections
    .filter((q) => {
      if (!search.trim()) return true;
      const s = search.toLowerCase();
      return (
        q.inspectionNo.toLowerCase().includes(s) ||
        orderSearchText(q).includes(s) ||
        (q.lineName ?? "").toLowerCase().includes(s) ||
        (q.processName ?? "").toLowerCase().includes(s)
      );
    })
    .sort((a, b) => {
      const cmp = a.inspectionDate.localeCompare(b.inspectionDate) || a.id - b.id;
      return sortDir === "asc" ? cmp : -cmp;
    });

  const filteredHourly = hourlyLogs
    .filter((h) => {
      if (!search.trim()) return true;
      const s = search.toLowerCase();
      return (
        orderSearchText(h).includes(s) ||
        (h.lineName ?? "").toLowerCase().includes(s) ||
        h.hourSlot.toLowerCase().includes(s)
      );
    })
    .sort((a, b) => {
      const cmp = a.logDate.localeCompare(b.logDate) || a.id - b.id;
      return sortDir === "asc" ? cmp : -cmp;
    });

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Quality & Floor Output"
        actions={
          <>
            <NewEntryLink
              href="/production/quality/new?kind=HOURLY"
              draftKey="/production/quality/new:HOURLY"
              variant="outline"
              label="Hourly Floor Log"
            />
            <NewEntryLink
              href="/production/quality/new?kind=QC"
              draftKey="/production/quality/new:QC"
              label="New QC Inspection"
            />
          </>
        }
      />

      <UnderlineTabs
        value={tab}
        onChange={setTab}
        options={[
          { value: "QC", label: "QC Inspections", count: inspections.length },
          { value: "HOURLY", label: "Hourly Floor Logs", count: hourlyLogs.length },
        ]}
      />

      <RecordsToolbar
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder={
          tab === "QC"
            ? "Search QC no, order, line, process..."
            : "Search order, line, hour slot..."
        }
        count={tab === "QC" ? filteredQc.length : filteredHourly.length}
        sortDir={sortDir}
        onToggleSort={() => setSortDir((d) => (d === "asc" ? "desc" : "asc"))}
      />

      {tab === "QC" ? (
        <TableContainer>
          {loading ? (
            <TableSkeleton rows={5} cols={9} />
          ) : filteredQc.length === 0 ? (
            <Empty
              icon={<ShieldCheck />}
              title="No quality inspections logged"
              description="Record inline, endline, or final AQL inspections."
              action={
                <NewEntryLink
                  href="/production/quality/new?kind=QC"
                  draftKey="/production/quality/new:QC"
                  label="New QC Inspection"
                />
              }
            />
          ) : (
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead>QC No</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Order</TableHead>
                  <TableHead>Line / Process</TableHead>
                  <TableHead className="text-right">Checked</TableHead>
                  <TableHead className="text-right">Passed</TableHead>
                  <TableHead className="text-right">Rework / Rej</TableHead>
                  <TableHead>Result</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredQc.map((q) => (
                  <TableRow key={q.id}>
                    <TableCell className="font-mono text-xs font-semibold">
                      {q.inspectionNo}
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground tabular-nums whitespace-nowrap">
                      {formatDate(q.inspectionDate)}
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {formatErpLabel(q.inspectionType)}
                    </TableCell>
                    <TableCell className="text-xs font-medium text-foreground">
                      {formatOrderDisplay(q)}
                    </TableCell>
                    <TableCell>
                      {[q.lineName, q.processName].filter(Boolean).join(" / ") || "—"}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">{q.checkedQty}</TableCell>
                    <TableCell className="text-right font-semibold tabular-nums">
                      {q.passedQty}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {q.reworkQty} / {q.rejectedQty}
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant={
                          q.result === "PASS"
                            ? "success"
                            : q.result === "FAIL"
                              ? "destructive"
                              : "warning"
                        }
                      >
                        {formatErpLabel(q.result)}
                      </Badge>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </TableContainer>
      ) : (
        <TableContainer>
          {loading ? (
            <TableSkeleton rows={5} cols={8} />
          ) : filteredHourly.length === 0 ? (
            <Empty
              icon={<ShieldCheck />}
              title="No hourly line production logs"
              description="Log hourly targets, output, and rework per stitching line."
              action={
                <NewEntryLink
                  href="/production/quality/new?kind=HOURLY"
                  draftKey="/production/quality/new:HOURLY"
                  label="Hourly Floor Log"
                />
              }
            />
          ) : (
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead>Date</TableHead>
                  <TableHead>Hour Slot</TableHead>
                  <TableHead>Line</TableHead>
                  <TableHead>Shift</TableHead>
                  <TableHead>Order</TableHead>
                  <TableHead className="text-right">Target</TableHead>
                  <TableHead className="text-right">Actual</TableHead>
                  <TableHead className="text-right">Rework</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredHourly.map((h) => (
                  <TableRow key={h.id}>
                    <TableCell className="text-xs text-muted-foreground tabular-nums whitespace-nowrap">
                      {formatDate(h.logDate)}
                    </TableCell>
                    <TableCell className="font-mono text-xs">{h.hourSlot}</TableCell>
                    <TableCell>{h.lineName}</TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {h.shiftName ?? "—"}
                    </TableCell>
                    <TableCell className="text-xs font-medium text-foreground">
                      {formatOrderDisplay(h)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">{h.targetPcs}</TableCell>
                    <TableCell className="text-right font-semibold tabular-nums">
                      {h.actualPcs}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">{h.reworkPcs}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </TableContainer>
      )}
    </div>
  );
}
