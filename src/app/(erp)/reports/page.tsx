import Link from "next/link";
import { FileSpreadsheet, Printer, ArrowRight } from "lucide-react";

const REPORT_CARDS = [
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
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Reports & Executive Excel Exports</h1>
          <p className="text-sm text-slate-500">
            Access Legacy Standard A4 print registers and export multi-sheet Excel workbooks across all 10 modules
          </p>
        </div>
        <a
          href="/api/v1/reports/export"
          className="inline-flex items-center gap-2 px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg text-sm font-medium"
        >
          <FileSpreadsheet className="w-4 h-4" /> Download Full 10-Module Excel (.xlsx)
        </a>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {REPORT_CARDS.map((card) => (
          <Link
            key={card.title}
            href={card.href}
            className="bg-white border border-slate-200 rounded-xl p-5 hover:border-blue-400 transition-colors flex flex-col justify-between gap-4"
          >
            <div>
              <div className="flex items-center justify-between mb-2">
                <h2 className="font-semibold text-slate-900">{card.title}</h2>
                <Printer className="w-4 h-4 text-slate-400" />
              </div>
              <p className="text-xs text-slate-500 leading-relaxed">{card.desc}</p>
            </div>
            <div className="inline-flex items-center gap-1 text-xs font-medium text-blue-700">
              Open Register & A4 Prints <ArrowRight className="w-3.5 h-3.5" />
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
