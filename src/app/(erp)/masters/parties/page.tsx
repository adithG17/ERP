"use client";

import { useEffect, useState } from "react";
import { Plus, Search, Pencil, X, Save } from "lucide-react";
import { useToast } from "@/components/ui/ToastProvider";

interface PartyRow {
  id: number;
  code: string | null;
  name: string;
  isBuyer: boolean;
  isYarnFabSupplier: boolean;
  isAccSupplier: boolean;
  isJobWorker: boolean;
  isTransporter: boolean;
  addressLine1: string | null;
  city: string | null;
  state: string | null;
  phone: string | null;
  email: string | null;
  contactPerson: string | null;
  gstin: string | null;
  pan: string | null;
  tdsApplicable: boolean;
  tdsPct: string;
  paymentTerms: string | null;
  isActive: boolean;
  processIds: number[];
}

const EMPTY_FORM: Partial<PartyRow> = {
  code: "",
  name: "",
  isBuyer: false,
  isYarnFabSupplier: false,
  isAccSupplier: false,
  isJobWorker: false,
  isTransporter: false,
  addressLine1: "",
  city: "",
  state: "",
  phone: "",
  email: "",
  contactPerson: "",
  gstin: "",
  pan: "",
  tdsApplicable: false,
  tdsPct: "0",
  paymentTerms: "",
  isActive: true,
  processIds: [],
};

