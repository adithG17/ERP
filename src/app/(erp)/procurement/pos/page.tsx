"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Box, Check, Layers, Package, Printer, ShoppingCart } from "lucide-react";
import { formatDate, formatErpLabel, formatNumber } from "@/lib/utils";
import { formatOrderDisplay, orderSearchText } from "@/lib/orderOptions";
import { useToast } from "@/components/ui/ToastProvider";
import { PageHeader } from "@/components/ui/page-header";
import { Button, buttonVariants } from "@/components/ui/button";
import { StatusBadge } from "@/components/ui/badge";
import { WorkspaceTabs } from "@/components/ui/tabs";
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

interface PoRow {
  id: number;
  poNo: string;
  poDate: string;
  poDomain: string;
  supplierName: string | null;
  orderNo: string | null;
  styleNo: string | null;
  buyerCode: string | null;
  buyerName: string | null;
  netAmount: string;
  status: string;
  version: number;
}

export default function PurchaseOrdersPage() {
  const [pos, setPos] = useState<PoRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [domainFilter, setDomainFilter] = useState("");
  const [search, setSearch] = useState("");
  const [sortDir, setSortDir] = useState<"desc" | "asc">("desc");
  const toast = useToast();

  async function reload(dom = domainFilter) {
    const q = dom ? `?domain=${dom}` : "";
    const res = await fetch(`/api/v1/procurement/pos${q}`);
    if (res.ok) setPos((await res.json()).pos);
  }

  useEffect(() => {
    fetch(`/api/v1/procurement/pos${domainFilter ? `?domain=${domainFilter}` : ""}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((pData) => {
        if (pData) setPos(pData.pos ?? []);
        setLoading(false);
      });
  }, [domainFilter]);

  async function act(po: PoRow, action: "SUBMIT" | "APPROVE" | "REJECT" | "CLOSE") {
    const res = await fetch("/api/v1/procurement/pos", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: po.id, version: po.version, action }),
    });
    const data = await res.json();
    if (!res.ok) {
      toast.error(data.error ?? "PO action failed");
      return;
    }
    toast.success(`PO ${data.po.poNo} → ${data.po.status}`);
    await reload();
  }

  const filtered = pos
    .filter((p) => {
      if (!search.trim()) return true;
      const s = search.toLowerCase();
      return (
        p.poNo.toLowerCase().includes(s) ||
        (p.supplierName ?? "").toLowerCase().includes(s) ||
        orderSearchText(p).includes(s)
      );
    })
    .sort((a, b) => {
      const cmp = a.poDate.localeCompare(b.poDate) || a.id - b.id;
      return sortDir === "asc" ? cmp : -cmp;
    });

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Purchase Orders"
        actions={<NewEntryLink href="/procurement/pos/new" label="New Purchase Order" />}
      />

      <WorkspaceTabs
        ariaLabel="Filter purchase orders by domain"
        value={domainFilter}
        onChange={(next) => {
          setLoading(true);
          setDomainFilter(next);
        }}
        options={[
          { value: "", label: "All POs", icon: ShoppingCart },
          { value: "YARN_FABRIC", label: "Yarn & Fabric", icon: Layers },
          { value: "ACCESSORY", label: "Accessories", icon: Package },
          { value: "GENERAL", label: "General", icon: Box },
        ]}
      />

      <RecordsToolbar
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search PO no, supplier, order..."
        count={filtered.length}
        sortDir={sortDir}
        onToggleSort={() => setSortDir((d) => (d === "asc" ? "desc" : "asc"))}
      />

      <TableContainer>
        {loading ? (
          <TableSkeleton rows={5} cols={7} />
        ) : filtered.length === 0 ? (
          <Empty
            icon={<ShoppingCart />}
            title="No purchase orders found"
            description="Create a new purchase order for yarn, fabric, accessories, or consumables."
            action={<NewEntryLink href="/procurement/pos/new" label="New Purchase Order" />}
          />
        ) : (
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead>PO No</TableHead>
                <TableHead>Date</TableHead>
                <TableHead>Supplier</TableHead>
                <TableHead>Domain / Order</TableHead>
                <TableHead className="text-right">Net Amount</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((p) => (
                <TableRow key={p.id}>
                  <TableCell className="font-mono text-xs font-semibold">{p.poNo}</TableCell>
                  <TableCell className="text-xs text-muted-foreground tabular-nums whitespace-nowrap">
                    {formatDate(p.poDate)}
                  </TableCell>
                  <TableCell className="font-medium">{p.supplierName ?? "—"}</TableCell>
                  <TableCell className="text-xs text-muted-foreground">
                    {formatErpLabel(p.poDomain)}
                    {p.orderNo || p.styleNo ? ` · ${formatOrderDisplay(p)}` : ""}
                  </TableCell>
                  <TableCell className="text-right font-semibold tabular-nums">
                    ₹{formatNumber(p.netAmount)}
                  </TableCell>
                  <TableCell>
                    <StatusBadge status={p.status} />
                  </TableCell>
                  <TableCell className="text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-1.5">
                      {p.status === "DRAFT" && (
                        <Button size="xs" onClick={() => act(p, "SUBMIT")}>
                          Submit
                        </Button>
                      )}
                      {p.status === "SUBMITTED" && (
                        <>
                          <Button variant="success" size="xs" onClick={() => act(p, "APPROVE")}>
                            <Check data-icon="inline-start" /> Approve
                          </Button>
                          <Button variant="destructive-outline" size="xs" onClick={() => act(p, "REJECT")}>
                            Reject
                          </Button>
                        </>
                      )}
                      <Link
                        href={`/procurement/pos/${p.id}/print`}
                        className={buttonVariants({ variant: "outline", size: "xs" })}
                      >
                        <Printer data-icon="inline-start" /> A4 PO
                      </Link>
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
