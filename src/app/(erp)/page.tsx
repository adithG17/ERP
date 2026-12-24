import Link from "next/link";
import { and, asc, desc, eq, inArray, ne, notInArray, sql } from "drizzle-orm";
import {
  ClipboardList,
  FlaskConical,
  ShoppingCart,
  CalendarClock,
  Plus,
  ArrowRight,
  Scissors,
  Truck,
  Receipt,
  Users,
  ShieldCheck,
  Layers,
} from "lucide-react";
import { db } from "@/core/db";
import {
  orders,
  orderTaTasks,
  sampleOrders,
} from "@/modules/03-merchandising/schema";
import {
  jobWorkDcItems,
  jobWorkDcs,
  yarnFabricPrograms,
} from "@/modules/04-yarn-fabric/schema";
import { purchaseOrders } from "@/modules/05-procurement-stores/schema";
import {
  cuttingEntryPcs,
  pieceLedger,
  qualityInspections,
} from "@/modules/06-production-cmt/schema";
import { shipments } from "@/modules/07-dispatch/schema";
import { bills } from "@/modules/08-billing/schema";
import { employees } from "@/modules/10-hr-payroll/schema";
import { parties } from "@/modules/02-masters/schema";
import { cn, formatDate, formatNumber } from "@/lib/utils";
import { formatOrderDisplay } from "@/lib/orderOptions";
import { PageHeader } from "@/components/ui/page-header";
import { buttonVariants } from "@/components/ui/button";
import { StatusBadge, Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Empty } from "@/components/ui/empty";

export const dynamic = "force-dynamic";

const STATUS_BAR_META = [
  { key: "DRAFT", label: "Draft", bar: "bg-muted-foreground/45" },
  { key: "CONFIRMED", label: "Confirmed", bar: "bg-info" },
  { key: "IN_PRODUCTION", label: "In Production", bar: "bg-warning" },
  { key: "CLOSED", label: "Closed", bar: "bg-success" },
  { key: "CANCELLED", label: "Cancelled", bar: "bg-destructive" },
] as const;

