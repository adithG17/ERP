"use client";

import { useEffect, useState } from "react";
import { Save, Plus, Lock, Unlock, CheckCircle2, Loader2 } from "lucide-react";
import { formatDate } from "@/lib/utils";
import { useToast } from "@/components/ui/ToastProvider";
import { PageHeader } from "@/components/ui/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field, FieldLabel } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge, StatusBadge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";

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
  const toast = useToast();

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
    try {
      const res = await fetch("/api/v1/admin/company", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Failed to save");
      toast.success(successText);
      await load();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Error");
    } finally {
      setSaving(false);
    }
  }

  if (loading || !company || !settings) {
    return (
      <div className="flex flex-col gap-5">
        <Skeleton className="h-7 w-72" />
        <Card>
          <CardContent className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {Array.from({ length: 9 }).map((_, i) => (
              <div key={i} className="flex flex-col gap-1.5">
                <Skeleton className="h-3 w-24" />
                <Skeleton className="h-9 w-full" />
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    );
  }

  const activeFy = fys.find((f) => f.isActive);
  const activeSequences = sequences.filter(
    (s) => !activeFy || s.financialYearId === activeFy.id
  );

  return (
    <div className="flex flex-col gap-5">
      <PageHeader title="Company Profile, Financial Years & Numbering" />

      {/* Company Profile */}
      <Card>
        <CardHeader className="flex-row items-center justify-between py-3">
          <CardTitle>Company Profile (A4 Print Header)</CardTitle>
          <Button
            size="sm"
            disabled={saving}
            onClick={() =>
              submitAction(
                { action: "update_company", ...company },
                "Company profile saved."
              )
            }
          >
            {saving ? (
              <Loader2 className="animate-spin" data-icon="inline-start" />
            ) : (
              <Save data-icon="inline-start" />
            )}
            Save Profile
          </Button>
        </CardHeader>
        <CardContent className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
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
          ].map((f) => {
            const id = `company-${f.key}`;
            return (
              <Field key={f.key}>
                <FieldLabel htmlFor={id}>{f.label}</FieldLabel>
                <Input
                  id={id}
                  type="text"
                  value={(company[f.key as keyof Company] as string) ?? ""}
                  onChange={(e) =>
                    setCompany({ ...company, [f.key]: e.target.value })
                  }
                />
              </Field>
            );
          })}
        </CardContent>
      </Card>

      {/* Financial Years */}
      <Card>
        <CardHeader className="py-3">
          <CardTitle>Financial Years &amp; Rollover</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <div className="divide-y divide-border border-t border-border">
            {fys.map((fy) => (
              <div
                key={fy.id}
                className="flex items-center justify-between gap-3 py-3"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-sm text-foreground">{fy.label}</span>
                    {fy.isActive && (
                      <Badge variant="success">
                        <CheckCircle2 className="size-3" /> Active
                      </Badge>
                    )}
                    {fy.isLocked && <StatusBadge status="LOCKED" />}
                  </div>
                  <p className="text-xs text-muted-foreground mt-1 tabular-nums">
                    {formatDate(fy.startDate)} – {formatDate(fy.endDate)} · Prefix{" "}
                    <span className="font-mono">{fy.shortCode}</span>
                  </p>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  {!fy.isActive && (
                    <Button
                      variant="outline"
                      size="xs"
                      onClick={() =>
                        submitAction(
                          { action: "activate_fy", financialYearId: fy.id },
                          `Activated ${fy.label}`
                        )
                      }
                    >
                      Set Active
                    </Button>
                  )}
                  <Button
                    variant="outline"
                    size="icon-sm"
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
                    title={fy.isLocked ? "Unlock FY" : "Lock FY"}
                    aria-label={fy.isLocked ? `Unlock ${fy.label}` : `Lock ${fy.label}`}
                  >
                    {fy.isLocked ? <Unlock /> : <Lock />}
                  </Button>
                </div>
              </div>
            ))}
          </div>

          <div className="border-t border-border pt-4 flex flex-col gap-2.5">
            <p className="text-xs font-semibold text-foreground">Open New Financial Year</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5 items-end">
              <Field>
                <FieldLabel htmlFor="fy-code">Code</FieldLabel>
                <Input
                  id="fy-code"
                  placeholder="2027-28"
                  value={newFy.code}
                  onChange={(e) => setNewFy({ ...newFy, code: e.target.value })}
                />
              </Field>
              <Field>
                <FieldLabel htmlFor="fy-short">Short</FieldLabel>
                <Input
                  id="fy-short"
                  placeholder="27-28"
                  value={newFy.shortCode}
                  onChange={(e) => setNewFy({ ...newFy, shortCode: e.target.value })}
                />
              </Field>
              <Field>
                <FieldLabel htmlFor="fy-label">Label</FieldLabel>
                <Input
                  id="fy-label"
                  placeholder="FY 2027-28"
                  value={newFy.label}
                  onChange={(e) => setNewFy({ ...newFy, label: e.target.value })}
                />
              </Field>
              <Field>
                <FieldLabel htmlFor="fy-start">Start Date</FieldLabel>
                <Input
                  id="fy-start"
                  type="date"
                  value={newFy.startDate}
                  onChange={(e) => setNewFy({ ...newFy, startDate: e.target.value })}
                />
              </Field>
              <Field>
                <FieldLabel htmlFor="fy-end">End Date</FieldLabel>
                <Input
                  id="fy-end"
                  type="date"
                  value={newFy.endDate}
                  onChange={(e) => setNewFy({ ...newFy, endDate: e.target.value })}
                />
              </Field>
              <Button
                onClick={() =>
                  submitAction(
                    { action: "create_fy", ...newFy },
                    `Created financial year ${newFy.label}`
                  )
                }
                className="w-full lg:w-auto"
              >
                <Plus data-icon="inline-start" /> Add FY
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Document Numbering */}
      <TableContainer>
        <div className="border-b border-border px-4 py-3">
          <h2 className="text-sm font-semibold text-foreground">
            Document Numbering Sequences ({activeFy?.label})
          </h2>
        </div>
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead>Document Type</TableHead>
              <TableHead>Prefix</TableHead>
              <TableHead>Next Number</TableHead>
              <TableHead>Padding</TableHead>
              <TableHead className="text-right">Action</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {activeSequences.map((seq) => (
              <TableRow key={seq.id}>
                <TableCell className="font-mono text-xs font-semibold">
                  {seq.docType}
                </TableCell>
                <TableCell>
                  <Input
                    aria-label={`${seq.docType} prefix`}
                    value={seq.prefix}
                    onChange={(e) =>
                      setSequences((prev) =>
                        prev.map((s) =>
                          s.id === seq.id ? { ...s, prefix: e.target.value } : s
                        )
                      )
                    }
                    className="h-8 w-36 font-mono text-xs"
                  />
                </TableCell>
                <TableCell>
                  <Input
                    type="number"
                    aria-label={`${seq.docType} next number`}
                    value={seq.nextNumber}
                    onChange={(e) =>
                      setSequences((prev) =>
                        prev.map((s) =>
                          s.id === seq.id
                            ? { ...s, nextNumber: Number(e.target.value) }
                            : s
                        )
                      )
                    }
                    className="h-8 w-24 text-xs"
                  />
                </TableCell>
                <TableCell>
                  <Input
                    type="number"
                    aria-label={`${seq.docType} padding`}
                    value={seq.padding}
                    onChange={(e) =>
                      setSequences((prev) =>
                        prev.map((s) =>
                          s.id === seq.id ? { ...s, padding: Number(e.target.value) } : s
                        )
                      )
                    }
                    className="h-8 w-20 text-xs"
                  />
                </TableCell>
                <TableCell className="text-right">
                  <Button
                    variant="outline"
                    size="xs"
                    onClick={() =>
                      submitAction(
                        { action: "update_sequence", ...seq },
                        `Saved ${seq.docType} numbering`
                      )
                    }
                  >
                    Update
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>

      {/* Workflow Options */}
      <Card>
        <CardHeader className="flex-row items-center justify-between py-3">
          <CardTitle>Workflow &amp; Lock Controls</CardTitle>
          <Button
            size="sm"
            onClick={() =>
              submitAction(
                { action: "update_settings", ...settings },
                "Workflow options saved."
              )
            }
          >
            <Save data-icon="inline-start" /> Save Controls
          </Button>
        </CardHeader>
        <CardContent className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <label className="flex items-center gap-2.5 text-sm text-foreground cursor-pointer">
            <Checkbox
              checked={settings.requireBudgetApproval}
              onChange={(e) =>
                setSettings({ ...settings, requireBudgetApproval: e.target.checked })
              }
            />
            Require management approval on Order Budgets
          </label>
          <label className="flex items-center gap-2.5 text-sm text-foreground cursor-pointer">
            <Checkbox
              checked={settings.lockOrdersOnBudget}
              onChange={(e) =>
                setSettings({ ...settings, lockOrdersOnBudget: e.target.checked })
              }
            />
            Lock Order edits after Budget is Approved
          </label>
          <label className="flex items-center gap-2.5 text-sm text-foreground cursor-pointer">
            <Checkbox
              checked={settings.allowRateEdit}
              onChange={(e) =>
                setSettings({ ...settings, allowRateEdit: e.target.checked })
              }
            />
            Allow Merchandisers to edit Buyer Sale Rates
          </label>
          <Field orientation="horizontal">
            <FieldLabel htmlFor="backdate-lock" className="whitespace-nowrap">
              Backdate Lock Date:
            </FieldLabel>
            <Input
              id="backdate-lock"
              type="date"
              value={settings.backdateLockDate ?? ""}
              onChange={(e) =>
                setSettings({ ...settings, backdateLockDate: e.target.value || null })
              }
              className="w-44 h-8"
            />
          </Field>
        </CardContent>
      </Card>
    </div>
  );
}
