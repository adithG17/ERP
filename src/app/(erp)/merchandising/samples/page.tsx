"use client";

import { useEffect, useState } from "react";
import { Plus, Save, Trash2, X } from "lucide-react";
import { formatDate, sanitizeNumericInput } from "@/lib/utils";
import { SmartSelect } from "@/components/ui/SmartSelect";
import { useToast } from "@/components/ui/ToastProvider";

interface LookupOption {
  id: number;
  name: string;
}

interface SampleFabReq {
  fabricId: number | null;
  content: string;
  knitDiaId: number | null;
  finishDiaId: number | null;
  colorId: number | null;
  reqKgs: string;
  knitGsm: number | null;
  finishGsm: number | null;
  isDyed: boolean;
}

interface SampleOrder {
  id: number;
  sampleNo: string;
  sampleDate: string;
  targetDate: string | null;
  buyerId: number;
  buyerName: string | null;
  merchandiserId: number | null;
  styleId: number | null;
  styleName: string | null;
  styleNo: string | null;
  status: string;
  remarks: string | null;
  version: number;
  fabricRequirements: SampleFabReq[];
}

export default function SamplesPage() {
  const [samples, setSamples] = useState<SampleOrder[]>([]);
  const [buyers, setBuyers] = useState<LookupOption[]>([]);
  const [styles, setStyles] = useState<LookupOption[]>([]);
  const [fabrics, setFabrics] = useState<LookupOption[]>([]);
  const [colors, setColors] = useState<LookupOption[]>([]);
  const [dias, setDias] = useState<LookupOption[]>([]);
  const [editing, setEditing] = useState<Partial<SampleOrder> | null>(null);
  const toast = useToast();

  async function load() {
    const [sRes, bRes] = await Promise.all([
      fetch("/api/v1/merchandising/samples"),
      fetch("/api/v1/masters/bootstrap"),
    ]);
    if (sRes.ok) {
      const sData = await sRes.json();
      setSamples(sData.samples);
    }
    if (bRes.ok) {
      const b = await bRes.json();
      setBuyers(b.parties.filter((p: { isBuyer: boolean }) => p.isBuyer));
      setStyles(b.styles);
      setFabrics(b.fabrics);
      setColors(b.colors);
      setDias(b.diameters);
    }
  }

  useEffect(() => {
    Promise.all([
      fetch("/api/v1/merchandising/samples").then((r) => (r.ok ? r.json() : null)),
      fetch("/api/v1/masters/bootstrap").then((r) => (r.ok ? r.json() : null)),
    ]).then(([sData, b]) => {
      if (sData) setSamples(sData.samples);
      if (b) {
        setBuyers(b.parties.filter((p: { isBuyer: boolean }) => p.isBuyer));
        setStyles(b.styles);
        setFabrics(b.fabrics);
        setColors(b.colors);
        setDias(b.diameters);
      }
    });
  }, []);

  function startNew() {
    setEditing({
      sampleDate: new Date().toISOString().slice(0, 10),
      targetDate: "",
      buyerId: buyers[0]?.id ?? 0,
      styleId: null,
      styleNo: "",
      status: "OPEN",
      remarks: "",
      fabricRequirements: [
        {
          fabricId: fabrics[0]?.id ?? null,
          content: "100% Cotton",
          knitDiaId: null,
          finishDiaId: null,
          colorId: null,
          reqKgs: "5.000",
          knitGsm: 160,
          finishGsm: 180,
          isDyed: true,
        },
      ],
    });
  }

  async function saveSample(e: React.FormEvent) {
    e.preventDefault();
    if (!editing) return;

    const isUpdate = Boolean(editing.id);
    const res = await fetch("/api/v1/merchandising/samples", {
      method: isUpdate ? "PUT" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(editing),
    });
    const data = await res.json();
    if (!res.ok) {
      toast.error(data.error ?? "Failed to save sample order");
      return;
    }
    toast.success(`${isUpdate ? "Updated" : "Created"} ${data.sample.sampleNo}`);
    setEditing(null);
    await load();
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Sample Orders</h1>
          <p className="text-sm text-slate-500">
            Track buyer sampling fabric requirements, GSM/Dia specs, and target dates.
          </p>
        </div>
        <button
          onClick={startNew}
          className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-sm font-semibold text-white hover:bg-slate-800 cursor-pointer"
        >
          <Plus className="h-4 w-4" /> New Sample Order
        </button>
      </div>

      {editing && (
        <form
          onSubmit={saveSample}
          className="rounded-xl border border-blue-200 bg-white p-5 space-y-4"
        >
          <div className="flex items-center justify-between border-b border-slate-200 pb-3">
            <h2 className="text-base font-semibold text-slate-900">
              {editing.id ? `Edit ${editing.sampleNo}` : "New Sample Order"}
            </h2>
            <button type="button" onClick={() => setEditing(null)}>
              <X className="h-4 w-4 text-slate-500" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-5 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Buyer *</label>
              <SmartSelect
                value={editing.buyerId ?? ""}
                allowEmpty={false}
                options={buyers.map((b) => ({ value: b.id, label: b.name }))}
                onChange={(val) => setEditing({ ...editing, buyerId: Number(val) })}
                placeholder="Select Buyer..."
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Style</label>
              <SmartSelect
                value={editing.styleId ?? ""}
                emptyOptionLabel="None"
                placeholder="Optional..."
                options={styles.map((s) => ({ value: s.id, label: s.name }))}
                onChange={(val) =>
                  setEditing({ ...editing, styleId: val ? Number(val) : null })
                }
                quickAdd={{
                  catalogType: "styles",
                  placeholderLabel: "style",
                  onCreated: (c) => {
                    setStyles((prev) => (prev.some((x) => x.id === c.id) ? prev : [...prev, c]));
                    setEditing((prev) => (prev ? { ...prev, styleId: c.id } : prev));
                  },
                }}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Style Ref No</label>
              <input
                value={editing.styleNo ?? ""}
                onChange={(e) => setEditing({ ...editing, styleNo: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Sample Date</label>
              <input
                type="date"
                required
                value={editing.sampleDate ?? ""}
                onChange={(e) => setEditing({ ...editing, sampleDate: e.target.value })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Status</label>
              <SmartSelect
                value={editing.status ?? "OPEN"}
                allowEmpty={false}
                options={["OPEN", "IN_PROGRESS", "APPROVED", "CANCELLED"].map((s) => ({
                  value: s,
                  label: s,
                }))}
                onChange={(val) => setEditing({ ...editing, status: String(val) })}
              />
            </div>
          </div>

          {/* Fabric Requirements */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-700">Fabric Requirements</span>
              <button
                type="button"
                onClick={() =>
                  setEditing({
                    ...editing,
                    fabricRequirements: [
                      ...(editing.fabricRequirements ?? []),
                      {
                        fabricId: null,
                        content: "",
                        knitDiaId: null,
                        finishDiaId: null,
                        colorId: null,
                        reqKgs: "0",
                        knitGsm: 160,
                        finishGsm: 180,
                        isDyed: false,
                      },
                    ],
                  })
                }
                className="text-xs font-medium text-blue-700 hover:underline"
              >
                + Add Fabric Row
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-left text-slate-500">
                    <th className="py-1.5 pr-2">Fabric</th>
                    <th className="py-1.5 pr-2">Color</th>
                    <th className="py-1.5 pr-2">Knit Dia</th>
                    <th className="py-1.5 pr-2">Fin Dia</th>
                    <th className="py-1.5 pr-2">F.GSM</th>
                    <th className="py-1.5 pr-2">Req Kgs</th>
                    <th className="py-1.5 pr-2">Dyed</th>
                    <th className="py-1.5"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(editing.fabricRequirements ?? []).map((row, idx) => (
                    <tr key={idx}>
                      <td className="py-1.5 pr-2 min-w-[150px]">
                        <SmartSelect
                          compact
                          value={row.fabricId ?? ""}
                          emptyOptionLabel="None"
                          placeholder="Fabric..."
                          options={fabrics.map((f) => ({ value: f.id, label: f.name }))}
                          onChange={(val) => {
                            const next = [...(editing.fabricRequirements ?? [])];
                            next[idx] = { ...row, fabricId: val ? Number(val) : null };
                            setEditing({ ...editing, fabricRequirements: next });
                          }}
                          quickAdd={{
                            catalogType: "fabrics",
                            placeholderLabel: "fabric",
                            onCreated: (c) => {
                              setFabrics((prev) => (prev.some((x) => x.id === c.id) ? prev : [...prev, c]));
                              setEditing((prev) => {
                                if (!prev) return prev;
                                const next = [...(prev.fabricRequirements ?? [])];
                                if (next[idx]) next[idx] = { ...next[idx], fabricId: c.id };
                                return { ...prev, fabricRequirements: next };
                              });
                            },
                          }}
                        />
                      </td>
                      <td className="py-1.5 pr-2 min-w-[125px]">
                        <SmartSelect
                          compact
                          value={row.colorId ?? ""}
                          emptyOptionLabel="Grey/Raw"
                          placeholder="Grey/Raw"
                          options={colors.map((c) => ({ value: c.id, label: c.name }))}
                          onChange={(val) => {
                            const next = [...(editing.fabricRequirements ?? [])];
                            next[idx] = { ...row, colorId: val ? Number(val) : null };
                            setEditing({ ...editing, fabricRequirements: next });
                          }}
                          quickAdd={{
                            catalogType: "colors",
                            placeholderLabel: "color",
                            onCreated: (c) => {
                              setColors((prev) => (prev.some((x) => x.id === c.id) ? prev : [...prev, c]));
                              setEditing((prev) => {
                                if (!prev) return prev;
                                const next = [...(prev.fabricRequirements ?? [])];
                                if (next[idx]) next[idx] = { ...next[idx], colorId: c.id };
                                return { ...prev, fabricRequirements: next };
                              });
                            },
                          }}
                        />
                      </td>
                      <td className="py-1.5 pr-2 min-w-[100px]">
                        <SmartSelect
                          compact
                          value={row.knitDiaId ?? ""}
                          emptyOptionLabel="—"
                          placeholder="—"
                          options={dias.map((d) => ({ value: d.id, label: d.name }))}
                          onChange={(val) => {
                            const next = [...(editing.fabricRequirements ?? [])];
                            next[idx] = { ...row, knitDiaId: val ? Number(val) : null };
                            setEditing({ ...editing, fabricRequirements: next });
                          }}
                          quickAdd={{
                            catalogType: "diameters",
                            placeholderLabel: "dia",
                            onCreated: (c) => {
                              setDias((prev) => (prev.some((x) => x.id === c.id) ? prev : [...prev, c]));
                              setEditing((prev) => {
                                if (!prev) return prev;
                                const next = [...(prev.fabricRequirements ?? [])];
                                if (next[idx]) next[idx] = { ...next[idx], knitDiaId: c.id };
                                return { ...prev, fabricRequirements: next };
                              });
                            },
                          }}
                        />
                      </td>
                      <td className="py-1.5 pr-2 min-w-[100px]">
                        <SmartSelect
                          compact
                          value={row.finishDiaId ?? ""}
                          emptyOptionLabel="—"
                          placeholder="—"
                          options={dias.map((d) => ({ value: d.id, label: d.name }))}
                          onChange={(val) => {
                            const next = [...(editing.fabricRequirements ?? [])];
                            next[idx] = { ...row, finishDiaId: val ? Number(val) : null };
                            setEditing({ ...editing, fabricRequirements: next });
                          }}
                          quickAdd={{
                            catalogType: "diameters",
                            placeholderLabel: "dia",
                            onCreated: (c) => {
                              setDias((prev) => (prev.some((x) => x.id === c.id) ? prev : [...prev, c]));
                              setEditing((prev) => {
                                if (!prev) return prev;
                                const next = [...(prev.fabricRequirements ?? [])];
                                if (next[idx]) next[idx] = { ...next[idx], finishDiaId: c.id };
                                return { ...prev, fabricRequirements: next };
                              });
                            },
                          }}
                        />
                      </td>
                      <td className="py-1.5 pr-2">
                        <input
                          type="number"
                          placeholder="e.g. 180"
                          value={row.finishGsm ?? ""}
                          onChange={(e) => {
                            const clean = sanitizeNumericInput(e.target.value, false);
                            const next = [...(editing.fabricRequirements ?? [])];
                            next[idx] = { ...row, finishGsm: clean === "" ? null : Number(clean) };
                            setEditing({ ...editing, fabricRequirements: next });
                          }}
                          className="w-20 rounded border border-slate-300 px-2 py-1"
                        />
                      </td>
                      <td className="py-1.5 pr-2">
                        <input
                          type="number"
                          step="0.001"
                          placeholder="e.g. 25.00"
                          value={row.reqKgs === "0" ? "" : row.reqKgs}
                          onChange={(e) => {
                            const next = [...(editing.fabricRequirements ?? [])];
                            next[idx] = { ...row, reqKgs: sanitizeNumericInput(e.target.value, true) };
                            setEditing({ ...editing, fabricRequirements: next });
                          }}
                          className="w-24 rounded border border-slate-300 px-2 py-1"
                        />
                      </td>
                      <td className="py-1.5 pr-2">
                        <input
                          type="checkbox"
                          checked={row.isDyed}
                          onChange={(e) => {
                            const next = [...(editing.fabricRequirements ?? [])];
                            next[idx] = { ...row, isDyed: e.target.checked };
                            setEditing({ ...editing, fabricRequirements: next });
                          }}
                        />
                      </td>
                      <td className="py-1.5">
                        <button
                          type="button"
                          title="Delete Line"
                          onClick={() =>
                            setEditing({
                              ...editing,
                              fabricRequirements: (editing.fabricRequirements ?? []).filter(
                                (_, i) => i !== idx
                              ),
                            })
                          }
                          className="text-slate-400 hover:text-red-600 cursor-pointer"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setEditing(null)}
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white cursor-pointer"
            >
              <Save className="h-4 w-4" /> Save Sample
            </button>
          </div>
        </form>
      )}

      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50 text-left text-xs text-slate-500">
              <th className="py-2.5 px-4">Sample No</th>
              <th className="py-2.5 px-4">Date</th>
              <th className="py-2.5 px-4">Buyer</th>
              <th className="py-2.5 px-4">Style</th>
              <th className="py-2.5 px-4">Status</th>
              <th className="py-2.5 px-4">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {samples.map((s) => (
              <tr key={s.id} className="hover:bg-slate-50">
                <td className="py-2.5 px-4 font-semibold text-slate-900">{s.sampleNo}</td>
                <td className="py-2.5 px-4 text-slate-600">{formatDate(s.sampleDate)}</td>
                <td className="py-2.5 px-4 text-slate-800">{s.buyerName ?? "—"}</td>
                <td className="py-2.5 px-4 text-slate-600">{s.styleNo || s.styleName || "—"}</td>
                <td className="py-2.5 px-4">
                  <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700">
                    {s.status}
                  </span>
                </td>
                <td className="py-2.5 px-4">
                  <button
                    onClick={() => setEditing(s)}
                    className="rounded border border-slate-300 px-2.5 py-1 text-xs font-medium hover:bg-slate-50 cursor-pointer"
                  >
                    Open
                  </button>
                </td>
              </tr>
            ))}
            {samples.length === 0 && (
              <tr>
                <td colSpan={6} className="py-8 text-center text-slate-500">
                  No sample orders created yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
