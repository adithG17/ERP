"use client";

import { useState, useSyncExternalStore } from "react";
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
  Sun,
  Moon,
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
      { href: "/dcs", label: "Delivery Challans (All)", icon: Truck },
      { href: "/reports", label: "Reports & Excel", icon: FileSpreadsheet },
    ],
  },
  {
    label: "Merchandising",
    items: [
      { href: "/merchandising/samples", label: "Sampling", icon: FlaskConical },
      { href: "/merchandising/orders", label: "Buyer Orders", icon: ClipboardList },
      { href: "/merchandising/budgets", label: "Costing & Budgets", icon: Calculator },
      { href: "/merchandising/ta", label: "Time & Action", icon: CalendarClock },
    ],
  },
  {
    label: "Yarn & Fabric",
    items: [
      { href: "/yarn-fabric/quotations", label: "Rate Quotations", icon: FileSpreadsheet },
      { href: "/yarn-fabric/programs", label: "Knit & Dye Programs", icon: Layers },
      { href: "/yarn-fabric/closures", label: "Job Closures", icon: ClipboardList },
    ],
  },
  {
    label: "Procurement & Stores",
    items: [
      { href: "/procurement/requisitions", label: "Requisitions", icon: ClipboardList },
      { href: "/procurement/pos", label: "Purchase Orders", icon: ShoppingCart },
      { href: "/procurement/grns", label: "Goods Receipts (GRN)", icon: PackageCheck },
      { href: "/procurement/stock", label: "Stock Ledger", icon: Warehouse },
    ],
  },
  {
    label: "Production & QC",
    items: [
      { href: "/production/cutting", label: "Cutting Plan & Prod", icon: Scissors },
      { href: "/production/job-orders", label: "CMT Work Orders", icon: ClipboardList },
      { href: "/production/pieces", label: "Live Piece WIP", icon: Layers },
      { href: "/production/quality", label: "Quality & PMS Logs", icon: ShieldCheck },
    ],
  },
  {
    label: "Dispatch",
    items: [
      { href: "/dispatch/schedules", label: "Shipment Schedules", icon: CalendarCheck },
      { href: "/dispatch/shipments", label: "Dispatches & Returns", icon: Truck },
    ],
  },
  {
    label: "Billing & Accounts",
    items: [
      { href: "/billing/bills", label: "Bills & Invoices", icon: Receipt },
      { href: "/billing/debit-notes", label: "Debit Notes", icon: ClipboardList },
      { href: "/accounting/vouchers", label: "Cash & Bank Vouchers", icon: Landmark },
      { href: "/accounting/ledgers", label: "Ledgers, Ageing & Tax", icon: Calculator },
    ],
  },
  {
    label: "HR & Payroll",
    items: [
      { href: "/hr/employees", label: "Workers & Staff", icon: Users },
      { href: "/hr/attendance", label: "Daily Attendance", icon: CalendarClock },
      { href: "/hr/payroll", label: "Wages & Payroll", icon: Wallet },
    ],
  },
  {
    label: "Masters",
    items: [
      { href: "/masters/parties", label: "Buyers & Suppliers", icon: Users },
      { href: "/masters/catalogs", label: "Textile & Garment Specs", icon: BookOpen },
      { href: "/masters/operations", label: "Processes & Commercial", icon: Settings },
    ],
  },
  {
    label: "Administration",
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
  { href: "/dcs", label: "DCs", icon: Truck },
  { href: "/production/pieces", label: "WIP", icon: Scissors },
  { href: "/reports", label: "Reports", icon: FileSpreadsheet },
];

function subscribeTheme(callback: () => void) {
  window.addEventListener("erp-theme-change", callback);
  return () => window.removeEventListener("erp-theme-change", callback);
}

function getThemeSnapshot() {
  return document.documentElement.classList.contains("dark");
}

