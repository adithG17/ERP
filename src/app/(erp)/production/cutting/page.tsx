"use client";

import { useEffect, useState } from "react";
import { Scissors } from "lucide-react";
import { formatDate, formatNumber } from "@/lib/utils";
import { formatOrderDisplay, orderSearchText } from "@/lib/orderOptions";
import { PageHeader } from "@/components/ui/page-header";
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

interface PlanRow {
  id: number;
  planNo: string;
  planDate: string;
  orderNo: string | null;
  styleNo: string | null;
  buyerCode: string | null;
  buyerName: string | null;
  garmentName: string | null;
  status: string;
  items: { plannedPcs: number; actualPcsWeightGm: string }[];
}

interface EntryRow {
  id: number;
  cutNo: string;
  cutDate: string;
  orderNo: string | null;
  styleNo: string | null;
  buyerCode: string | null;
  buyerName: string | null;
  garmentName: string | null;
  isInside: boolean;
  fabrics: { usedRolls: number; usedKgs: string }[];
  pcs: { cutQty: number }[];
}

export default function CuttingRecordsPage() {
  const [tab, setTab] = useState<"PLAN" | "PRODUCTION">("PLAN");
  const [plans, setPlans] = useState<PlanRow[]>([]);
  const [entries, setEntries] = useState<EntryRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [sortDir, setSortDir] = useState<"desc" | "asc">("desc");

  useEffect(() => {
    fetch("/api/v1/production/cutting")
      .then((r) => (r.ok ? r.json() : null))
      .then((cData) => {
        if (cData) {
          setPlans(cData.plans ?? []);
          setEntries(cData.entries ?? []);
        }
        setLoading(false);
      });
  }, []);

  const filteredPlans = plans
    .filter((p) => {
      if (!search.trim()) return true;
      const q = search.toLowerCase();
      return (
        p.planNo.toLowerCase().includes(q) ||
        orderSearchText(p).includes(q) ||
        (p.garmentName ?? "").toLowerCase().includes(q)
      );
    })
    .sort((a, b) => {
      const cmp = a.planDate.localeCompare(b.planDate) || a.id - b.id;
      return sortDir === "asc" ? cmp : -cmp;
    });

  const filteredEntries = entries
    .filter((e) => {
      if (!search.trim()) return true;
      const q = search.toLowerCase();
      return (
        e.cutNo.toLowerCase().includes(q) ||
        orderSearchText(e).includes(q)
      );
    })
    .sort((a, b) => {
      const cmp = a.cutDate.localeCompare(b.cutDate) || a.id - b.id;
      return sortDir === "asc" ? cmp : -cmp;
    });

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Cutting Plans & Production"
        actions={
          <>
            <NewEntryLink
              href="/production/cutting/new?kind=PLAN"
              draftKey="/production/cutting/new:PLAN"
              variant="outline"
              label="New Plan"
            />
            <NewEntryLink
              href="/production/cutting/new?kind=PRODUCTION"
              draftKey="/production/cutting/new:PRODUCTION"
              label="Post Cutting Entry"
            />
          </>
        }
      />

      <UnderlineTabs
        value={tab}
        onChange={setTab}
        options={[
          { value: "PLAN", label: "Cutting Plans", count: plans.length },
          { value: "PRODUCTION", label: "Cutting Production", count: entries.length },
        ]}
      />

      <RecordsToolbar
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder={
          tab === "PLAN" ? "Search plan no, order, garment..." : "Search cut no, order..."
        }
        count={tab === "PLAN" ? filteredPlans.length : filteredEntries.length}
        sortDir={sortDir}
        onToggleSort={() => setSortDir((d) => (d === "asc" ? "desc" : "asc"))}
      />

      {tab === "PLAN" ? (
        <TableContainer>
          {loading ? (
            <TableSkeleton rows={5} cols={6} />
          ) : filteredPlans.length === 0 ? (
            <Empty
              icon={<Scissors />}
              title="No cutting plans found"
              description="Create a cutting plan to track planned piece weights and order quantities."
              action={
                <NewEntryLink
                  href="/production/cutting/new?kind=PLAN"
                  draftKey="/production/cutting/new:PLAN"
                  label="New Plan"
                />
              }
            />
          ) : (
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead>Plan No</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead>Order</TableHead>
                  <TableHead>Garment</TableHead>
                  <TableHead className="text-right">Planned Pcs</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredPlans.map((p) => {
                  const totalPcs = p.items.reduce((s, i) => s + i.plannedPcs, 0);
                  return (
                    <TableRow key={p.id}>
                      <TableCell className="font-mono text-xs font-semibold">
                        {p.planNo}
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground tabular-nums">
                        {formatDate(p.planDate)}
                      </TableCell>
                      <TableCell className="text-xs font-medium text-foreground">
                        {formatOrderDisplay(p)}
                      </TableCell>
                      <TableCell>{p.garmentName ?? "—"}</TableCell>
                      <TableCell className="text-right font-semibold tabular-nums">
                        {totalPcs}
                      </TableCell>
                      <TableCell>
                        <StatusBadge status={p.status} />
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
            <TableSkeleton rows={5} cols={6} />
          ) : filteredEntries.length === 0 ? (
            <Empty
              icon={<Scissors />}
              title="No cutting entries posted"
              description="Post a cutting entry to deduct fabric stock and credit cut pieces to WIP."
              action={
                <NewEntryLink
                  href="/production/cutting/new?kind=PRODUCTION"
                  draftKey="/production/cutting/new:PRODUCTION"
                  label="Post Cutting Entry"
                />
              }
            />
          ) : (
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead>Cut No</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead>Order</TableHead>
                  <TableHead>Mode</TableHead>
                  <TableHead className="text-right">Fabric Used (Kgs)</TableHead>
                  <TableHead className="text-right">Total Cut Pcs</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredEntries.map((e) => {
                  const usedKgs = e.fabrics.reduce(
                    (s, f) => s + Number(f.usedKgs || 0),
                    0
                  );
                  const cutPcs = e.pcs.reduce((s, p) => s + p.cutQty, 0);
                  return (
                    <TableRow key={e.id}>
                      <TableCell className="font-mono text-xs font-semibold">
                        {e.cutNo}
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground tabular-nums">
                        {formatDate(e.cutDate)}
                      </TableCell>
                      <TableCell className="text-xs font-medium text-foreground">
                        {formatOrderDisplay(e)}
                      </TableCell>
                      <TableCell>{e.isInside ? "In-House" : "Job-Work"}</TableCell>
                      <TableCell className="text-right tabular-nums">
                        {formatNumber(usedKgs, 3)}
                      </TableCell>
                      <TableCell className="text-right font-semibold tabular-nums">
                        {cutPcs}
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
