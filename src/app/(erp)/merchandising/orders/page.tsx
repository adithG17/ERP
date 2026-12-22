"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Plus, Search, Download, Printer, Trash2, RotateCcw, ClipboardList, ArrowUpDown } from "lucide-react";
import { formatDate, formatErpLabel, formatNumber } from "@/lib/utils";
import { downloadExcelSheet } from "@/core/printing/exportExcel";
import { SmartSelect } from "@/components/ui/SmartSelect";
import { useToast } from "@/components/ui/ToastProvider";
import { useConfirm } from "@/components/ui/dialog";
import { PageHeader } from "@/components/ui/page-header";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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
import { NewEntryLink } from "@/components/erp/NewEntryLink";

interface OrderListRow {
  id: number;
  orderNo: string;
  styleNo: string;
  orderDate: string;
  deliveryDate: string;
  buyerName: string | null;
  merchandiserName: string | null;
  currencySymbol: string | null;
  saleRate: string;
  totalOrderQty: number;
  totalProdQty: number;
  status: string;
  budgetStatus: string;
  version: number;
}

export default function OrdersListPage() {
  const [orders, setOrders] = useState<OrderListRow[]>([]);
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("");
  const [sortDir, setSortDir] = useState<"desc" | "asc">("desc");
  const [loading, setLoading] = useState(true);
  const toast = useToast();
  const confirm = useConfirm();

  async function archiveOrder(o: OrderListRow) {
    const ok = await confirm({
      title: `Archive order ${o.orderNo}?`,
      description:
        "It will be hidden from active lists and dropdowns, and can be restored anytime from the Archived status filter.",
      confirmLabel: "Archive Order",
      variant: "destructive",
    });
    if (!ok) return;
    const res = await fetch(`/api/v1/merchandising/orders/${o.id}`, {
      method: "DELETE",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ version: o.version }),
    });
    const data = await res.json();
    if (!res.ok) {
      toast.error(data.error ?? "Failed to archive order");
      return;
    }
    toast.success(`Order ${o.orderNo} archived`);
    await load();
  }

  async function restoreOrder(o: OrderListRow) {
    const res = await fetch(`/api/v1/merchandising/orders/${o.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "RESTORE", version: o.version }),
    });
    const data = await res.json();
    if (!res.ok) {
      toast.error(data.error ?? "Failed to restore order");
      return;
    }
    toast.success(`Order ${o.orderNo} restored`);
    await load();
  }

  async function load() {
    setLoading(true);
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    if (status) params.set("status", status);
    const res = await fetch(`/api/v1/merchandising/orders?${params.toString()}`);
    if (res.ok) {
      const data = await res.json();
      setOrders(data.orders);
    }
    setLoading(false);
  }

  useEffect(() => {
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    if (status) params.set("status", status);
    fetch(`/api/v1/merchandising/orders?${params.toString()}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data) setOrders(data.orders);
        setLoading(false);
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status]);

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Buyer Orders"
        actions={
          <>
            <Button
              variant="outline"
              size="sm"
              onClick={() =>
                downloadExcelSheet(
                  orders as unknown as Record<string, unknown>[],
                  "buyer_orders"
                )
              }
            >
              <Download data-icon="inline-start" /> Export Excel
            </Button>
            <NewEntryLink
              href="/merchandising/orders/new"
              label="New Buyer Order"
            />
          </>
        }
      />

      {/* Filters */}
      <div className="flex flex-col sm:flex-row sm:flex-wrap lg:grid lg:grid-cols-[1fr_minmax(0,26rem)_1fr] items-stretch sm:items-center gap-2.5">
        <div className="w-full sm:w-48">
          <SmartSelect
            value={status}
            aria-label="Filter by status"
            placeholder="All Statuses"
            emptyOptionLabel="All Statuses"
            options={[
              "DRAFT",
              "CONFIRMED",
              "IN_PRODUCTION",
              "CLOSED",
              "CANCELLED",
              "ARCHIVED",
            ].map((s) => ({
              value: s,
              label: formatErpLabel(s),
            }))}
            onChange={(val) => setStatus(String(val))}
          />
        </div>
        <div className="relative w-full sm:flex-1 sm:max-w-md sm:mx-auto lg:flex-none lg:w-full">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
          <Input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && load()}
            placeholder="Search order no or style no..."
            aria-label="Search orders"
            className="pl-10 pr-4 h-9 rounded-full"
          />
        </div>
        <div className="flex items-center justify-end gap-2 shrink-0">
          <Button variant="secondary" onClick={load}>
            Search
          </Button>
          <Button
            variant="outline"
            onClick={() => setSortDir((d) => (d === "asc" ? "desc" : "asc"))}
            title="Toggle sort order"
          >
            <ArrowUpDown data-icon="inline-start" />
            {sortDir === "asc" ? "Oldest first" : "Newest first"}
          </Button>
        </div>
      </div>

      {loading ? (
        <TableContainer>
          <TableSkeleton rows={6} cols={7} />
        </TableContainer>
      ) : orders.length === 0 ? (
        <div className="rounded-lg border border-border bg-card shadow-xs">
          <Empty
            icon={<ClipboardList />}
            title="No buyer orders found"
            description="Adjust your search or status filter, or create a new buyer order."
            action={
              <Link
                href="/merchandising/orders/new"
                className={buttonVariants({ size: "sm" })}
              >
                <Plus data-icon="inline-start" /> New Buyer Order
              </Link>
            }
          />
        </div>
      ) : (
        <>
          {/* Desktop Table */}
          <TableContainer className="hidden lg:block">
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead>Order No</TableHead>
                  <TableHead>Style</TableHead>
                  <TableHead>Buyer</TableHead>
                  <TableHead>Delivery</TableHead>
                  <TableHead className="text-right">Ord Qty</TableHead>
                  <TableHead className="text-right">Prod Qty</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {[...orders]
                  .sort((a, b) => {
                    const cmp = a.orderDate.localeCompare(b.orderDate) || a.id - b.id;
                    return sortDir === "asc" ? cmp : -cmp;
                  })
                  .map((o) => (
                  <TableRow key={o.id}>
                    <TableCell>
                      <Link
                        href={`/merchandising/orders/${o.id}`}
                        className="font-mono text-xs font-semibold text-link hover:underline whitespace-nowrap"
                      >
                        {o.orderNo}
                      </Link>
                    </TableCell>
                    <TableCell className="text-sm font-medium text-foreground">
                      {o.styleNo}
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {o.buyerName ?? "—"}
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground tabular-nums whitespace-nowrap">
                      {formatDate(o.deliveryDate)}
                    </TableCell>
                    <TableCell className="text-right font-semibold tabular-nums">
                      {formatNumber(o.totalOrderQty, 0)}
                    </TableCell>
                    <TableCell className="text-right text-muted-foreground tabular-nums">
                      {formatNumber(o.totalProdQty, 0)}
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={o.status} />
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center justify-end gap-1.5">
                        <Link
                          href={`/merchandising/orders/${o.id}`}
                          className={buttonVariants({ variant: "outline", size: "xs" })}
                        >
                          Open
                        </Link>
                        <Link
                          href={`/merchandising/orders/${o.id}/print`}
                          className={buttonVariants({ variant: "ghost", size: "icon-xs" })}
                          title="Print A4 Sheet"
                          aria-label={`Print ${o.orderNo}`}
                        >
                          <Printer />
                        </Link>
                        {o.status === "ARCHIVED" ? (
                          <Button
                            variant="outline"
                            size="xs"
                            onClick={() => restoreOrder(o)}
                            title="Restore Order"
                          >
                            <RotateCcw data-icon="inline-start" /> Restore
                          </Button>
                        ) : (
                          <Button
                            variant="ghost"
                            size="icon-xs"
                            onClick={() => archiveOrder(o)}
                            title="Archive Order"
                            aria-label={`Archive ${o.orderNo}`}
                            className="text-muted-foreground hover:text-destructive hover:bg-destructive-subtle"
                          >
                            <Trash2 />
                          </Button>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>

          {/* Mobile & Tablet Cards */}
          <div className="lg:hidden flex flex-col gap-3">
            {[...orders]
              .sort((a, b) => {
                const cmp = a.orderDate.localeCompare(b.orderDate) || a.id - b.id;
                return sortDir === "asc" ? cmp : -cmp;
              })
              .map((o) => (
              <div
                key={o.id}
                className="rounded-lg border border-border bg-card p-3.5 shadow-xs flex flex-col gap-2.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <Link
                    href={`/merchandising/orders/${o.id}`}
                    className="font-mono text-sm font-semibold text-link hover:underline"
                  >
                    {o.orderNo}
                  </Link>
                  <StatusBadge status={o.status} />
                </div>
                <div className="text-xs text-muted-foreground">
                  <span className="text-foreground font-medium">{o.buyerName ?? "—"}</span>
                  {" · "}Style {o.styleNo}
                </div>
                <div className="grid grid-cols-3 gap-2 rounded-md bg-muted/50 px-2.5 py-2 text-xs">
                  <div>
                    <div className="text-[10px] uppercase text-muted-foreground">Delivery</div>
                    <div className="font-medium tabular-nums">{formatDate(o.deliveryDate)}</div>
                  </div>
                  <div className="text-right">
                    <div className="text-[10px] uppercase text-muted-foreground">Ord Qty</div>
                    <div className="font-semibold tabular-nums">{formatNumber(o.totalOrderQty, 0)}</div>
                  </div>
                  <div className="text-right">
                    <div className="text-[10px] uppercase text-muted-foreground">Prod Qty</div>
                    <div className="font-medium tabular-nums text-muted-foreground">{formatNumber(o.totalProdQty, 0)}</div>
                  </div>
                </div>
                <div className="flex items-center justify-end gap-2 pt-0.5">
                  <Link
                    href={`/merchandising/orders/${o.id}/print`}
                    className={buttonVariants({ variant: "outline", size: "xs" })}
                  >
                    <Printer data-icon="inline-start" /> Print A4
                  </Link>
                  {o.status === "ARCHIVED" ? (
                    <Button variant="outline" size="xs" onClick={() => restoreOrder(o)}>
                      <RotateCcw data-icon="inline-start" /> Restore
                    </Button>
                  ) : (
                    <Button
                      variant="destructive-outline"
                      size="xs"
                      onClick={() => archiveOrder(o)}
                    >
                      <Trash2 data-icon="inline-start" /> Archive
                    </Button>
                  )}
                  <Link
                    href={`/merchandising/orders/${o.id}`}
                    className={buttonVariants({ size: "xs" })}
                  >
                    Open
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
