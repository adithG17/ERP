"use client";

import { useEffect, useState } from "react";
import { DatabaseBackup, Download, Loader2, Terminal } from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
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
import { Empty } from "@/components/ui/empty";

interface BackupRow {
  id: number;
  backupType: string;
  fileName: string;
  fileSizeBytes: number | null;
  status: string;
  notes: string | null;
  createdAt: string;
}

export default function BackupsPage() {
  const [history, setHistory] = useState<BackupRow[]>([]);
  const [running, setRunning] = useState(false);

  async function load() {
    const res = await fetch("/api/v1/admin/backups");
    if (res.ok) {
      const data = await res.json();
      setHistory(data.history);
    }
  }

  useEffect(() => {
    fetch("/api/v1/admin/backups")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d) setHistory(d.history);
      });
  }, []);

  async function triggerManualBackup() {
    setRunning(true);
    try {
      const res = await fetch("/api/v1/admin/backups", { method: "POST" });
      if (res.ok) {
        const blob = await res.blob();
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `garment_erp_snapshot_${new Date().toISOString().slice(0, 10)}.json`;
        a.click();
        URL.revokeObjectURL(url);
        await load();
      }
    } finally {
      setRunning(false);
    }
  }

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Backups & Snapshots"
        actions={
          <Button size="sm" disabled={running} onClick={triggerManualBackup}>
            {running ? (
              <Loader2 className="animate-spin" data-icon="inline-start" />
            ) : (
              <Download data-icon="inline-start" />
            )}
            Download Manual Backup
          </Button>
        }
      />

      <Alert variant="info">
        <Terminal />
        <div className="flex flex-col gap-0.5">
          <AlertTitle>Automated Daily LAN Server Backup Scripts</AlertTitle>
          <AlertDescription>
            Schedule{" "}
            <code className="rounded bg-card/70 px-1 py-0.5 font-mono text-[11px]">
              scripts/backup.ps1
            </code>{" "}
            (Windows Task Scheduler) or{" "}
            <code className="rounded bg-card/70 px-1 py-0.5 font-mono text-[11px]">
              scripts/backup.sh
            </code>{" "}
            (Linux cron) to dump PostgreSQL and uploaded garment photos daily with 7-day rotation.
          </AlertDescription>
        </div>
      </Alert>

      <TableContainer>
        <div className="border-b border-border px-4 py-3 flex items-center gap-2">
          <DatabaseBackup className="size-4 text-muted-foreground" />
          <h2 className="text-sm font-semibold text-foreground">Backup History</h2>
        </div>
        {history.length === 0 ? (
          <Empty
            icon={<DatabaseBackup />}
            title="No manual snapshots recorded"
            description="Click “Download Manual Backup” above to capture a JSON snapshot."
          />
        ) : (
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead>Date &amp; Time</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>File Name</TableHead>
                <TableHead className="text-right">Size</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {history.map((h) => (
                <TableRow key={h.id}>
                  <TableCell className="text-xs text-muted-foreground tabular-nums whitespace-nowrap">
                    {new Date(h.createdAt).toLocaleString("en-IN")}
                  </TableCell>
                  <TableCell className="font-medium">{h.backupType}</TableCell>
                  <TableCell className="font-mono text-xs">{h.fileName}</TableCell>
                  <TableCell className="text-right text-xs tabular-nums">
                    {h.fileSizeBytes
                      ? `${(h.fileSizeBytes / 1024).toFixed(1)} KB`
                      : "—"}
                  </TableCell>
                  <TableCell>
                    <StatusBadge status={h.status} />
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
