"use client";

import { useEffect, useState } from "react";
import { CalendarClock } from "lucide-react";
import { formatDate } from "@/lib/utils";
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

interface AttRow {
  id: number;
  attDate: string;
  empCode: string;
  tokenNo: string | null;
  fullName: string;
  department: string;
  shiftName: string | null;
  status: string;
  shiftsWorked: string;
  otHours: string;
  piecesDone: number;
}

export default function AttendancePage() {
  const [attendance, setAttendance] = useState<AttRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [sortDir, setSortDir] = useState<"desc" | "asc">("desc");

  useEffect(() => {
    fetch("/api/v1/hr/attendance")
      .then((r) => (r.ok ? r.json() : null))
      .then((aData) => {
        if (aData) setAttendance(aData.attendance ?? []);
        setLoading(false);
      });
  }, []);

  const filtered = attendance
    .filter((a) => {
      if (!search.trim()) return true;
      const s = search.toLowerCase();
      return (
        a.empCode.toLowerCase().includes(s) ||
        a.fullName.toLowerCase().includes(s) ||
        a.department.toLowerCase().includes(s)
      );
    })
    .sort((a, b) => {
      const cmp = a.attDate.localeCompare(b.attDate) || a.id - b.id;
      return sortDir === "asc" ? cmp : -cmp;
    });

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Daily Attendance & Piece-Work Log"
        actions={<NewEntryLink href="/hr/attendance/new" label="Record Attendance" />}
      />

      <RecordsToolbar
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search emp code, name, department..."
        count={filtered.length}
        sortDir={sortDir}
        onToggleSort={() => setSortDir((d) => (d === "asc" ? "desc" : "asc"))}
      />

      <TableContainer>
        {loading ? (
          <TableSkeleton rows={5} cols={9} />
        ) : filtered.length === 0 ? (
          <Empty
            icon={<CalendarClock />}
            title="No attendance entries recorded"
            description="Capture daily shift attendance, OT hours, and piece output."
            action={<NewEntryLink href="/hr/attendance/new" label="Record Attendance" />}
          />
        ) : (
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead>Date</TableHead>
                <TableHead>Emp Code</TableHead>
                <TableHead>Name</TableHead>
                <TableHead>Dept</TableHead>
                <TableHead>Shift</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Shifts</TableHead>
                <TableHead className="text-right">OT Hrs</TableHead>
                <TableHead className="text-right">Pieces</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((a) => (
                <TableRow key={a.id}>
                  <TableCell className="text-xs text-muted-foreground tabular-nums whitespace-nowrap">
                    {formatDate(a.attDate)}
                  </TableCell>
                  <TableCell className="font-mono text-xs font-semibold">
                    {a.empCode}
                  </TableCell>
                  <TableCell className="font-medium">{a.fullName}</TableCell>
                  <TableCell className="text-xs text-muted-foreground">
                    {a.department}
                  </TableCell>
                  <TableCell className="text-xs text-muted-foreground">
                    {a.shiftName ?? "—"}
                  </TableCell>
                  <TableCell>
                    <StatusBadge status={a.status} />
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {a.shiftsWorked}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">{a.otHours}</TableCell>
                  <TableCell className="text-right tabular-nums">
                    {a.piecesDone}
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
