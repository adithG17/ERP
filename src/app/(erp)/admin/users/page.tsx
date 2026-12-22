"use client";

import { useEffect, useState } from "react";
import { Save, Info } from "lucide-react";
import { SmartSelect } from "@/components/ui/SmartSelect";
import { useToast } from "@/components/ui/ToastProvider";
import { PageHeader } from "@/components/ui/page-header";
import { Button } from "@/components/ui/button";
import { Badge, StatusBadge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Alert, AlertDescription } from "@/components/ui/alert";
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
import { RecordsToolbar } from "@/components/erp/RecordsToolbar";
import { NewEntryLink } from "@/components/erp/NewEntryLink";

interface RolePerm {
  moduleCode: string;
  resourceCode: string;
  canView: boolean;
  canCreate: boolean;
  canEdit: boolean;
  canDelete: boolean;
  canApprove: boolean;
  canPrintExport: boolean;
}

interface RoleRow {
  id: number;
  code: string;
  name: string;
  description: string | null;
  permissions: RolePerm[];
}

interface UserRow {
  id: number;
  username: string;
  fullName: string;
  email: string | null;
  isSuperAdmin: boolean;
  isActive: boolean;
  roles: { roleId: number; roleCode: string; roleName: string }[];
}

const RESOURCES = [
  { moduleCode: "01-admin", resourceCode: "company", label: "Admin: Company & FY" },
  { moduleCode: "01-admin", resourceCode: "users", label: "Admin: Users & RBAC" },
  { moduleCode: "01-admin", resourceCode: "audit", label: "Admin: Audit Trail" },
  { moduleCode: "01-admin", resourceCode: "backups", label: "Admin: Backups" },
  { moduleCode: "02-masters", resourceCode: "*", label: "Masters: All Catalogs & Parties" },
  { moduleCode: "03-merchandising", resourceCode: "samples", label: "Merchandising: Sampling" },
  { moduleCode: "03-merchandising", resourceCode: "orders", label: "Merchandising: Buyer Orders" },
  { moduleCode: "03-merchandising", resourceCode: "budgets", label: "Merchandising: Budgets" },
  { moduleCode: "03-merchandising", resourceCode: "ta", label: "Merchandising: Time & Action" },
  { moduleCode: "04-yarn-fabric", resourceCode: "quotations", label: "Yarn/Fab: Rate Quotations" },
  { moduleCode: "04-yarn-fabric", resourceCode: "programs", label: "Yarn/Fab: Knit/Dye Programs" },
  { moduleCode: "04-yarn-fabric", resourceCode: "dcs", label: "Yarn/Fab: Job-Work DCs" },
  { moduleCode: "04-yarn-fabric", resourceCode: "closures", label: "Yarn/Fab: Job Closures" },
  { moduleCode: "05-procurement-stores", resourceCode: "requisitions", label: "Stores: Requisitions" },
  { moduleCode: "05-procurement-stores", resourceCode: "pos", label: "Stores: Purchase Orders" },
  { moduleCode: "05-procurement-stores", resourceCode: "grns", label: "Stores: Goods Receipts (GRN)" },
  { moduleCode: "05-procurement-stores", resourceCode: "issues", label: "Stores: Issues & Returns" },
  { moduleCode: "05-procurement-stores", resourceCode: "stock", label: "Stores: Stock Ledger" },
  { moduleCode: "06-production-cmt", resourceCode: "cutting", label: "Production: Cutting Plans & Prod" },
  { moduleCode: "06-production-cmt", resourceCode: "job_orders", label: "Production: Cutting & CMT Orders" },
  { moduleCode: "06-production-cmt", resourceCode: "pieces", label: "Production: Piece DCs & WIP" },
  { moduleCode: "06-production-cmt", resourceCode: "quality", label: "Production: QC & Hourly PMS" },
  { moduleCode: "07-dispatch", resourceCode: "schedules", label: "Dispatch: Shipment Schedules" },
  { moduleCode: "07-dispatch", resourceCode: "shipments", label: "Dispatch: Dispatches & Returns" },
  { moduleCode: "08-billing", resourceCode: "bills", label: "Billing: Bills & Sales Invoices" },
  { moduleCode: "08-billing", resourceCode: "debit_notes", label: "Billing: Debit Notes" },
  { moduleCode: "09-accounting", resourceCode: "vouchers", label: "Accounts: Vouchers & Statements" },
  { moduleCode: "10-hr-payroll", resourceCode: "employees", label: "HR: Workers & Staff Master" },
  { moduleCode: "10-hr-payroll", resourceCode: "attendance", label: "HR: Daily Attendance" },
  { moduleCode: "10-hr-payroll", resourceCode: "payroll", label: "HR: Wages & Payroll Runs" },
];

