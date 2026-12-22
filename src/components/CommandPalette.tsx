"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { CornerDownLeft, Moon, Plus, Search, Sun } from "lucide-react";
import { cn } from "@/lib/utils";

export interface PaletteItem {
  id: string;
  group: string;
  label: string;
  href?: string;
  keywords?: string;
  icon: React.ComponentType<{ className?: string }>;
  onSelect?: () => void;
}

export function CommandPalette({
  open,
  onClose,
  navItems,
  isDark,
  onToggleTheme,
}: {
  open: boolean;
  onClose: () => void;
  navItems: { section: string; href: string; label: string; icon: React.ComponentType<{ className?: string }> }[];
  isDark: boolean;
  onToggleTheme: () => void;
}) {
  const router = useRouter();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const [query, setQuery] = useState("");
  const [activeIdx, setActiveIdx] = useState(0);

  const allItems = useMemo<PaletteItem[]>(() => {
    const actions: PaletteItem[] = [
      {
        id: "act-new-order",
        group: "Quick Actions",
        label: "Create New Buyer Order",
        href: "/merchandising/orders/new",
        keywords: "add new order merchandising",
        icon: Plus,
      },
      {
        id: "act-toggle-theme",
        group: "Quick Actions",
        label: isDark ? "Switch to Light Mode" : "Switch to Dark Mode",
        keywords: "theme dark light appearance",
        icon: isDark ? Sun : Moon,
        onSelect: () => {
          onToggleTheme();
          onClose();
        },
      },
    ];
    const routes: PaletteItem[] = navItems.map((n) => ({
      id: `nav-${n.href}`,
      group: n.section,
      label: n.label,
      href: n.href,
      keywords: n.section.toLowerCase(),
      icon: n.icon,
    }));
    return [...actions, ...routes];
  }, [navItems, isDark, onToggleTheme, onClose]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return allItems;
    return allItems.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        item.group.toLowerCase().includes(q) ||
        (item.keywords?.toLowerCase().includes(q) ?? false)
    );
  }, [allItems, query]);

  useEffect(() => {
    const el = dialogRef.current;
    if (!el) return;
    if (open) {
      if (!el.open) el.showModal();
      setTimeout(() => inputRef.current?.focus(), 0);
    } else if (el.open) {
      el.close();
    }
  }, [open]);

  useEffect(() => {
    if (!open || !listRef.current) return;
    const node = listRef.current.querySelector<HTMLElement>(`[data-idx="${activeIdx}"]`);
    node?.scrollIntoView({ block: "nearest" });
  }, [activeIdx, open]);

  if (!open) return null;

  function runItem(item: PaletteItem) {
    setQuery("");
    setActiveIdx(0);
    if (item.onSelect) {
      item.onSelect();
    } else if (item.href) {
      onClose();
      router.push(item.href);
    }
  }

  function handleClose() {
    setQuery("");
    setActiveIdx(0);
    onClose();
  }

  return (
    <dialog
      ref={dialogRef}
      aria-label="Quick navigation and actions"
      onCancel={(e) => {
        e.preventDefault();
        handleClose();
      }}
      onClick={(e) => {
        if (e.target === dialogRef.current) handleClose();
      }}
      className="m-auto mt-[12vh] w-[calc(100vw-2rem)] max-w-lg rounded-xl border border-border bg-popover p-0 text-popover-foreground shadow-2xl overflow-hidden"
    >
      <div className="flex items-center gap-2.5 border-b border-border px-4 py-3">
        <Search className="size-4 text-muted-foreground shrink-0" />
        <input
          ref={inputRef}
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setActiveIdx(0);
          }}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") {
              e.preventDefault();
              if (filtered.length > 0) setActiveIdx((p) => (p + 1) % filtered.length);
            } else if (e.key === "ArrowUp") {
              e.preventDefault();
              if (filtered.length > 0) {
                setActiveIdx((p) => (p <= 0 ? filtered.length - 1 : p - 1));
              }
            } else if (e.key === "Enter" && filtered[activeIdx]) {
              e.preventDefault();
              runItem(filtered[activeIdx]);
            }
          }}
          placeholder="Jump to a screen or action..."
          className="w-full bg-transparent text-sm text-popover-foreground placeholder:text-muted-foreground focus:outline-none border-0 p-0"
        />
        <kbd className="hidden sm:inline-flex items-center rounded border border-border bg-muted px-1.5 py-0.5 text-[10px] font-mono text-muted-foreground">
          ESC
        </kbd>
      </div>

      <div ref={listRef} className="max-h-80 overflow-y-auto p-2 flex flex-col gap-0.5">
        {filtered.length === 0 ? (
          <p className="py-8 text-center text-xs text-muted-foreground">
            No matching screens or actions.
          </p>
        ) : (
          filtered.map((item, idx) => {
            const Icon = item.icon;
            const active = idx === activeIdx;
            const prevGroup = idx > 0 ? filtered[idx - 1].group : null;
            return (
              <div key={item.id}>
                {prevGroup !== item.group && (
                  <p className="px-2.5 pt-2 pb-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                    {item.group}
                  </p>
                )}
                <button
                  type="button"
                  data-idx={idx}
                  onMouseEnter={() => setActiveIdx(idx)}
                  onClick={() => runItem(item)}
                  className={cn(
                    "w-full flex items-center justify-between gap-2.5 rounded-md px-2.5 py-2 text-left text-sm transition-colors cursor-pointer",
                    active
                      ? "bg-accent text-accent-foreground font-medium"
                      : "text-popover-foreground hover:bg-accent/50"
                  )}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <Icon className="size-4 shrink-0 text-muted-foreground" />
                    <span className="truncate">{item.label}</span>
                  </span>
                  {active && (
                    <CornerDownLeft className="size-3.5 shrink-0 text-muted-foreground" />
                  )}
                </button>
              </div>
            );
          })
        )}
      </div>
    </dialog>
  );
}
