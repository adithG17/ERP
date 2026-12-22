import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatNumber(value: number | string | null | undefined, decimals = 2): string {
  const num = Number(value ?? 0);
  if (Number.isNaN(num)) return "0";
  return num.toLocaleString("en-IN", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

export function formatDate(value: string | Date | null | undefined): string {
  if (!value) return "—";
  const d = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(d.getTime())) return String(value);
  return d.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

/**
 * Removes confusing leading zeros in numeric entries (e.g. "05" -> "5", "00.5" -> "0.5")
 * while keeping empty string "" and legitimate decimal values like "0.25".
 */
export function sanitizeNumericInput(raw: string, allowDecimal = true): string {
  if (raw === "") return "";
  let cleaned = allowDecimal
    ? raw.replace(/[^0-9.]/g, "")
    : raw.replace(/[^0-9]/g, "");
  if (cleaned === "") return "";
  if (allowDecimal) {
    const firstDot = cleaned.indexOf(".");
    if (firstDot !== -1) {
      const intPart = cleaned.slice(0, firstDot).replace(/^0+(?=\d)/, "");
      const decPart = cleaned.slice(firstDot + 1).replace(/\./g, "");
      return `${intPart === "" ? "0" : intPart}.${decPart}`;
    }
  }
  cleaned = cleaned.replace(/^0+(?=\d)/, "");
  return cleaned;
}

const ERP_LABEL_ACRONYMS = new Set(["GRN", "PO", "DC", "WIP", "CMT", "QC", "AQL", "TDS", "GST", "PF", "ESI", "OT", "HR", "PMS"]);

export function formatErpLabel(value: string | null | undefined): string {
  if (!value) return "—";
  return value
    .split("_")
    .filter(Boolean)
    .map((part) =>
      ERP_LABEL_ACRONYMS.has(part.toUpperCase())
        ? part.toUpperCase()
        : part.charAt(0).toUpperCase() + part.slice(1).toLowerCase()
    )
    .join(" ");
}
