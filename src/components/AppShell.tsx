"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  ClipboardList,
  FlaskConical,
  Calculator,
  CalendarClock,
  Users,
  BookOpen,
  Settings,
  ShieldCheck,
  History,
  DatabaseBackup,
  Menu,
  X,
  LogOut,
  Factory,
  ChevronRight,
  Layers,
  Truck,
  ShoppingCart,
  PackageCheck,
  Warehouse,
  FileSpreadsheet,
  Scissors,
  CalendarCheck,
  Receipt,
  Landmark,
  Wallet,
} from "lucide-react";
import { cn } from "@/lib/utils";

export interface NavUser {
  id: number;
  username: string;
  fullName: string;
  isSuperAdmin: boolean;
  roles: string[];
}

interface AppShellProps {
  user: NavUser;
  companyName: string;
  activeFyLabel: string;
  children: React.ReactNode;
}

const NAV_SECTIONS = [
  {
    label: "Overview",
    items: [
      { href: "/", label: "Dashboard", icon: LayoutDashboard },
      { href: "/reports", label: "Reports & Excel", icon: FileSpreadsheet },
    ],
  },
  {
    label: "3. Merchandising & Orders",
    items: [
      { href: "/merchandising/samples", label: "Sampling", icon: FlaskConical },
      { href: "/merchandising/orders", label: "Buyer Orders", icon: ClipboardList },
      { href: "/merchandising/budgets", label: "Costing & Budgets", icon: Calculator },
      { href: "/merchandising/ta", label: "Time & Action", icon: CalendarClock },
    ],
  },
  {
    label: "4. Yarn & Fabric Planning",
    items: [
      { href: "/yarn-fabric/quotations", label: "Rate Quotations", icon: FileSpreadsheet },
      { href: "/yarn-fabric/programs", label: "Knit & Dye Programs", icon: Layers },
      { href: "/yarn-fabric/dcs", label: "Job-Work DCs", icon: Truck },
      { href: "/yarn-fabric/closures", label: "Job Closures", icon: ClipboardList },
    ],
  },
  {
    label: "5. Procurement & Stores",
    items: [
      { href: "/procurement/requisitions", label: "Requisitions", icon: ClipboardList },
      { href: "/procurement/pos", label: "Purchase Orders", icon: ShoppingCart },
      { href: "/procurement/grns", label: "Goods Receipts (GRN)", icon: PackageCheck },
      { href: "/procurement/issues", label: "Issues & Returns", icon: Truck },
      { href: "/procurement/stock", label: "Stock Ledger", icon: Warehouse },
    ],
  },
  {
    label: "6. Production, CMT & QC",
    items: [
      { href: "/production/cutting", label: "Cutting Plan & Prod", icon: Scissors },
      { href: "/production/job-orders", label: "CMT Work Orders", icon: ClipboardList },
      { href: "/production/pieces", label: "Piece DCs & WIP", icon: Layers },
      { href: "/production/quality", label: "Quality & PMS Logs", icon: ShieldCheck },
    ],
  },
  {
    label: "7. Dispatch & Shipments",
    items: [
      { href: "/dispatch/schedules", label: "Shipment Schedules", icon: CalendarCheck },
      { href: "/dispatch/shipments", label: "Dispatches & Returns", icon: Truck },
    ],
  },
  {
    label: "8. Billing & Debit Notes",
    items: [
      { href: "/billing/bills", label: "Bills & Invoices", icon: Receipt },
      { href: "/billing/debit-notes", label: "Debit Notes", icon: ClipboardList },
    ],
  },
  {
    label: "9. Financial Accounting",
    items: [
      { href: "/accounting/vouchers", label: "Cash & Bank Vouchers", icon: Landmark },
      { href: "/accounting/ledgers", label: "Ledgers, Ageing & Tax", icon: Calculator },
    ],
  },
  {
    label: "10. HR, Attendance & Payroll",
    items: [
      { href: "/hr/employees", label: "Workers & Staff", icon: Users },
      { href: "/hr/attendance", label: "Daily Attendance", icon: CalendarClock },
      { href: "/hr/payroll", label: "Wages & Payroll", icon: Wallet },
    ],
  },
  {
    label: "2. Master Data",
    items: [
      { href: "/masters/parties", label: "Buyers & Suppliers", icon: Users },
      { href: "/masters/catalogs", label: "Textile & Garment Specs", icon: BookOpen },
      { href: "/masters/operations", label: "Processes & Commercial", icon: Settings },
    ],
  },
  {
    label: "1. Administration",
    items: [
      { href: "/admin/company", label: "Company & Financial Year", icon: Factory },
      { href: "/admin/users", label: "Users & RBAC", icon: ShieldCheck },
      { href: "/admin/audit", label: "Audit Trail", icon: History },
      { href: "/admin/backups", label: "Backups", icon: DatabaseBackup },
    ],
  },
];

