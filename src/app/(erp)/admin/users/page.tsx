"use client";

import { useEffect, useState } from "react";
import { Plus, Save, Shield, UserPlus } from "lucide-react";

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

export default function UsersRbacPage() {
  const [users, setUsers] = useState<UserRow[]>([]);
  const [roles, setRoles] = useState<RoleRow[]>([]);
  const [selectedRoleId, setSelectedRoleId] = useState<number | null>(null);
  const [matrix, setMatrix] = useState<RolePerm[]>([]);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const [newUser, setNewUser] = useState({
    username: "",
    fullName: "",
    email: "",
    password: "",
    roleId: 0,
  });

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
  }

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
    });
  }, []);

  async function handleCreateUser(e: React.FormEvent) {
    e.preventDefault();
    setMsg(null);
    setErr(null);
    const res = await fetch("/api/v1/admin/users", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        username: newUser.username,
        fullName: newUser.fullName,
        email: newUser.email,
        password: newUser.password,
        roleIds: newUser.roleId ? [newUser.roleId] : [],
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setErr(data.error ?? "Failed to create user");
      return;
    }
    setMsg(`Created user ${data.user.username}`);
    setNewUser({ username: "", fullName: "", email: "", password: "", roleId: 0 });
    await load();
  }

  async function toggleUserActive(u: UserRow) {
    const res = await fetch("/api/v1/admin/users", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: u.id, isActive: !u.isActive }),
    });
    if (res.ok) {
      setMsg(`Updated status for ${u.username}`);
      await load();
    }
  }

  async function saveRoleMatrix() {
    if (!selectedRoleId) return;
    setMsg(null);
    setErr(null);
    const res = await fetch("/api/v1/admin/roles", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ roleId: selectedRoleId, permissions: matrix }),
    });
    const data = await res.json();
    if (!res.ok) {
      setErr(data.error ?? "Failed to save permissions");
      return;
    }
    setMsg("Saved role permissions.");
    await load();
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-slate-900">Users &amp; Role-Based Access Control</h1>
        <p className="text-sm text-slate-500">
          Manage login accounts and screen/action permissions (`view`, `create`, `edit`, `delete`, `approve`, `print`).
        </p>
      </div>

      {msg && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2 text-sm text-emerald-800">
          {msg}
        </div>
      )}
      {err && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-2 text-sm text-red-700">
          {err}
        </div>
      )}

      {/* Create User */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
        <div className="flex items-center gap-2">
          <UserPlus className="h-4 w-4 text-slate-700" />
          <h2 className="text-base font-semibold text-slate-900">Add User</h2>
        </div>
        <form onSubmit={handleCreateUser} className="grid grid-cols-1 sm:grid-cols-5 gap-3">
          <input
            required
            placeholder="Username"
            value={newUser.username}
            onChange={(e) => setNewUser({ ...newUser, username: e.target.value })}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <input
            required
            placeholder="Full Name"
            value={newUser.fullName}
            onChange={(e) => setNewUser({ ...newUser, fullName: e.target.value })}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <input
            type="password"
            required
            placeholder="Password (min 6)"
            value={newUser.password}
            onChange={(e) => setNewUser({ ...newUser, password: e.target.value })}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <select
            value={newUser.roleId}
            onChange={(e) => setNewUser({ ...newUser, roleId: Number(e.target.value) })}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
          >
            <option value={0}>Select Role...</option>
            {roles.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name}
              </option>
            ))}
          </select>
          <button
            type="submit"
            className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 cursor-pointer"
          >
            <Plus className="h-4 w-4" /> Create
          </button>
        </form>
      </section>

      {/* Users List */}
      <section className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="border-b border-slate-200 px-5 py-3">
          <h2 className="text-base font-semibold text-slate-900">User Accounts ({users.length})</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-left text-xs text-slate-500">
                <th className="py-2.5 px-4">Username</th>
                <th className="py-2.5 px-4">Full Name</th>
                <th className="py-2.5 px-4">Roles</th>
                <th className="py-2.5 px-4">Status</th>
                <th className="py-2.5 px-4">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {users.map((u) => (
                <tr key={u.id}>
                  <td className="py-2.5 px-4 font-semibold text-slate-900">{u.username}</td>
                  <td className="py-2.5 px-4 text-slate-700">{u.fullName}</td>
                  <td className="py-2.5 px-4">
                    <div className="flex flex-wrap gap-1">
                      {u.isSuperAdmin && (
                        <span className="rounded-full bg-purple-50 px-2 py-0.5 text-[11px] font-semibold text-purple-700">
                          SUPER ADMIN
                        </span>
                      )}
                      {u.roles.map((r) => (
                        <span
                          key={r.roleId}
                          className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700"
                        >
                          {r.roleCode}
                        </span>
                      ))}
                    </div>
                  </td>
                  <td className="py-2.5 px-4">
                    <span
                      className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                        u.isActive
                          ? "bg-emerald-50 text-emerald-700"
                          : "bg-red-50 text-red-700"
                      }`}
                    >
                      {u.isActive ? "Active" : "Disabled"}
                    </span>
                  </td>
                  <td className="py-2.5 px-4">
                    <button
                      onClick={() => toggleUserActive(u)}
                      className="rounded border border-slate-300 px-2.5 py-1 text-xs font-medium hover:bg-slate-50 cursor-pointer"
                    >
                      {u.isActive ? "Disable" : "Enable"}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Role Permissions Matrix */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-center gap-2">
            <Shield className="h-4 w-4 text-slate-700" />
            <h2 className="text-base font-semibold text-slate-900">Role Permissions Matrix</h2>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={selectedRoleId ?? ""}
              onChange={(e) => {
                const role = roles.find((r) => r.id === Number(e.target.value));
                if (role) selectRole(role);
              }}
              className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
            >
              {roles.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name} ({r.code})
                </option>
              ))}
            </select>
            <button
              onClick={saveRoleMatrix}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 cursor-pointer"
            >
              <Save className="h-3.5 w-3.5" /> Save Permissions
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-left text-xs text-slate-500">
                <th className="py-2 pr-4">Screen / Resource</th>
                <th className="py-2 px-3 text-center">View</th>
                <th className="py-2 px-3 text-center">Create</th>
                <th className="py-2 px-3 text-center">Edit</th>
                <th className="py-2 px-3 text-center">Delete</th>
                <th className="py-2 px-3 text-center">Approve</th>
                <th className="py-2 px-3 text-center">Print/Export</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {matrix.map((row, idx) => {
                const meta = RESOURCES[idx];
                const fields: (keyof RolePerm)[] = [
                  "canView",
                  "canCreate",
                  "canEdit",
                  "canDelete",
                  "canApprove",
                  "canPrintExport",
                ];
                return (
                  <tr key={`${row.moduleCode}-${row.resourceCode}`}>
                    <td className="py-2 pr-4 font-medium text-slate-800">{meta?.label}</td>
                    {fields.map((field) => (
                      <td key={field} className="py-2 px-3 text-center">
                        <input
                          type="checkbox"
                          checked={Boolean(row[field])}
                          onChange={(e) => {
                            const checked = e.target.checked;
                            setMatrix((prev) =>
                              prev.map((m, i) => (i === idx ? { ...m, [field]: checked } : m))
                            );
                          }}
                          className="h-4 w-4 rounded"
                        />
                      </td>
                    ))}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
