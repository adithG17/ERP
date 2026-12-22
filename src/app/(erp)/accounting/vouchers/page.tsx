"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Landmark, Printer } from "lucide-react";
import { formatDate, formatErpLabel, formatNumber } from "@/lib/utils";
import { PageHeader } from "@/components/ui/page-header";
import { buttonVariants } from "@/components/ui/button";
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
import { NewEntryLink } from "@/components/erp/NewEntryLink";

interface VoucherRow {
  id: number;
  voucherNo: string;
  voucherDate: string;
  voucherType: string;
  bankName: string | null;
  partyName: string | null;
  chequeOrUtrNo: string | null;
  amount: string;
  tdsAmount: string;
}

export default function VouchersPage() {
  const [vouchers, setVouchers] = useState<VoucherRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [sortDir, setSortDir] = useState<"desc" | "asc">("desc");

  useEffect(() => {
    fetch("/api/v1/accounting/vouchers")
      .then((r) => (r.ok ? r.json() : null))
      .then((vData) => {
        if (vData) setVouchers(vData.vouchers ?? []);
        setLoading(false);
      });
  }, []);

  const filtered = vouchers
    .filter((v) => {
      if (!search.trim()) return true;
      const s = search.toLowerCase();
      return (
        v.voucherNo.toLowerCase().includes(s) ||
        (v.partyName ?? "").toLowerCase().includes(s) ||
        (v.bankName ?? "").toLowerCase().includes(s) ||
        (v.chequeOrUtrNo ?? "").toLowerCase().includes(s)
      );
    })
    .sort((a, b) => {
      const cmp = a.voucherDate.localeCompare(b.voucherDate) || a.id - b.id;
      return sortDir === "asc" ? cmp : -cmp;
    });

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Cash & Bank Vouchers"
        actions={
          <>
            <NewEntryLink
              href="/accounting/vouchers/new?kind=BANK"
              draftKey="/accounting/vouchers/new:BANK"
              variant="outline"
              label="Add Bank / Cash"
            />
            <NewEntryLink
              href="/accounting/vouchers/new?kind=VOUCHER"
              draftKey="/accounting/vouchers/new:VOUCHER"
              label="New Voucher"
            />
          </>
        }
      />

      <RecordsToolbar
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search voucher no, party, bank, UTR..."
        count={filtered.length}
        sortDir={sortDir}
        onToggleSort={() => setSortDir((d) => (d === "asc" ? "desc" : "asc"))}
      />

      <TableContainer>
        {loading ? (
          <TableSkeleton rows={5} cols={8} />
        ) : filtered.length === 0 ? (
          <Empty
            icon={<Landmark />}
            title="No vouchers posted yet"
            description="Record a cash/bank receipt or payment voucher against a party or open bill."
            action={
              <NewEntryLink
                href="/accounting/vouchers/new?kind=VOUCHER"
                draftKey="/accounting/vouchers/new:VOUCHER"
                label="New Voucher"
              />
            }
          />
        ) : (
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead>Voucher No</TableHead>
                <TableHead>Date</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Bank / Cash</TableHead>
                <TableHead>Party</TableHead>
                <TableHead>Cheque / UTR</TableHead>
                <TableHead className="text-right">Amount (₹)</TableHead>
                <TableHead className="text-right">Print</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((v) => (
                <TableRow key={v.id}>
                  <TableCell className="font-mono text-xs font-semibold">
                    {v.voucherNo}
                  </TableCell>
                  <TableCell className="text-xs text-muted-foreground tabular-nums whitespace-nowrap">
                    {formatDate(v.voucherDate)}
                  </TableCell>
                  <TableCell className="text-xs text-muted-foreground">
                    {formatErpLabel(v.voucherType)}
                  </TableCell>
                  <TableCell>{v.bankName ?? "—"}</TableCell>
                  <TableCell className="font-medium">{v.partyName}</TableCell>
                  <TableCell className="font-mono text-xs text-muted-foreground">
                    {v.chequeOrUtrNo ?? "—"}
                  </TableCell>
                  <TableCell className="text-right font-semibold tabular-nums">
                    {formatNumber(v.amount, 2)}
                  </TableCell>
                  <TableCell className="text-right whitespace-nowrap">
                    <Link
                      href={`/accounting/vouchers/${v.id}/print`}
                      className={buttonVariants({ variant: "outline", size: "xs" })}
                    >
                      <Printer data-icon="inline-start" /> A4 Voucher
                    </Link>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </TableContainer>
    </div>
  );
}
