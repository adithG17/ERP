"use client";

import { useEffect, useState } from "react";
import { BookOpen, Download } from "lucide-react";
import * as XLSX from "xlsx";
import { formatDate, formatErpLabel, formatNumber } from "@/lib/utils";
import { PageHeader } from "@/components/ui/page-header";
import { Button } from "@/components/ui/button";
import { UnderlineTabs } from "@/components/ui/tabs";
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
import { RecordsToolbar } from "@/components/erp/RecordsToolbar";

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
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");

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
        setLoading(false);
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

  const q = search.trim().toLowerCase();

  const filteredBalances = partyBalances
    .filter((p) => {
      if (!q) return true;
      return (
        (p.partyName ?? "").toLowerCase().includes(q) ||
        (p.partyType ?? "").toLowerCase().includes(q)
      );
    })
    .sort((a, b) => {
      const netA = Number(a.totalCredit) - Number(a.totalDebit);
      const netB = Number(b.totalCredit) - Number(b.totalDebit);
      return sortDir === "asc" ? netA - netB : netB - netA;
    });

  const filteredAgeing = ageing
    .filter((a) => {
      if (!q) return true;
      return (
        a.billNo.toLowerCase().includes(q) ||
        (a.partyName ?? "").toLowerCase().includes(q) ||
        a.bucket.toLowerCase().includes(q)
      );
    })
    .sort((a, b) => (sortDir === "asc" ? a.ageDays - b.ageDays : b.ageDays - a.ageDays));

  const filteredTax = taxRegister
    .filter((t) => {
      if (!q) return true;
      return (
        t.billNo.toLowerCase().includes(q) ||
        (t.partyName ?? "").toLowerCase().includes(q) ||
        t.billType.toLowerCase().includes(q)
      );
    })
    .sort((a, b) => {
      const cmp = a.billDate.localeCompare(b.billDate) || a.id - b.id;
      return sortDir === "asc" ? cmp : -cmp;
    });

  const filteredLedger = ledgerEntries
    .filter((l) => {
      if (!q) return true;
      return (
        (l.partyName ?? "").toLowerCase().includes(q) ||
        l.refDocNo.toLowerCase().includes(q) ||
        l.txnType.toLowerCase().includes(q) ||
        (l.remarks ?? "").toLowerCase().includes(q)
      );
    })
    .sort((a, b) => {
      const cmp = a.txnDate.localeCompare(b.txnDate) || a.id - b.id;
      return sortDir === "asc" ? cmp : -cmp;
    });

  const activeCount =
    tab === "BALANCES"
      ? filteredBalances.length
      : tab === "AGEING"
        ? filteredAgeing.length
        : tab === "TAX"
          ? filteredTax.length
          : filteredLedger.length;

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Party Ledgers, Ageing & GST/TDS Statements"
        description="Read-only accounting statements derived from posted bills and vouchers."
        actions={
          <Button size="sm" onClick={exportExcel}>
            <Download data-icon="inline-start" /> Export Excel (.xlsx)
          </Button>
        }
      />

      <UnderlineTabs
        value={tab}
        onChange={setTab}
        options={[
          { value: "BALANCES", label: "Party Balances", count: partyBalances.length },
          { value: "AGEING", label: "Bill Ageing", count: ageing.length },
          { value: "TAX", label: "GST & TDS Register", count: taxRegister.length },
          { value: "LEDGER", label: "Recent Ledger Txns", count: ledgerEntries.length },
        ]}
      />

      <RecordsToolbar
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder={
          tab === "BALANCES"
            ? "Search party name or type..."
            : tab === "AGEING"
              ? "Search bill no, party, bucket..."
              : tab === "TAX"
                ? "Search bill no, party, type..."
                : "Search party, ref doc, remarks..."
        }
        count={activeCount}
        sortDir={sortDir}
        onToggleSort={() => setSortDir((d) => (d === "asc" ? "desc" : "asc"))}
        sortLabel={
          tab === "BALANCES"
            ? sortDir === "asc"
              ? "Lowest balance"
              : "Highest balance"
            : tab === "AGEING"
              ? sortDir === "asc"
                ? "Youngest first"
                : "Oldest due first"
              : sortDir === "asc"
                ? "Oldest first"
                : "Newest first"
        }
      />

      {loading ? (
        <TableContainer>
          <TableSkeleton rows={6} cols={tab === "TAX" ? 9 : 6} />
        </TableContainer>
      ) : (
        <>
          {tab === "BALANCES" && (
            <TableContainer>
              {filteredBalances.length === 0 ? (
                <Empty
                  icon={<BookOpen />}
                  title="No party balances found"
                  description="Adjust your search filter or post bills and vouchers to populate party ledgers."
                />
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow className="hover:bg-transparent">
                      <TableHead>Party</TableHead>
                      <TableHead>Type</TableHead>
                      <TableHead className="text-right">Total Debit (₹)</TableHead>
                      <TableHead className="text-right">Total Credit (₹)</TableHead>
                      <TableHead className="text-right">Net Balance</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredBalances.map((p) => {
                      const net = Number(p.totalCredit) - Number(p.totalDebit);
                      return (
                        <TableRow key={p.partyId}>
                          <TableCell className="font-medium text-foreground">{p.partyName ?? "—"}</TableCell>
                          <TableCell className="text-xs text-muted-foreground">{formatErpLabel(p.partyType)}</TableCell>
                          <TableCell className="text-right tabular-nums">{formatNumber(p.totalDebit, 2)}</TableCell>
                          <TableCell className="text-right tabular-nums">{formatNumber(p.totalCredit, 2)}</TableCell>
                          <TableCell className="text-right font-semibold tabular-nums whitespace-nowrap">
                            ₹{formatNumber(Math.abs(net), 2)} {net >= 0 ? "Cr (Payable)" : "Dr (Receivable)"}
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              )}
            </TableContainer>
          )}

          {tab === "AGEING" && (
            <TableContainer>
              {filteredAgeing.length === 0 ? (
                <Empty
                  icon={<BookOpen />}
                  title="No overdue or unpaid bills"
                  description="Passed bills with an outstanding balance will appear here."
                />
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow className="hover:bg-transparent">
                      <TableHead>Bill No</TableHead>
                      <TableHead>Date</TableHead>
                      <TableHead>Party</TableHead>
                      <TableHead>Bucket</TableHead>
                      <TableHead className="text-right">Age (Days)</TableHead>
                      <TableHead className="text-right">Outstanding (₹)</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredAgeing.map((a) => (
                      <TableRow key={a.id}>
                        <TableCell className="font-mono text-xs text-link whitespace-nowrap">{a.billNo}</TableCell>
                        <TableCell className="text-xs text-muted-foreground tabular-nums whitespace-nowrap">{formatDate(a.billDate)}</TableCell>
                        <TableCell className="font-medium">{a.partyName ?? "—"}</TableCell>
                        <TableCell className="font-medium text-xs">{a.bucket}</TableCell>
                        <TableCell className="text-right tabular-nums">{a.ageDays}</TableCell>
                        <TableCell className="text-right font-semibold tabular-nums">{formatNumber(a.balanceAmount, 2)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </TableContainer>
          )}

          {tab === "TAX" && (
            <TableContainer>
              {filteredTax.length === 0 ? (
                <Empty
                  icon={<BookOpen />}
                  title="No tax entries found"
                  description="Passed bills with GST or TDS components will appear here."
                />
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow className="hover:bg-transparent">
                      <TableHead>Bill No</TableHead>
                      <TableHead>Date</TableHead>
                      <TableHead>Type</TableHead>
                      <TableHead>Party</TableHead>
                      <TableHead className="text-right">CGST (₹)</TableHead>
                      <TableHead className="text-right">SGST (₹)</TableHead>
                      <TableHead className="text-right">IGST (₹)</TableHead>
                      <TableHead className="text-right">TDS (₹)</TableHead>
                      <TableHead className="text-right">Net Bill (₹)</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredTax.map((t) => (
                      <TableRow key={t.id}>
                        <TableCell className="font-mono text-xs text-link whitespace-nowrap">{t.billNo}</TableCell>
                        <TableCell className="text-xs text-muted-foreground tabular-nums whitespace-nowrap">{formatDate(t.billDate)}</TableCell>
                        <TableCell className="text-xs text-muted-foreground">{formatErpLabel(t.billType)}</TableCell>
                        <TableCell className="font-medium">{t.partyName ?? "—"}</TableCell>
                        <TableCell className="text-right tabular-nums">{formatNumber(t.cgstAmount, 2)}</TableCell>
                        <TableCell className="text-right tabular-nums">{formatNumber(t.sgstAmount, 2)}</TableCell>
                        <TableCell className="text-right tabular-nums">{formatNumber(t.igstAmount, 2)}</TableCell>
                        <TableCell className="text-right font-medium tabular-nums">{formatNumber(t.tdsAmount, 2)}</TableCell>
                        <TableCell className="text-right font-semibold tabular-nums">{formatNumber(t.netAmount, 2)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </TableContainer>
          )}

          {tab === "LEDGER" && (
            <TableContainer>
              {filteredLedger.length === 0 ? (
                <Empty
                  icon={<BookOpen />}
                  title="No ledger transactions found"
                  description="Posted bills and vouchers automatically record entries here."
                />
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow className="hover:bg-transparent">
                      <TableHead>Date</TableHead>
                      <TableHead>Party</TableHead>
                      <TableHead>Type</TableHead>
                      <TableHead>Ref Doc</TableHead>
                      <TableHead className="text-right">Debit (₹)</TableHead>
                      <TableHead className="text-right">Credit (₹)</TableHead>
                      <TableHead>Remarks</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredLedger.map((l) => (
                      <TableRow key={l.id}>
                        <TableCell className="text-xs text-muted-foreground tabular-nums whitespace-nowrap">{formatDate(l.txnDate)}</TableCell>
                        <TableCell className="font-medium">{l.partyName ?? "—"}</TableCell>
                        <TableCell className="text-xs text-muted-foreground">{formatErpLabel(l.txnType)}</TableCell>
                        <TableCell className="font-mono text-xs text-link whitespace-nowrap">{l.refDocNo}</TableCell>
                        <TableCell className="text-right tabular-nums">{formatNumber(l.debitAmount, 2)}</TableCell>
                        <TableCell className="text-right tabular-nums">{formatNumber(l.creditAmount, 2)}</TableCell>
                        <TableCell className="text-muted-foreground text-xs">{l.remarks ?? "—"}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </TableContainer>
          )}
        </>
      )}
    </div>
  );
}