const MOBILE_BOTTOM_TABS = [
  { href: "/", label: "Home", icon: LayoutDashboard },
  { href: "/merchandising/orders", label: "Orders", icon: ClipboardList },
  { href: "/merchandising/budgets", label: "Budgets", icon: Calculator },
  { href: "/merchandising/samples", label: "Samples", icon: FlaskConical },
  { href: "/masters/parties", label: "Masters", icon: Users },
];

export function AppShell({
  user,
  companyName,
  activeFyLabel,
  children,
}: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [drawerOpen, setDrawerOpen] = useState(false);

  async function handleLogout() {
    await fetch("/api/v1/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  function renderNavLinks(onClick?: () => void) {
    return (
      <nav className="space-y-5 px-3 py-4">
        {NAV_SECTIONS.map((section) => (
          <div key={section.label}>
            <p className="px-3 mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              {section.label}
            </p>
            <div className="space-y-0.5">
              {section.items.map((item) => {
                const Icon = item.icon;
                const active =
                  item.href === "/"
                    ? pathname === "/"
                    : pathname === item.href || pathname.startsWith(`${item.href}/`);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={onClick}
                    className={cn(
                      "flex items-center justify-between rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                      active
                        ? "bg-slate-900 text-white"
                        : "text-slate-700 hover:bg-slate-100"
                    )}
                  >
                    <span className="flex items-center gap-2.5">
                      <Icon className="h-4 w-4 shrink-0" />
                      {item.label}
                    </span>
                    {active && <ChevronRight className="h-3.5 w-3.5 opacity-70" />}
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
      </nav>
    );
  }

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-slate-50">
      {/* Desktop Sidebar */}
      <aside className="no-print hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 border-r border-slate-200 bg-white">
        <div className="flex h-14 items-center gap-2.5 border-b border-slate-200 px-4">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-900 text-white">
            <Factory className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <div className="truncate text-sm font-bold text-slate-900">
              {companyName}
            </div>
            <div className="text-[11px] font-medium text-blue-700">
              {activeFyLabel}
            </div>
          </div>
        </div>
        <div className="flex-1 overflow-y-auto">{renderNavLinks()}</div>
        <div className="border-t border-slate-200 p-3 flex items-center justify-between">
          <div className="min-w-0">
            <p className="truncate text-xs font-semibold text-slate-900">
              {user.fullName}
            </p>
            <p className="truncate text-[11px] text-slate-500">
              @{user.username}
            </p>
          </div>
          <button
            onClick={handleLogout}
            title="Sign out"
            className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </aside>

      {/* Mobile Header */}
      <header className="no-print lg:hidden sticky top-0 z-30 flex h-14 items-center justify-between border-b border-slate-200 bg-white px-4">
        <div className="flex items-center gap-2.5">
          <button
            onClick={() => setDrawerOpen(true)}
            className="rounded-lg p-2 -ml-2 text-slate-700 hover:bg-slate-100"
            aria-label="Open menu"
          >
            <Menu className="h-5 w-5" />
          </button>
          <div>
            <div className="text-sm font-bold text-slate-900 leading-tight">
              {companyName}
            </div>
            <div className="text-[11px] font-medium text-blue-700">
              {activeFyLabel}
            </div>
          </div>
        </div>
        <button
          onClick={handleLogout}
          className="flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700"
        >
          <LogOut className="h-3.5 w-3.5" />
          Exit
        </button>
      </header>

      {/* Mobile Drawer */}
      {drawerOpen && (
        <div className="no-print fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={() => setDrawerOpen(false)}
          />
          <div className="relative w-72 max-w-[85vw] bg-white h-full flex flex-col shadow-xl">
            <div className="flex h-14 items-center justify-between border-b border-slate-200 px-4">
              <span className="font-bold text-slate-900">{companyName}</span>
              <button
                onClick={() => setDrawerOpen(false)}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto">
              {renderNavLinks(() => setDrawerOpen(false))}
            </div>
            <div className="border-t border-slate-200 p-3 text-xs text-slate-600">
              Signed in as <span className="font-semibold">{user.fullName}</span>
            </div>
          </div>
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1 lg:pl-64 pb-20 lg:pb-8">
        <div className="mx-auto max-w-7xl p-4 sm:p-6">{children}</div>
      </main>

      {/* Mobile Bottom Nav */}
      <nav className="no-print lg:hidden fixed bottom-0 inset-x-0 z-30 border-t border-slate-200 bg-white grid grid-cols-5">
        {MOBILE_BOTTOM_TABS.map((tab) => {
          const Icon = tab.icon;
          const active =
            tab.href === "/"
              ? pathname === "/"
              : pathname.startsWith(tab.href);
          return (
            <Link
              key={tab.href}
              href={tab.href}
              className={cn(
                "flex flex-col items-center justify-center py-2 text-[11px] font-medium",
                active ? "text-blue-700" : "text-slate-500"
              )}
            >
              <Icon className="h-4 w-4 mb-0.5" />
              {tab.label}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
