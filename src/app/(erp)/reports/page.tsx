import Link from "next/link";
import { FileSpreadsheet, ArrowRight } from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { buttonVariants } from "@/components/ui/button";

const REPORT_LINKS = [
  {
    title: "Buyer Order & Budget Summary",
    desc: "Orders, size/combo matrix, BOM & costing approvals, and Legacy A4 Order Spec sheets.",
    href: "/merchandising/orders",
  },
  {
    title: "Yarn, Fabric & Stores Stock Ledger",
    desc: "Real-time Yarn, Grey Fabric, Dyed Fabric, Accessory & General Stores stock balances.",
    href: "/procurement/stock",
  },
  {
    title: "Production WIP & Cutting Progress",
    desc: "Cut output, CMT work orders, bundle movements, QC audits, and live floor WIP.",
    href: "/production/pieces",
  },
  {
    title: "Shipment Schedules & Dispatches",
    desc: "Buyer ex-factory plans, carton packing totals, and Legacy A4 Shipment Delivery Challans.",
    href: "/dispatch/shipments",
  },
  {
    title: "Bills, Debit Notes & GST/TDS Statements",
    desc: "Job-work passed bills, sales invoices, cross-module debit notes, ageing & tax registers.",
    href: "/accounting/ledgers",
  },
  {
    title: "Worker Wages (Form 12/25) & Payroll",
    desc: "Weekly worker muster rolls, staff salary registers, PF/ESI deductions & A4 pay slips.",
    href: "/hr/payroll",
  },
];

export default function ReportsHubPage() {
  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Reports & Exports"
        actions={
          <a
            href="/api/v1/reports/export"
            className={buttonVariants({ variant: "default", size: "sm" })}
          >
            <FileSpreadsheet data-icon="inline-start" />
            Export Full Workbook (.xlsx)
          </a>
        }
      />

      <div className="rounded-lg border border-border bg-card shadow-xs divide-y divide-border overflow-hidden">
        {REPORT_LINKS.map((item) => (
          <Link
            key={item.title}
            href={item.href}
            className="group flex items-center justify-between gap-4 px-4 py-3.5 transition-colors hover:bg-muted/40"
          >
            <div className="flex flex-col gap-0.5 min-w-0">
              <span className="text-sm font-medium text-foreground">{item.title}</span>
              <span className="text-xs text-muted-foreground leading-relaxed">
                {item.desc}
              </span>
            </div>
            <span className="inline-flex items-center gap-1 text-xs font-medium text-link shrink-0 group-hover:translate-x-0.5 transition-transform">
              Open <ArrowRight className="size-3.5" />
            </span>
          </Link>
        ))}
      </div>
    </div>
  );
}