export default function PartiesMasterPage() {
  const [parties, setParties] = useState<PartyRow[]>([]);
  const [processes, setProcesses] = useState<{ id: number; name: string; category: string }[]>([]);
  const [roleFilter, setRoleFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [editing, setEditing] = useState<Partial<PartyRow> | null>(null);
  const toast = useToast();

  async function load() {
    const q = roleFilter === "all" ? "" : `?role=${roleFilter}`;
    const res = await fetch(`/api/v1/masters/parties${q}`);
    if (res.ok) {
      const data = await res.json();
      setParties(data.parties);
    }
  }

  useEffect(() => {
    const q = roleFilter === "all" ? "" : `?role=${roleFilter}`;
    fetch(`/api/v1/masters/parties${q}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data) setParties(data.parties);
      });
  }, [roleFilter]);

  useEffect(() => {
    fetch("/api/v1/masters/bootstrap")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.processes) setProcesses(data.processes);
      });
  }, []);

  async function saveParty(e: React.FormEvent) {
    e.preventDefault();
    if (!editing) return;
    const isUpdate = Boolean(editing.id);
    const res = await fetch("/api/v1/masters/parties", {
      method: isUpdate ? "PUT" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(editing),
    });
    const data = await res.json();
    if (!res.ok) {
      toast.error(data.error ?? "Failed to save party");
      return;
    }
    toast.success(`${isUpdate ? "Updated" : "Added"} ${data.party.name}`);
    setEditing(null);
    await load();
  }

  const visible = parties.filter((p) => {
    if (!search.trim()) return true;
    const s = search.toLowerCase();
    return (
      p.name.toLowerCase().includes(s) ||
      (p.city ?? "").toLowerCase().includes(s) ||
      (p.gstin ?? "").toLowerCase().includes(s)
    );
  });

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">
            Buyers, Suppliers, Job-Workers &amp; Transporters
          </h1>
          <p className="text-sm text-slate-500">
            Unified party directory replacing legacy scattered buyer/supplier/roadways tables.
          </p>
        </div>
        <button
          onClick={() => setEditing({ ...EMPTY_FORM })}
          className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-sm font-semibold text-white hover:bg-slate-800 cursor-pointer"
        >
          <Plus className="h-4 w-4" /> Add Party
        </button>
      </div>

      {/* Filter Pills + Search */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {[
            { key: "all", label: "All Parties" },
            { key: "buyer", label: "Buyers" },
            { key: "yarn_fab", label: "Yarn & Fabric Suppliers" },
            { key: "acc", label: "Accessory Suppliers" },
            { key: "job_worker", label: "Job Workers (Knit/Dye/CMT)" },
            { key: "transporter", label: "Transporters" },
          ].map((tab) => (
            <button
              key={tab.key}
              onClick={() => setRoleFilter(tab.key)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                roleFilter === tab.key
                  ? "bg-slate-900 text-white"
                  : "bg-white border border-slate-200 text-slate-700 hover:bg-slate-100"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
        <div className="relative w-full sm:w-64">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name, city, GST..."
            className="w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 py-1.5 text-sm"
          />
        </div>
      </div>

      {/* Add/Edit Modal/Drawer */}
      {editing && (
        <form
          onSubmit={saveParty}
          className="rounded-xl border border-blue-200 bg-white p-5 shadow-sm space-y-4"
        >
          <div className="flex items-center justify-between border-b border-slate-200 pb-3">
            <h2 className="text-base font-semibold text-slate-900">
              {editing.id ? `Edit Party: ${editing.name}` : "New Party"}
            </h2>
            <button
              type="button"
              onClick={() => setEditing(null)}
              className="rounded-lg p-1 text-slate-500 hover:bg-slate-100"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="flex flex-wrap gap-4 bg-slate-50 rounded-lg p-3">
            {[
              { key: "isBuyer", label: "Buyer" },
              { key: "isYarnFabSupplier", label: "Yarn / Fabric Supplier" },
              { key: "isAccSupplier", label: "Accessory Supplier" },
              { key: "isJobWorker", label: "Job Worker (Knit/Dye/CMT)" },
              { key: "isTransporter", label: "Transporter / Roadways" },
            ].map((flag) => (
              <label key={flag.key} className="flex items-center gap-2 text-sm font-medium text-slate-700">
                <input
                  type="checkbox"
                  checked={Boolean(editing[flag.key as keyof PartyRow])}
                  onChange={(e) =>
                    setEditing({ ...editing, [flag.key]: e.target.checked })
                  }
                  className="h-4 w-4 rounded"
                />
                {flag.label}
              </label>
            ))}
          </div>

          {editing.isJobWorker && processes.length > 0 && (
            <div className="bg-slate-50 rounded-lg p-3 space-y-2">
              <div className="text-xs font-semibold text-slate-600">
                Job-Work Processes (leave unchecked to allow all job-work processes)
              </div>
              <div className="flex flex-wrap gap-3">
                {processes.map((pr) => {
                  const selected = (editing.processIds ?? []).includes(pr.id);
                  return (
                    <label key={pr.id} className="flex items-center gap-1.5 text-xs text-slate-700">
                      <input
                        type="checkbox"
                        checked={selected}
                        onChange={(e) => {
                          const curr = editing.processIds ?? [];
                          const next = e.target.checked
                            ? [...curr, pr.id]
                            : curr.filter((id) => id !== pr.id);
                          setEditing({ ...editing, processIds: next });
                        }}
                        className="h-3.5 w-3.5 rounded"
                      />
                      {pr.name}
                    </label>
                  );
                })}
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Party Name *</label>
              <input
                required
                value={editing.name ?? ""}
                onChange={(e) => setEditing({ ...editing, name: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Short Code</label>
              <input
                value={editing.code ?? ""}
                onChange={(e) => setEditing({ ...editing, code: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Contact Person</label>
              <input
                value={editing.contactPerson ?? ""}
                onChange={(e) => setEditing({ ...editing, contactPerson: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Phone</label>
              <input
                value={editing.phone ?? ""}
                onChange={(e) => setEditing({ ...editing, phone: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Email</label>
              <input
                value={editing.email ?? ""}
                onChange={(e) => setEditing({ ...editing, email: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Address</label>
              <input
                value={editing.addressLine1 ?? ""}
                onChange={(e) => setEditing({ ...editing, addressLine1: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">City</label>
              <input
                value={editing.city ?? ""}
                onChange={(e) => setEditing({ ...editing, city: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">GSTIN</label>
              <input
                value={editing.gstin ?? ""}
                onChange={(e) => setEditing({ ...editing, gstin: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">PAN</label>
              <input
                value={editing.pan ?? ""}
                onChange={(e) => setEditing({ ...editing, pan: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Payment Terms</label>
              <input
                value={editing.paymentTerms ?? ""}
                onChange={(e) => setEditing({ ...editing, paymentTerms: e.target.value })}
                placeholder="e.g. 30 Days"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div className="flex items-center gap-3 pt-5">
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={Boolean(editing.tdsApplicable)}
                  onChange={(e) => setEditing({ ...editing, tdsApplicable: e.target.checked })}
                  className="h-4 w-4 rounded"
                />
                TDS %
              </label>
              <input
                type="number"
                step="0.01"
                placeholder="e.g. 2"
                value={editing.tdsPct ?? ""}
                onChange={(e) => setEditing({ ...editing, tdsPct: e.target.value })}
                className="w-24 rounded-lg border border-slate-300 px-2 py-1.5 text-sm"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setEditing(null)}
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white cursor-pointer"
            >
              <Save className="h-4 w-4" /> Save Party
            </button>
          </div>
        </form>
      )}

      {/* Desktop Table & Mobile Cards */}
      <div className="hidden md:block rounded-xl border border-slate-200 bg-white overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50 text-left text-xs text-slate-500">
              <th className="py-2.5 px-4">Party Name</th>
              <th className="py-2.5 px-4">Roles</th>
              <th className="py-2.5 px-4">City / Phone</th>
              <th className="py-2.5 px-4">GSTIN</th>
              <th className="py-2.5 px-4">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {visible.map((p) => (
              <tr key={p.id} className="hover:bg-slate-50">
                <td className="py-2.5 px-4">
                  <div className="font-semibold text-slate-900">{p.name}</div>
                  {p.contactPerson && (
                    <div className="text-xs text-slate-500">Attn: {p.contactPerson}</div>
                  )}
                </td>
                <td className="py-2.5 px-4">
                  <div className="flex flex-wrap gap-1">
                    {p.isBuyer && <span className="rounded bg-blue-50 px-2 py-0.5 text-[11px] font-medium text-blue-700">Buyer</span>}
                    {p.isYarnFabSupplier && <span className="rounded bg-indigo-50 px-2 py-0.5 text-[11px] font-medium text-indigo-700">Yarn/Fab</span>}
                    {p.isAccSupplier && <span className="rounded bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-700">Accessory</span>}
                    {p.isJobWorker && <span className="rounded bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700">Job Worker</span>}
                    {p.isTransporter && <span className="rounded bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700">Transport</span>}
                  </div>
                </td>
                <td className="py-2.5 px-4 text-xs text-slate-600">
                  <div>{p.city || "—"}</div>
                  <div>{p.phone || ""}</div>
                </td>
                <td className="py-2.5 px-4 font-mono text-xs text-slate-700">{p.gstin || "—"}</td>
                <td className="py-2.5 px-4">
                  <button
                    onClick={() => setEditing(p)}
                    className="inline-flex items-center gap-1 rounded border border-slate-300 px-2.5 py-1 text-xs font-medium hover:bg-slate-50 cursor-pointer"
                  >
                    <Pencil className="h-3 w-3" /> Edit
                  </button>
                </td>
              </tr>
            ))}
            {visible.length === 0 && (
              <tr>
                <td colSpan={5} className="py-8 text-center text-slate-500">
                  No parties found.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Mobile Cards */}
      <div className="md:hidden space-y-3">
        {visible.map((p) => (
          <div key={p.id} className="rounded-xl border border-slate-200 bg-white p-4 space-y-2">
            <div className="flex items-start justify-between">
              <div>
                <h3 className="font-semibold text-slate-900">{p.name}</h3>
                <p className="text-xs text-slate-500">
                  {p.city ?? "—"} • {p.phone ?? "No phone"}
                </p>
              </div>
              <button
                onClick={() => setEditing(p)}
                className="rounded-lg border border-slate-200 p-2 text-slate-600"
              >
                <Pencil className="h-4 w-4" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
