"use client";

import { useEffect, useState } from "react";
import { Download } from "lucide-react";
import * as XLSX from "xlsx";
import { formatDate, formatNumber } from "@/lib/utils";

interface LedgerRow {
  id: number;
  txnDate: string;
  txnType: string;
  partyName: string | null;
  orderNo: string | null;
  debitAmount: string;
  creditAmount: string;
  refDocNo: string;
  remarks: string | null;
}

interface PartyBalanceRow {
  partyId: number;
  partyName: string | null;
  partyType: string | null;
  totalDebit: string;
  totalCredit: string;
}

interface AgeingRow {
  id: number;
  billNo: string;
  billDate: string;
  billType: string;
  partyName: string | null;
  netAmount: string;
  paidAmount: string;
  balanceAmount: string;
  ageDays: number;
  bucket: string;
}

interface TaxRow {
  id: number;
  billNo: string;
  billDate: string;
  billType: string;
  partyName: string | null;
  cgstAmount: string;
  sgstAmount: string;
  igstAmount: string;
  tdsAmount: string;
  netAmount: string;
}

export default function PartyLedgersAndTaxPage() {
  const [tab, setTab] = useState<"BALANCES" | "LEDGER" | "AGEING" | "TAX">("BALANCES");
  const [partyBalances, setPartyBalances] = useState<PartyBalanceRow[]>([]);
  const [ledgerEntries, setLedgerEntries] = useState<LedgerRow[]>([]);
  const [ageing, setAgeing] = useState<AgeingRow[]>([]);
  const [taxRegister, setTaxRegister] = useState<TaxRow[]>([]);

  useEffect(() => {
    fetch("/api/v1/accounting/vouchers")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data) {
          setPartyBalances(data.partyBalances ?? []);
          setLedgerEntries(data.ledgerEntries ?? []);
          setAgeing(data.ageing ?? []);
          setTaxRegister(data.taxRegister ?? []);
        }
      });
  }, []);

  function exportExcel() {
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(partyBalances), "PartyBalances");
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(ageing), "Ageing");
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(taxRegister), "GST_TDS_Register");
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(ledgerEntries), "LedgerEntries");
    XLSX.writeFile(wb, `accounting_statements_${new Date().toISOString().slice(0, 10)}.xlsx`);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Party Ledgers, Ageing & GST/TDS Statements</h1>
          <p className="text-sm text-slate-500">
            Append-only party ledger balances, bill-wise ageing buckets, and statutory tax statements
          </p>
        </div>
        <button
          onClick={exportExcel}
          className="inline-flex items-center gap-1.5 px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg text-sm font-medium"
        >
          <Download className="w-4 h-4" /> Export Excel (.xlsx)
        </button>
      </div>

      <div className="flex flex-wrap gap-2 border-b border-slate-200">
        <button
          onClick={() => setTab("BALANCES")}
          className={`px-4 py-2 text-sm font-medium border-b-2 ${
            tab === "BALANCES" ? "border-blue-600 text-blue-700" : "border-transparent text-slate-500"
          }`}
        >
          Party Balances ({partyBalances.length})
        </button>
        <button
          onClick={() => setTab("AGEING")}
          className={`px-4 py-2 text-sm font-medium border-b-2 ${
            tab === "AGEING" ? "border-blue-600 text-blue-700" : "border-transparent text-slate-500"
          }`}
        >
          Bill Ageing ({ageing.length})
        </button>
        <button
          onClick={() => setTab("TAX")}
          className={`px-4 py-2 text-sm font-medium border-b-2 ${
            tab === "TAX" ? "border-blue-600 text-blue-700" : "border-transparent text-slate-500"
          }`}
        >
          GST & TDS Register ({taxRegister.length})
        </button>
        <button
          onClick={() => setTab("LEDGER")}
          className={`px-4 py-2 text-sm font-medium border-b-2 ${
            tab === "LEDGER" ? "border-blue-600 text-blue-700" : "border-transparent text-slate-500"
          }`}
        >
          Recent Ledger Txns ({ledgerEntries.length})
        </button>
      </div>

      {tab === "BALANCES" && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-slate-600">
              <tr>
                <th className="px-4 py-2.5 text-left">Party</th>
                <th className="px-4 py-2.5 text-left">Type</th>
                <th className="px-4 py-2.5 text-right">Total Debit (₹)</th>
                <th className="px-4 py-2.5 text-right">Total Credit (₹)</th>
                <th className="px-4 py-2.5 text-right">Net Balance</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {partyBalances.map((p) => {
                const net = Number(p.totalCredit) - Number(p.totalDebit);
                return (
                  <tr key={p.partyId} className="hover:bg-slate-50">
                    <td className="px-4 py-2.5 font-medium">{p.partyName}</td>
                    <td className="px-4 py-2.5 text-xs">{p.partyType}</td>
                    <td className="px-4 py-2.5 text-right">{formatNumber(p.totalDebit, 2)}</td>
                    <td className="px-4 py-2.5 text-right">{formatNumber(p.totalCredit, 2)}</td>
                    <td className="px-4 py-2.5 text-right font-semibold">
                      ₹{formatNumber(Math.abs(net), 2)} {net >= 0 ? "Cr (Payable)" : "Dr (Receivable)"}
                    </td>
                  </tr>
                );
              })}
              {partyBalances.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-slate-400">
                    Party ledger is empty.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {tab === "AGEING" && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-slate-600">
              <tr>
                <th className="px-4 py-2.5 text-left">Bill No</th>
                <th className="px-4 py-2.5 text-left">Date</th>
                <th className="px-4 py-2.5 text-left">Party</th>
                <th className="px-4 py-2.5 text-left">Bucket</th>
                <th className="px-4 py-2.5 text-right">Age (Days)</th>
                <th className="px-4 py-2.5 text-right">Outstanding (₹)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {ageing.map((a) => (
                <tr key={a.id} className="hover:bg-slate-50">
                  <td className="px-4 py-2.5 font-mono text-blue-700">{a.billNo}</td>
                  <td className="px-4 py-2.5">{formatDate(a.billDate)}</td>
                  <td className="px-4 py-2.5">{a.partyName}</td>
                  <td className="px-4 py-2.5 font-medium">{a.bucket}</td>
                  <td className="px-4 py-2.5 text-right">{a.ageDays}</td>
                  <td className="px-4 py-2.5 text-right font-semibold">{formatNumber(a.balanceAmount, 2)}</td>
                </tr>
              ))}
              {ageing.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-slate-400">
                    No overdue or unpaid passed bills.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {tab === "TAX" && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-slate-600">
              <tr>
                <th className="px-4 py-2.5 text-left">Bill No</th>
                <th className="px-4 py-2.5 text-left">Date</th>
                <th className="px-4 py-2.5 text-left">Type</th>
                <th className="px-4 py-2.5 text-left">Party</th>
                <th className="px-4 py-2.5 text-right">CGST (₹)</th>
                <th className="px-4 py-2.5 text-right">SGST (₹)</th>
                <th className="px-4 py-2.5 text-right">IGST (₹)</th>
                <th className="px-4 py-2.5 text-right">TDS (₹)</th>
                <th className="px-4 py-2.5 text-right">Net Bill (₹)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {taxRegister.map((t) => (
                <tr key={t.id} className="hover:bg-slate-50">
                  <td className="px-4 py-2.5 font-mono text-blue-700">{t.billNo}</td>
                  <td className="px-4 py-2.5">{formatDate(t.billDate)}</td>
                  <td className="px-4 py-2.5 text-xs">{t.billType}</td>
                  <td className="px-4 py-2.5">{t.partyName}</td>
                  <td className="px-4 py-2.5 text-right">{formatNumber(t.cgstAmount, 2)}</td>
                  <td className="px-4 py-2.5 text-right">{formatNumber(t.sgstAmount, 2)}</td>
                  <td className="px-4 py-2.5 text-right">{formatNumber(t.igstAmount, 2)}</td>
                  <td className="px-4 py-2.5 text-right font-medium">{formatNumber(t.tdsAmount, 2)}</td>
                  <td className="px-4 py-2.5 text-right font-semibold">{formatNumber(t.netAmount, 2)}</td>
                </tr>
              ))}
              {taxRegister.length === 0 && (
                <tr>
                  <td colSpan={9} className="px-4 py-8 text-center text-slate-400">
                    No passed tax entries yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {tab === "LEDGER" && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-slate-600">
              <tr>
                <th className="px-4 py-2.5 text-left">Date</th>
                <th className="px-4 py-2.5 text-left">Party</th>
                <th className="px-4 py-2.5 text-left">Type</th>
                <th className="px-4 py-2.5 text-left">Ref Doc</th>
                <th className="px-4 py-2.5 text-right">Debit (₹)</th>
                <th className="px-4 py-2.5 text-right">Credit (₹)</th>
                <th className="px-4 py-2.5 text-left">Remarks</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {ledgerEntries.map((l) => (
                <tr key={l.id} className="hover:bg-slate-50">
                  <td className="px-4 py-2.5">{formatDate(l.txnDate)}</td>
                  <td className="px-4 py-2.5">{l.partyName}</td>
                  <td className="px-4 py-2.5 text-xs">{l.txnType}</td>
                  <td className="px-4 py-2.5 font-mono text-blue-700">{l.refDocNo}</td>
                  <td className="px-4 py-2.5 text-right">{formatNumber(l.debitAmount, 2)}</td>
                  <td className="px-4 py-2.5 text-right">{formatNumber(l.creditAmount, 2)}</td>
                  <td className="px-4 py-2.5 text-slate-500">{l.remarks ?? "—"}</td>
                </tr>
              ))}
              {ledgerEntries.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-slate-400">
                    No party ledger transactions yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
