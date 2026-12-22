"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ClipboardList, Printer } from "lucide-react";
import { formatDate, formatErpLabel, formatNumber } from "@/lib/utils";
import { formatOrderDisplay, orderSearchText } from "@/lib/orderOptions";
import { SmartSelect } from "@/components/ui/SmartSelect";
import { useToast } from "@/components/ui/ToastProvider";
import { PageHeader } from "@/components/ui/page-header";
import { buttonVariants } from "@/components/ui/button";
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

interface JobOrderRow {
  id: number;
  jobNo: string;
  jobDate: string;
  agreedDeliveryDate: string | null;
  jobType: string;
  isInside: boolean;
  partyName: string | null;
  lineName: string | null;
  orderNo: string | null;
  styleNo: string | null;
  buyerCode: string | null;
  buyerName: string | null;
  processName: string | null;
  ratePerPc: string;
  status: string;
  version: number;
  items: { qtyPcs: number }[];
}

export default function ProductionJobOrdersPage() {
  const [jobOrders, setJobOrders] = useState<JobOrderRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [sortDir, setSortDir] = useState<"desc" | "asc">("desc");
  const toast = useToast();

  async function reload() {
    const res = await fetch("/api/v1/production/job-orders");
    if (res.ok) setJobOrders((await res.json()).jobOrders);
  }

  useEffect(() => {
    fetch("/api/v1/production/job-orders")
      .then((r) => (r.ok ? r.json() : null))
      .then((jData) => {
        if (jData) setJobOrders(jData.jobOrders ?? []);
        setLoading(false);
      });
  }, []);

  async function updateStatus(job: JobOrderRow, status: string) {
    const res = await fetch("/api/v1/production/job-orders", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: job.id, version: job.version, status }),
    });
    const data = await res.json();
    if (!res.ok) {
      toast.error(data.error ?? "Failed to update status");
      return;
    }
    toast.success(`${job.jobNo} updated to ${formatErpLabel(status)}`);
    await reload();
  }

  const filtered = jobOrders
    .filter((j) => {
      if (!search.trim()) return true;
      const s = search.toLowerCase();
      return (
        j.jobNo.toLowerCase().includes(s) ||
        orderSearchText(j).includes(s) ||
        (j.partyName ?? "").toLowerCase().includes(s) ||
        (j.lineName ?? "").toLowerCase().includes(s) ||
        (j.processName ?? "").toLowerCase().includes(s)
      );
    })
    .sort((a, b) => {
      const cmp = a.jobDate.localeCompare(b.jobDate) || a.id - b.id;
      return sortDir === "asc" ? cmp : -cmp;
    });

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Cutting & CMT Work Orders"
        actions={<NewEntryLink href="/production/job-orders/new" label="New Work Order" />}
      />

      <RecordsToolbar
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search job no, order, line/party, process..."
        count={filtered.length}
        sortDir={sortDir}
        onToggleSort={() => setSortDir((d) => (d === "asc" ? "desc" : "asc"))}
      />

      <TableContainer>
        {loading ? (
          <TableSkeleton rows={5} cols={9} />
        ) : filtered.length === 0 ? (
          <Empty
            icon={<ClipboardList />}
            title="No production work orders found"
            description="Assign a cutting or CMT work order to an in-house line or job worker."
            action={<NewEntryLink href="/production/job-orders/new" label="New Work Order" />}
          />
        ) : (
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead>Job No</TableHead>
                <TableHead>Date</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Line / Party</TableHead>
                <TableHead>Order</TableHead>
                <TableHead>Process</TableHead>
                <TableHead className="text-right">Qty Pcs</TableHead>
                <TableHead className="text-right">Rate/Pc</TableHead>
                <TableHead className="w-36">Status</TableHead>
                <TableHead className="text-right">Print</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((j) => {
                const totalPcs = j.items.reduce((s, i) => s + i.qtyPcs, 0);
                return (
                  <TableRow key={j.id}>
                    <TableCell className="font-mono text-xs font-semibold">{j.jobNo}</TableCell>
                    <TableCell className="text-xs text-muted-foreground tabular-nums whitespace-nowrap">
                      {formatDate(j.jobDate)}
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {formatErpLabel(j.jobType)}
                    </TableCell>
                    <TableCell>{j.isInside ? j.lineName ?? "In-House" : j.partyName ?? "—"}</TableCell>
                    <TableCell className="text-xs font-medium text-foreground">
                      {formatOrderDisplay(j)}
                    </TableCell>
                    <TableCell>{j.processName}</TableCell>
                    <TableCell className="text-right font-semibold tabular-nums">
                      {totalPcs}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      ₹{formatNumber(j.ratePerPc, 2)}
                    </TableCell>
                    <TableCell>
                      <SmartSelect
                        compact
                        allowEmpty={false}
                        aria-label={`Status for ${j.jobNo}`}
                        value={j.status}
                        options={["OPEN", "IN_PROGRESS", "COMPLETED", "CLOSED"].map((st) => ({
                          value: st,
                          label: formatErpLabel(st),
                        }))}
                        onChange={(val) => updateStatus(j, String(val))}
                      />
                    </TableCell>
                    <TableCell className="text-right whitespace-nowrap">
                      <Link
                        href={`/production/job-orders/${j.id}/print`}
                        className={buttonVariants({ variant: "outline", size: "xs" })}
                      >
                        <Printer data-icon="inline-start" /> A4 Order
                      </Link>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        )}
      </TableContainer>
    </div>
  );
}
