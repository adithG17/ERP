"use client";

import { useEffect, useState } from "react";
import { Search, Download } from "lucide-react";
import { downloadExcelSheet } from "@/core/printing/exportExcel";
import { SmartSelect } from "@/components/ui/SmartSelect";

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
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Immutable Audit Trail</h1>
          <p className="text-sm text-slate-500">
            Every create, edit, approval, print, login, and backup event logged with user &amp; timestamp.
          </p>
        </div>
        <button
          onClick={() => downloadExcelSheet(logs as unknown as Record<string, unknown>[], "audit_logs")}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
        >
          <Download className="h-3.5 w-3.5" /> Export Excel
        </button>
      </div>

      <div className="flex flex-col sm:flex-row gap-2">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && load()}
            placeholder="Search user, doc no, entity, summary... (press Enter)"
            className="w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 py-2 text-sm"
          />
        </div>
        <div className="w-48">
          <SmartSelect
            value={actionFilter}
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
        <button
          onClick={load}
          className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white cursor-pointer"
        >
          Filter
        </button>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        {loading ? (
          <div className="p-8 text-center text-sm text-slate-500">Loading audit logs...</div>
        ) : logs.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">No audit entries found.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-left text-xs text-slate-500">
                  <th className="py-2.5 px-3">Timestamp</th>
                  <th className="py-2.5 px-3">User</th>
                  <th className="py-2.5 px-3">Action</th>
                  <th className="py-2.5 px-3">Module / Entity</th>
                  <th className="py-2.5 px-3">Doc No</th>
                  <th className="py-2.5 px-3">Summary</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {logs.map((l) => (
                  <tr key={l.id} className="hover:bg-slate-50">
                    <td className="py-2 px-3 text-xs text-slate-500 whitespace-nowrap">
                      {new Date(l.createdAt).toLocaleString("en-IN")}
                    </td>
                    <td className="py-2 px-3 font-medium text-slate-900">{l.username}</td>
                    <td className="py-2 px-3">
                      <span className="rounded bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-800">
                        {l.action}
                      </span>
                    </td>
                    <td className="py-2 px-3 text-xs text-slate-600">
                      {l.moduleCode} / {l.entityType}
                    </td>
                    <td className="py-2 px-3 font-mono text-xs text-blue-700">
                      {l.documentNo ?? "—"}
                    </td>
                    <td className="py-2 px-3 text-slate-700">{l.summary}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
