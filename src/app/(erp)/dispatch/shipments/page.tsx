"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Printer, Truck } from "lucide-react";
import { formatDate, formatNumber } from "@/lib/utils";
import { formatOrderDisplay, orderSearchText } from "@/lib/orderOptions";
import { PageHeader } from "@/components/ui/page-header";
import { buttonVariants } from "@/components/ui/button";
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
import { NewEntryLink } from "@/components/erp/NewEntryLink";

interface ShipmentRow {
  id: number;
  dispatchNo: string;
  dispatchDate: string;
  orderNo: string | null;
  styleNo: string | null;
  buyerCode: string | null;
  buyerName: string | null;
  portName: string | null;
  vehicleNo: string | null;
  containerNo: string | null;
  totalCartons: number;
  totalPcs: number;
  grossWeightKgs: string;
}

interface ReturnRow {
  id: number;
  returnNo: string;
  returnDate: string;
  orderNo: string | null;
  styleNo: string | null;
  buyerCode: string | null;
  buyerName: string | null;
  dispatchNo: string | null;
  partyDcNo: string | null;
  reason: string | null;
  items: { pcs: number }[];
}

export default function ShipmentsPage() {
  const [tab, setTab] = useState<"DISPATCH" | "RETURN">("DISPATCH");
  const [shipments, setShipments] = useState<ShipmentRow[]>([]);
  const [returns, setReturns] = useState<ReturnRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [sortDir, setSortDir] = useState<"desc" | "asc">("desc");

  useEffect(() => {
    fetch("/api/v1/dispatch/shipments")
      .then((r) => (r.ok ? r.json() : null))
      .then((sData) => {
        if (sData) {
          setShipments(sData.shipments ?? []);
          setReturns(sData.returns ?? []);
        }
        setLoading(false);
      });
  }, []);

  const filteredShipments = shipments
    .filter((s) => {
      if (!search.trim()) return true;
      const q = search.toLowerCase();
      return (
        s.dispatchNo.toLowerCase().includes(q) ||
        orderSearchText(s).includes(q) ||
        (s.portName ?? "").toLowerCase().includes(q)
      );
    })
    .sort((a, b) => {
      const cmp = a.dispatchDate.localeCompare(b.dispatchDate) || a.id - b.id;
      return sortDir === "asc" ? cmp : -cmp;
    });

  const filteredReturns = returns
    .filter((r) => {
      if (!search.trim()) return true;
      const q = search.toLowerCase();
      return (
        r.returnNo.toLowerCase().includes(q) ||
        orderSearchText(r).includes(q) ||
        (r.dispatchNo ?? "").toLowerCase().includes(q) ||
        (r.partyDcNo ?? "").toLowerCase().includes(q)
      );
    })
    .sort((a, b) => {
      const cmp = a.returnDate.localeCompare(b.returnDate) || a.id - b.id;
      return sortDir === "asc" ? cmp : -cmp;
    });

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Carton Dispatches & Returns"
        actions={
          <>
            <NewEntryLink
              href="/dispatch/shipments/new?kind=RETURN"
              draftKey="/dispatch/shipments/new:RETURN"
              variant="outline"
              label="Shipment Return"
            />
            <NewEntryLink
              href="/dispatch/shipments/new?kind=DISPATCH"
              draftKey="/dispatch/shipments/new:DISPATCH"
              label="New Dispatch"
            />
          </>
        }
      />

      <UnderlineTabs
        value={tab}
        onChange={setTab}
        options={[
          { value: "DISPATCH", label: "Shipment Dispatches", count: shipments.length },
          { value: "RETURN", label: "Shipment Returns", count: returns.length },
        ]}
      />

      <RecordsToolbar
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder={
          tab === "DISPATCH"
            ? "Search dispatch no, order, buyer, port..."
            : "Search return no, order, dispatch ref..."
        }
        count={tab === "DISPATCH" ? filteredShipments.length : filteredReturns.length}
        sortDir={sortDir}
        onToggleSort={() => setSortDir((d) => (d === "asc" ? "desc" : "asc"))}
      />

      {tab === "DISPATCH" ? (
        <TableContainer>
          {loading ? (
            <TableSkeleton rows={5} cols={9} />
          ) : filteredShipments.length === 0 ? (
            <Empty
              icon={<Truck />}
              title="No shipments dispatched yet"
              description="Issue a carton dispatch DC to deduct finished goods and print Legacy A4 docs."
              action={
                <NewEntryLink
                  href="/dispatch/shipments/new?kind=DISPATCH"
                  draftKey="/dispatch/shipments/new:DISPATCH"
                  label="New Dispatch"
                />
              }
            />
          ) : (
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead>Dispatch No</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead>Order</TableHead>
                  <TableHead>Buyer</TableHead>
                  <TableHead>Port</TableHead>
                  <TableHead className="text-right">Cartons</TableHead>
                  <TableHead className="text-right">Total Pcs</TableHead>
                  <TableHead className="text-right">Gross Kg</TableHead>
                  <TableHead className="text-right">Print</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredShipments.map((s) => (
                  <TableRow key={s.id}>
                    <TableCell className="font-mono text-xs font-semibold">
                      {s.dispatchNo}
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground tabular-nums whitespace-nowrap">
                      {formatDate(s.dispatchDate)}
                    </TableCell>
                    <TableCell className="text-xs font-medium text-foreground">
                      {formatOrderDisplay(s)}
                    </TableCell>
                    <TableCell>{s.buyerName}</TableCell>
                    <TableCell>{s.portName ?? "—"}</TableCell>
                    <TableCell className="text-right tabular-nums">
                      {s.totalCartons}
                    </TableCell>
                    <TableCell className="text-right font-semibold tabular-nums">
                      {s.totalPcs}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatNumber(s.grossWeightKgs, 2)}
                    </TableCell>
                    <TableCell className="text-right whitespace-nowrap">
                      <Link
                        href={`/dispatch/shipments/${s.id}/print`}
                        className={buttonVariants({ variant: "outline", size: "xs" })}
                      >
                        <Printer data-icon="inline-start" /> A4 DC
                      </Link>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </TableContainer>
      ) : (
        <TableContainer>
          {loading ? (
            <TableSkeleton rows={5} cols={7} />
          ) : filteredReturns.length === 0 ? (
            <Empty
              icon={<Truck />}
              title="No shipment returns recorded"
              description="Record returned cartons to credit garments back to WIP."
            />
          ) : (
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead>Return No</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead>Order</TableHead>
                  <TableHead>Dispatch Ref</TableHead>
                  <TableHead>Party DC</TableHead>
                  <TableHead>Reason</TableHead>
                  <TableHead className="text-right">Returned Pcs</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredReturns.map((r) => {
                  const pcs = r.items.reduce((s, i) => s + i.pcs, 0);
                  return (
                    <TableRow key={r.id}>
                      <TableCell className="font-mono text-xs font-semibold">
                        {r.returnNo}
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground tabular-nums whitespace-nowrap">
                        {formatDate(r.returnDate)}
                      </TableCell>
                      <TableCell className="text-xs font-medium text-foreground">
                        {formatOrderDisplay(r)}
                      </TableCell>
                      <TableCell className="font-mono text-xs">
                        {r.dispatchNo ?? "—"}
                      </TableCell>
                      <TableCell>{r.partyDcNo ?? "—"}</TableCell>
                      <TableCell>{r.reason ?? "—"}</TableCell>
                      <TableCell className="text-right font-semibold tabular-nums">
                        {pcs}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </TableContainer>
      )}
    </div>
  );
}
