"use client";

import { useEffect, useState } from "react";
import { CalendarCheck } from "lucide-react";
import { formatDate, formatErpLabel } from "@/lib/utils";
import { orderSearchText } from "@/lib/orderOptions";
import { SmartSelect } from "@/components/ui/SmartSelect";
import { useToast } from "@/components/ui/ToastProvider";
import { PageHeader } from "@/components/ui/page-header";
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

interface ScheduleRow {
  id: number;
  scheduleNo: string;
  orderNo: string | null;
  styleNo: string | null;
  buyerCode: string | null;
  buyerName: string | null;
  plannedShipDate: string;
  countryName: string | null;
  portName: string | null;
  mode: string;
  plannedQty: number;
  status: string;
  version: number;
}

export default function ShipmentSchedulesPage() {
  const [schedules, setSchedules] = useState<ScheduleRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [sortDir, setSortDir] = useState<"desc" | "asc">("desc");
  const toast = useToast();

  async function reload() {
    const res = await fetch("/api/v1/dispatch/schedules");
    if (res.ok) setSchedules((await res.json()).schedules);
  }

  useEffect(() => {
    fetch("/api/v1/dispatch/schedules")
      .then((r) => (r.ok ? r.json() : null))
      .then((sData) => {
        if (sData) setSchedules(sData.schedules ?? []);
        setLoading(false);
      });
  }, []);

  async function updateStatus(s: ScheduleRow, status: string) {
    const res = await fetch("/api/v1/dispatch/schedules", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: s.id, version: s.version, status }),
    });
    const data = await res.json();
    if (!res.ok) {
      toast.error(data.error ?? "Failed to update status");
      return;
    }
    toast.success(`${s.scheduleNo} updated to ${formatErpLabel(status)}`);
    await reload();
  }

  const filtered = schedules
    .filter((s) => {
      if (!search.trim()) return true;
      const q = search.toLowerCase();
      return (
        s.scheduleNo.toLowerCase().includes(q) ||
        orderSearchText(s).includes(q) ||
        (s.countryName ?? "").toLowerCase().includes(q) ||
        (s.portName ?? "").toLowerCase().includes(q)
      );
    })
    .sort((a, b) => {
      const cmp = a.plannedShipDate.localeCompare(b.plannedShipDate) || a.id - b.id;
      return sortDir === "asc" ? cmp : -cmp;
    });

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Shipment Schedules"
        actions={<NewEntryLink href="/dispatch/schedules/new" label="New Schedule" />}
      />

      <RecordsToolbar
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search schedule no, order, style, port..."
        count={filtered.length}
        sortDir={sortDir}
        onToggleSort={() => setSortDir((d) => (d === "asc" ? "desc" : "asc"))}
      />

      <TableContainer>
        {loading ? (
          <TableSkeleton rows={5} cols={8} />
        ) : filtered.length === 0 ? (
          <Empty
            icon={<CalendarCheck />}
            title="No shipment schedules planned"
            description="Plan ex-factory shipment dates, modes, and quantities for buyer orders."
            action={<NewEntryLink href="/dispatch/schedules/new" label="New Schedule" />}
          />
        ) : (
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead>Schedule No</TableHead>
                <TableHead>Buyer</TableHead>
                <TableHead>Style</TableHead>
                <TableHead>Planned Date</TableHead>
                <TableHead>Country / Port</TableHead>
                <TableHead>Mode</TableHead>
                <TableHead className="text-right">Planned Qty</TableHead>
                <TableHead className="w-36">Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((s) => (
                <TableRow key={s.id}>
                  <TableCell className="font-mono text-xs font-semibold">
                    {s.scheduleNo}
                  </TableCell>
                  <TableCell className="text-xs font-medium text-foreground">
                    {s.buyerCode?.trim() || s.buyerName?.trim() || s.orderNo || "—"}
                  </TableCell>
                  <TableCell>{s.styleNo ?? "—"}</TableCell>
                  <TableCell className="text-xs text-muted-foreground tabular-nums whitespace-nowrap">
                    {formatDate(s.plannedShipDate)}
                  </TableCell>
                  <TableCell>
                    {[s.countryName, s.portName].filter(Boolean).join(" / ") || "—"}
                  </TableCell>
                  <TableCell>{formatErpLabel(s.mode)}</TableCell>
                  <TableCell className="text-right font-semibold tabular-nums">
                    {s.plannedQty}
                  </TableCell>
                  <TableCell>
                    <SmartSelect
                      compact
                      allowEmpty={false}
                      aria-label={`Status for ${s.scheduleNo}`}
                      value={s.status}
                      options={["PLANNED", "READY", "SHIPPED", "DELAYED"].map((st) => ({
                        value: st,
                        label: formatErpLabel(st),
                      }))}
                      onChange={(val) => updateStatus(s, String(val))}
                    />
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
