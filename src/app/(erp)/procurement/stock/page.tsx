"use client";

import { useEffect, useState } from "react";
import { Download } from "lucide-react";
import { formatDate, formatNumber } from "@/lib/utils";
import { downloadExcelSheet } from "@/core/printing/exportExcel";

interface BalanceRow {
  stockDomain: string;
  orderNo: string | null;
  locationName: string | null;
  yarnCountName: string | null;
  fabricName: string | null;
  accessoryName: string | null;
  colorName: string | null;
  sizeName: string | null;
  diaName: string | null;
  lotNo: string | null;
  itemDescription: string | null;
  balanceQty: string;
  balanceBagsRolls: number;
}

interface MovementRow {
  id: number;
  txnDate: string;
  stockDomain: string;
  txnType: string;
  refDocNo: string;
  partyName: string | null;
  orderNo: string | null;
  yarnCountName: string | null;
  fabricName: string | null;
  accessoryName: string | null;
  colorName: string | null;
  lotNo: string | null;
  itemDescription: string | null;
  qtyDelta: string;
  remarks: string | null;
}

export default function StockLedgerPage() {
  const [domain, setDomain] = useState("");
  const [view, setView] = useState<"balances" | "passbook">("balances");
  const [balances, setBalances] = useState<BalanceRow[]>([]);
  const [movements, setMovements] = useState<MovementRow[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const q = domain ? `?domain=${domain}` : "";
    fetch(`/api/v1/procurement/stock${q}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d) {
          setBalances(d.balances);
          setMovements(d.movements);
        }
        setLoading(false);
      });
  }, [domain]);

  function formatItemLabel(row: {
    yarnCountName: string | null;
    fabricName: string | null;
    accessoryName: string | null;
    colorName: string | null;
    itemDescription: string | null;
  }) {
    return (
      [row.yarnCountName, row.fabricName, row.accessoryName, row.colorName, row.itemDescription]
        .filter(Boolean)
        .join(" • ") || "Item"
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">
            Stock On-Hand &amp; Immutable Stock Ledger
          </h1>
          <p className="text-sm text-slate-500">
            Live balances computed directly from the append-only stock passbook—every inward and issue is 100% traceable.
          </p>
        </div>
        <button
          onClick={() =>
            downloadExcelSheet(
              (view === "balances" ? balances : movements) as unknown as Record<string, unknown>[],
              view === "balances" ? "stock_balances" : "stock_passbook"
            )
          }
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
        >
          <Download className="h-3.5 w-3.5" /> Export Excel
        </button>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {[
            { key: "", label: "All Stores" },
            { key: "YARN", label: "Yarn" },
            { key: "GREY_FABRIC", label: "Grey Fabric" },
            { key: "DYED_FABRIC", label: "Dyed Fabric" },
            { key: "ACCESSORY", label: "Accessories" },
            { key: "GENERAL", label: "General" },
          ].map((d) => (
            <button
              key={d.key}
              onClick={() => {
                setDomain(d.key);
                setLoading(true);
              }}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                domain === d.key ? "bg-slate-900 text-white" : "bg-white border border-slate-200 text-slate-700"
              }`}
            >
              {d.label}
            </button>
          ))}
        </div>

        <div className="flex rounded-lg border border-slate-200 bg-white p-0.5">
          <button
            onClick={() => setView("balances")}
            className={`rounded-md px-3 py-1 text-xs font-semibold cursor-pointer ${
              view === "balances" ? "bg-slate-900 text-white" : "text-slate-600"
            }`}
          >
            Current Balances ({balances.length})
          </button>
          <button
            onClick={() => setView("passbook")}
            className={`rounded-md px-3 py-1 text-xs font-semibold cursor-pointer ${
              view === "passbook" ? "bg-slate-900 text-white" : "text-slate-600"
            }`}
          >
            Passbook Ledger ({movements.length})
          </button>
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white overflow-x-auto">
        {loading ? (
          <div className="p-8 text-center text-sm text-slate-500">Loading stock ledger...</div>
        ) : view === "balances" ? (
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-left text-xs text-slate-500">
                <th className="py-2.5 px-4">Store</th>
                <th className="py-2.5 px-4">Item / Color</th>
                <th className="py-2.5 px-4">Lot / Order</th>
                <th className="py-2.5 px-4 text-right">Bags / Rolls</th>
                <th className="py-2.5 px-4 text-right">Balance Qty</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {balances.map((b, idx) => (
                <tr key={idx} className="hover:bg-slate-50">
                  <td className="py-2.5 px-4 text-xs font-semibold text-slate-700">{b.stockDomain}</td>
                  <td className="py-2.5 px-4 font-medium text-slate-900">{formatItemLabel(b)}</td>
                  <td className="py-2.5 px-4 text-xs text-slate-600">
                    {b.lotNo ? `Lot ${b.lotNo}` : "—"} {b.orderNo ? `• ${b.orderNo}` : ""}
                  </td>
                  <td className="py-2.5 px-4 text-right">{b.balanceBagsRolls}</td>
                  <td className="py-2.5 px-4 text-right font-bold text-slate-900">
                    {formatNumber(b.balanceQty, 3)}
                  </td>
                </tr>
              ))}
              {balances.length === 0 && (
                <tr><td colSpan={5} className="py-8 text-center text-slate-500">No non-zero stock balances yet. Post a GRN or Opening Stock entry.</td></tr>
              )}
            </tbody>
          </table>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-left text-xs text-slate-500">
                <th className="py-2.5 px-4">Date</th>
                <th className="py-2.5 px-4">Ref Doc</th>
                <th className="py-2.5 px-4">Txn Type</th>
                <th className="py-2.5 px-4">Item / Lot</th>
                <th className="py-2.5 px-4">Party / Order</th>
                <th className="py-2.5 px-4 text-right">Qty Delta</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {movements.map((m) => {
                const delta = Number(m.qtyDelta);
                return (
                  <tr key={m.id} className="hover:bg-slate-50">
                    <td className="py-2 px-4 text-xs text-slate-600">{formatDate(m.txnDate)}</td>
                    <td className="py-2 px-4 font-mono text-xs text-blue-700">{m.refDocNo}</td>
                    <td className="py-2 px-4 text-xs">{m.txnType}</td>
                    <td className="py-2 px-4 text-xs">
                      {formatItemLabel(m)} {m.lotNo ? `(Lot ${m.lotNo})` : ""}
                    </td>
                    <td className="py-2 px-4 text-xs text-slate-600">
                      {m.partyName ?? "—"} {m.orderNo ? `• ${m.orderNo}` : ""}
                    </td>
                    <td className={`py-2 px-4 text-right font-semibold ${delta >= 0 ? "text-emerald-700" : "text-red-700"}`}>
                      {delta >= 0 ? "+" : ""}{formatNumber(delta, 3)}
                    </td>
                  </tr>
                );
              })}
              {movements.length === 0 && (
                <tr><td colSpan={6} className="py-8 text-center text-slate-500">No stock ledger entries yet.</td></tr>
              )}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
