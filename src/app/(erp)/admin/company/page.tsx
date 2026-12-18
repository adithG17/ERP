"use client";

import { useEffect, useState } from "react";
import { Save, Plus, Lock, Unlock, CheckCircle2, Loader2 } from "lucide-react";
import { formatDate } from "@/lib/utils";

interface Company {
  id: number;
  name: string;
  shortName: string | null;
  addressLine1: string | null;
  addressLine2: string | null;
  city: string | null;
  state: string | null;
  pincode: string | null;
  phone: string | null;
  email: string | null;
  gstin: string | null;
  pan: string | null;
}

interface FinancialYear {
  id: number;
  code: string;
  shortCode: string;
  label: string;
  startDate: string;
  endDate: string;
  isActive: boolean;
  isLocked: boolean;
}

interface DocSeq {
  id: number;
  financialYearId: number;
  docType: string;
  prefix: string;
  nextNumber: number;
  padding: number;
}

interface AppSettings {
  requireBudgetApproval: boolean;
  lockOrdersOnBudget: boolean;
  allowRateEdit: boolean;
  backdateLockDate: string | null;
}

export default function CompanyAdminPage() {
  const [company, setCompany] = useState<Company | null>(null);
  const [fys, setFys] = useState<FinancialYear[]>([]);
  const [sequences, setSequences] = useState<DocSeq[]>([]);
  const [settings, setSettings] = useState<AppSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const [newFy, setNewFy] = useState({
    code: "",
    shortCode: "",
    label: "",
    startDate: "",
    endDate: "",
    activateImmediately: false,
  });

  async function load() {
    setLoading(true);
    const res = await fetch("/api/v1/admin/company");
    if (res.ok) {
      const data = await res.json();
      setCompany(data.company);
      setFys(data.financialYears);
      setSequences(data.documentSequences);
      setSettings(data.settings);
    }
    setLoading(false);
  }

  useEffect(() => {
    fetch("/api/v1/admin/company")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data) {
          setCompany(data.company);
          setFys(data.financialYears);
          setSequences(data.documentSequences);
          setSettings(data.settings);
        }
        setLoading(false);
      });
  }, []);

  async function submitAction(body: unknown, successText: string) {
    setSaving(true);
    setMsg(null);
    setErr(null);
    try {
      const res = await fetch("/api/v1/admin/company", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Failed to save");
      setMsg(successText);
      await load();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Error");
    } finally {
      setSaving(false);
    }
  }

  if (loading || !company || !settings) {
    return <div className="p-8 text-sm text-slate-500">Loading administration settings...</div>;
  }

  const activeFy = fys.find((f) => f.isActive);
  const activeSequences = sequences.filter((s) => !activeFy || s.financialYearId === activeFy.id);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-bold text-slate-900">
          Company Profile, Financial Years &amp; Numbering
        </h1>
        <p className="text-sm text-slate-500">
          Single-company/single-unit settings, document prefixes, and financial year rollover.
        </p>
      </div>

      {msg && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm text-emerald-800">
          {msg}
        </div>
      )}
      {err && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700">
          {err}
        </div>
      )}

      {/* Company Profile */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold text-slate-900">Company Profile (A4 Print Header)</h2>
          <button
            disabled={saving}
            onClick={() =>
              submitAction(
                { action: "update_company", ...company },
                "Company profile saved."
              )
            }
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800 cursor-pointer"
          >
            {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
            Save Profile
          </button>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {[
            { key: "name", label: "Legal Company Name" },
            { key: "shortName", label: "App Header / Short Name" },
            { key: "gstin", label: "GSTIN" },
            { key: "pan", label: "PAN" },
            { key: "phone", label: "Phone" },
            { key: "email", label: "Email" },
            { key: "addressLine1", label: "Address Line 1" },
            { key: "addressLine2", label: "Address Line 2" },
            { key: "city", label: "City" },
            { key: "state", label: "State" },
            { key: "pincode", label: "Pincode" },
          ].map((f) => (
            <div key={f.key}>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                {f.label}
              </label>
              <input
                type="text"
                value={(company[f.key as keyof Company] as string) ?? ""}
                onChange={(e) =>
                  setCompany({ ...company, [f.key]: e.target.value })
                }
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-600 focus:outline-none"
              />
            </div>
          ))}
        </div>
      </section>

      {/* Financial Years */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
        <h2 className="text-base font-semibold text-slate-900">Financial Years &amp; Rollover</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {fys.map((fy) => (
            <div
              key={fy.id}
              className="flex items-center justify-between rounded-lg border border-slate-200 p-3.5"
            >
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-sm text-slate-900">{fy.label}</span>
                  {fy.isActive && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
                      <CheckCircle2 className="h-3 w-3" /> Active
                    </span>
                  )}
                  {fy.isLocked && (
                    <span className="rounded-full bg-red-50 px-2 py-0.5 text-[11px] font-semibold text-red-700">
                      Locked
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-500 mt-0.5">
                  {formatDate(fy.startDate)} – {formatDate(fy.endDate)} (Prefix code: {fy.shortCode})
                </p>
              </div>
              <div className="flex items-center gap-2">
                {!fy.isActive && (
                  <button
                    onClick={() =>
                      submitAction(
                        { action: "activate_fy", financialYearId: fy.id },
                        `Activated ${fy.label}`
                      )
                    }
                    className="rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1.5 text-xs font-medium text-blue-700 hover:bg-blue-100 cursor-pointer"
                  >
                    Set Active
                  </button>
                )}
                <button
                  onClick={() =>
                    submitAction(
                      {
                        action: "toggle_fy_lock",
                        financialYearId: fy.id,
                        isLocked: !fy.isLocked,
                      },
                      `${fy.isLocked ? "Unlocked" : "Locked"} ${fy.label}`
                    )
                  }
                  className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100 cursor-pointer"
                  title={fy.isLocked ? "Unlock FY" : "Lock FY"}
                >
                  {fy.isLocked ? <Unlock className="h-4 w-4" /> : <Lock className="h-4 w-4" />}
                </button>
              </div>
            </div>
          ))}
        </div>

        {/* Create new FY */}
        <div className="border-t border-slate-200 pt-4">
          <p className="text-xs font-semibold text-slate-700 mb-2">Open New Financial Year</p>
          <div className="grid grid-cols-2 sm:grid-cols-6 gap-2.5 items-end">
            <input
              placeholder="Code (2027-28)"
              value={newFy.code}
              onChange={(e) => setNewFy({ ...newFy, code: e.target.value })}
              className="rounded-lg border border-slate-300 px-2.5 py-2 text-sm"
            />
            <input
              placeholder="Short (27-28)"
              value={newFy.shortCode}
              onChange={(e) => setNewFy({ ...newFy, shortCode: e.target.value })}
              className="rounded-lg border border-slate-300 px-2.5 py-2 text-sm"
            />
            <input
              placeholder="Label (FY 2027-28)"
              value={newFy.label}
              onChange={(e) => setNewFy({ ...newFy, label: e.target.value })}
              className="rounded-lg border border-slate-300 px-2.5 py-2 text-sm"
            />
            <input
              type="date"
              value={newFy.startDate}
              onChange={(e) => setNewFy({ ...newFy, startDate: e.target.value })}
              className="rounded-lg border border-slate-300 px-2.5 py-2 text-sm"
            />
            <input
              type="date"
              value={newFy.endDate}
              onChange={(e) => setNewFy({ ...newFy, endDate: e.target.value })}
              className="rounded-lg border border-slate-300 px-2.5 py-2 text-sm"
            />
            <button
              onClick={() =>
                submitAction(
                  { action: "create_fy", ...newFy },
                  `Created financial year ${newFy.label}`
                )
              }
              className="inline-flex items-center justify-center gap-1 rounded-lg bg-slate-900 px-3 py-2 text-xs font-semibold text-white hover:bg-slate-800 cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" /> Add FY
            </button>
          </div>
        </div>
      </section>

      {/* Document Numbering */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-3">
        <h2 className="text-base font-semibold text-slate-900">
          Document Numbering Sequences ({activeFy?.label})
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-left text-xs text-slate-500">
                <th className="py-2 pr-4">Document Type</th>
                <th className="py-2 pr-4">Prefix</th>
                <th className="py-2 pr-4">Next Number</th>
                <th className="py-2 pr-4">Padding</th>
                <th className="py-2">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {activeSequences.map((seq) => (
                <tr key={seq.id}>
                  <td className="py-2 pr-4 font-semibold text-slate-800">{seq.docType}</td>
                  <td className="py-2 pr-4">
                    <input
                      value={seq.prefix}
                      onChange={(e) =>
                        setSequences((prev) =>
                          prev.map((s) => (s.id === seq.id ? { ...s, prefix: e.target.value } : s))
                        )
                      }
                      className="rounded border border-slate-300 px-2 py-1 text-sm w-36"
                    />
                  </td>
                  <td className="py-2 pr-4">
                    <input
                      type="number"
                      value={seq.nextNumber}
                      onChange={(e) =>
                        setSequences((prev) =>
                          prev.map((s) =>
                            s.id === seq.id ? { ...s, nextNumber: Number(e.target.value) } : s
                          )
                        )
                      }
                      className="rounded border border-slate-300 px-2 py-1 text-sm w-24"
                    />
                  </td>
                  <td className="py-2 pr-4">
                    <input
                      type="number"
                      value={seq.padding}
                      onChange={(e) =>
                        setSequences((prev) =>
                          prev.map((s) =>
                            s.id === seq.id ? { ...s, padding: Number(e.target.value) } : s
                          )
                        )
                      }
                      className="rounded border border-slate-300 px-2 py-1 text-sm w-20"
                    />
                  </td>
                  <td className="py-2">
                    <button
                      onClick={() =>
                        submitAction(
                          { action: "update_sequence", ...seq },
                          `Saved ${seq.docType} numbering`
                        )
                      }
                      className="rounded border border-slate-300 px-2.5 py-1 text-xs font-medium hover:bg-slate-50 cursor-pointer"
                    >
                      Update
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Workflow Options */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold text-slate-900">Workflow &amp; Lock Controls</h2>
          <button
            onClick={() =>
              submitAction(
                { action: "update_settings", ...settings },
                "Workflow options saved."
              )
            }
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800 cursor-pointer"
          >
            <Save className="h-3.5 w-3.5" /> Save Controls
          </button>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="flex items-center gap-2.5 text-sm text-slate-700">
            <input
              type="checkbox"
              checked={settings.requireBudgetApproval}
              onChange={(e) =>
                setSettings({ ...settings, requireBudgetApproval: e.target.checked })
              }
              className="h-4 w-4 rounded"
            />
            Require management approval on Order Budgets
          </label>
          <label className="flex items-center gap-2.5 text-sm text-slate-700">
            <input
              type="checkbox"
              checked={settings.lockOrdersOnBudget}
              onChange={(e) =>
                setSettings({ ...settings, lockOrdersOnBudget: e.target.checked })
              }
              className="h-4 w-4 rounded"
            />
            Lock Order edits after Budget is Approved
          </label>
          <label className="flex items-center gap-2.5 text-sm text-slate-700">
            <input
              type="checkbox"
              checked={settings.allowRateEdit}
              onChange={(e) =>
                setSettings({ ...settings, allowRateEdit: e.target.checked })
              }
              className="h-4 w-4 rounded"
            />
            Allow Merchandisers to edit Buyer Sale Rates
          </label>
          <div className="flex items-center gap-2">
            <span className="text-xs font-medium text-slate-600">Backdate Lock Date:</span>
            <input
              type="date"
              value={settings.backdateLockDate ?? ""}
              onChange={(e) =>
                setSettings({ ...settings, backdateLockDate: e.target.value || null })
              }
              className="rounded border border-slate-300 px-2.5 py-1.5 text-sm"
            />
          </div>
        </div>
      </section>
    </div>
  );
}
