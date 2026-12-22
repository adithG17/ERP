import Link from "next/link";
import { and, desc, eq, ne, sql } from "drizzle-orm";
import {
  ClipboardList,
  FlaskConical,
  Calculator,
  CalendarClock,
  Plus,
  ArrowRight,
  CheckCircle2,
  AlertTriangle,
  Scissors,
  Truck,
  Receipt,
  Users,
} from "lucide-react";
import { db } from "@/core/db";
import {
  orderBudgets,
  orders,
  orderTaTasks,
  sampleOrders,
} from "@/modules/03-merchandising/schema";
import { pieceLedger } from "@/modules/06-production-cmt/schema";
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
import { Card, CardHeader, CardTitle } from "@/components/ui/card";
import { Empty } from "@/components/ui/empty";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const [orderStats] = await db
    .select({
      totalOrders: sql<number>`count(*)::int`,
      totalOrderQty: sql<number>`coalesce(sum(${orders.totalOrderQty}), 0)::int`,
      totalProdQty: sql<number>`coalesce(sum(${orders.totalProdQty}), 0)::int`,
    })
    .from(orders)
    .where(ne(orders.status, "ARCHIVED"));

  const [sampleStats] = await db
    .select({
      openSamples: sql<number>`count(*) filter (where ${sampleOrders.status} in ('OPEN', 'IN_PROGRESS'))::int`,
    })
    .from(sampleOrders);

  const [budgetStats] = await db
    .select({
      pendingApprovals: sql<number>`count(*) filter (where ${orderBudgets.status} = 'SUBMITTED')::int`,
      approvedCount: sql<number>`count(*) filter (where ${orderBudgets.status} = 'APPROVED')::int`,
    })
    .from(orderBudgets)
    .innerJoin(orders, eq(orderBudgets.orderId, orders.id))
    .where(ne(orders.status, "ARCHIVED"));

  const [taStats] = await db
    .select({
      pendingTasks: sql<number>`count(*) filter (where ${orderTaTasks.status} in ('PENDING', 'IN_PROGRESS', 'DELAYED'))::int`,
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

  const recentOrders = await db
    .select({
      id: orders.id,
      orderNo: orders.orderNo,
      styleNo: orders.styleNo,
      deliveryDate: orders.deliveryDate,
      totalOrderQty: orders.totalOrderQty,
      status: orders.status,
      budgetStatus: orders.budgetStatus,
      buyerCode: parties.code,
      buyerName: parties.name,
    })
    .from(orders)
    .leftJoin(parties, eq(orders.buyerId, parties.id))
    .where(ne(orders.status, "ARCHIVED"))
    .orderBy(desc(orders.createdAt))
    .limit(6);

  const pendingBudgets = await db
    .select({
      id: orderBudgets.id,
      orderId: orders.id,
      orderNo: orders.orderNo,
      styleNo: orders.styleNo,
      buyerCode: parties.code,
      buyerName: parties.name,
      totalSalesValue: orderBudgets.totalSalesValue,
      totalBudgetCost: orderBudgets.totalBudgetCost,
      estimatedProfit: orderBudgets.estimatedProfit,
    })
    .from(orderBudgets)
    .innerJoin(orders, eq(orderBudgets.orderId, orders.id))
    .leftJoin(parties, eq(orders.buyerId, parties.id))
    .where(and(eq(orderBudgets.status, "SUBMITTED"), ne(orders.status, "ARCHIVED")))
    .limit(5);

  const outstandingNum = Number(billStats?.outstandingAmt ?? 0);

  const metrics = [
    {
      label: "Buyer Orders",
      raw: orderStats?.totalOrders ?? 0,
      value: String(orderStats?.totalOrders ?? 0),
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
      label: "Budget Approvals",
      raw: budgetStats?.pendingApprovals ?? 0,
      value: String(budgetStats?.pendingApprovals ?? 0),
      sub: `${budgetStats?.approvedCount ?? 0} approved`,
      icon: Calculator,
      href: "/merchandising/budgets",
      attention: (budgetStats?.pendingApprovals ?? 0) > 0,
    },
    {
      label: "Open T&A Tasks",
      raw: taStats?.pendingTasks ?? 0,
      value: String(taStats?.pendingTasks ?? 0),
      sub: "Milestones to track",
      icon: CalendarClock,
      href: "/merchandising/ta",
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
                <span className="text-xs font-medium text-muted-foreground leading-tight flex items-center gap-1.5">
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

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5 items-start">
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
              description="Add a buyer in Master Data and create your first order to begin tracking."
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

        {/* Budget Approval Queue */}
        <Card className="overflow-hidden">
          <CardHeader className="flex-row items-center justify-between py-3 px-4">
            <CardTitle className="flex items-center gap-2">
              Budget Approvals
              {pendingBudgets.length > 0 && (
                <Badge variant="warning">{pendingBudgets.length}</Badge>
              )}
            </CardTitle>
            <Link
              href="/merchandising/budgets"
              className="text-xs font-medium text-link hover:underline"
            >
              Queue
            </Link>
          </CardHeader>
          {pendingBudgets.length === 0 ? (
            <Empty
              icon={<CheckCircle2 className="text-success" />}
              title="All caught up"
              description="No submitted budgets are waiting for approval."
              className="py-8"
            />
          ) : (
            <div className="divide-y divide-border">
              {pendingBudgets.map((b) => (
                <Link
                  key={b.id}
                  href={`/merchandising/orders/${b.orderId}?tab=budget`}
                  className="flex flex-col gap-1 px-4 py-3 transition-colors hover:bg-muted/40"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-link truncate">
                      {formatOrderDisplay(b)}
                    </span>
                    <Badge variant="warning">
                      <AlertTriangle className="size-3" /> Pending
                    </Badge>
                  </div>
                  <div className="text-xs text-muted-foreground tabular-nums">
                    {b.orderNo} · Est. Profit ₹{formatNumber(b.estimatedProfit)}
                  </div>
                </Link>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
