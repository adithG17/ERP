"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Briefcase, Layers, Package, Pencil, Plus, Settings2, Trash2, Truck, Users, Wrench } from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { Button, buttonVariants } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Dialog } from "@/components/ui/dialog";
import { useToast } from "@/components/ui/ToastProvider";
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

interface PartyRoleMeta {
  id: number;
  code: string;
  name: string;
  description: string | null;
  isSystem: boolean;
  isActive: boolean;
  partyCount?: number;
}

interface PartyRow {
  id: number;
  code: string | null;
  name: string;
  isBuyer: boolean;
  isYarnFabSupplier: boolean;
  isAccSupplier: boolean;
  isJobWorker: boolean;
  isTransporter: boolean;
  roles?: { id: number; code: string; name: string; isSystem: boolean }[];
  city: string | null;
  phone: string | null;
  contactPerson: string | null;
  gstin: string | null;
  isActive: boolean;
}

const ROLE_BADGE_VARIANT: Record<string, "info" | "secondary" | "warning" | "success" | "outline"> = {
  BUYER: "info",
  YARN_FAB_SUPPLIER: "secondary",
  ACC_SUPPLIER: "warning",
  JOB_WORKER: "success",
  TRANSPORTER: "outline",
};

export default function PartiesMasterPage() {
  const toast = useToast();
  const [parties, setParties] = useState<PartyRow[]>([]);
  const [partyRoles, setPartyRoles] = useState<PartyRoleMeta[]>([]);
  const [roleFilter, setRoleFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");
  const [rolesModalOpen, setRolesModalOpen] = useState(false);
  const [newRoleName, setNewRoleName] = useState("");
  const [newRoleDesc, setNewRoleDesc] = useState("");
  const [editingRoleId, setEditingRoleId] = useState<number | null>(null);
  const [editingRoleName, setEditingRoleName] = useState("");
  const [editingRoleDesc, setEditingRoleDesc] = useState("");
  const [savingRole, setSavingRole] = useState(false);

  const loadParties = useCallback(async () => {
    const q = roleFilter === "all" ? "" : `?role=${encodeURIComponent(roleFilter)}`;
    const res = await fetch(`/api/v1/masters/parties${q}`);
    if (res.ok) {
      const data = await res.json();
      setParties(data.parties ?? []);
    }
  }, [roleFilter]);

  const loadPartyRoles = useCallback(async () => {
    const res = await fetch("/api/v1/masters/party-roles");
    if (res.ok) {
      const data = await res.json();
      setPartyRoles(data.roles ?? []);
    }
  }, []);

  useEffect(() => {
    let active = true;
    const q = roleFilter === "all" ? "" : `?role=${encodeURIComponent(roleFilter)}`;
    fetch(`/api/v1/masters/parties${q}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (active && data) setParties(data.parties ?? []);
      });
    return () => {
      active = false;
    };
  }, [roleFilter]);

  useEffect(() => {
    let active = true;
    fetch("/api/v1/masters/party-roles")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (active && data) setPartyRoles(data.roles ?? []);
      });
    return () => {
      active = false;
    };
  }, []);

  async function handleCreateRole(e: React.FormEvent) {
    e.preventDefault();
    if (!newRoleName.trim()) return;
    setSavingRole(true);
    try {
      const res = await fetch("/api/v1/masters/party-roles", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: newRoleName.trim(), description: newRoleDesc.trim() || null }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Failed to create role");
      setNewRoleName("");
      setNewRoleDesc("");
      toast.success(`Added party role "${data.role.name}"`);
      await Promise.all([loadPartyRoles(), loadParties()]);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to create role");
    } finally {
      setSavingRole(false);
    }
  }

  async function handleSaveRoleEdit(role: PartyRoleMeta) {
    if (!editingRoleName.trim()) return;
    setSavingRole(true);
    try {
      const res = await fetch("/api/v1/masters/party-roles", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: role.id,
          name: editingRoleName.trim(),
          description: editingRoleDesc.trim() || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Failed to update role");
      setEditingRoleId(null);
      toast.success(`Updated role "${data.role.name}"`);
      await Promise.all([loadPartyRoles(), loadParties()]);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to update role");
    } finally {
      setSavingRole(false);
    }
  }

  async function handleDeleteRole(role: PartyRoleMeta) {
    setSavingRole(true);
    try {
      const res = await fetch(`/api/v1/masters/party-roles?id=${role.id}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Failed to delete role");
      if (roleFilter === `role:${role.id}`) setRoleFilter("all");
      toast.success(`Deleted role "${role.name}"`);
      await Promise.all([loadPartyRoles(), loadParties()]);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to delete role");
    } finally {
      setSavingRole(false);
    }
  }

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
    if (p.roles && p.roles.length > 0) {
      return (
        <div className="flex flex-wrap gap-1">
          {p.roles.map((r) => (
            <Badge key={r.id} variant={ROLE_BADGE_VARIANT[r.code] ?? "secondary"}>
              {r.name}
            </Badge>
          ))}
        </div>
      );
    }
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

  const customRoles = partyRoles.filter((r) => !r.isSystem && r.isActive);

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Buyers, Suppliers, Job-Workers & Transporters"
        actions={
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setRolesModalOpen(true)}
            >
              <Settings2 data-icon="inline-start" />
              Manage Roles
            </Button>
            <NewEntryLink href="/masters/parties/new" label="Add Party" />
          </div>
        }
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
          ...customRoles.map((cr) => ({
            value: `role:${cr.id}`,
            label: cr.name,
            icon: Users,
          })),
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

      <Dialog
        open={rolesModalOpen}
        onClose={() => {
          setRolesModalOpen(false);
          setEditingRoleId(null);
        }}
        title="Manage Party Roles"
        description="Add custom party roles, rename existing labels, or delete unused custom roles."
        className="max-w-xl"
      >
        <div className="flex flex-col gap-4">
          <form onSubmit={handleCreateRole} className="flex flex-col sm:flex-row gap-2">
            <Input
              placeholder="New role name (e.g. Washing Vendor)"
              value={newRoleName}
              onChange={(e) => setNewRoleName(e.target.value)}
              className="flex-1"
            />
            <Input
              placeholder="Optional description"
              value={newRoleDesc}
              onChange={(e) => setNewRoleDesc(e.target.value)}
              className="flex-1"
            />
            <Button type="submit" size="sm" disabled={savingRole || !newRoleName.trim()}>
              <Plus data-icon="inline-start" /> Add
            </Button>
          </form>

          <div className="divide-y divide-border rounded-lg border border-border overflow-hidden">
            {partyRoles.map((role) => {
              const isEditing = editingRoleId === role.id;
              return (
                <div
                  key={role.id}
                  className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5 text-xs bg-card"
                >
                  {isEditing ? (
                    <div className="flex flex-1 flex-wrap items-center gap-2">
                      <Input
                        value={editingRoleName}
                        onChange={(e) => setEditingRoleName(e.target.value)}
                        className="h-7 text-xs flex-1 min-w-[140px]"
                      />
                      <Input
                        value={editingRoleDesc}
                        placeholder="Description"
                        onChange={(e) => setEditingRoleDesc(e.target.value)}
                        className="h-7 text-xs flex-1 min-w-[140px]"
                      />
                      <Button
                        type="button"
                        size="xs"
                        disabled={savingRole}
                        onClick={() => void handleSaveRoleEdit(role)}
                      >
                        Save
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="xs"
                        onClick={() => setEditingRoleId(null)}
                      >
                        Cancel
                      </Button>
                    </div>
                  ) : (
                    <>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-foreground">{role.name}</span>
                          {role.isSystem ? (
                            <Badge variant="outline" className="text-[10px]">
                              Core
                            </Badge>
                          ) : null}
                          <span className="text-[11px] text-muted-foreground tabular-nums">
                            {role.partyCount ?? 0} parties
                          </span>
                        </div>
                        {role.description && (
                          <div className="text-[11px] text-muted-foreground truncate">
                            {role.description}
                          </div>
                        )}
                      </div>
                      <div className="flex items-center gap-1">
                        <Button
                          type="button"
                          variant="ghost"
                          size="xs"
                          onClick={() => {
                            setEditingRoleId(role.id);
                            setEditingRoleName(role.name);
                            setEditingRoleDesc(role.description ?? "");
                          }}
                        >
                          <Pencil className="size-3.5" />
                        </Button>
                        {!role.isSystem && (
                          <Button
                            type="button"
                            variant="ghost"
                            size="xs"
                            disabled={savingRole}
                            onClick={() => void handleDeleteRole(role)}
                            className="text-destructive hover:text-destructive"
                          >
                            <Trash2 className="size-3.5" />
                          </Button>
                        )}
                      </div>
                    </>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </Dialog>
    </div>
  );
}