const PERM_FIELDS: { key: keyof Omit<RolePerm, "moduleCode" | "resourceCode">; label: string }[] = [
  { key: "canView", label: "View" },
  { key: "canCreate", label: "Create" },
  { key: "canEdit", label: "Edit" },
  { key: "canDelete", label: "Delete" },
  { key: "canApprove", label: "Approve" },
  { key: "canPrintExport", label: "Print/Export" },
];

export default function UsersRbacPage() {
  const [tab, setTab] = useState<"USERS" | "ROLES">("USERS");
  const [users, setUsers] = useState<UserRow[]>([]);
  const [roles, setRoles] = useState<RoleRow[]>([]);
  const [search, setSearch] = useState("");
  const [selectedRoleId, setSelectedRoleId] = useState<number | null>(null);
  const [matrix, setMatrix] = useState<RolePerm[]>([]);
  const [loading, setLoading] = useState(true);
  const toast = useToast();

  function selectRole(role: RoleRow) {
    setSelectedRoleId(role.id);
    const built: RolePerm[] = RESOURCES.map((res) => {
      const found = role.permissions.find(
        (p) => p.moduleCode === res.moduleCode && p.resourceCode === res.resourceCode
      );
      return (
        found ?? {
          moduleCode: res.moduleCode,
          resourceCode: res.resourceCode,
          canView: false,
          canCreate: false,
          canEdit: false,
          canDelete: false,
          canApprove: false,
          canPrintExport: false,
        }
      );
    });
    setMatrix(built);
  }

  async function load() {
    const [uRes, rRes] = await Promise.all([
      fetch("/api/v1/admin/users"),
      fetch("/api/v1/admin/roles"),
    ]);
    if (uRes.ok && rRes.ok) {
      const uData = await uRes.json();
      const rData = await rRes.json();
      setUsers(uData.users);
      setRoles(rData.roles);
      if (rData.roles.length > 0 && !selectedRoleId) {
        selectRole(rData.roles[0]);
      }
    }
    setLoading(false);
  }

  useEffect(() => {
    Promise.all([
      fetch("/api/v1/admin/users").then((r) => (r.ok ? r.json() : null)),
      fetch("/api/v1/admin/roles").then((r) => (r.ok ? r.json() : null)),
    ]).then(([uData, rData]) => {
      if (uData) setUsers(uData.users);
      if (rData) {
        setRoles(rData.roles);
        if (rData.roles.length > 0) selectRole(rData.roles[0]);
      }
      setLoading(false);
    });
  }, []);

  async function toggleUserActive(u: UserRow) {
    const res = await fetch("/api/v1/admin/users", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: u.id, isActive: !u.isActive }),
    });
    if (res.ok) {
      toast.success(`Updated status for ${u.username}`);
      await load();
    } else {
      toast.error(`Failed to update status for ${u.username}`);
    }
  }

  async function saveRoleMatrix() {
    if (!selectedRoleId) return;
    const res = await fetch("/api/v1/admin/roles", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ roleId: selectedRoleId, permissions: matrix }),
    });
    const data = await res.json();
    if (!res.ok) {
      toast.error(data.error ?? "Failed to save permissions");
      return;
    }
    toast.success("Saved role permissions.");
    await load();
  }

  function toggleColumn(field: keyof Omit<RolePerm, "moduleCode" | "resourceCode">) {
    const allChecked = matrix.length > 0 && matrix.every((r) => r[field]);
    setMatrix((prev) => prev.map((r) => ({ ...r, [field]: !allChecked })));
  }

  function toggleRow(idx: number) {
    const row = matrix[idx];
    if (!row) return;
    const allChecked = PERM_FIELDS.every((f) => row[f.key]);
    setMatrix((prev) =>
      prev.map((m, i) =>
        i === idx
          ? {
              ...m,
              canView: !allChecked,
              canCreate: !allChecked,
              canEdit: !allChecked,
              canDelete: !allChecked,
              canApprove: !allChecked,
              canPrintExport: !allChecked,
            }
          : m
      )
    );
  }

  const filteredUsers = users.filter((u) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      u.username.toLowerCase().includes(q) ||
      u.fullName.toLowerCase().includes(q)
    );
  });

  const selectedRole = roles.find((r) => r.id === selectedRoleId);

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Users & Role-Based Access Control"
        actions={<NewEntryLink href="/admin/users/new" label="Add User" />}
      />

      <UnderlineTabs
        value={tab}
        onChange={setTab}
        options={[
          { value: "USERS", label: "User Accounts", count: users.length },
          { value: "ROLES", label: "Role Permissions Matrix", count: roles.length },
        ]}
      />

      {tab === "USERS" ? (
        <>
          <RecordsToolbar
            search={search}
            onSearchChange={setSearch}
            searchPlaceholder="Search username or full name..."
            count={filteredUsers.length}
            countLabel={filteredUsers.length === 1 ? "user" : "users"}
          />

          <TableContainer>
            {loading ? (
              <TableSkeleton rows={3} cols={5} />
            ) : (
              <Table>
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead>Username</TableHead>
                    <TableHead>Full Name</TableHead>
                    <TableHead>Roles</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredUsers.map((u) => (
                    <TableRow key={u.id}>
                      <TableCell className="font-mono text-xs font-semibold">
                        {u.username}
                      </TableCell>
                      <TableCell>{u.fullName}</TableCell>
                      <TableCell>
                        <div className="flex flex-wrap gap-1">
                          {u.isSuperAdmin && <Badge variant="info">Super Admin</Badge>}
                          {u.roles.map((r) => (
                            <Badge key={r.roleId} variant="secondary">
                              {r.roleCode}
                            </Badge>
                          ))}
                        </div>
                      </TableCell>
                      <TableCell>
                        <StatusBadge
                          status={u.isActive ? "ACTIVE" : "DISABLED"}
                          label={u.isActive ? "Active" : "Disabled"}
                        />
                      </TableCell>
                      <TableCell className="text-right">
                        <Button
                          variant="outline"
                          size="xs"
                          onClick={() => toggleUserActive(u)}
                        >
                          {u.isActive ? "Disable" : "Enable"}
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </TableContainer>
        </>
      ) : (
        <div className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="w-64">
              <SmartSelect
                allowEmpty={false}
                aria-label="Select role to configure"
                value={selectedRoleId ?? ""}
                options={roles.map((r) => ({
                  value: r.id,
                  label: `${r.name} (${r.code})`,
                }))}
                onChange={(val) => {
                  const role = roles.find((r) => r.id === Number(val));
                  if (role) selectRole(role);
                }}
              />
            </div>
            <Button size="sm" onClick={saveRoleMatrix}>
              <Save data-icon="inline-start" /> Save Permissions
            </Button>
          </div>

          {selectedRole?.code === "ADMIN" && (
            <Alert variant="info">
              <Info />
              <AlertDescription>
                Super Admin accounts automatically have full access across all modules even when explicit matrix rows are unchecked.
              </AlertDescription>
            </Alert>
          )}

          <TableContainer className="max-h-[65vh] overflow-auto">
            <Table>
              <TableHeader className="sticky top-0 z-10 bg-muted">
                <TableRow className="hover:bg-transparent">
                  <TableHead className="min-w-[240px]">Screen / Resource</TableHead>
                  {PERM_FIELDS.map((f) => {
                    const allChecked = matrix.length > 0 && matrix.every((r) => r[f.key]);
                    return (
                      <TableHead key={f.key} className="text-center">
                        <button
                          type="button"
                          onClick={() => toggleColumn(f.key)}
                          className="inline-flex flex-col items-center gap-0.5 hover:text-foreground cursor-pointer"
                          title={`Toggle all ${f.label} permissions`}
                        >
                          <span>{f.label}</span>
                          <span className="text-[10px] font-normal text-link">
                            {allChecked ? "Clear" : "All"}
                          </span>
                        </button>
                      </TableHead>
                    );
                  })}
                  <TableHead className="text-center w-20">Row</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {matrix.map((row, idx) => {
                  const meta = RESOURCES[idx];
                  const allRowChecked = PERM_FIELDS.every((f) => row[f.key]);
                  return (
                    <TableRow key={`${row.moduleCode}-${row.resourceCode}`}>
                      <TableCell className="font-medium text-foreground">
                        {meta?.label}
                      </TableCell>
                      {PERM_FIELDS.map((f) => (
                        <TableCell key={f.key} className="text-center">
                          <div className="inline-flex items-center justify-center">
                            <Checkbox
                              aria-label={`${meta?.label} — ${f.label}`}
                              checked={Boolean(row[f.key])}
                              onChange={(e) => {
                                const checked = e.target.checked;
                                setMatrix((prev) =>
                                  prev.map((m, i) =>
                                    i === idx ? { ...m, [f.key]: checked } : m
                                  )
                                );
                              }}
                            />
                          </div>
                        </TableCell>
                      ))}
                      <TableCell className="text-center">
                        <button
                          type="button"
                          onClick={() => toggleRow(idx)}
                          className="text-[11px] font-medium text-link hover:underline cursor-pointer"
                        >
                          {allRowChecked ? "None" : "All"}
                        </button>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </TableContainer>
        </div>
      )}
    </div>
  );
}
