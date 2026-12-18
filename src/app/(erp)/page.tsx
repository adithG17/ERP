import Link from "next/link";
import { desc, eq, sql } from "drizzle-orm";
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
import { formatDate, formatNumber } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const [orderStats] = await db
    .select({
      totalOrders: sql<number>`count(*)::int`,
      totalOrderQty: sql<number>`coalesce(sum(${orders.totalOrderQty}), 0)::int`,
      totalProdQty: sql<number>`coalesce(sum(${orders.totalProdQty}), 0)::int`,
    })
    .from(orders);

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
    .from(orderBudgets);

  const [taStats] = await db
    .select({
      pendingTasks: sql<number>`count(*) filter (where ${orderTaTasks.status} in ('PENDING', 'IN_PROGRESS', 'DELAYED'))::int`,
    })
    .from(orderTaTasks);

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
      buyerName: parties.name,
    })
    .from(orders)
    .leftJoin(parties, eq(orders.buyerId, parties.id))
    .orderBy(desc(orders.createdAt))
    .limit(6);

  const pendingBudgets = await db
    .select({
      id: orderBudgets.id,
      orderId: orders.id,
      orderNo: orders.orderNo,
      styleNo: orders.styleNo,
      totalSalesValue: orderBudgets.totalSalesValue,
      totalBudgetCost: orderBudgets.totalBudgetCost,
      estimatedProfit: orderBudgets.estimatedProfit,
    })
    .from(orderBudgets)
    .innerJoin(orders, eq(orderBudgets.orderId, orders.id))
    .where(eq(orderBudgets.status, "SUBMITTED"))
    .limit(5);

  const cards = [
    {
      label: "Buyer Orders",
      value: orderStats?.totalOrders ?? 0,
      sub: `${formatNumber(orderStats?.totalOrderQty ?? 0, 0)} pcs ordered`,
      icon: ClipboardList,
      href: "/merchandising/orders",
      color: "text-blue-700 bg-blue-50",
    },
    {
      label: "Open Samples",
      value: sampleStats?.openSamples ?? 0,
      sub: "Active development",
      icon: FlaskConical,
      href: "/merchandising/samples",
      color: "text-indigo-700 bg-indigo-50",
    },
    {
      label: "Budget Approvals",
      value: budgetStats?.pendingApprovals ?? 0,
      sub: `${budgetStats?.approvedCount ?? 0} approved`,
      icon: Calculator,
      href: "/merchandising/budgets",
      color: "text-amber-700 bg-amber-50",
    },
    {
      label: "Open T&A Tasks",
      value: taStats?.pendingTasks ?? 0,
      sub: "Milestones to track",
      icon: CalendarClock,
      href: "/merchandising/ta",
      color: "text-emerald-700 bg-emerald-50",
    },
    {
      label: "Floor WIP Pcs",
      value: wipStats?.wipPcs ?? 0,
      sub: "Live piece ledger balance",
      icon: Scissors,
      href: "/production/pieces",
      color: "text-purple-700 bg-purple-50",
    },
    {
      label: "Shipped Garments",
      value: shipStats?.shippedPcs ?? 0,
      sub: `${shipStats?.totalShipments ?? 0} dispatch(es)`,
      icon: Truck,
      href: "/dispatch/shipments",
      color: "text-cyan-700 bg-cyan-50",
    },
    {
      label: "Open Bills Balance",
      value: `₹${formatNumber(billStats?.outstandingAmt ?? 0, 0)}`,
      sub: `${billStats?.unpaidBills ?? 0} bill(s) open`,
      icon: Receipt,
      href: "/accounting/ledgers",
      color: "text-rose-700 bg-rose-50",
    },
    {
      label: "Workforce Strength",
      value: empStats?.activeEmployees ?? 0,
      sub: "Workers & staff active",
      icon: Users,
      href: "/hr/employees",
      color: "text-teal-700 bg-teal-50",
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900">
            Garment ERP Executive Overview
          </h1>
          <p className="text-sm text-slate-500">
            Unified 10-Module Operations: Merchandising, Yarn/Fabric, Stores, Production, Dispatch, Billing, Accounts &amp; HR
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href="/merchandising/samples"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <Plus className="h-4 w-4" />
            New Sample
          </Link>
          <Link
            href="/merchandising/orders/new"
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-sm font-semibold text-white hover:bg-slate-800"
          >
            <Plus className="h-4 w-4" />
            New Buyer Order
          </Link>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {cards.map((c) => {
          const Icon = c.icon;
          return (
            <Link
              key={c.label}
              href={c.href}
              className="rounded-xl border border-slate-200 bg-white p-4 hover:border-slate-300 transition-colors"
            >
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-medium text-slate-500">
                  {c.label}
                </span>
                <span className={`rounded-lg p-2 ${c.color}`}>
                  <Icon className="h-4 w-4" />
                </span>
              </div>
              <div className="text-2xl font-bold text-slate-900">{c.value}</div>
              <div className="text-xs text-slate-500 mt-1">{c.sub}</div>
            </Link>
          );
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Recent Orders */}
        <div className="lg:col-span-2 rounded-xl border border-slate-200 bg-white">
          <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
            <h2 className="text-sm font-semibold text-slate-900">
              Recent Buyer Orders
            </h2>
            <Link
              href="/merchandising/orders"
              className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:underline"
            >
              View all <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          {recentOrders.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">
              No buyer orders yet. Start by adding a buyer in{" "}
              <Link href="/masters/parties" className="text-blue-700 underline">
                Master Data
              </Link>{" "}
              and creating your first order.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {recentOrders.map((o) => (
                <Link
                  key={o.id}
                  href={`/merchandising/orders/${o.id}`}
                  className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 px-4 py-3 hover:bg-slate-50"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-sm text-slate-900">
                        {o.orderNo}
                      </span>
                      <span className="text-xs text-slate-500">
                        • {o.styleNo}
                      </span>
                    </div>
                    <div className="text-xs text-slate-500">
                      Buyer: {o.buyerName ?? "—"} • Del: {formatDate(o.deliveryDate)}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold text-slate-800">
                      {formatNumber(o.totalOrderQty, 0)} pcs
                    </span>
                    <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-700">
                      {o.status}
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>

        {/* Mobile-Friendly Budget Approval Queue */}
        <div className="rounded-xl border border-slate-200 bg-white">
          <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
            <h2 className="text-sm font-semibold text-slate-900">
              Pending Budget Approvals
            </h2>
            <Link
              href="/merchandising/budgets"
              className="text-xs font-medium text-blue-700 hover:underline"
            >
              Queue
            </Link>
          </div>
          {pendingBudgets.length === 0 ? (
            <div className="p-6 text-center text-sm text-slate-500 flex flex-col items-center gap-2">
              <CheckCircle2 className="h-6 w-6 text-emerald-500" />
              No budgets waiting for approval.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {pendingBudgets.map((b) => (
                <Link
                  key={b.id}
                  href={`/merchandising/orders/${b.orderId}?tab=budget`}
                  className="block px-4 py-3 hover:bg-slate-50"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-sm text-slate-900">
                      {b.orderNo}
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-800">
                      <AlertTriangle className="h-3 w-3" /> Pending
                    </span>
                  </div>
                  <div className="text-xs text-slate-500 mt-1">
                    Style {b.styleNo} • Profit ₹{formatNumber(b.estimatedProfit)}
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
