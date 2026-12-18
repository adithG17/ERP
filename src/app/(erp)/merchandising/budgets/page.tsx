"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Check, X, ExternalLink } from "lucide-react";
import { formatNumber } from "@/lib/utils";

interface BudgetQueueRow {
  id: number;
  orderId: number;
  orderNo: string;
  styleNo: string;
  buyerName: string | null;
  totalOrderQty: number;
  status: string;
  totalSalesValue: string;
  totalBudgetCost: string;
  estimatedProfit: string;
}

export default function BudgetsQueuePage() {
  const [rows, setRows] = useState<BudgetQueueRow[]>([]);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  async function load() {
    const res = await fetch("/api/v1/merchandising/budgets");
    if (res.ok) {
      const data = await res.json();
      setRows(data.budgets);
    }
  }

  useEffect(() => {
    fetch("/api/v1/merchandising/budgets")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data) setRows(data.budgets);
      });
  }, []);

  async function act(orderId: number, action: "APPROVE" | "REJECT") {
    setMsg(null);
    setErr(null);
    const res = await fetch("/api/v1/merchandising/budgets", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ orderId, action }),
    });
    const data = await res.json();
    if (!res.ok) {
      setErr(data.error ?? "Action failed");
      return;
    }
    setMsg(`Budget ${data.budget.status}`);
    await load();
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold text-slate-900">Costing &amp; Budget Approvals</h1>
        <p className="text-sm text-slate-500">
          Review order sales vs. fabric, CMT, and commercial budgets—approve or reject from desktop or mobile.
        </p>
      </div>

      {msg && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2 text-sm text-emerald-800">
          {msg}
        </div>
      )}
      {err && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-2 text-sm text-red-700">
          {err}
        </div>
      )}

      {rows.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          No budgets saved yet. Open any Buyer Order and fill out the Costing &amp; Budget tab.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {rows.map((b) => (
            <div
              key={b.id}
              className="rounded-xl border border-slate-200 bg-white p-4 space-y-3"
            >
              <div className="flex items-start justify-between">
                <div>
                  <Link
                    href={`/merchandising/orders/${b.orderId}?tab=budget`}
                    className="font-bold text-blue-700 hover:underline inline-flex items-center gap-1"
                  >
                    {b.orderNo} <ExternalLink className="h-3.5 w-3.5" />
                  </Link>
                  <p className="text-xs text-slate-500">
                    {b.buyerName ?? "—"} • Style {b.styleNo} ({formatNumber(b.totalOrderQty, 0)} pcs)
                  </p>
                </div>
                <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold">
                  {b.status}
                </span>
              </div>

              <div className="grid grid-cols-3 gap-2 rounded-lg bg-slate-50 p-3 text-xs">
                <div>
                  <div className="text-slate-500">Sales</div>
                  <div className="font-semibold text-slate-900">₹{formatNumber(b.totalSalesValue)}</div>
                </div>
                <div>
                  <div className="text-slate-500">Budget Cost</div>
                  <div className="font-semibold text-slate-900">₹{formatNumber(b.totalBudgetCost)}</div>
                </div>
                <div>
                  <div className="text-slate-500">Est. Profit</div>
                  <div className={`font-bold ${Number(b.estimatedProfit) >= 0 ? "text-emerald-700" : "text-red-700"}`}>
                    ₹{formatNumber(b.estimatedProfit)}
                  </div>
                </div>
              </div>

              {b.status === "SUBMITTED" && (
                <div className="flex gap-2">
                  <button
                    onClick={() => act(b.orderId, "APPROVE")}
                    className="flex-1 inline-flex items-center justify-center gap-1 rounded-lg bg-emerald-700 py-2 text-xs font-semibold text-white hover:bg-emerald-800 cursor-pointer"
                  >
                    <Check className="h-3.5 w-3.5" /> Approve
                  </button>
                  <button
                    onClick={() => act(b.orderId, "REJECT")}
                    className="flex-1 inline-flex items-center justify-center gap-1 rounded-lg border border-red-200 bg-red-50 py-2 text-xs font-semibold text-red-700 hover:bg-red-100 cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" /> Reject
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
