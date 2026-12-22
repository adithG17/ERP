"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Users } from "lucide-react";
import { formatNumber } from "@/lib/utils";
import { PageHeader } from "@/components/ui/page-header";
import { buttonVariants } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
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

interface EmployeeRow {
  id: number;
  empCode: string;
  tokenNo: string | null;
  fullName: string;
  empCategory: string;
  department: string;
  designation: string;
  wageType: string;
  basicRate: string;
  pfNumber: string | null;
  esiNumber: string | null;
}

export default function EmployeesPage() {
  const [employees, setEmployees] = useState<EmployeeRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");

  useEffect(() => {
    fetch("/api/v1/hr/employees")
      .then((r) => (r.ok ? r.json() : null))
      .then((eData) => {
        if (eData) setEmployees(eData.employees);
        setLoading(false);
      });
  }, []);

  const filtered = employees
    .filter((e) => {
      if (!search.trim()) return true;
      const q = search.toLowerCase();
      return (
        e.empCode.toLowerCase().includes(q) ||
        e.fullName.toLowerCase().includes(q) ||
        e.department.toLowerCase().includes(q) ||
        e.designation.toLowerCase().includes(q)
      );
    })
    .sort((a, b) => {
      const cmp = a.fullName.localeCompare(b.fullName);
      return sortDir === "asc" ? cmp : -cmp;
    });

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Workers & Staff Master"
        actions={<NewEntryLink href="/hr/employees/new" label="Register Employee" />}
      />

      <RecordsToolbar
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search code, name, department..."
        count={filtered.length}
        sortDir={sortDir}
        sortLabel={sortDir === "asc" ? "Name A–Z" : "Name Z–A"}
        onToggleSort={() => setSortDir((d) => (d === "asc" ? "desc" : "asc"))}
      />

      <TableContainer>
        {loading ? (
          <TableSkeleton rows={5} cols={8} />
        ) : filtered.length === 0 ? (
          <Empty
            icon={<Users />}
            title="No employees registered"
            description="Add workers and staff to start recording daily attendance and payroll runs."
            action={
              <Link href="/hr/employees/new" className={buttonVariants({ size: "sm" })}>
                Register Employee
              </Link>
            }
          />
        ) : (
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead>Emp Code</TableHead>
                <TableHead>Token</TableHead>
                <TableHead>Full Name</TableHead>
                <TableHead>Category</TableHead>
                <TableHead>Department</TableHead>
                <TableHead>Designation</TableHead>
                <TableHead>Wage Type</TableHead>
                <TableHead className="text-right">Basic Rate (₹)</TableHead>
                <TableHead>PF / ESI</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((e) => (
                <TableRow key={e.id}>
                  <TableCell className="font-mono text-xs font-semibold">{e.empCode}</TableCell>
                  <TableCell className="text-xs text-muted-foreground">{e.tokenNo ?? "—"}</TableCell>
                  <TableCell className="font-medium">{e.fullName}</TableCell>
                  <TableCell>
                    <Badge variant={e.empCategory === "STAFF" ? "info" : "secondary"}>
                      {e.empCategory}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-xs text-muted-foreground">{e.department}</TableCell>
                  <TableCell className="text-xs">{e.designation}</TableCell>
                  <TableCell className="text-xs text-muted-foreground">{e.wageType}</TableCell>
                  <TableCell className="text-right font-semibold tabular-nums">
                    {formatNumber(e.basicRate, 2)}
                  </TableCell>
                  <TableCell className="text-xs font-mono text-muted-foreground">
                    {[e.pfNumber, e.esiNumber].filter(Boolean).join(" / ") || "—"}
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
