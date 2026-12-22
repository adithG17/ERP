"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { CheckCircle2, Download, Printer, Wallet } from "lucide-react";
import * as XLSX from "xlsx";
import { formatDate, formatErpLabel, formatNumber } from "@/lib/utils";
import { useToast } from "@/components/ui/ToastProvider";
import { PageHeader } from "@/components/ui/page-header";
import { Button, buttonVariants } from "@/components/ui/button";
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

interface PayrollLineRow {
  id: number;
  empCode: string;
  tokenNo: string | null;
  fullName: string;
  designation: string;
  daysOrShifts: string;
  otHours: string;
  pieceQty: number;
  grossEarned: string;
  pfDeduction: string;
  esiDeduction: string;
  netPayable: string;
}

interface PayrollRunRow {
  id: number;
  runNo: string;
  runType: string;
  department: string;
  periodStart: string;
  periodEnd: string;
  monthLabel: string | null;
  totalGross: string;
  totalDeductions: string;
  totalNet: string;
  status: string;
  version: number;
  lines: PayrollLineRow[];
}

export default function PayrollPage() {
  const [runs, setRuns] = useState<PayrollRunRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [sortDir, setSortDir] = useState<"desc" | "asc">("desc");
  const toast = useToast();

  async function reload() {
    const res = await fetch("/api/v1/hr/payroll");
    if (res.ok) setRuns((await res.json()).runs);
  }

  useEffect(() => {
    fetch("/api/v1/hr/payroll")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data) setRuns(data.runs ?? []);
        setLoading(false);
      });
  }, []);

  async function updateStatus(run: PayrollRunRow, status: "APPROVED" | "PAID") {
    const res = await fetch("/api/v1/hr/payroll", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: run.id, version: run.version, status }),
    });
    const data = await res.json();
    if (!res.ok) {
      toast.error(data.error ?? "Failed to update payroll run");
      return;
    }
    toast.success(`${run.runNo} marked ${formatErpLabel(status)}`);
    await reload();
  }

  function exportRunExcel(run: PayrollRunRow) {
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(
      wb,
      XLSX.utils.json_to_sheet(run.lines),
      run.runNo.replace(/\//g, "_")
    );
    XLSX.writeFile(wb, `${run.runNo.replace(/\//g, "_")}.xlsx`);
  }

  const filtered = runs
    .filter((r) => {
      if (!search.trim()) return true;
      const s = search.toLowerCase();
      return (
        r.runNo.toLowerCase().includes(s) ||
        r.runType.toLowerCase().includes(s) ||
        r.department.toLowerCase().includes(s)
      );
    })
    .sort((a, b) => {
      const cmp = a.periodEnd.localeCompare(b.periodEnd) || a.id - b.id;
      return sortDir === "asc" ? cmp : -cmp;
    });

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Weekly Wages, Staff Payroll & Bonus"
        actions={<NewEntryLink href="/hr/payroll/new" label="Generate Payroll" />}
      />

      <RecordsToolbar
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search run no, type, department..."
        count={filtered.length}
        sortDir={sortDir}
        onToggleSort={() => setSortDir((d) => (d === "asc" ? "desc" : "asc"))}
      />

      <TableContainer>
        {loading ? (
          <TableSkeleton rows={5} cols={10} />
        ) : filtered.length === 0 ? (
          <Empty
            icon={<Wallet />}
            title="No payroll runs generated yet"
            description="Generate weekly worker wages, staff salaries, or bonus sheets."
            action={<NewEntryLink href="/hr/payroll/new" label="Generate Payroll" />}
          />
        ) : (
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead>Run No</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Dept</TableHead>
                <TableHead>Period</TableHead>
                <TableHead className="text-right">Employees</TableHead>
                <TableHead className="text-right">Gross (₹)</TableHead>
                <TableHead className="text-right">PF+ESI (₹)</TableHead>
                <TableHead className="text-right">Net Payable (₹)</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((r) => (
                <TableRow key={r.id}>
                  <TableCell className="font-mono text-xs font-semibold">
                    {r.runNo}
                  </TableCell>
                  <TableCell className="text-xs text-muted-foreground">
                    {formatErpLabel(r.runType)}
                  </TableCell>
                  <TableCell className="text-xs">{r.department}</TableCell>
                  <TableCell className="text-xs text-muted-foreground tabular-nums whitespace-nowrap">
                    {formatDate(r.periodStart)} – {formatDate(r.periodEnd)}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {r.lines.length}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {formatNumber(r.totalGross, 2)}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {formatNumber(r.totalDeductions, 2)}
                  </TableCell>
                  <TableCell className="text-right font-semibold tabular-nums">
                    {formatNumber(r.totalNet, 2)}
                  </TableCell>
                  <TableCell>
                    <StatusBadge status={r.status} />
                  </TableCell>
                  <TableCell className="text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-1.5">
                      {r.status === "DRAFT" && (
                        <Button
                          variant="success"
                          size="xs"
                          onClick={() => updateStatus(r, "APPROVED")}
                        >
                          <CheckCircle2 data-icon="inline-start" /> Approve
                        </Button>
                      )}
                      {r.status === "APPROVED" && (
                        <Button size="xs" onClick={() => updateStatus(r, "PAID")}>
                          Mark Paid
                        </Button>
                      )}
                      <Button
                        variant="outline"
                        size="xs"
                        onClick={() => exportRunExcel(r)}
                      >
                        <Download data-icon="inline-start" /> Excel
                      </Button>
                      <Link
                        href={`/hr/payroll/${r.id}/print`}
                        className={buttonVariants({ variant: "outline", size: "xs" })}
                      >
                        <Printer data-icon="inline-start" /> A4 Sheet
                      </Link>
                    </div>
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
