"use client";

import { useEffect, useState } from "react";
import { Plus, Search, Check, X } from "lucide-react";

export interface FieldSpec {
  key: string;
  label: string;
  type: "text" | "number" | "boolean" | "select";
  required?: boolean;
  options?: { value: string | number; label: string }[];
  defaultValue?: unknown;
}

export interface CatalogDef {
  key: string;
  label: string;
  fields: FieldSpec[];
}

interface CatalogManagerProps {
  title: string;
  subtitle: string;
  catalogs: CatalogDef[];
}

export function CatalogManager({ title, subtitle, catalogs }: CatalogManagerProps) {
  const [activeKey, setActiveKey] = useState(catalogs[0].key);
  const [items, setItems] = useState<Record<string, unknown>[]>([]);
  const [search, setSearch] = useState("");
  const [formState, setFormState] = useState<Record<string, unknown>>({});
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  const activeDef = catalogs.find((c) => c.key === activeKey) ?? catalogs[0];

  function resetForm(def: CatalogDef) {
    const init: Record<string, unknown> = {};
    for (const f of def.fields) {
      init[f.key] = f.defaultValue ?? (f.type === "boolean" ? false : "");
    }
    setFormState(init);
  }

  async function load(key: string) {
    setLoading(true);
    setErr(null);
    const res = await fetch(`/api/v1/masters/catalog/${key}`);
    if (res.ok) {
      const data = await res.json();
      setItems(data.items);
    }
    setLoading(false);
  }

  useEffect(() => {
    let active = true;
    fetch(`/api/v1/masters/catalog/${activeDef.key}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (active && data) setItems(data.items);
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeKey]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setErr(null);
    setMsg(null);
    const payload: Record<string, unknown> = {};
    for (const f of activeDef.fields) {
      const val = formState[f.key];
      if (f.type === "number") {
        payload[f.key] = val === "" || val === undefined ? 0 : Number(val);
      } else if (f.type === "select" && typeof val === "string" && /^\d+$/.test(val)) {
        payload[f.key] = Number(val);
      } else if (val !== "") {
        payload[f.key] = val;
      }
    }

    const res = await fetch(`/api/v1/masters/catalog/${activeDef.key}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) {
      setErr(data.error ?? "Failed to create item");
      return;
    }
    setMsg(`Added ${activeDef.label} entry.`);
    resetForm(activeDef);
    await load(activeDef.key);
  }

  async function toggleActive(item: Record<string, unknown>) {
    if (typeof item.isActive !== "boolean") return;
    const res = await fetch(`/api/v1/masters/catalog/${activeDef.key}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: item.id, isActive: !item.isActive }),
    });
    if (res.ok) await load(activeDef.key);
  }

  const filtered = items.filter((item) => {
    if (!search.trim()) return true;
    return JSON.stringify(item).toLowerCase().includes(search.toLowerCase());
  });

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold text-slate-900">{title}</h1>
        <p className="text-sm text-slate-500">{subtitle}</p>
      </div>

      {/* Category Pills */}
      <div className="flex flex-wrap gap-1.5">
        {catalogs.map((c) => (
          <button
            key={c.key}
            onClick={() => {
              setActiveKey(c.key);
              resetForm(c);
              setLoading(true);
            }}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
              c.key === activeKey
                ? "bg-slate-900 text-white"
                : "bg-white border border-slate-200 text-slate-700 hover:bg-slate-100"
            }`}
          >
            {c.label}
          </button>
        ))}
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

      {/* Quick Add Form */}
      <form
        onSubmit={handleCreate}
        className="rounded-xl border border-slate-200 bg-white p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-end"
      >
        {activeDef.fields.map((f) => (
          <div key={f.key}>
            {f.type === "boolean" ? (
              <label className="flex items-center gap-2 text-sm text-slate-700 py-2">
                <input
                  type="checkbox"
                  checked={Boolean(formState[f.key])}
                  onChange={(e) =>
                    setFormState({ ...formState, [f.key]: e.target.checked })
                  }
                  className="h-4 w-4 rounded"
                />
                {f.label}
              </label>
            ) : f.type === "select" ? (
              <>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  {f.label}
                </label>
                <select
                  required={f.required}
                  value={String(formState[f.key] ?? "")}
                  onChange={(e) =>
                    setFormState({ ...formState, [f.key]: e.target.value })
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                >
                  <option value="">Select...</option>
                  {f.options?.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </>
            ) : (
              <>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  {f.label}
                </label>
                <input
                  type={f.type}
                  step="any"
                  required={f.required}
                  value={String(formState[f.key] ?? "")}
                  onChange={(e) =>
                    setFormState({ ...formState, [f.key]: e.target.value })
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </>
            )}
          </div>
        ))}
        <button
          type="submit"
          className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 cursor-pointer"
        >
          <Plus className="h-4 w-4" /> Add {activeDef.label}
        </button>
      </form>

      {/* Search & Data Table */}
      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="border-b border-slate-200 p-3 flex items-center justify-between gap-3">
          <div className="relative flex-1 max-w-sm">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={`Search ${activeDef.label}...`}
              className="w-full rounded-lg border border-slate-300 pl-9 pr-3 py-1.5 text-sm"
            />
          </div>
          <span className="text-xs text-slate-500">{filtered.length} records</span>
        </div>

        {loading ? (
          <div className="p-8 text-center text-sm text-slate-500">Loading...</div>
        ) : filtered.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">No entries found.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-left text-xs text-slate-500">
                  <th className="py-2.5 px-4">ID</th>
                  {activeDef.fields.map((f) => (
                    <th key={f.key} className="py-2.5 px-4">
                      {f.label}
                    </th>
                  ))}
                  <th className="py-2.5 px-4">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((item) => (
                  <tr key={String(item.id)} className="hover:bg-slate-50">
                    <td className="py-2 px-4 text-xs text-slate-400">#{String(item.id)}</td>
                    {activeDef.fields.map((f) => (
                      <td key={f.key} className="py-2 px-4 text-slate-800">
                        {typeof item[f.key] === "boolean"
                          ? item[f.key]
                            ? "Yes"
                            : "No"
                          : String(item[f.key] ?? "—")}
                      </td>
                    ))}
                    <td className="py-2 px-4">
                      {typeof item.isActive === "boolean" ? (
                        <button
                          onClick={() => toggleActive(item)}
                          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold cursor-pointer ${
                            item.isActive
                              ? "bg-emerald-50 text-emerald-700"
                              : "bg-slate-100 text-slate-500"
                          }`}
                        >
                          {item.isActive ? (
                            <>
                              <Check className="h-3 w-3" /> Active
                            </>
                          ) : (
                            <>
                              <X className="h-3 w-3" /> Inactive
                            </>
                          )}
                        </button>
                      ) : (
                        "—"
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
