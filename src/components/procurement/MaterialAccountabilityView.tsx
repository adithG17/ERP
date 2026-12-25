"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Download, Package, RefreshCw } from "lucide-react";
import { formatDate, formatErpLabel, formatNumber } from "@/lib/utils";
import { formatOrderDisplay, orderToSmartOption, type OrderOptionItem } from "@/lib/orderOptions";
import { downloadExcelSheet } from "@/core/printing/exportExcel";
import { Button } from "@/components/ui/button";
import { SmartSelect } from "@/components/ui/SmartSelect";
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

interface AccountabilityRow {
  key: string;
  partyId: number | null;
  partyName: string;
  orderId: number | null;
  orderNo: string;
  styleNo: string | null;
  buyerCode: string | null;
  buyerName: string | null;
  stockDomain: string;
  itemName: string;
  uomCode: string | null;
  issuedQty: number;
  returnedQty: number;
  issuedValue: number;
  receivedGoodPcs: number;
  expectedConsumedQty: number;
  netHeldQty: number;
  unaccountedQty: number;
  lastTxnDate: string;
}

type GroupMode = "BOTH" | "PARTY" | "ORDER";

export function MaterialAccountabilityView({
  externalDomain,
}: {
  externalDomain?: string;
}) {
  const [rows, setRows] = useState<AccountabilityRow[]>([]);
  const [parties, setParties] = useState<{ id: number; name: string; isJobWorker?: boolean }[]>([]);
  const [orders, setOrders] = useState<OrderOptionItem[]>([]);
  const [groupMode, setGroupMode] = useState<GroupMode>("BOTH");
  const [partyId, setPartyId] = useState(0);
  const [orderId, setOrderId] = useState(0);
  const [domainFilter, setDomainFilter] = useState("");
  const [search, setSearch] = useState("");
  const [sortDir, setSortDir] = useState<"desc" | "asc">("desc");
  const [loading, setLoading] = useState(true);

  const effectiveDomain = externalDomain !== undefined ? externalDomain : domainFilter;

  const loadData = useCallback(async () => {
    setLoading(true);
    const params = new URLSearchParams();
    if (partyId) params.set("partyId", String(partyId));
    if (orderId) params.set("orderId", String(orderId));
    if (effectiveDomain) params.set("domain", effectiveDomain);
    const q = params.toString() ? `?${params.toString()}` : "";
    try {
      const res = await fetch(`/api/v1/procurement/accountability${q}`);
      if (res.ok) {
        const d = await res.json();
        setRows(d.rows ?? []);
        setParties(d.parties ?? []);
        setOrders(d.orders ?? []);
      }
    } finally {
      setLoading(false);
    }
  }, [partyId, orderId, effectiveDomain]);

  useEffect(() => {
    let active = true;
    const params = new URLSearchParams();
    if (partyId) params.set("partyId", String(partyId));
    if (orderId) params.set("orderId", String(orderId));
    if (effectiveDomain) params.set("domain", effectiveDomain);
    const q = params.toString() ? `?${params.toString()}` : "";
    fetch(`/api/v1/procurement/accountability${q}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!active) return;
        if (d) {
          setRows(d.rows ?? []);
          setParties(d.parties ?? []);
          setOrders(d.orders ?? []);
        }
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [partyId, orderId, effectiveDomain]);

  const groupedRows = (() => {
    if (groupMode === "BOTH") return rows;

    const map = new Map<string, AccountabilityRow>();
    for (const r of rows) {
      const k =
        groupMode === "PARTY"
          ? `P:${r.partyId ?? 0}:${r.stockDomain}:${r.itemName}`
          : `O:${r.orderId ?? 0}:${r.stockDomain}:${r.itemName}`;
      let agg = map.get(k);
      if (!agg) {
        agg = {
          ...r,
          key: k,
          orderId: groupMode === "ORDER" ? r.orderId : null,
          orderNo: groupMode === "ORDER" ? r.orderNo : "All Orders",
          partyId: groupMode === "PARTY" ? r.partyId : null,
          partyName: groupMode === "PARTY" ? r.partyName : "All Contractors / Floor",
        };
        map.set(k, agg);
      } else {
        agg.issuedQty += r.issuedQty;
        agg.returnedQty += r.returnedQty;
        agg.expectedConsumedQty += r.expectedConsumedQty;
        agg.netHeldQty += r.netHeldQty;
        agg.unaccountedQty += r.unaccountedQty;
        agg.issuedValue += r.issuedValue;
        agg.receivedGoodPcs += r.receivedGoodPcs;
        if (r.lastTxnDate > agg.lastTxnDate) agg.lastTxnDate = r.lastTxnDate;
      }
    }
    return [...map.values()];
  })();

  const filtered = groupedRows
    .filter((r) => {
      if (!search.trim()) return true;
      const q = search.toLowerCase();
      return (
        r.partyName.toLowerCase().includes(q) ||
        r.itemName.toLowerCase().includes(q) ||
        r.orderNo.toLowerCase().includes(q) ||
        (r.styleNo ?? "").toLowerCase().includes(q) ||
        (r.buyerCode ?? "").toLowerCase().includes(q)
      );
    })
    .sort((a, b) => {
      const cmp = a.unaccountedQty - b.unaccountedQty || a.netHeldQty - b.netHeldQty;
      return sortDir === "asc" ? cmp : -cmp;
    });

  const totIssued = filtered.reduce((s, r) => s + r.issuedQty, 0);
  const totReturned = filtered.reduce((s, r) => s + r.returnedQty, 0);
  const totExpected = filtered.reduce((s, r) => s + r.expectedConsumedQty, 0);
  const totUnaccounted = filtered.reduce((s, r) => s + r.unaccountedQty, 0);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <UnderlineTabs
          value={groupMode}
          onChange={(v) => setGroupMode(v as GroupMode)}
          options={[
            { value: "BOTH", label: "Contractor × Order" },
            { value: "PARTY", label: "By Contractor" },
            { value: "ORDER", label: "By Order" },
          ]}
        />
        <div className="flex items-center gap-2">
          <Button type="button" variant="outline" size="xs" onClick={() => void loadData()}>
            <RefreshCw className={`size-3.5 ${loading ? "animate-spin" : ""}`} /> Refresh
          </Button>
          <Button
            type="button"
            variant="outline"
            size="xs"
            onClick={() =>
              downloadExcelSheet(
                filtered.map((r) => ({
                  Contractor: r.partyName,
                  Order: groupMode === "PARTY" ? "All Orders" : formatOrderDisplay(r, r.orderNo),
                  Domain: formatErpLabel(r.stockDomain),
                  Item: r.itemName,
                  UOM: r.uomCode ?? "",
                  "Issued Qty": r.issuedQty,
                  "Returned Qty": r.returnedQty,
                  "Est. Consumed": r.expectedConsumedQty,
                  "Net Held": r.netHeldQty,
                  Unaccounted: r.unaccountedQty,
                  "Last Txn": r.lastTxnDate,
                })),
                `Material_Accountability_${new Date().toISOString().slice(0, 10)}`,
                "Accountability"
              )
            }
          >
            <Download data-icon="inline-start" /> Export Excel
          </Button>
        </div>
      </div>

      <div
        className={`grid grid-cols-1 gap-3 rounded-lg border border-border bg-card p-3 ${
          externalDomain === undefined ? "sm:grid-cols-3" : "sm:grid-cols-2"
        }`}
      >
        <div>
          <label className="block text-[11px] font-medium text-muted-foreground mb-1">
            Contractor
          </label>
          <SmartSelect
            compact
            value={partyId}
            emptyOptionLabel="All Contractors"
            placeholder="All Contractors"
            options={parties
              .filter((p) => p.isJobWorker !== false)
              .map((p) => ({ value: p.id, label: p.name }))}
            onChange={(val) => setPartyId(Number(val) || 0)}
          />
        </div>
        <div>
          <label className="block text-[11px] font-medium text-muted-foreground mb-1">
            Buyer Order
          </label>
          <SmartSelect
            compact
            value={orderId}
            emptyOptionLabel="All Orders"
            placeholder="All Orders"
            options={orders.map(orderToSmartOption)}
            onChange={(val) => setOrderId(Number(val) || 0)}
          />
        </div>
        {externalDomain === undefined && (
          <div>
            <label className="block text-[11px] font-medium text-muted-foreground mb-1">
              Material Domain
            </label>
            <SmartSelect
              compact
              value={domainFilter}
              emptyOptionLabel="All Domains"
              placeholder="All Domains"
              options={[
                { value: "ACCESSORY", label: "Accessories & Trims" },
                { value: "GENERAL", label: "General / Packing" },
                { value: "YARN", label: "Yarn" },
                { value: "GREY_FABRIC", label: "Grey Fabric" },
                { value: "DYED_FABRIC", label: "Dyed Fabric" },
              ]}
              onChange={(val) => setDomainFilter(String(val || ""))}
            />
          </div>
        )}
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="rounded-lg border border-border bg-card p-3.5">
          <div className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
            Total Issued
          </div>
          <div className="mt-1 text-xl font-bold text-foreground tabular-nums">
            {formatNumber(totIssued, 2)}
          </div>
        </div>
        <div className="rounded-lg border border-border bg-card p-3.5">
          <div className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
            Returned to Store
          </div>
          <div className="mt-1 text-xl font-bold text-success-subtle-foreground tabular-nums">
            {formatNumber(totReturned, 2)}
          </div>
        </div>
        <div className="rounded-lg border border-border bg-card p-3.5">
          <div className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
            Est. BOM Consumed
          </div>
          <div className="mt-1 text-xl font-bold text-foreground tabular-nums">
            {formatNumber(totExpected, 2)}
          </div>
        </div>
        <div className="rounded-lg border border-border bg-card p-3.5">
          <div className="text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
            Unaccounted / Held
          </div>
          <div className="mt-1 text-xl font-bold text-warning-subtle-foreground tabular-nums">
            {formatNumber(totUnaccounted, 2)}
          </div>
        </div>
      </div>

      <RecordsToolbar
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search contractor, order, style, item..."
        count={filtered.length}
        sortDir={sortDir}
        sortLabel={sortDir === "desc" ? "Balance High–Low" : "Balance Low–High"}
        onToggleSort={() => setSortDir((d) => (d === "asc" ? "desc" : "asc"))}
      />

      <TableContainer>
        {loading ? (
          <TableSkeleton rows={5} cols={8} />
        ) : filtered.length === 0 ? (
          <Empty
            icon={<Package />}
            title="No contractor or order issues recorded yet"
          />
        ) : (
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                {groupMode !== "ORDER" && <TableHead>Contractor / Floor</TableHead>}
                {groupMode !== "PARTY" && <TableHead>Order / Style</TableHead>}
                <TableHead>Domain</TableHead>
                <TableHead>Item / Accessory</TableHead>
                <TableHead className="text-right">Issued</TableHead>
                <TableHead className="text-right">Returned</TableHead>
                <TableHead className="text-right">Est. Consumed</TableHead>
                <TableHead className="text-right">Unaccounted</TableHead>
                <TableHead>Last Txn</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((r) => (
                <TableRow key={r.key}>
                  {groupMode !== "ORDER" && (
                    <TableCell className="font-medium text-foreground">
                      {r.partyName}
                    </TableCell>
                  )}
                  {groupMode !== "PARTY" && (
                    <TableCell>
                      {r.orderId ? (
                        <Link
                          href={`/order-overview?orderId=${r.orderId}`}
                          className="text-link hover:underline font-medium"
                        >
                          {formatOrderDisplay(r, r.orderNo)}
                        </Link>
                      ) : (
                        <span className="text-muted-foreground">General</span>
                      )}
                    </TableCell>
                  )}
                  <TableCell className="text-xs text-muted-foreground">
                    {formatErpLabel(r.stockDomain)}
                  </TableCell>
                  <TableCell className="font-medium text-foreground">
                    {r.itemName}
                    {r.uomCode && (
                      <span className="ml-1 text-[11px] text-muted-foreground">({r.uomCode})</span>
                    )}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {formatNumber(r.issuedQty, 2)}
                  </TableCell>
                  <TableCell className="text-right text-success-subtle-foreground tabular-nums">
                    {formatNumber(r.returnedQty, 2)}
                  </TableCell>
                  <TableCell className="text-right text-muted-foreground tabular-nums">
                    {r.expectedConsumedQty > 0 ? formatNumber(r.expectedConsumedQty, 2) : "—"}
                  </TableCell>
                  <TableCell className="text-right font-semibold tabular-nums">
                    {r.unaccountedQty > 0 ? (
                      <span className="text-warning-subtle-foreground">
                        {formatNumber(r.unaccountedQty, 2)}
                      </span>
                    ) : (
                      "0.00"
                    )}
                  </TableCell>
                  <TableCell className="text-xs text-muted-foreground tabular-nums">
                    {formatDate(r.lastTxnDate)}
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
