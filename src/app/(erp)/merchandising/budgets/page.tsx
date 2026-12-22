"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Check, X, ExternalLink, Calculator } from "lucide-react";
import { cn, formatNumber } from "@/lib/utils";
import { formatOrderDisplay } from "@/lib/orderOptions";
import { useToast } from "@/components/ui/ToastProvider";
import { PageHeader } from "@/components/ui/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Empty } from "@/components/ui/empty";

interface BudgetQueueRow {
  id: number;
  orderId: number;
  orderNo: string;
  styleNo: string;
  buyerCode: string | null;
  buyerName: string | null;
  totalOrderQty: number;
  status: string;
  totalSalesValue: string;
  totalBudgetCost: string;
  estimatedProfit: string;
}

export default function BudgetsQueuePage() {
  const [rows, setRows] = useState<BudgetQueueRow[]>([]);
  const toast = useToast();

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
    const res = await fetch("/api/v1/merchandising/budgets", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ orderId, action }),
    });
    const data = await res.json();
    if (!res.ok) {
      toast.error(data.error ?? "Action failed");
      return;
    }
    toast.success(`Budget ${data.budget.status}`);
    await load();
  }

  return (
    <div className="flex flex-col gap-5">
      <PageHeader title="Costing & Budget Approvals" />

      {rows.length === 0 ? (
        <Card>
          <Empty
            icon={<Calculator />}
            title="No budgets saved yet"
            description="Open any Buyer Order and complete the Costing & Budget tab."
          />
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {rows.map((b) => (
            <Card key={b.id}>
              <CardContent className="p-4 flex flex-col gap-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <Link
                      href={`/merchandising/orders/${b.orderId}?tab=budget`}
                      className="text-sm font-semibold text-link hover:underline inline-flex items-center gap-1"
                    >
                      {formatOrderDisplay(b)} <ExternalLink className="size-3.5" />
                    </Link>
                    <p className="text-xs text-muted-foreground mt-0.5 tabular-nums truncate">
                      {b.buyerName ? `${b.buyerName} · ` : ""}{b.orderNo} · {formatNumber(b.totalOrderQty, 0)} pcs
                    </p>
                  </div>
                  <StatusBadge status={b.status} />
                </div>

                <div className="grid grid-cols-3 gap-2 rounded-md border border-border bg-muted/40 p-3 text-xs">
                  <div>
                    <div className="text-muted-foreground">Sales</div>
                    <div className="font-semibold tabular-nums text-foreground mt-0.5">
                      ₹{formatNumber(b.totalSalesValue)}
                    </div>
                  </div>
                  <div>
                    <div className="text-muted-foreground">Budget Cost</div>
                    <div className="font-semibold tabular-nums text-foreground mt-0.5">
                      ₹{formatNumber(b.totalBudgetCost)}
                    </div>
                  </div>
                  <div>
                    <div className="text-muted-foreground">Est. Profit</div>
                    <div
                      className={cn(
                        "font-semibold tabular-nums mt-0.5",
                        Number(b.estimatedProfit) >= 0 ? "text-success" : "text-destructive"
                      )}
                    >
                      ₹{formatNumber(b.estimatedProfit)}
                    </div>
                  </div>
                </div>

                {b.status === "SUBMITTED" && (
                  <div className="flex gap-2">
                    <Button
                      variant="success"
                      size="sm"
                      className="flex-1"
                      onClick={() => act(b.orderId, "APPROVE")}
                    >
                      <Check data-icon="inline-start" /> Approve
                    </Button>
                    <Button
                      variant="destructive-outline"
                      size="sm"
                      className="flex-1"
                      onClick={() => act(b.orderId, "REJECT")}
                    >
                      <X data-icon="inline-start" /> Reject
                    </Button>
                  </div>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
