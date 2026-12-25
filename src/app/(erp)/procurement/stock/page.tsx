"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Box, Download, Layers, Package, Palette, Shirt, Warehouse } from "lucide-react";
import { cn, formatDate, formatErpLabel, formatNumber } from "@/lib/utils";
import { formatOrderDisplay, orderSearchText } from "@/lib/orderOptions";
import { downloadExcelSheet } from "@/core/printing/exportExcel";
import { PageHeader } from "@/components/ui/page-header";
import { Button } from "@/components/ui/button";
import { MaterialAccountabilityView } from "@/components/procurement/MaterialAccountabilityView";
import { UnderlineTabs, WorkspaceTabs } from "@/components/ui/tabs";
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

interface BalanceRow {
  stockDomain: string;
  orderNo: string | null;
  styleNo: string | null;
  buyerCode: string | null;
  buyerName: string | null;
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
  styleNo: string | null;
  buyerCode: string | null;
  buyerName: string | null;
  yarnCountName: string | null;
  fabricName: string | null;
  accessoryName: string | null;
  colorName: string | null;
  lotNo: string | null;
  itemDescription: string | null;
  qtyDelta: string;
  remarks: string | null;
}

function StockLedgerInner() {
  const searchParams = useSearchParams();
  const initialTab = searchParams.get("tab") === "accountability" ? "accountability" : "balances";
  const [domain, setDomain] = useState("");
  const [view, setView] = useState<"balances" | "passbook" | "accountability">(initialTab);
  const [balances, setBalances] = useState<BalanceRow[]>([]);
  const [movements, setMovements] = useState<MovementRow[]>([]);
  const [search, setSearch] = useState("");
  const [sortDir, setSortDir] = useState<"desc" | "asc">("desc");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const q = domain ? `?domain=${domain}` : "";
    fetch(`/api/v1/procurement/stock${q}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d) {
          setBalances(d.balances ?? []);
          setMovements(d.movements ?? []);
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
      [
        row.yarnCountName,
        row.fabricName,
        row.accessoryName,
        row.colorName,
        row.itemDescription,
      ]
        .filter(Boolean)
        .join(" · ") || "Item"
    );
  }

  const filteredBalances = balances.filter((b) => {
    if (!search.trim()) return true;
    const s = search.toLowerCase();
    return (
      formatItemLabel(b).toLowerCase().includes(s) ||
      (b.lotNo ?? "").toLowerCase().includes(s) ||
      orderSearchText(b).includes(s) ||
      b.stockDomain.toLowerCase().includes(s)
    );
  });

  const filteredMovements = movements
    .filter((m) => {
      if (!search.trim()) return true;
      const s = search.toLowerCase();
      return (
        formatItemLabel(m).toLowerCase().includes(s) ||
        m.refDocNo.toLowerCase().includes(s) ||
        (m.partyName ?? "").toLowerCase().includes(s) ||
        orderSearchText(m).includes(s) ||
        (m.lotNo ?? "").toLowerCase().includes(s)
      );
    })
    .sort((a, b) => {
      const cmp = a.txnDate.localeCompare(b.txnDate) || a.id - b.id;
      return sortDir === "asc" ? cmp : -cmp;
    });

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Stock On-Hand & Stock Ledger"
        actions={
          view !== "accountability" ? (
            <Button
              variant="outline"
              size="sm"
              onClick={() =>
                downloadExcelSheet(
                  (view === "balances" ? filteredBalances : filteredMovements) as unknown as Record<
                    string,
                    unknown
                  >[],
                  view === "balances" ? "stock_balances" : "stock_passbook"
                )
              }
            >
              <Download data-icon="inline-start" /> Export Excel
            </Button>
          ) : undefined
        }
      />

      <WorkspaceTabs
        ariaLabel="Filter stock by store domain"
        value={domain}
        onChange={(next) => {
          setDomain(next);
          setLoading(true);
        }}
        options={[
          { value: "", label: "All Stores", icon: Warehouse },
          { value: "YARN", label: "Yarn", icon: Layers },
          { value: "GREY_FABRIC", label: "Grey Fabric", icon: Shirt },
          { value: "DYED_FABRIC", label: "Dyed Fabric", icon: Palette },
          { value: "ACCESSORY", label: "Accessories", icon: Package },
          { value: "GENERAL", label: "General", icon: Box },
        ]}
      />

      <UnderlineTabs
        value={view}
        onChange={setView}
        options={[
          { value: "balances", label: "Current Balances", count: balances.length },
          { value: "passbook", label: "Passbook Ledger", count: movements.length },
          { value: "accountability", label: "Contractor Accountability" },
        ]}
      />

      {view === "accountability" ? (
        <MaterialAccountabilityView externalDomain={domain} />
      ) : (
        <>
          <RecordsToolbar
            search={search}
            onSearchChange={setSearch}
            searchPlaceholder={
              view === "balances"
                ? "Search item, color, lot, order..."
                : "Search ref doc, item, party, order..."
            }
            count={view === "balances" ? filteredBalances.length : filteredMovements.length}
            sortDir={view === "passbook" ? sortDir : undefined}
            onToggleSort={
              view === "passbook"
                ? () => setSortDir((d) => (d === "asc" ? "desc" : "asc"))
                : undefined
            }
          />

          <TableContainer>
        {loading ? (
          <TableSkeleton rows={6} cols={view === "balances" ? 5 : 6} />
        ) : view === "balances" ? (
          filteredBalances.length === 0 ? (
            <Empty
              icon={<Warehouse />}
              title="No non-zero stock balances"
            />
          ) : (
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead>Store</TableHead>
                  <TableHead>Item / Color</TableHead>
                  <TableHead>Lot / Order</TableHead>
                  <TableHead className="text-right">Bags / Rolls</TableHead>
                  <TableHead className="text-right">Balance Qty</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredBalances.map((b, idx) => (
                  <TableRow key={idx}>
                    <TableCell className="text-xs font-medium text-muted-foreground">
                      {formatErpLabel(b.stockDomain)}
                    </TableCell>
                    <TableCell className="font-medium text-foreground">
                      {formatItemLabel(b)}
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {b.lotNo ? `Lot ${b.lotNo}` : "—"}
                      {b.orderNo || b.styleNo ? ` · ${formatOrderDisplay(b)}` : ""}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {b.balanceBagsRolls}
                    </TableCell>
                    <TableCell className="text-right font-semibold tabular-nums">
                      {formatNumber(b.balanceQty, 3)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )
        ) : filteredMovements.length === 0 ? (
          <Empty
            icon={<Warehouse />}
            title="No stock ledger entries yet"
          />
        ) : (
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead>Date</TableHead>
                <TableHead>Ref Doc</TableHead>
                <TableHead>Txn Type</TableHead>
                <TableHead>Item / Lot</TableHead>
                <TableHead>Party / Order</TableHead>
                <TableHead className="text-right">Qty Delta</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredMovements.map((m) => {
                const delta = Number(m.qtyDelta);
                return (
                  <TableRow key={m.id}>
                    <TableCell className="text-xs text-muted-foreground tabular-nums whitespace-nowrap">
                      {formatDate(m.txnDate)}
                    </TableCell>
                    <TableCell className="font-mono text-xs font-semibold text-foreground">
                      {m.refDocNo}
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {formatErpLabel(m.txnType)}
                    </TableCell>
                    <TableCell className="text-xs">
                      {formatItemLabel(m)} {m.lotNo ? `(Lot ${m.lotNo})` : ""}
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {m.partyName ?? "—"}
                      {m.orderNo || m.styleNo ? ` · ${formatOrderDisplay(m)}` : ""}
                    </TableCell>
                    <TableCell
                      className={cn(
                        "text-right font-semibold tabular-nums whitespace-nowrap",
                        delta >= 0 ? "text-success" : "text-destructive"
                      )}
                    >
                      {delta >= 0 ? "+" : ""}
                      {formatNumber(delta, 3)}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        )}
          </TableContainer>
        </>
      )}
    </div>
  );
}

export default function StockLedgerPage() {
  return (
    <Suspense fallback={<div className="p-6 text-xs text-muted-foreground">Loading stock ledger...</div>}>
      <StockLedgerInner />
    </Suspense>
  );
}
