"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { CalendarClock } from "lucide-react";
import { formatDate, formatErpLabel } from "@/lib/utils";
import { formatOrderDisplay, orderSearchText } from "@/lib/orderOptions";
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

interface TaRow {
  id: number;
  orderId: number;
  orderNo: string;
  styleNo: string;
  buyerCode: string | null;
  buyerName: string | null;
  category: string;
  description: string;
  requiredQty: string;
  plannedStart: string | null;
  plannedEnd: string | null;
  status: string;
}

export default function TimeAndActionPage() {
  const [tasks, setTasks] = useState<TaRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");
  const toast = useToast();

  async function load() {
    const res = await fetch("/api/v1/merchandising/ta");
    if (res.ok) {
      const data = await res.json();
      setTasks(data.tasks);
    }
  }

  useEffect(() => {
    fetch("/api/v1/merchandising/ta")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data) setTasks(data.tasks ?? []);
        setLoading(false);
      });
  }, []);

  async function updateStatus(task: TaRow, nextStatus: string) {
    const res = await fetch("/api/v1/merchandising/ta", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: task.id, status: nextStatus }),
    });
    if (res.ok) {
      toast.success(`Updated T&A milestone to ${formatErpLabel(nextStatus)}`);
      await load();
    } else {
      toast.error("Failed to update milestone status");
    }
  }

  const filtered = tasks
    .filter((t) => {
      if (!search.trim()) return true;
      const s = search.toLowerCase();
      return (
        orderSearchText(t).includes(s) ||
        t.category.toLowerCase().includes(s) ||
        t.description.toLowerCase().includes(s)
      );
    })
    .sort((a, b) => {
      const cmp = (a.plannedEnd ?? "").localeCompare(b.plannedEnd ?? "") || a.id - b.id;
      return sortDir === "asc" ? cmp : -cmp;
    });

  return (
    <div className="flex flex-col gap-5">
      <PageHeader title="Time & Action" />

      <RecordsToolbar
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search order, style, category, milestone..."
        count={filtered.length}
        sortDir={sortDir}
        sortLabel={sortDir === "asc" ? "Earliest due" : "Latest due"}
        onToggleSort={() => setSortDir((d) => (d === "asc" ? "desc" : "asc"))}
      />

      <TableContainer>
        {loading ? (
          <TableSkeleton rows={5} cols={5} />
        ) : filtered.length === 0 ? (
          <Empty
            icon={<CalendarClock />}
            title="No T&A milestones found"
            description="Add milestones inside any Buyer Order under the Time & Action tab."
          />
        ) : (
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead>Order</TableHead>
                <TableHead>Category</TableHead>
                <TableHead>Milestone</TableHead>
                <TableHead>Planned Window</TableHead>
                <TableHead className="w-40">Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((t) => (
                <TableRow key={t.id}>
                  <TableCell>
                    <Link
                      href={`/merchandising/orders/${t.orderId}?tab=ta`}
                      className="text-xs font-semibold text-link hover:underline"
                    >
                      {formatOrderDisplay(t)}
                    </Link>
                    <div className="font-mono text-[11px] text-muted-foreground">{t.orderNo}</div>
                  </TableCell>
                  <TableCell className="text-xs font-medium text-muted-foreground">
                    {formatErpLabel(t.category)}
                  </TableCell>
                  <TableCell className="font-medium text-foreground">
                    {t.description}
                  </TableCell>
                  <TableCell className="text-xs text-muted-foreground tabular-nums whitespace-nowrap">
                    {formatDate(t.plannedStart)} → {formatDate(t.plannedEnd)}
                  </TableCell>
                  <TableCell>
                    <SmartSelect
                      compact
                      allowEmpty={false}
                      aria-label={`Status for ${t.description}`}
                      value={t.status}
                      options={["PENDING", "IN_PROGRESS", "COMPLETED", "DELAYED"].map(
                        (st) => ({
                          value: st,
                          label: formatErpLabel(st),
                        })
                      )}
                      onChange={(val) => updateStatus(t, String(val))}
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