function getDaysUntil(dateStr: string): number {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const target = new Date(`${dateStr}T00:00:00`);
  return Math.round((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
}

export default async function DashboardPage() {
  const [orderStats] = await db
    .select({
      totalOrders: sql<number>`count(*)::int`,
      totalOrderQty: sql<number>`coalesce(sum(${orders.totalOrderQty}), 0)::int`,
    })
    .from(orders)
    .where(ne(orders.status, "ARCHIVED"));

  const statusRows = await db
    .select({
      status: orders.status,
      count: sql<number>`count(*)::int`,
    })
    .from(orders)
    .where(ne(orders.status, "ARCHIVED"))
    .groupBy(orders.status);

  const [sampleStats] = await db
    .select({
      openSamples: sql<number>`count(*) filter (where ${sampleOrders.status} in ('OPEN', 'IN_PROGRESS'))::int`,
    })
    .from(sampleOrders);

  const [poStats] = await db
    .select({
      openPos: sql<number>`count(*)::int`,
      openPoValue: sql<string>`coalesce(sum(${purchaseOrders.netAmount}), 0)::text`,
    })
    .from(purchaseOrders)
    .where(notInArray(purchaseOrders.status, ["CLOSED", "CANCELLED", "REJECTED"]));

  const [taStats] = await db
    .select({
      pendingTasks: sql<number>`count(*) filter (where ${orderTaTasks.status} in ('PENDING', 'IN_PROGRESS', 'DELAYED'))::int`,
      delayedTasks: sql<number>`count(*) filter (where ${orderTaTasks.status} = 'DELAYED')::int`,
    })
    .from(orderTaTasks)
    .innerJoin(orders, eq(orderTaTasks.orderId, orders.id))
    .where(ne(orders.status, "ARCHIVED"));

  const [wipStats] = await db
    .select({
      wipPcs: sql<number>`coalesce(sum(${pieceLedger.qtyDelta}), 0)::int`,
    })
    .from(pieceLedger);

  const [shipStats] = await db
    .select({
      totalShipments: sql<number>`count(*)::int`,
      shippedPcs: sql<number>`coalesce(sum(${shipments.totalPcs}), 0)::int`,
    })
    .from(shipments);

  const [billStats] = await db
    .select({
      unpaidBills: sql<number>`count(*) filter (where ${bills.status} in ('PASSED', 'PARTIAL'))::int`,
      outstandingAmt: sql<string>`coalesce(sum(greatest(0, ${bills.netAmount} - ${bills.paidAmount})) filter (where ${bills.status} in ('PASSED', 'PARTIAL')), 0)::text`,
    })
    .from(bills);

  const [empStats] = await db
    .select({
      activeEmployees: sql<number>`count(*) filter (where ${employees.isActive} = true)::int`,
    })
    .from(employees);

  const [programStats] = await db
    .select({
      openPrograms: sql<number>`count(*)::int`,
    })
    .from(yarnFabricPrograms)
    .where(inArray(yarnFabricPrograms.status, ["OPEN", "ISSUED", "PARTIAL"]));

  const [openDcStats] = await db
    .select({
      openDcs: sql<number>`count(distinct ${jobWorkDcs.id})::int`,
      outwardKgs: sql<string>`coalesce(sum(${jobWorkDcItems.netWeightKgs}), 0)::text`,
    })
    .from(jobWorkDcs)
    .leftJoin(jobWorkDcItems, eq(jobWorkDcItems.dcId, jobWorkDcs.id))
    .where(
      and(
        eq(jobWorkDcs.direction, "OUTWARD"),
        inArray(jobWorkDcs.status, ["ISSUED", "PARTIAL_REC"])
      )
    );

  const [qcStats] = await db
    .select({
      totalChecked: sql<number>`coalesce(sum(${qualityInspections.checkedQty}), 0)::int`,
      totalPassed: sql<number>`coalesce(sum(${qualityInspections.passedQty}), 0)::int`,
      flaggedCount: sql<number>`count(*) filter (where ${qualityInspections.result} in ('HOLD', 'FAIL'))::int`,
    })
    .from(qualityInspections);

  const [cutStats] = await db
    .select({
      totalCutPcs: sql<number>`coalesce(sum(${cuttingEntryPcs.cutQty}), 0)::int`,
    })
    .from(cuttingEntryPcs);

  const recentOrders = await db
    .select({
      id: orders.id,
      orderNo: orders.orderNo,
      styleNo: orders.styleNo,
      deliveryDate: orders.deliveryDate,
      totalOrderQty: orders.totalOrderQty,
      status: orders.status,
      buyerCode: parties.code,
      buyerName: parties.name,
    })
    .from(orders)
    .leftJoin(parties, eq(orders.buyerId, parties.id))
    .where(ne(orders.status, "ARCHIVED"))
    .orderBy(desc(orders.createdAt))
    .limit(6);

  const upcomingDeliveries = await db
    .select({
      id: orders.id,
      orderNo: orders.orderNo,
      styleNo: orders.styleNo,
      deliveryDate: orders.deliveryDate,
      totalOrderQty: orders.totalOrderQty,
      status: orders.status,
      buyerCode: parties.code,
      buyerName: parties.name,
    })
    .from(orders)
    .leftJoin(parties, eq(orders.buyerId, parties.id))
    .where(notInArray(orders.status, ["CLOSED", "CANCELLED", "ARCHIVED"]))
    .orderBy(asc(orders.deliveryDate))
    .limit(5);

  const outstandingNum = Number(billStats?.outstandingAmt ?? 0);
  const openPoValueNum = Number(poStats?.openPoValue ?? 0);
  const outwardKgsNum = Number(openDcStats?.outwardKgs ?? 0);
  const totalOrdersCount = orderStats?.totalOrders ?? 0;
  const totalCheckedPcs = qcStats?.totalChecked ?? 0;
  const passRatePct =
    totalCheckedPcs > 0
      ? Math.round(((qcStats?.totalPassed ?? 0) / totalCheckedPcs) * 1000) / 10
      : null;

  const statusCountMap = new Map<string, number>();
  for (const row of statusRows) {
    statusCountMap.set(row.status, row.count);
  }

  const metrics = [
    {
      label: "Buyer Orders",
      raw: totalOrdersCount,
      value: String(totalOrdersCount),
      sub: `${formatNumber(orderStats?.totalOrderQty ?? 0, 0)} pcs ordered`,
      icon: ClipboardList,
      href: "/merchandising/orders",
    },
    {
      label: "Open Samples",
      raw: sampleStats?.openSamples ?? 0,
      value: String(sampleStats?.openSamples ?? 0),
      sub: "Active development",
      icon: FlaskConical,
      href: "/merchandising/samples",
    },
    {
      label: "Open POs",
      raw: poStats?.openPos ?? 0,
      value: String(poStats?.openPos ?? 0),
      sub: `₹${formatNumber(openPoValueNum, 0)} value`,
      icon: ShoppingCart,
      href: "/procurement/pos",
    },
    {
      label: "Open T&A Tasks",
      raw: taStats?.pendingTasks ?? 0,
      value: String(taStats?.pendingTasks ?? 0),
      sub:
        (taStats?.delayedTasks ?? 0) > 0
          ? `${taStats?.delayedTasks} delayed`
          : "Milestones to track",
      icon: CalendarClock,
      href: "/merchandising/ta",
      attention: (taStats?.delayedTasks ?? 0) > 0,
    },
    {
      label: "Floor WIP Pcs",
      raw: wipStats?.wipPcs ?? 0,
      value: formatNumber(wipStats?.wipPcs ?? 0, 0),
      sub: "Live piece ledger",
      icon: Scissors,
      href: "/production/pieces",
    },
    {
      label: "Shipped Garments",
      raw: shipStats?.shippedPcs ?? 0,
      value: formatNumber(shipStats?.shippedPcs ?? 0, 0),
      sub: `${shipStats?.totalShipments ?? 0} dispatches`,
      icon: Truck,
      href: "/dispatch/shipments",
    },
    {
      label: "Open Bills",
      raw: outstandingNum,
      value: `₹${formatNumber(outstandingNum, 0)}`,
      sub: `${billStats?.unpaidBills ?? 0} unpaid`,
      icon: Receipt,
      href: "/accounting/ledgers",
      attention: (billStats?.unpaidBills ?? 0) > 0,
    },
    {
      label: "Active Staff",
      raw: empStats?.activeEmployees ?? 0,
      value: String(empStats?.activeEmployees ?? 0),
      sub: "Workers & staff",
      icon: Users,
      href: "/hr/employees",
    },
  ];

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Executive Overview"
        actions={
          <>
            <Link
              href="/merchandising/samples"
              className={buttonVariants({ variant: "outline", size: "sm" })}
            >
              <Plus data-icon="inline-start" />
              New Sample
            </Link>
            <Link
              href="/merchandising/orders/new"
              className={buttonVariants({ variant: "default", size: "sm" })}
            >
              <Plus data-icon="inline-start" />
              New Buyer Order
            </Link>
          </>
        }
      />

      {/* Unified Metrics Strip — quiet chrome, hairline grid, aligned baselines */}
      <section
        aria-label="Key operational metrics"
        className="grid grid-cols-2 md:grid-cols-4 gap-px overflow-hidden rounded-lg border border-border bg-border shadow-xs"
      >
        {metrics.map((m) => {
          const Icon = m.icon;
          const isZero = m.raw === 0;
          return (
            <Link
              key={m.label}
              href={m.href}
              className="group flex flex-col justify-between gap-2 bg-card p-3.5 sm:p-4 transition-colors hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
            >
              <div className="flex items-start justify-between gap-2 min-h-[1.25rem]">
                <span className="min-w-0 text-xs font-medium text-muted-foreground leading-tight flex items-center gap-1.5">
                  <span className="truncate">{m.label}</span>
                  {m.attention && (
                    <span
                      className="size-1.5 shrink-0 rounded-full bg-warning"
                      aria-label="Needs attention"
                    />
                  )}
                </span>
                <Icon className="size-4 shrink-0 text-muted-foreground/70 group-hover:text-foreground transition-colors" />
              </div>
              <div className="flex flex-col gap-0.5">
                <span
                  className={cn(
                    "text-xl sm:text-2xl font-semibold tracking-tight tabular-nums leading-none",
                    isZero ? "text-muted-foreground/65" : "text-foreground"
                  )}
                >
                  {m.value}
                </span>
                <span className="text-[11px] text-muted-foreground truncate mt-1">
                  {m.sub}
                </span>
              </div>
            </Link>
          );
        })}
      </section>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
        {/* Recent Orders Table */}
        <TableContainer className="xl:col-span-2">
          <div className="flex items-center justify-between border-b border-border px-4 py-3">
            <h2 className="text-sm font-semibold text-foreground">Recent Buyer Orders</h2>
            <Link
              href="/merchandising/orders"
              className="inline-flex items-center gap-1 text-xs font-medium text-link hover:underline"
            >
              View all <ArrowRight className="size-3.5" />
            </Link>
          </div>
          {recentOrders.length === 0 ? (
            <Empty
              icon={<ClipboardList />}
              title="No buyer orders yet"
              action={
                <Link
                  href="/merchandising/orders/new"
                  className={buttonVariants({ size: "sm" })}
                >
                  <Plus data-icon="inline-start" /> New Buyer Order
                </Link>
              }
            />
          ) : (
            <>
              <div className="hidden sm:block">
                <Table>
                  <TableHeader>
                    <TableRow className="hover:bg-transparent">
                      <TableHead>Buyer · Style</TableHead>
                      <TableHead>Buyer / Order Ref</TableHead>
                      <TableHead>Delivery</TableHead>
                      <TableHead className="text-right">Qty (pcs)</TableHead>
                      <TableHead>Status</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {recentOrders.map((o) => (
                      <TableRow key={o.id}>
                        <TableCell>
                          <Link
                            href={`/merchandising/orders/${o.id}`}
                            className="text-sm font-semibold text-link hover:underline whitespace-nowrap"
                          >
                            {formatOrderDisplay(o)}
                          </Link>
                        </TableCell>
                        <TableCell className="min-w-0">
                          <div className="text-sm font-medium text-foreground truncate">
                            {o.buyerName ?? "—"}
                          </div>
                          <div className="font-mono text-[11px] text-muted-foreground truncate">
                            {o.orderNo}
                          </div>
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground whitespace-nowrap tabular-nums">
                          {formatDate(o.deliveryDate)}
                        </TableCell>
                        <TableCell className="text-right font-semibold tabular-nums whitespace-nowrap">
                          {formatNumber(o.totalOrderQty, 0)}
                        </TableCell>
                        <TableCell>
                          <StatusBadge status={o.status} />
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>

              <div className="sm:hidden divide-y divide-border">
                {recentOrders.map((o) => (
                  <Link
                    key={o.id}
                    href={`/merchandising/orders/${o.id}`}
                    className="flex flex-col gap-1.5 px-4 py-3 hover:bg-muted/40 transition-colors"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-link truncate">
                        {formatOrderDisplay(o)}
                      </span>
                      <StatusBadge status={o.status} />
                    </div>
                    <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
                      <span className="truncate">
                        {o.buyerName ?? "—"} · {o.orderNo}
                      </span>
                      <span className="font-semibold text-foreground tabular-nums shrink-0">
                        {formatNumber(o.totalOrderQty, 0)} pcs
                      </span>
                    </div>
                  </Link>
                ))}
              </div>
            </>
          )}
        </TableContainer>

        {/* Upcoming Deliveries */}
        <Card className="overflow-hidden">
          <CardHeader className="flex-row items-center justify-between py-3 px-4 border-b border-border">
            <CardTitle className="flex items-center gap-2">
              Upcoming Deliveries
            </CardTitle>
            <Link
              href="/merchandising/orders"
              className="text-xs font-medium text-link hover:underline"
            >
              Orders
            </Link>
          </CardHeader>
          {upcomingDeliveries.length === 0 ? (
            <Empty
              icon={<Truck className="text-muted-foreground" />}
              title="No upcoming deliveries"
              className="py-8"
            />
          ) : (
            <div className="divide-y divide-border">
              {upcomingDeliveries.map((o) => {
                const days = getDaysUntil(o.deliveryDate);
                const badgeVariant =
                  days < 0 ? "destructive" : days <= 7 ? "warning" : "secondary";
                const badgeText =
                  days < 0
                    ? `${Math.abs(days)}d overdue`
                    : days === 0
                      ? "Due today"
                      : `${days}d left`;
                return (
                  <Link
                    key={o.id}
                    href={`/merchandising/orders/${o.id}`}
                    className="flex flex-col gap-1 px-4 py-3 transition-colors hover:bg-muted/40"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-link truncate">
                        {formatOrderDisplay(o)}
                      </span>
                      <Badge variant={badgeVariant} className="tabular-nums shrink-0">
                        {badgeText}
                      </Badge>
                    </div>
                    <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground tabular-nums">
                      <span className="truncate">{formatDate(o.deliveryDate)}</span>
                      <span className="shrink-0">{formatNumber(o.totalOrderQty, 0)} pcs</span>
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </Card>
      </div>

      {/* Operational Breakdown Row */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {/* Order Status Breakdown */}
        <Card>
          <CardHeader className="flex-row items-center justify-between py-3 px-4 border-b border-border">
            <CardTitle className="flex items-center gap-2">
              Order Status Mix
            </CardTitle>
            <Link
              href="/merchandising/orders"
              className="text-xs font-medium text-link hover:underline"
            >
              View all
            </Link>
          </CardHeader>
          <CardContent className="p-4 flex flex-col gap-2.5">
            {STATUS_BAR_META.map((s) => {
              const count = statusCountMap.get(s.key) ?? 0;
              const pct = totalOrdersCount > 0 ? (count / totalOrdersCount) * 100 : 0;
              return (
                <div key={s.key} className="flex items-center gap-3 text-xs">
                  <span className="w-24 shrink-0 text-muted-foreground">{s.label}</span>
                  <div className="flex-1 h-1.5 rounded-full bg-muted overflow-hidden">
                    <div
                      className={cn("h-full rounded-full transition-all", s.bar)}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <span className="w-8 shrink-0 text-right font-semibold tabular-nums text-foreground">
                    {count}
                  </span>
                </div>
              );
            })}
          </CardContent>
        </Card>

        {/* Yarn & Fabric Job Work */}
        <Card>
          <CardHeader className="flex-row items-center justify-between py-3 px-4 border-b border-border">
            <CardTitle className="flex items-center gap-2">
              <Layers className="size-4 text-muted-foreground" />
              Yarn &amp; Fabric Job Work
            </CardTitle>
            <Link
              href="/yarn-fabric/programs"
              className="text-xs font-medium text-link hover:underline"
            >
              Programs
            </Link>
          </CardHeader>
          <CardContent className="p-4 grid grid-cols-2 gap-4">
            <Link
              href="/yarn-fabric/programs"
              className="flex flex-col gap-1 hover:opacity-80 transition-opacity"
            >
              <span className="text-xs text-muted-foreground">Open Programs</span>
              <span className="text-2xl font-semibold tracking-tight tabular-nums text-foreground">
                {programStats?.openPrograms ?? 0}
              </span>
            </Link>
            <Link
              href="/yarn-fabric/dcs"
              className="flex flex-col gap-1 hover:opacity-80 transition-opacity"
            >
              <span className="text-xs text-muted-foreground">Outward DCs</span>
              <span className="text-2xl font-semibold tracking-tight tabular-nums text-foreground">
                {openDcStats?.openDcs ?? 0}
              </span>
              <span className="text-[11px] text-muted-foreground tabular-nums">
                {formatNumber(outwardKgsNum, 1)} kg out
              </span>
            </Link>
          </CardContent>
        </Card>

        {/* Cutting & Quality */}
        <Card>
          <CardHeader className="flex-row items-center justify-between py-3 px-4 border-b border-border">
            <CardTitle className="flex items-center gap-2">
              <ShieldCheck className="size-4 text-muted-foreground" />
              Cutting &amp; Quality
            </CardTitle>
            <Link
              href="/production/quality"
              className="text-xs font-medium text-link hover:underline"
            >
              QC Logs
            </Link>
          </CardHeader>
          <CardContent className="p-4 grid grid-cols-2 gap-4">
            <Link
              href="/production/cutting"
              className="flex flex-col gap-1 hover:opacity-80 transition-opacity"
            >
              <span className="text-xs text-muted-foreground">Total Cut Pcs</span>
              <span className="text-2xl font-semibold tracking-tight tabular-nums text-foreground">
                {formatNumber(cutStats?.totalCutPcs ?? 0, 0)}
              </span>
            </Link>
            <Link
              href="/production/quality"
              className="flex flex-col gap-1 hover:opacity-80 transition-opacity"
            >
              <span className="text-xs text-muted-foreground">QC Pass Rate</span>
              <span className="text-2xl font-semibold tracking-tight tabular-nums text-foreground">
                {passRatePct !== null ? `${passRatePct}%` : "—"}
              </span>
              <span
                className={cn(
                  "text-[11px] tabular-nums",
                  (qcStats?.flaggedCount ?? 0) > 0
                    ? "text-warning-subtle-foreground"
                    : "text-muted-foreground"
                )}
              >
                {(qcStats?.flaggedCount ?? 0) > 0
                  ? `${qcStats?.flaggedCount} hold / fail`
                  : `${formatNumber(totalCheckedPcs, 0)} pcs checked`}
              </span>
            </Link>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
