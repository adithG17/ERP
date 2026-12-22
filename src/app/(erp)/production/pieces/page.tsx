"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Layers, Printer } from "lucide-react";
import { formatDate, formatErpLabel, formatNumber } from "@/lib/utils";
import { formatOrderDisplay, orderSearchText } from "@/lib/orderOptions";
import { PageHeader } from "@/components/ui/page-header";
import { buttonVariants } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { UnderlineTabs } from "@/components/ui/tabs";
import { Empty } from "@/components/ui/empty";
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
import { RecordsToolbar } from "@/components/erp/RecordsToolbar";
import { NewEntryLink } from "@/components/erp/NewEntryLink";

interface MovementRow {
  id: number;
  docNo: string;
  docDate: string;
  movementType: string;
  isInside: boolean;
  partyName: string | null;
  lineName: string | null;
  orderNo: string | null;
  styleNo: string | null;
  buyerCode: string | null;
  buyerName: string | null;
  toProcessName: string | null;
  bundles: number;
  weightKgs: string;
  bundleCode: string | null;
  items: { goodQty: number; mistakeQty: number }[];
}

interface WipBalanceRow {
  orderNo: string | null;
  styleNo: string | null;
  buyerCode: string | null;
  buyerName: string | null;
  processName: string | null;
  colorComboName: string | null;
  sizeName: string | null;
  isBitPcs: boolean;
  isRejected: boolean;
  balancePcs: number;
}