export function AppShell({
  user,
  companyName,
  activeFyLabel,
  children,
}: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const isDark = useSyncExternalStore(subscribeTheme, getThemeSnapshot, () => false);

  function toggleTheme() {
    const nextDark = !document.documentElement.classList.contains("dark");
    document.documentElement.classList.toggle("dark", nextDark);
    try {
      localStorage.setItem("garment_erp_theme", nextDark ? "dark" : "light");
    } catch {
      // ignore storage errors
    }
    window.dispatchEvent(new Event("erp-theme-change"));
  }

  async function handleLogout() {
    await fetch("/api/v1/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  function renderNavLinks(onClick?: () => void) {
    return (
      <nav className="px-3 py-3 space-y-3">
        {NAV_SECTIONS.map((section, idx) => (
          <div
            key={section.label}
            className={cn(
              idx > 0 && "pt-3 border-t border-slate-100 dark:border-zinc-800/80"
            )}
          >
            <p className="px-2.5 mb-1 text-[10px] font-bold uppercase tracking-widest text-slate-400 dark:text-zinc-500">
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
                      "flex items-center justify-between rounded-md px-2.5 py-1.5 text-[13px] font-medium transition-colors",
                      active
                        ? "bg-slate-900 text-white dark:bg-zinc-800 dark:text-white"
                        : "text-slate-700 hover:bg-slate-100 dark:text-zinc-300 dark:hover:bg-zinc-800/60"
                    )}
                  >
                    <span className="flex items-center gap-2.5 truncate">
                      <Icon className="h-3.5 w-3.5 shrink-0 opacity-80" />
                      <span className="truncate">{item.label}</span>
                    </span>
                    {active && <ChevronRight className="h-3.5 w-3.5 opacity-70 shrink-0" />}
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
    <div className="min-h-screen flex flex-col lg:flex-row bg-slate-50 dark:bg-zinc-950">
      {/* Desktop Sidebar */}
      <aside className="no-print hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 border-r border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900">
        <div className="flex h-14 items-center justify-between border-b border-slate-200 dark:border-zinc-800 px-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-900 dark:bg-zinc-800 text-white">
              <Factory className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <div className="truncate text-sm font-bold text-slate-900 dark:text-zinc-100">
                {companyName}
              </div>
              <div className="text-[11px] font-medium text-blue-700 dark:text-zinc-400">
                {activeFyLabel}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={toggleTheme}
            title={isDark ? "Switch to Light Mode" : "Switch to Dark Mode"}
            aria-label="Toggle dark mode"
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100 cursor-pointer"
          >
            {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
        </div>
        <div className="flex-1 overflow-y-auto">{renderNavLinks()}</div>
        <div className="border-t border-slate-200 dark:border-zinc-800 p-3 flex items-center justify-between">
          <div className="min-w-0">
            <p className="truncate text-xs font-semibold text-slate-900 dark:text-zinc-100">
              {user.fullName}
            </p>
            <p className="truncate text-[11px] text-slate-500 dark:text-zinc-400">
              @{user.username}
            </p>
          </div>
          <button
            onClick={handleLogout}
            title="Sign out"
            className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100 cursor-pointer"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </aside>

      {/* Mobile Header */}
      <header className="no-print lg:hidden sticky top-0 z-30 flex h-14 items-center justify-between border-b border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-4">
        <div className="flex items-center gap-2.5">
          <button
            onClick={() => setDrawerOpen(true)}
            className="rounded-lg p-2 -ml-2 text-slate-700 dark:text-zinc-200 hover:bg-slate-100 dark:hover:bg-zinc-800"
            aria-label="Open menu"
          >
            <Menu className="h-5 w-5" />
          </button>
          <div>
            <div className="text-sm font-bold text-slate-900 dark:text-zinc-100 leading-tight">
              {companyName}
            </div>
            <div className="text-[11px] font-medium text-blue-700 dark:text-zinc-400">
              {activeFyLabel}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label="Toggle dark mode"
            className="rounded-lg border border-slate-200 dark:border-zinc-700 p-1.5 text-slate-700 dark:text-zinc-200"
          >
            {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
          <button
            onClick={handleLogout}
            className="flex items-center gap-1 rounded-lg border border-slate-200 dark:border-zinc-700 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-zinc-200"
          >
            <LogOut className="h-3.5 w-3.5" />
            Exit
          </button>
        </div>
      </header>

      {/* Mobile Drawer */}
      {drawerOpen && (
        <div className="no-print fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/50"
            onClick={() => setDrawerOpen(false)}
          />
          <div className="relative w-72 max-w-[85vw] bg-white dark:bg-zinc-900 h-full flex flex-col shadow-xl">
            <div className="flex h-14 items-center justify-between border-b border-slate-200 dark:border-zinc-800 px-4">
              <span className="font-bold text-slate-900 dark:text-zinc-100">{companyName}</span>
              <button
                onClick={() => setDrawerOpen(false)}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:text-zinc-400 dark:hover:bg-zinc-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto">
              {renderNavLinks(() => setDrawerOpen(false))}
            </div>
            <div className="border-t border-slate-200 dark:border-zinc-800 p-3 text-xs text-slate-600 dark:text-zinc-400">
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
      <nav className="no-print lg:hidden fixed bottom-0 inset-x-0 z-30 border-t border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 grid grid-cols-5">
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
                active ? "text-blue-700 dark:text-zinc-100" : "text-slate-500 dark:text-zinc-500"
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
