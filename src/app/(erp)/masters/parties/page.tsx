"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Briefcase, Layers, Package, Pencil, Truck, Users, Wrench } from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { buttonVariants } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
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
import { Empty } from "@/components/ui/empty";
import { RecordsToolbar } from "@/components/erp/RecordsToolbar";
import { NewEntryLink } from "@/components/erp/NewEntryLink";

interface PartyRow {
  id: number;
  code: string | null;
  name: string;
  isBuyer: boolean;
  isYarnFabSupplier: boolean;
  isAccSupplier: boolean;
  isJobWorker: boolean;
  isTransporter: boolean;
  city: string | null;
  phone: string | null;
  contactPerson: string | null;
  gstin: string | null;
  isActive: boolean;
}

export default function PartiesMasterPage() {
  const [parties, setParties] = useState<PartyRow[]>([]);
  const [roleFilter, setRoleFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");

  useEffect(() => {
    const q = roleFilter === "all" ? "" : `?role=${roleFilter}`;
    fetch(`/api/v1/masters/parties${q}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data) setParties(data.parties);
      });
  }, [roleFilter]);

  const visible = parties
    .filter((p) => {
      if (!search.trim()) return true;
      const s = search.toLowerCase();
      return (
        p.name.toLowerCase().includes(s) ||
        (p.city ?? "").toLowerCase().includes(s) ||
        (p.gstin ?? "").toLowerCase().includes(s)
      );
    })
    .sort((a, b) => {
      const cmp = a.name.localeCompare(b.name);
      return sortDir === "asc" ? cmp : -cmp;
    });

  function renderRoles(p: PartyRow) {
    return (
      <div className="flex flex-wrap gap-1">
        {p.isBuyer && <Badge variant="info">Buyer</Badge>}
        {p.isYarnFabSupplier && <Badge variant="secondary">Yarn/Fab</Badge>}
        {p.isAccSupplier && <Badge variant="warning">Accessory</Badge>}
        {p.isJobWorker && <Badge variant="success">Job Worker</Badge>}
        {p.isTransporter && <Badge variant="outline">Transport</Badge>}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Buyers, Suppliers, Job-Workers & Transporters"
        actions={<NewEntryLink href="/masters/parties/new" label="Add Party" />}
      />

      <WorkspaceTabs
        ariaLabel="Filter parties by role"
        value={roleFilter}
        onChange={setRoleFilter}
        options={[
          { value: "all", label: "All", icon: Users },
          { value: "buyer", label: "Buyers", icon: Briefcase },
          { value: "yarn_fab", label: "Yarn & Fabric", icon: Layers },
          { value: "acc", label: "Accessories", icon: Package },
          { value: "job_worker", label: "Job Workers", icon: Wrench },
          { value: "transporter", label: "Transporters", icon: Truck },
        ]}
      />

      <RecordsToolbar
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search name, city, GST..."
        count={visible.length}
        sortDir={sortDir}
        sortLabel={sortDir === "asc" ? "Name A–Z" : "Name Z–A"}
        onToggleSort={() => setSortDir((d) => (d === "asc" ? "desc" : "asc"))}
      />

      <TableContainer className="hidden md:block">
        {visible.length === 0 ? (
          <Empty
            icon={<Users />}
            title="No parties found"
            description="Adjust the role filter or search query, or add a new party."
            action={
              <Link href="/masters/parties/new" className={buttonVariants({ size: "sm" })}>
                Add Party
              </Link>
            }
          />
        ) : (
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead>Party Name</TableHead>
                <TableHead>Roles</TableHead>
                <TableHead>City / Phone</TableHead>
                <TableHead>GSTIN</TableHead>
                <TableHead className="text-right">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {visible.map((p) => (
                <TableRow key={p.id}>
                  <TableCell>
                    <div className="font-medium text-foreground">{p.name}</div>
                    {p.contactPerson && (
                      <div className="text-xs text-muted-foreground">
                        Attn: {p.contactPerson}
                      </div>
                    )}
                  </TableCell>
                  <TableCell>{renderRoles(p)}</TableCell>
                  <TableCell className="text-xs text-muted-foreground">
                    <div>{p.city || "—"}</div>
                    {p.phone && <div className="tabular-nums">{p.phone}</div>}
                  </TableCell>
                  <TableCell className="font-mono text-xs text-muted-foreground">
                    {p.gstin || "—"}
                  </TableCell>
                  <TableCell className="text-right">
                    <Link
                      href={`/masters/parties/new?id=${p.id}`}
                      className={buttonVariants({ variant: "outline", size: "xs" })}
                    >
                      <Pencil data-icon="inline-start" /> Edit
                    </Link>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </TableContainer>

      <div className="md:hidden flex flex-col gap-3">
        {visible.length === 0 ? (
          <Card>
            <Empty icon={<Users />} title="No parties found" />
          </Card>
        ) : (
          visible.map((p) => (
            <Card key={p.id} className="p-3.5 flex flex-col gap-2">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <h3 className="text-sm font-semibold text-foreground truncate">{p.name}</h3>
                  <p className="text-xs text-muted-foreground">
                    {p.city ?? "—"} · {p.phone ?? "No phone"}
                  </p>
                </div>
                <Link
                  href={`/masters/parties/new?id=${p.id}`}
                  aria-label={`Edit ${p.name}`}
                  className={buttonVariants({ variant: "outline", size: "icon-sm" })}
                >
                  <Pencil />
                </Link>
              </div>
              {renderRoles(p)}
              {p.gstin && (
                <div className="text-[11px] font-mono text-muted-foreground">
                  GSTIN: {p.gstin}
                </div>
              )}
            </Card>
          ))
        )}
      </div>
    </div>
  );
}