export default function PieceMovementsPage() {
  const [tab, setTab] = useState<"MOVEMENTS" | "WIP">("MOVEMENTS");
  const [movements, setMovements] = useState<MovementRow[]>([]);
  const [wipBalances, setWipBalances] = useState<WipBalanceRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [sortDir, setSortDir] = useState<"desc" | "asc">("desc");

  useEffect(() => {
    fetch("/api/v1/production/pieces")
      .then((r) => (r.ok ? r.json() : null))
      .then((pData) => {
        if (pData) {
          setMovements(pData.movements ?? []);
          setWipBalances(pData.wipBalances ?? []);
        }
        setLoading(false);
      });
  }, []);

  const filteredMovements = movements
    .filter((m) => {
      if (!search.trim()) return true;
      const s = search.toLowerCase();
      return (
        m.docNo.toLowerCase().includes(s) ||
        orderSearchText(m).includes(s) ||
        (m.toProcessName ?? "").toLowerCase().includes(s) ||
        (m.partyName ?? "").toLowerCase().includes(s) ||
        (m.lineName ?? "").toLowerCase().includes(s)
      );
    })
    .sort((a, b) => {
      const cmp = a.docDate.localeCompare(b.docDate) || a.id - b.id;
      return sortDir === "asc" ? cmp : -cmp;
    });

  const filteredWip = wipBalances.filter((w) => {
    if (!search.trim()) return true;
    const s = search.toLowerCase();
    return (
      orderSearchText(w).includes(s) ||
      (w.processName ?? "").toLowerCase().includes(s) ||
      (w.colorComboName ?? "").toLowerCase().includes(s)
    );
  });

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Piece Movements & WIP Stock"
        actions={<NewEntryLink href="/production/pieces/new" label="New Piece Entry" />}
      />

      <UnderlineTabs
        value={tab}
        onChange={setTab}
        options={[
          { value: "MOVEMENTS", label: "Piece DCs & Receipts", count: movements.length },
          { value: "WIP", label: "Live Process WIP Stock", count: wipBalances.length },
        ]}
      />

      <RecordsToolbar
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder={
          tab === "MOVEMENTS"
            ? "Search doc no, order, process, line/party..."
            : "Search order, style, process, combo..."
        }
        count={tab === "MOVEMENTS" ? filteredMovements.length : filteredWip.length}
        sortDir={tab === "MOVEMENTS" ? sortDir : undefined}
        onToggleSort={
          tab === "MOVEMENTS"
            ? () => setSortDir((d) => (d === "asc" ? "desc" : "asc"))
            : undefined
        }
      />

      {tab === "MOVEMENTS" ? (
        <TableContainer>
          {loading ? (
            <TableSkeleton rows={5} cols={9} />
          ) : filteredMovements.length === 0 ? (
            <Empty
              icon={<Layers />}
              title="No piece movements recorded"
              description="Issue or receive garment pieces to track WIP across floor lines and job-workers."
              action={<NewEntryLink href="/production/pieces/new" label="New Piece Entry" />}
            />
          ) : (
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead>Doc No</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Order</TableHead>
                  <TableHead>Process</TableHead>
                  <TableHead>Line / Party</TableHead>
                  <TableHead className="text-right">Good Pcs</TableHead>
                  <TableHead className="text-right">Mistake</TableHead>
                  <TableHead className="text-right">Wgt (Kg)</TableHead>
                  <TableHead className="text-right">Print</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredMovements.map((m) => {
                  const good = m.items.reduce((s, i) => s + i.goodQty, 0);
                  const mistake = m.items.reduce((s, i) => s + i.mistakeQty, 0);
                  return (
                    <TableRow key={m.id}>
                      <TableCell className="font-mono text-xs font-semibold">
                        {m.docNo}
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground tabular-nums whitespace-nowrap">
                        {formatDate(m.docDate)}
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {formatErpLabel(m.movementType)}
                      </TableCell>
                      <TableCell className="text-xs font-medium text-foreground">
                        {formatOrderDisplay(m)}
                      </TableCell>
                      <TableCell>{m.toProcessName}</TableCell>
                      <TableCell>
                        {m.isInside ? m.lineName ?? "In-House" : m.partyName ?? "—"}
                      </TableCell>
                      <TableCell className="text-right font-semibold tabular-nums">
                        {good}
                      </TableCell>
                      <TableCell className="text-right tabular-nums text-warning-subtle-foreground">
                        {mistake}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {formatNumber(m.weightKgs, 2)}
                      </TableCell>
                      <TableCell className="text-right whitespace-nowrap">
                        <Link
                          href={`/production/pieces/${m.id}/print`}
                          className={buttonVariants({ variant: "outline", size: "xs" })}
                        >
                          <Printer data-icon="inline-start" /> A4 DC
                        </Link>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </TableContainer>
      ) : (
        <TableContainer>
          {loading ? (
            <TableSkeleton rows={5} cols={7} />
          ) : filteredWip.length === 0 ? (
            <Empty
              icon={<Layers />}
              title="WIP piece ledger is empty"
              description="Balances appear automatically as cutting entries and piece movements are posted."
            />
          ) : (
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead>Order</TableHead>
                  <TableHead>Style</TableHead>
                  <TableHead>Department / Process</TableHead>
                  <TableHead>Color Combo</TableHead>
                  <TableHead>Size</TableHead>
                  <TableHead>Classification</TableHead>
                  <TableHead className="text-right">WIP Balance Pcs</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredWip.map((w, idx) => (
                  <TableRow key={idx}>
                    <TableCell className="text-xs font-medium text-foreground">
                      {w.buyerCode?.trim() || w.buyerName?.trim() || w.orderNo || "—"}
                    </TableCell>
                    <TableCell>{w.styleNo ?? "—"}</TableCell>
                    <TableCell className="font-medium">
                      {w.processName ?? "CUTTING_FLOOR"}
                    </TableCell>
                    <TableCell>{w.colorComboName ?? "Assorted"}</TableCell>
                    <TableCell>{w.sizeName ?? "All"}</TableCell>
                    <TableCell>
                      <Badge
                        variant={
                          w.isRejected
                            ? "destructive"
                            : w.isBitPcs
                              ? "warning"
                              : "success"
                        }
                      >
                        {w.isRejected
                          ? "Mistake/Rej"
                          : w.isBitPcs
                            ? "Bit Panel"
                            : "Good Pcs"}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right font-semibold tabular-nums">
                      {w.balancePcs}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </TableContainer>
      )}
    </div>
  );
}
