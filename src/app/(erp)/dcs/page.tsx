"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Printer, Truck } from "lucide-react";
import { formatDate, formatErpLabel } from "@/lib/utils";
import { formatOrderDisplay, orderSearchText } from "@/lib/orderOptions";
import { PageHeader } from "@/components/ui/page-header";
import { buttonVariants } from "@/components/ui/button";
import { StatusBadge } from "@/components/ui/badge";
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

type DcCategory =
  | "YARN_FABRIC"
  | "ACCESSORY_STORES"
  | "GARMENT_PIECES"
  | "SHIPMENT";

interface UnifiedDcRow {
  key: string;
  category: DcCategory;
  id: number;
  docNo: string;
  docDate: string;
  subType: string;
  partyOrLine: string;
  orderNo: string;
  styleNo?: string | null;
  buyerCode?: string | null;
  buyerName?: string | null;
  qtyDisplay: string;
  status: string;
  printHref: string;
  secondaryPrintHref: string | null;
  secondaryLabel: string | null;
}

export default function DeliveryChallansRegisterPage() {
  const [dcs, setDcs] = useState<UnifiedDcRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<"ALL" | DcCategory>("ALL");
  const [search, setSearch] = useState("");
  const [sortDir, setSortDir] = useState<"desc" | "asc">("desc");

  useEffect(() => {
    fetch("/api/v1/dcs")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data) setDcs(data.dcs ?? []);
        setLoading(false);
      });
  }, []);

  const filtered = dcs
    .filter((d) => {
      if (tab !== "ALL" && d.category !== tab) return false;
      if (!search.trim()) return true;
      const q = search.toLowerCase();
      return (
        d.docNo.toLowerCase().includes(q) ||
        d.partyOrLine.toLowerCase().includes(q) ||
        orderSearchText(d).includes(q) ||
        d.subType.toLowerCase().includes(q)
      );
    })
    .sort((a, b) => {
      const cmp = a.docDate.localeCompare(b.docDate) || a.id - b.id;
      return sortDir === "asc" ? cmp : -cmp;
    });

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Delivery Challans"
        description="Unified register across Yarn & Fabric, Stores, Garment Pieces, and Buyer Shipments."
        actions={
          <NewEntryLink
            href="/dcs/new"
            draftKey={["/dcs/new:yf", "/dcs/new:store", "/dcs/new:pcs", "/dcs/new:ship"]}
            label="Issue Delivery Challan"
          />
        }
      />

      <UnderlineTabs
        value={tab}
        onChange={setTab}
        options={[
          { value: "ALL", label: "All DCs", count: dcs.length },
          {
            value: "YARN_FABRIC",
            label: "Yarn & Fabric",
            count: dcs.filter((d) => d.category === "YARN_FABRIC").length,
          },
          {
            value: "ACCESSORY_STORES",
            label: "Stores",
            count: dcs.filter((d) => d.category === "ACCESSORY_STORES").length,
          },
          {
            value: "GARMENT_PIECES",
            label: "Pieces",
            count: dcs.filter((d) => d.category === "GARMENT_PIECES").length,
          },
          {
            value: "SHIPMENT",
            label: "Shipments",
            count: dcs.filter((d) => d.category === "SHIPMENT").length,
          },
        ]}
      />

      <RecordsToolbar
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search DC No, Party, Order..."
        count={filtered.length}
        sortDir={sortDir}
        onToggleSort={() => setSortDir((d) => (d === "asc" ? "desc" : "asc"))}
      />

      <TableContainer>
        {loading ? (
          <TableSkeleton rows={6} cols={8} />
        ) : filtered.length === 0 ? (
          <Empty
            icon={<Truck />}
            title="No delivery challans found"
            description="Adjust your search or category filter, or issue a new delivery challan."
            action={
              <Link href="/dcs/new" className={buttonVariants({ size: "sm" })}>
                Issue Delivery Challan
              </Link>
            }
          />
        ) : (
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead>DC No</TableHead>
                <TableHead>Date</TableHead>
                <TableHead>Domain / Movement</TableHead>
                <TableHead>Party / Floor</TableHead>
                <TableHead>Order</TableHead>
                <TableHead className="text-right">Qty / Weight</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Print</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((dc) => (
                <TableRow key={dc.key}>
                  <TableCell className="font-mono text-xs font-semibold text-foreground whitespace-nowrap">
                    {dc.docNo}
                  </TableCell>
                  <TableCell className="text-xs text-muted-foreground tabular-nums whitespace-nowrap">
                    {formatDate(dc.docDate)}
                  </TableCell>
                  <TableCell className="text-xs text-muted-foreground">
                    {formatErpLabel(dc.subType)}
                  </TableCell>
                  <TableCell className="font-medium text-foreground">
                    {dc.partyOrLine}
                  </TableCell>
                  <TableCell className="text-xs font-medium text-foreground">
                    {formatOrderDisplay(dc, dc.orderNo)}
                  </TableCell>
                  <TableCell className="text-right font-semibold tabular-nums whitespace-nowrap">
                    {dc.qtyDisplay}
                  </TableCell>
                  <TableCell>
                    <StatusBadge status={dc.status} />
                  </TableCell>
                  <TableCell className="text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-1.5">
                      <Link
                        href={dc.printHref}
                        className={buttonVariants({ variant: "outline", size: "xs" })}
                      >
                        <Printer data-icon="inline-start" /> A4 DC
                      </Link>
                      {dc.secondaryPrintHref && (
                        <Link
                          href={dc.secondaryPrintHref}
                          className={buttonVariants({ variant: "ghost", size: "xs" })}
                        >
                          {dc.secondaryLabel}
                        </Link>
                      )}
                    </div>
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
