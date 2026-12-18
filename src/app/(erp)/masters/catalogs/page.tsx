"use client";

import { useEffect, useState } from "react";
import { CatalogManager, type CatalogDef } from "@/components/masters/CatalogManager";

export default function TextileCatalogsPage() {
  const [options, setOptions] = useState<{
    uoms: { value: number; label: string }[];
    garmentTypes: { value: number; label: string }[];
    accessoryGroups: { value: number; label: string }[];
    countries: { value: number; label: string }[];
  }>({ uoms: [], garmentTypes: [], accessoryGroups: [], countries: [] });

  useEffect(() => {
    fetch("/api/v1/masters/bootstrap")
      .then((r) => r.json())
      .then((d) => {
        if (!d.uoms) return;
        setOptions({
          uoms: d.uoms.map((u: { id: number; code: string; name: string }) => ({
            value: u.id,
            label: `${u.code} - ${u.name}`,
          })),
          garmentTypes: d.garmentTypes.map((g: { id: number; name: string }) => ({
            value: g.id,
            label: g.name,
          })),
          accessoryGroups: d.accessoryGroups.map((a: { id: number; name: string }) => ({
            value: a.id,
            label: a.name,
          })),
          countries: d.countries.map((c: { id: number; name: string }) => ({
            value: c.id,
            label: c.name,
          })),
        });
      });
  }, []);

  const catalogs: CatalogDef[] = [
    {
      key: "styles",
      label: "Styles",
      fields: [
        { key: "code", label: "Style Code", type: "text" },
        { key: "name", label: "Style Description", type: "text", required: true },
        { key: "garmentTypeId", label: "Garment Type", type: "select", options: options.garmentTypes },
      ],
    },
    {
      key: "garment_types",
      label: "Garment Types",
      fields: [
        { key: "code", label: "Code", type: "text" },
        { key: "name", label: "Garment Name", type: "text", required: true },
      ],
    },
    {
      key: "fabrics",
      label: "Fabrics",
      fields: [
        { key: "name", label: "Fabric Description", type: "text", required: true },
        { key: "uomId", label: "Default UOM", type: "select", options: options.uoms },
      ],
    },
    {
      key: "portions",
      label: "Portions",
      fields: [{ key: "name", label: "Portion Name", type: "text", required: true }],
    },
    {
      key: "yarn_counts",
      label: "Yarn Counts",
      fields: [
        { key: "name", label: "Yarn Count", type: "text", required: true },
        { key: "isMultiCount", label: "Multi-Count / Melange", type: "boolean" },
      ],
    },
    {
      key: "yarn_mills",
      label: "Yarn Mills",
      fields: [{ key: "name", label: "Mill Name", type: "text", required: true }],
    },
    {
      key: "colors",
      label: "Colors",
      fields: [
        { key: "code", label: "Color Code", type: "text" },
        { key: "name", label: "Color Name", type: "text", required: true },
        { key: "hexCode", label: "Hex (#RRGGBB)", type: "text" },
      ],
    },
    {
      key: "color_combos",
      label: "Color Combos",
      fields: [
        { key: "code", label: "Combo Code", type: "text" },
        { key: "name", label: "Combo Description", type: "text", required: true },
      ],
    },
    {
      key: "sizes",
      label: "Sizes",
      fields: [
        { key: "name", label: "Size Name", type: "text", required: true },
        { key: "sortOrder", label: "Sort Order", type: "number", defaultValue: 0 },
      ],
    },
    {
      key: "diameters",
      label: "Diameters (Knit/Fin)",
      fields: [
        { key: "name", label: "Dia Label (e.g. 30\")", type: "text", required: true },
        { key: "numericValue", label: "Numeric Dia", type: "number" },
      ],
    },
    {
      key: "fabric_designs",
      label: "Fabric Designs",
      fields: [{ key: "name", label: "Design Name", type: "text", required: true }],
    },
    {
      key: "accessory_groups",
      label: "Accessory Groups",
      fields: [
        { key: "name", label: "Group Name", type: "text", required: true },
        { key: "defaultUomId", label: "Default UOM", type: "select", options: options.uoms },
      ],
    },
    {
      key: "accessories",
      label: "Accessories",
      fields: [
        { key: "groupId", label: "Accessory Group", type: "select", required: true, options: options.accessoryGroups },
        { key: "name", label: "Accessory Name", type: "text", required: true },
        { key: "uomId", label: "UOM", type: "select", options: options.uoms },
        { key: "decimalPlaces", label: "Decimals", type: "number", defaultValue: 0 },
      ],
    },
    {
      key: "merchandisers",
      label: "Merchandisers",
      fields: [
        { key: "code", label: "Code", type: "text" },
        { key: "name", label: "Merchandiser Name", type: "text", required: true },
        { key: "phone", label: "Phone", type: "text" },
        { key: "email", label: "Email", type: "text" },
      ],
    },
    {
      key: "countries",
      label: "Countries",
      fields: [
        { key: "code", label: "ISO Code", type: "text" },
        { key: "name", label: "Country Name", type: "text", required: true },
        { key: "countryGroup", label: "Region / Group", type: "text" },
      ],
    },
    {
      key: "ports",
      label: "Ports",
      fields: [
        { key: "name", label: "Port Name", type: "text", required: true },
        { key: "countryId", label: "Country", type: "select", options: options.countries },
      ],
    },
  ];

  return (
    <CatalogManager
      title="Textile, Garment & Accessory Catalogs"
      subtitle="Single source of truth for fabrics, yarns, colors, sizes, styles, accessories, merchandisers, and countries."
      catalogs={catalogs}
    />
  );
}
