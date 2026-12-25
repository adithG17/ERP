import Link from "next/link";
import { FileSpreadsheet, ArrowRight } from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { buttonVariants } from "@/components/ui/button";

const REPORT_LINKS = [
  {
    title: "Order 360° Overview (Programs, Processes, Stock & Spend)",
    href: "/order-overview",
  },
  {
    title: "Buyer Order & Budget Summary",
    href: "/merchandising/orders",
  },
  {
    title: "Yarn, Fabric & Stores Stock Ledger",
    href: "/procurement/stock",
  },
  {
    title: "Accessory & Material Accountability (Contractor / Order)",
    href: "/procurement/stock?tab=accountability",
  },
  {
    title: "Contractor Piece & Payment Reconciliation",
    href: "/billing/contractor-payments",
  },
  {
    title: "Production WIP & Cutting Progress",
    href: "/production/pieces",
  },
  {
    title: "Shipment Schedules & Dispatches",
    href: "/dispatch/shipments",
  },
  {
    title: "Bills, Debit Notes & GST/TDS Statements",
    href: "/accounting/ledgers",
  },
  {
    title: "Worker Wages (Form 12/25) & Payroll",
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
            className="group flex items-center justify-between gap-4 px-4 py-3 transition-colors hover:bg-muted/40"
          >
            <span className="text-sm font-medium text-foreground truncate">{item.title}</span>
            <span className="inline-flex items-center gap-1 text-xs font-medium text-link shrink-0 group-hover:translate-x-0.5 transition-transform">
              Open <ArrowRight className="size-3.5" />
            </span>
          </Link>
        ))}
      </div>
    </div>
  );
}
