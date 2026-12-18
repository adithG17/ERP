"use client";

import { useEffect, useState } from "react";
import { DatabaseBackup, Download, Loader2, Terminal } from "lucide-react";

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
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Backups &amp; Snapshots</h1>
          <p className="text-sm text-slate-500">
            Download an immediate database snapshot or schedule automated LAN `pg_dump` backups.
          </p>
        </div>
        <button
          disabled={running}
          onClick={triggerManualBackup}
          className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 cursor-pointer"
        >
          {running ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Download className="h-4 w-4" />
          )}
          Download Manual Backup
        </button>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-2">
        <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
          <Terminal className="h-4 w-4" />
          Automated Daily LAN Server Backup Scripts
        </div>
        <p className="text-xs text-slate-600">
          Schedule <code className="rounded bg-slate-100 px-1.5 py-0.5">scripts/backup.ps1</code> (Windows Task Scheduler) or{" "}
          <code className="rounded bg-slate-100 px-1.5 py-0.5">scripts/backup.sh</code> (Linux cron) to dump PostgreSQL + uploaded garment photos daily with 7-day rotation.
        </p>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="border-b border-slate-200 px-5 py-3 flex items-center gap-2">
          <DatabaseBackup className="h-4 w-4 text-slate-700" />
          <h2 className="text-sm font-semibold text-slate-900">Backup History</h2>
        </div>
        {history.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            No manual snapshots recorded yet. Click &ldquo;Download Manual Backup&rdquo; above to create one.
          </div>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-left text-xs text-slate-500">
                <th className="py-2.5 px-4">Date &amp; Time</th>
                <th className="py-2.5 px-4">Type</th>
                <th className="py-2.5 px-4">File Name</th>
                <th className="py-2.5 px-4">Size</th>
                <th className="py-2.5 px-4">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {history.map((h) => (
                <tr key={h.id}>
                  <td className="py-2.5 px-4 text-xs text-slate-600">
                    {new Date(h.createdAt).toLocaleString("en-IN")}
                  </td>
                  <td className="py-2.5 px-4 font-medium">{h.backupType}</td>
                  <td className="py-2.5 px-4 font-mono text-xs">{h.fileName}</td>
                  <td className="py-2.5 px-4 text-xs">
                    {h.fileSizeBytes ? `${(h.fileSizeBytes / 1024).toFixed(1)} KB` : "—"}
                  </td>
                  <td className="py-2.5 px-4">
                    <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
                      {h.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
