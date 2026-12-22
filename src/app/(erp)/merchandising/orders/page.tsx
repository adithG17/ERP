"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Plus, Search, Download, Printer } from "lucide-react";
import { formatDate, formatNumber } from "@/lib/utils";
import { downloadExcelSheet } from "@/core/printing/exportExcel";
import { SmartSelect } from "@/components/ui/SmartSelect";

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
}

export default function OrdersListPage() {
  const [orders, setOrders] = useState<OrderListRow[]>([]);
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("");
  const [loading, setLoading] = useState(true);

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
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Buyer Orders</h1>
          <p className="text-sm text-slate-500">
            Manage order quantity matrices, fabric consumption, accessory BOMs, budgets, and T&amp;A.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => downloadExcelSheet(orders as unknown as Record<string, unknown>[], "buyer_orders")}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" /> Export Excel
          </button>
          <Link
            href="/merchandising/orders/new"
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-sm font-semibold text-white hover:bg-slate-800"
          >
            <Plus className="h-4 w-4" /> New Buyer Order
          </Link>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-2">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && load()}
            placeholder="Search order no or style no..."
            className="w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 py-2 text-sm"
          />
        </div>
        <div className="w-48">
          <SmartSelect
            value={status}
            placeholder="All Statuses"
            emptyOptionLabel="All Statuses"
            options={["DRAFT", "CONFIRMED", "IN_PRODUCTION", "CLOSED", "CANCELLED"].map((s) => ({
              value: s,
              label: s,
            }))}
            onChange={(val) => setStatus(String(val))}
          />
        </div>
        <button
          onClick={load}
          className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white cursor-pointer"
        >
          Search
        </button>
      </div>

      {loading ? (
        <div className="p-8 text-center text-sm text-slate-500">Loading orders...</div>
      ) : orders.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          No buyer orders found. Click &ldquo;New Buyer Order&rdquo; to create one.
        </div>
      ) : (
        <>
          {/* Desktop Table */}
          <div className="hidden md:block rounded-xl border border-slate-200 bg-white overflow-hidden">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-left text-xs text-slate-500">
                  <th className="py-2.5 px-4">Order No</th>
                  <th className="py-2.5 px-4">Style</th>
                  <th className="py-2.5 px-4">Buyer</th>
                  <th className="py-2.5 px-4">Delivery</th>
                  <th className="py-2.5 px-4 text-right">Ord Qty</th>
                  <th className="py-2.5 px-4 text-right">Prod Qty</th>
                  <th className="py-2.5 px-4">Status / Budget</th>
                  <th className="py-2.5 px-4">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {orders.map((o) => (
                  <tr key={o.id} className="hover:bg-slate-50">
                    <td className="py-2.5 px-4 font-semibold text-slate-900">
                      <Link href={`/merchandising/orders/${o.id}`} className="text-blue-700 hover:underline">
                        {o.orderNo}
                      </Link>
                    </td>
                    <td className="py-2.5 px-4 text-slate-700">{o.styleNo}</td>
                    <td className="py-2.5 px-4 text-slate-700">{o.buyerName ?? "—"}</td>
                    <td className="py-2.5 px-4 text-slate-600">{formatDate(o.deliveryDate)}</td>
                    <td className="py-2.5 px-4 text-right font-medium">{formatNumber(o.totalOrderQty, 0)}</td>
                    <td className="py-2.5 px-4 text-right text-slate-600">{formatNumber(o.totalProdQty, 0)}</td>
                    <td className="py-2.5 px-4">
                      <div className="flex items-center gap-1.5">
                        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
                          {o.status}
                        </span>
                        <span className="rounded-full bg-blue-50 px-2 py-0.5 text-[11px] font-medium text-blue-700">
                          Bud: {o.budgetStatus}
                        </span>
                      </div>
                    </td>
                    <td className="py-2.5 px-4">
                      <div className="flex items-center gap-2">
                        <Link
                          href={`/merchandising/orders/${o.id}`}
                          className="rounded border border-slate-300 px-2.5 py-1 text-xs font-medium hover:bg-slate-50"
                        >
                          Open
                        </Link>
                        <Link
                          href={`/merchandising/orders/${o.id}/print`}
                          className="rounded border border-slate-300 p-1 text-slate-600 hover:bg-slate-50"
                          title="Print A4 Sheet"
                        >
                          <Printer className="h-3.5 w-3.5" />
                        </Link>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile Cards */}
          <div className="md:hidden space-y-3">
            {orders.map((o) => (
              <Link
                key={o.id}
                href={`/merchandising/orders/${o.id}`}
                className="block rounded-xl border border-slate-200 bg-white p-4 space-y-2"
              >
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-900">{o.orderNo}</span>
                  <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold">
                    {o.status}
                  </span>
                </div>
                <div className="text-xs text-slate-600">
                  {o.buyerName ?? "—"} • Style: {o.styleNo}
                </div>
                <div className="flex items-center justify-between text-xs pt-1 border-t border-slate-100">
                  <span>Del: {formatDate(o.deliveryDate)}</span>
                  <span className="font-semibold text-slate-900">
                    {formatNumber(o.totalOrderQty, 0)} pcs
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
