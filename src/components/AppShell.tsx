"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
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
  Search,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { CommandPalette } from "@/components/CommandPalette";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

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
      { href: "/order-overview", label: "Order Overview", icon: ClipboardList },
      { href: "/dcs", label: "Delivery Challans", icon: Truck },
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
      { href: "/billing/contractor-payments", label: "Contractor Payments", icon: Users },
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
      { href: "/admin/company", label: "Company & FY", icon: Factory },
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

function findActiveMatch(pathname: string, companyName: string) {
  for (const sec of NAV_SECTIONS) {
    for (const item of sec.items) {
      if (isHrefActive(pathname, item.href)) {
        return { section: sec.label, label: item.label, href: item.href };
      }
    }
  }
  return { section: "Workspace", label: companyName, href: "/" };
}

function isHrefActive(pathname: string, href: string) {
  return href === "/"
    ? pathname === "/"
    : pathname === href || pathname.startsWith(`${href}/`);
}

function subscribeTheme(callback: () => void) {
  window.addEventListener("erp-theme-change", callback);
  return () => window.removeEventListener("erp-theme-change", callback);
}

function getThemeSnapshot() {
  return document.documentElement.classList.contains("dark");
}

function getInitials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "U";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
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
  const [paletteOpen, setPaletteOpen] = useState(false);
  const isDark = useSyncExternalStore(subscribeTheme, getThemeSnapshot, () => false);
  const desktopNavRef = useRef<HTMLDivElement>(null);
  const drawerNavRef = useRef<HTMLDivElement>(null);

  const flatNavItems = useMemo(
    () =>
      NAV_SECTIONS.flatMap((sec) =>
        sec.items.map((item) => ({ section: sec.label, ...item }))
      ),
    []
  );

  const activeMatch = findActiveMatch(pathname, companyName);

  // Scroll active item into view when route changes
  useEffect(() => {
    const timer = setTimeout(() => {
      const activeEl = desktopNavRef.current?.querySelector<HTMLElement>('[aria-current="page"]');
      activeEl?.scrollIntoView({ block: "nearest" });
    }, 60);
    return () => clearTimeout(timer);
  }, [pathname]);

  // Global Ctrl+K / Cmd+K quick navigation shortcut
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen((prev) => !prev);
      } else if (e.key === "Escape" && drawerOpen) {
        setDrawerOpen(false);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [drawerOpen]);

  // Lock body scroll while mobile drawer is open
  useEffect(() => {
    if (!drawerOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const timer = setTimeout(() => {
      const activeEl = drawerNavRef.current?.querySelector<HTMLElement>('[aria-current="page"]');
      activeEl?.scrollIntoView({ block: "nearest" });
    }, 60);
    return () => {
      clearTimeout(timer);
      document.body.style.overflow = prev;
    };
  }, [drawerOpen]);

  const toggleTheme = useCallback(() => {
    const nextDark = !document.documentElement.classList.contains("dark");
    document.documentElement.classList.toggle("dark", nextDark);
    try {
      localStorage.setItem("garment_erp_theme", nextDark ? "dark" : "light");
    } catch {
      // ignore storage errors
    }
    window.dispatchEvent(new Event("erp-theme-change"));
  }, []);

  async function handleLogout() {
    await fetch("/api/v1/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  function renderNavLinks(onClick?: () => void) {
    return (
      <nav aria-label="Main navigation" className="flex flex-col gap-3 px-2.5 py-3">
        {NAV_SECTIONS.map((section, idx) => (
          <div
            key={section.label}
            className={cn(
              "flex flex-col gap-0.5",
              idx > 0 && "pt-3 border-t border-sidebar-border/70"
            )}
          >
            <p className="px-2.5 mb-1 text-[10px] font-semibold uppercase tracking-wider text-sidebar-muted">
              {section.label}
            </p>
            <div className="flex flex-col gap-0.5">
              {section.items.map((item) => {
                const Icon = item.icon;
                const active = isHrefActive(pathname, item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={onClick}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "flex items-center gap-2.5 rounded-md px-2.5 py-1.5 text-[13px] transition-colors",
                      active
                        ? "bg-sidebar-accent text-sidebar-accent-foreground font-semibold"
                        : "font-medium text-sidebar-foreground hover:bg-accent/60 hover:text-foreground"
                    )}
                  >
                    <Icon
                      className={cn(
                        "size-4 shrink-0",
                        active ? "text-sidebar-accent-foreground" : "text-sidebar-muted"
                      )}
                    />
                    <span className="truncate">{item.label}</span>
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
    <div className="min-h-screen flex flex-col lg:flex-row bg-background text-foreground">
      {/* Desktop Sidebar */}
      <aside className="no-print hidden lg:flex lg:w-60 lg:flex-col lg:fixed lg:inset-y-0 border-r border-sidebar-border bg-sidebar">
        <div className="flex h-12 items-center gap-2.5 border-b border-sidebar-border px-3.5 shrink-0">
          <div className="flex size-7 shrink-0 items-center justify-center rounded-md bg-primary text-primary-foreground">
            <Factory className="size-4" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="truncate text-sm font-semibold tracking-tight text-foreground leading-tight">
              {companyName}
            </div>
          </div>
        </div>

        <div ref={desktopNavRef} className="flex-1 overflow-y-auto">
          {renderNavLinks()}
        </div>

        <div className="border-t border-sidebar-border p-2.5 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <div
              aria-hidden="true"
              className="flex size-7 shrink-0 items-center justify-center rounded-md bg-secondary text-[11px] font-semibold text-secondary-foreground"
            >
              {getInitials(user.fullName)}
            </div>
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold text-foreground leading-tight">
                {user.fullName}
              </p>
              <p className="truncate text-[11px] text-sidebar-muted leading-tight">
                @{user.username}
              </p>
            </div>
          </div>
          <Button
            variant="ghost"
            size="icon-xs"
            onClick={handleLogout}
            title="Sign out"
            aria-label="Sign out"
            className="text-sidebar-muted hover:text-foreground shrink-0"
          >
            <LogOut />
          </Button>
        </div>
      </aside>

      {/* Desktop Top Bar */}
      <header className="no-print hidden lg:flex fixed top-0 right-0 left-60 z-20 h-12 items-center justify-between gap-4 border-b border-border bg-card/95 backdrop-blur-sm px-6">
        <div className="flex items-center gap-1.5 text-xs min-w-0">
          <span className="text-muted-foreground truncate">{activeMatch.section}</span>
          <ChevronRight className="size-3.5 text-muted-foreground/70 shrink-0" />
          <span
            className={cn(
              "truncate",
              pathname.endsWith("/new") || pathname.endsWith("/print") || pathname.endsWith("/form-jj")
                ? "text-muted-foreground"
                : "font-medium text-foreground"
            )}
          >
            {activeMatch.label}
          </span>
          {pathname.endsWith("/new") && (
            <>
              <ChevronRight className="size-3.5 text-muted-foreground/70 shrink-0" />
              <span className="font-medium text-foreground truncate">New Entry</span>
            </>
          )}
          {(pathname.endsWith("/print") || pathname.endsWith("/form-jj")) && (
            <>
              <ChevronRight className="size-3.5 text-muted-foreground/70 shrink-0" />
              <span className="font-medium text-foreground truncate">Print Preview</span>
            </>
          )}
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => setPaletteOpen(true)}
            className="flex h-8 w-56 items-center justify-between gap-2 rounded-md border border-input bg-background px-2.5 text-xs text-muted-foreground transition-colors hover:bg-accent/50 hover:text-foreground cursor-pointer"
          >
            <span className="flex items-center gap-1.5 truncate">
              <Search className="size-3.5 shrink-0" />
              <span>Quick jump...</span>
            </span>
            <kbd className="rounded border border-border bg-card px-1.5 py-0.5 text-[10px] font-mono text-muted-foreground leading-none">
              Ctrl K
            </kbd>
          </button>

          <Badge variant="outline" className="h-6 font-medium text-muted-foreground">
            {activeFyLabel}
          </Badge>

          <Button
            variant="ghost"
            size="icon-sm"
            onClick={toggleTheme}
            title={isDark ? "Switch to Light Mode" : "Switch to Dark Mode"}
            aria-label={isDark ? "Switch to Light Mode" : "Switch to Dark Mode"}
            className="text-muted-foreground hover:text-foreground"
          >
            {isDark ? <Sun /> : <Moon />}
          </Button>
        </div>
      </header>

      {/* Mobile Header */}
      <header className="no-print lg:hidden sticky top-0 z-30 flex h-14 items-center justify-between gap-2 border-b border-border bg-card px-3">
        <div className="flex items-center gap-2 min-w-0">
          <Button
            variant="ghost"
            size="icon-sm"
            onClick={() => setDrawerOpen(true)}
            aria-label="Open navigation menu"
          >
            <Menu />
          </Button>
          <div className="min-w-0">
            <div className="truncate text-sm font-semibold text-foreground leading-tight">
              {companyName}
            </div>
            <div className="truncate text-[11px] font-medium text-muted-foreground leading-tight">
              {activeFyLabel}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <Button
            variant="ghost"
            size="icon-sm"
            onClick={() => setPaletteOpen(true)}
            aria-label="Search screens"
          >
            <Search />
          </Button>
          <Button
            variant="ghost"
            size="icon-sm"
            onClick={toggleTheme}
            aria-label={isDark ? "Switch to Light Mode" : "Switch to Dark Mode"}
          >
            {isDark ? <Sun /> : <Moon />}
          </Button>
        </div>
      </header>

      {/* Mobile Drawer */}
      {drawerOpen && (
        <div className="no-print fixed inset-0 z-50 lg:hidden flex" role="dialog" aria-modal="true" aria-label="Navigation menu">
          <div
            className="fixed inset-0 bg-black/50 backdrop-blur-[1px]"
            onClick={() => setDrawerOpen(false)}
          />
          <div className="relative w-72 max-w-[85vw] bg-sidebar border-r border-sidebar-border h-full flex flex-col shadow-2xl">
            <div className="flex h-14 items-center justify-between border-b border-sidebar-border px-3.5 shrink-0">
              <div className="flex items-center gap-2 min-w-0">
                <div className="flex size-7 shrink-0 items-center justify-center rounded-md bg-primary text-primary-foreground">
                  <Factory className="size-4" />
                </div>
                <span className="truncate font-semibold text-sm text-foreground">
                  {companyName}
                </span>
              </div>
              <Button
                variant="ghost"
                size="icon-sm"
                onClick={() => setDrawerOpen(false)}
                aria-label="Close navigation menu"
              >
                <X />
              </Button>
            </div>
            <div ref={drawerNavRef} className="flex-1 overflow-y-auto">
              {renderNavLinks(() => setDrawerOpen(false))}
            </div>
            <div className="border-t border-sidebar-border p-3 flex items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-2 min-w-0">
                <div
                  aria-hidden="true"
                  className="flex size-7 shrink-0 items-center justify-center rounded-md bg-secondary text-[11px] font-semibold text-secondary-foreground"
                >
                  {getInitials(user.fullName)}
                </div>
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold text-foreground">{user.fullName}</p>
                  <p className="truncate text-[11px] text-sidebar-muted">@{user.username}</p>
                </div>
              </div>
              <Button variant="outline" size="xs" onClick={handleLogout}>
                <LogOut data-icon="inline-start" />
                Exit
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1 min-w-0 lg:pl-60 lg:pt-12 pb-20 lg:pb-8">
        <div className="mx-auto max-w-[1440px] p-4 sm:p-6">{children}</div>
      </main>

      {/* Mobile Bottom Nav */}
      <nav
        aria-label="Quick navigation"
        className="no-print lg:hidden fixed bottom-0 inset-x-0 z-30 border-t border-border bg-card/95 backdrop-blur-sm grid grid-cols-5 pb-[env(safe-area-inset-bottom)]"
      >
        {MOBILE_BOTTOM_TABS.map((tab) => {
          const Icon = tab.icon;
          const active =
            tab.href === "/" ? pathname === "/" : pathname.startsWith(tab.href);
          return (
            <Link
              key={tab.href}
              href={tab.href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex min-h-[52px] flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors",
                active ? "text-primary font-semibold" : "text-muted-foreground"
              )}
            >
              <Icon className="size-4" />
              <span>{tab.label}</span>
            </Link>
          );
        })}
      </nav>

      <CommandPalette
        open={paletteOpen}
        onClose={() => setPaletteOpen(false)}
        navItems={flatNavItems}
        isDark={isDark}
        onToggleTheme={toggleTheme}
      />
    </div>
  );
}
