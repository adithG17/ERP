"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { formatDate } from "@/lib/utils";
import { SmartSelect } from "@/components/ui/SmartSelect";
import { useToast } from "@/components/ui/ToastProvider";

interface TaRow {
  id: number;
  orderId: number;
  orderNo: string;
  styleNo: string;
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
        if (data) setTasks(data.tasks);
      });
  }, []);

  async function updateStatus(task: TaRow, nextStatus: string) {
    const res = await fetch("/api/v1/merchandising/ta", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: task.id, status: nextStatus }),
    });
    if (res.ok) {
      toast.success(`Updated T&A milestone to ${nextStatus}`);
      await load();
    } else {
      toast.error("Failed to update milestone status");
    }
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold text-slate-900">Time &amp; Action (T&amp;A) Tracker</h1>
        <p className="text-sm text-slate-500">
          Cross-order Yarn-to-Fabric, Accessories, and Production milestone tracker.
        </p>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        {tasks.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            No T&amp;A milestones scheduled yet. Add milestones inside any Buyer Order.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-left text-xs text-slate-500">
                  <th className="py-2.5 px-4">Order</th>
                  <th className="py-2.5 px-4">Category</th>
                  <th className="py-2.5 px-4">Milestone</th>
                  <th className="py-2.5 px-4">Planned Window</th>
                  <th className="py-2.5 px-4">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {tasks.map((t) => (
                  <tr key={t.id} className="hover:bg-slate-50">
                    <td className="py-2.5 px-4">
                      <Link href={`/merchandising/orders/${t.orderId}?tab=ta`} className="font-semibold text-blue-700 hover:underline">
                        {t.orderNo}
                      </Link>
                      <div className="text-xs text-slate-500">{t.styleNo}</div>
                    </td>
                    <td className="py-2.5 px-4 text-xs font-medium text-slate-600">{t.category}</td>
                    <td className="py-2.5 px-4 text-slate-900">{t.description}</td>
                    <td className="py-2.5 px-4 text-xs text-slate-600">
                      {formatDate(t.plannedStart)} → {formatDate(t.plannedEnd)}
                    </td>
                    <td className="py-2.5 px-4 w-36">
                      <SmartSelect
                        compact
                        allowEmpty={false}
                        value={t.status}
                        options={["PENDING", "IN_PROGRESS", "COMPLETED", "DELAYED"].map((st) => ({
                          value: st,
                          label: st,
                        }))}
                        onChange={(val) => updateStatus(t, String(val))}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
