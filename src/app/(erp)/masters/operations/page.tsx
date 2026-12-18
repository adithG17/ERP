"use client";

import { useEffect, useState } from "react";
import { CatalogManager, type CatalogDef } from "@/components/masters/CatalogManager";

export default function OperationsMastersPage() {
  const [uoms, setUoms] = useState<{ value: number; label: string }[]>([]);

  useEffect(() => {
    fetch("/api/v1/masters/bootstrap")
      .then((r) => r.json())
      .then((d) => {
        if (d.uoms) {
          setUoms(
            d.uoms.map((u: { id: number; code: string; name: string }) => ({
              value: u.id,
              label: `${u.code} - ${u.name}`,
            }))
          );
        }
      });
  }, []);

  const catalogs: CatalogDef[] = [
    {
      key: "processes",
      label: "Processes",
      fields: [
        { key: "name", label: "Process Name", type: "text", required: true },
        {
          key: "category",
          label: "Category",
          type: "select",
          required: true,
          options: [
            { value: "YARN_FABRIC", label: "Yarn / Fabric" },
            { value: "GARMENT_CMT", label: "Garment / CMT" },
            { value: "ACCESSORY", label: "Accessory" },
          ],
        },
        { key: "inputUomId", label: "Input UOM", type: "select", options: uoms },
        { key: "outputUomId", label: "Output UOM", type: "select", options: uoms },
        { key: "defaultLossPct", label: "Default Loss %", type: "number", defaultValue: 0 },
        { key: "isColorWise", label: "Color Wise", type: "boolean" },
      ],
    },
    {
      key: "process_groups",
      label: "Process Groups",
      fields: [
        { key: "name", label: "Group Name", type: "text", required: true },
        {
          key: "category",
          label: "Category",
          type: "select",
          required: true,
          options: [
            { value: "YARN_FABRIC", label: "Yarn / Fabric" },
            { value: "GARMENT_CMT", label: "Garment / CMT" },
            { value: "ACCESSORY", label: "Accessory" },
          ],
        },
      ],
    },
    {
      key: "commercial_heads",
      label: "Commercial Budget Heads",
      fields: [
        { key: "name", label: "Head Name", type: "text", required: true },
        {
          key: "headType",
          label: "Type",
          type: "select",
          required: true,
          options: [
            { value: "EXPENSE", label: "Expense" },
            { value: "INCOME", label: "Income" },
          ],
        },
      ],
    },
    {
      key: "currencies",
      label: "Currencies",
      fields: [
        { key: "code", label: "Code (INR/USD)", type: "text", required: true },
        { key: "name", label: "Currency Name", type: "text", required: true },
        { key: "symbol", label: "Symbol", type: "text", required: true },
        { key: "exchangeRate", label: "Exchange Rate", type: "number", defaultValue: 1 },
        { key: "isBase", label: "Base Currency", type: "boolean" },
      ],
    },
    {
      key: "tax_types",
      label: "Tax / GST Slabs",
      fields: [
        { key: "name", label: "Tax Label", type: "text", required: true },
        { key: "taxPct", label: "Total Tax %", type: "number", defaultValue: 0 },
        { key: "cgstPct", label: "CGST %", type: "number", defaultValue: 0 },
        { key: "sgstPct", label: "SGST %", type: "number", defaultValue: 0 },
        { key: "igstPct", label: "IGST %", type: "number", defaultValue: 0 },
      ],
    },
    {
      key: "uoms",
      label: "Units of Measure (UOM)",
      fields: [
        { key: "code", label: "Code", type: "text", required: true },
        { key: "name", label: "Name", type: "text", required: true },
        { key: "decimalPlaces", label: "Decimal Places", type: "number", defaultValue: 2 },
      ],
    },
    {
      key: "locations",
      label: "Store Locations",
      fields: [
        { key: "name", label: "Location Name", type: "text", required: true },
        { key: "locationType", label: "Type (STORE/FLOOR)", type: "text", defaultValue: "STORE" },
      ],
    },
    {
      key: "production_lines",
      label: "Production Lines (PMS Hook)",
      fields: [
        { key: "code", label: "Line Code", type: "text", required: true },
        { key: "name", label: "Line Name", type: "text", required: true },
      ],
    },
    {
      key: "shifts",
      label: "Shifts (HR & PMS Hook)",
      fields: [
        { key: "code", label: "Shift Code", type: "text", required: true },
        { key: "name", label: "Shift Name", type: "text", required: true },
        { key: "startTime", label: "Start (HH:MM)", type: "text" },
        { key: "endTime", label: "End (HH:MM)", type: "text" },
      ],
    },
    {
      key: "debit_reasons",
      label: "Debit Note Reasons",
      fields: [{ key: "name", label: "Reason", type: "text", required: true }],
    },
    {
      key: "purposes",
      label: "Purposes",
      fields: [{ key: "name", label: "Purpose", type: "text", required: true }],
    },
  ];

  return (
    <CatalogManager
      title="Processes, Commercial & Operational Masters"
      subtitle="Configure garment/textile processes, currencies, GST slabs, UOMs, production lines, and shifts."
      catalogs={catalogs}
    />
  );
}
