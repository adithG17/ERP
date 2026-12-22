"use client";

import { useEffect, useState } from "react";
import { Search, Download, History } from "lucide-react";
import { downloadExcelSheet } from "@/core/printing/exportExcel";
import { SmartSelect } from "@/components/ui/SmartSelect";
import { PageHeader } from "@/components/ui/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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

interface AuditRow {
  id: number;
  username: string;
  action: string;
  moduleCode: string;
  entityType: string;
  entityId: string | null;
  documentNo: string | null;
  summary: string | null;
  ipAddress: string | null;
  createdAt: string;
}

export default function AuditTrailPage() {
  const [logs, setLogs] = useState<AuditRow[]>([]);
  const [q, setQ] = useState("");
  const [actionFilter, setActionFilter] = useState("");
  const [loading, setLoading] = useState(true);

  async function fetchAuditLogs(queryText: string, action: string) {
    const params = new URLSearchParams();
    if (queryText) params.set("q", queryText);
    if (action) params.set("action", action);
    const res = await fetch(`/api/v1/admin/audit?${params.toString()}`);
    if (res.ok) {
      const data = await res.json();
      setLogs(data.logs);
    }
    setLoading(false);
  }

  async function load() {
    setLoading(true);
    await fetchAuditLogs(q, actionFilter);
  }

  useEffect(() => {
    let active = true;
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    if (actionFilter) params.set("action", actionFilter);
    fetch(`/api/v1/admin/audit?${params.toString()}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (active && data) setLogs(data.logs);
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [actionFilter]);

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Immutable Audit Trail"
        actions={
          <Button
            variant="outline"
            size="sm"
            onClick={() =>
              downloadExcelSheet(
                logs as unknown as Record<string, unknown>[],
                "audit_logs"
              )
            }
          >
            <Download data-icon="inline-start" /> Export Excel
          </Button>
        }
      />

      <div className="flex flex-col sm:flex-row sm:flex-wrap lg:grid lg:grid-cols-[1fr_minmax(0,26rem)_1fr] items-stretch sm:items-center gap-2.5">
        <div className="w-full sm:w-48">
          <SmartSelect
            value={actionFilter}
            aria-label="Filter by action"
            placeholder="All Actions"
            emptyOptionLabel="All Actions"
            options={[
              "LOGIN",
              "CREATE",
              "UPDATE",
              "DELETE",
              "APPROVE",
              "REJECT",
              "PRINT",
              "BACKUP",
              "YEAR_ROLLOVER",
            ].map((a) => ({ value: a, label: a }))}
            onChange={(val) => setActionFilter(String(val))}
          />
        </div>
        <div className="relative w-full sm:flex-1 sm:max-w-md sm:mx-auto lg:flex-none lg:w-full">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
          <Input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && load()}
            placeholder="Search user, doc no, entity, summary..."
            aria-label="Search audit trail"
            className="pl-10 pr-4 h-9 rounded-full"
          />
        </div>
        <div className="flex items-center justify-end gap-2 shrink-0">
          <Button variant="secondary" onClick={load} className="w-full sm:w-auto">
            Filter
          </Button>
        </div>
      </div>

      <TableContainer>
        {loading ? (
          <TableSkeleton rows={6} cols={6} />
        ) : logs.length === 0 ? (
          <Empty
            icon={<History />}
            title="No audit entries found"
            description="Try adjusting your search or action filter."
          />
        ) : (
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead>Timestamp</TableHead>
                <TableHead>User</TableHead>
                <TableHead>Action</TableHead>
                <TableHead>Module / Entity</TableHead>
                <TableHead>Doc No</TableHead>
                <TableHead>Summary</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {logs.map((l) => (
                <TableRow key={l.id}>
                  <TableCell className="text-xs text-muted-foreground tabular-nums whitespace-nowrap">
                    {new Date(l.createdAt).toLocaleString("en-IN")}
                  </TableCell>
                  <TableCell className="font-mono text-xs font-semibold">
                    {l.username}
                  </TableCell>
                  <TableCell>
                    <Badge variant="secondary">{l.action}</Badge>
                  </TableCell>
                  <TableCell className="text-xs text-muted-foreground">
                    {l.moduleCode} / {l.entityType}
                  </TableCell>
                  <TableCell className="font-mono text-xs text-foreground">
                    {l.documentNo ?? "—"}
                  </TableCell>
                  <TableCell className="text-xs text-foreground">{l.summary}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </TableContainer>
    </div>
  );
}
