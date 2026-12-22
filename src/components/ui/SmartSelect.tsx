"use client";

import { useEffect, useRef, useState } from "react";
import { Check, ChevronDown, Loader2, Plus, Search } from "lucide-react";
import { appToast } from "./ToastProvider";
import { cn } from "@/lib/utils";

export interface SmartSelectOption {
  value: string | number;
  label: string;
  sublabel?: string;
  keywords?: string;
}

export interface QuickAddConfig {
  catalogType: string;
  extraPayload?: Record<string, unknown>;
  placeholderLabel?: string;
  onCreated: (created: { id: number; name: string }) => void;
}

interface SmartSelectProps {
  value: string | number | null | undefined;
  options: SmartSelectOption[];
  onChange: (value: string | number) => void;
  placeholder?: string;
  emptyOptionLabel?: string;
  allowEmpty?: boolean;
  disabled?: boolean;
  className?: string;
  compact?: boolean;
  quickAdd?: QuickAddConfig;
}

export function SmartSelect({
  value,
  options,
  onChange,
  placeholder = "Select...",
  emptyOptionLabel,
  allowEmpty = true,
  disabled = false,
  className = "",
  compact = false,
  quickAdd,
}: SmartSelectProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [activeIdx, setActiveIdx] = useState(0);
  const [creating, setCreating] = useState(false);
  const [rect, setRect] = useState<{
    top: number;
    left: number;
    width: number;
    openUp: boolean;
  } | null>(null);

  const triggerRef = useRef<HTMLButtonElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const selected = options.find(
    (o) => String(o.value) === String(value ?? "") && String(value ?? "") !== "" && String(value ?? "") !== "0"
  );

  const trimmed = query.trim();
  const normQuery = trimmed.toLowerCase();
  const filtered = options.filter((o) => {
    if (!normQuery) return true;
    return (
      o.label.toLowerCase().includes(normQuery) ||
      (o.sublabel ? o.sublabel.toLowerCase().includes(normQuery) : false) ||
      (o.keywords ? o.keywords.toLowerCase().includes(normQuery) : false)
    );
  });

  const exactExists =
    trimmed.length > 0 &&
    options.some((o) => o.label.trim().toLowerCase() === normQuery);

  function computePosition() {
    const el = triggerRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const spaceBelow = window.innerHeight - r.bottom;
    const openUp = spaceBelow < 260 && r.top > 260;
    setRect({
      top: openUp ? r.top - 4 : r.bottom + 4,
      left: Math.min(r.left, Math.max(8, window.innerWidth - Math.max(r.width, 250) - 8)),
      width: Math.max(r.width, 230),
      openUp,
    });
  }

  function openMenu() {
    if (disabled) return;
    computePosition();
    setQuery("");
    setActiveIdx(0);
    setOpen(true);
    setTimeout(() => searchRef.current?.focus(), 0);
  }

  useEffect(() => {
    if (!open) return;
    function onDocClick(e: MouseEvent) {
      if (
        triggerRef.current?.contains(e.target as Node) ||
        menuRef.current?.contains(e.target as Node)
      ) {
        return;
      }
      setOpen(false);
    }
    function onWinResize() {
      computePosition();
    }
    document.addEventListener("mousedown", onDocClick);
    window.addEventListener("resize", onWinResize);
    return () => {
      document.removeEventListener("mousedown", onDocClick);
      window.removeEventListener("resize", onWinResize);
    };
  }, [open]);

  function pick(val: string | number) {
    onChange(val);
    setOpen(false);
    setQuery("");
    triggerRef.current?.focus();
  }

  async function handleQuickAdd() {
    if (!quickAdd || !trimmed || creating) return;
    setCreating(true);
    try {
      const payload: Record<string, unknown> = {
        name: trimmed,
        ...(quickAdd.extraPayload ?? {}),
      };
      if (quickAdd.catalogType === "production_lines" || quickAdd.catalogType === "shifts") {
        payload.code = trimmed.toUpperCase().replace(/[^A-Z0-9]+/g, "-").slice(0, 16);
      }
      const res = await fetch(`/api/v1/masters/catalog/${quickAdd.catalogType}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        appToast.error(data.error ?? "Failed to add master entry");
        return;
      }
      const created = data.item as { id: number; name: string };
      quickAdd.onCreated(created);
      onChange(created.id);
      appToast.success(
        data.existed
          ? `Selected existing master "${created.name}"`
          : `Added "${created.name}" to Master Data`
      );
      setOpen(false);
      setQuery("");
    } catch {
      appToast.error("Unable to add master item");
    } finally {
      setCreating(false);
    }
  }

  function handleSearchKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      if (filtered.length > 0) setActiveIdx((prev) => (prev + 1) % filtered.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      if (filtered.length > 0) {
        setActiveIdx((prev) => (prev <= 0 ? filtered.length - 1 : prev - 1));
      }
    } else if (e.key === "Enter") {
      e.preventDefault();
      e.stopPropagation();
      if (filtered.length > 0) {
        const target = filtered[activeIdx] ?? filtered[0];
        if (target) pick(target.value);
      } else if (quickAdd && trimmed && !exactExists) {
        void handleQuickAdd();
      }
    } else if (e.key === "Escape") {
      e.preventDefault();
      setOpen(false);
      triggerRef.current?.focus();
    }
  }

  function handleTriggerKeyDown(e: React.KeyboardEvent<HTMLButtonElement>) {
    if (disabled) return;
    if (e.key === "Enter" || e.key === " " || e.key === "ArrowDown") {
      e.preventDefault();
      openMenu();
    }
  }

  return (
    <div className={cn("relative", className)}>
      <button
        ref={triggerRef}
        type="button"
        disabled={disabled}
        onClick={() => (open ? setOpen(false) : openMenu())}
        onKeyDown={handleTriggerKeyDown}
        className={cn(
          "w-full flex items-center justify-between gap-2 rounded-lg border border-slate-300 bg-white text-left transition-colors focus:outline-none focus:ring-2 focus:ring-slate-400/40 dark:bg-zinc-900 dark:border-zinc-700 cursor-pointer disabled:opacity-50",
          compact ? "px-2 py-1 text-xs min-h-[28px]" : "px-2.5 py-2 text-sm min-h-[38px]"
        )}
      >
        <span className="truncate flex-1">
          {selected ? (
            <span className="font-medium text-slate-900 dark:text-zinc-100">
              {selected.label}
              {selected.sublabel && !compact ? (
                <span className="ml-1.5 text-[11px] font-normal text-slate-500 dark:text-zinc-400">
                  • {selected.sublabel}
                </span>
              ) : null}
            </span>
          ) : (
            <span className="text-slate-400 dark:text-zinc-500">
              {emptyOptionLabel ?? placeholder}
            </span>
          )}
        </span>
        <ChevronDown
          className={cn(
            "shrink-0 text-slate-400 transition-transform",
            compact ? "h-3.5 w-3.5" : "h-4 w-4",
            open && "rotate-180"
          )}
        />
      </button>

      {open && rect && (
        <div
          ref={menuRef}
          style={{
            position: "fixed",
            top: rect.openUp ? undefined : rect.top,
            bottom: rect.openUp ? window.innerHeight - rect.top : undefined,
            left: rect.left,
            width: rect.width,
          }}
          className="z-[110] rounded-xl border border-slate-200 bg-white shadow-xl dark:bg-zinc-900 dark:border-zinc-700 overflow-hidden"
        >
          <div className="flex items-center gap-2 border-b border-slate-100 dark:border-zinc-800 px-2.5 py-2">
            <Search className="h-3.5 w-3.5 text-slate-400 shrink-0" />
            <input
              ref={searchRef}
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setActiveIdx(0);
              }}
              onKeyDown={handleSearchKeyDown}
              placeholder={
                quickAdd
                  ? "Search or type new to add..."
                  : "Search options..."
              }
              className="w-full bg-transparent text-xs text-slate-900 dark:text-zinc-100 placeholder:text-slate-400 focus:outline-none border-0 p-0"
            />
          </div>

          <ul className="max-h-56 overflow-y-auto py-1 text-xs">
            {allowEmpty && emptyOptionLabel && !normQuery && (
              <li
                onMouseDown={(e) => {
                  e.preventDefault();
                  pick(typeof value === "number" ? 0 : "");
                }}
                className="cursor-pointer px-3 py-1.5 text-slate-500 hover:bg-slate-50 dark:text-zinc-400 dark:hover:bg-zinc-800"
              >
                {emptyOptionLabel}
              </li>
            )}

            {filtered.map((opt, idx) => {
              const isSelected = String(opt.value) === String(value ?? "");
              const isActive = idx === activeIdx;
              return (
                <li
                  key={`${opt.value}-${idx}`}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    pick(opt.value);
                  }}
                  onMouseEnter={() => setActiveIdx(idx)}
                  className={cn(
                    "cursor-pointer px-3 py-1.5 flex items-center justify-between gap-2",
                    isActive
                      ? "bg-slate-100 text-slate-900 dark:bg-zinc-800 dark:text-white"
                      : "text-slate-700 hover:bg-slate-50 dark:text-zinc-300 dark:hover:bg-zinc-800/60"
                  )}
                >
                  <div className="min-w-0">
                    <div className="truncate font-medium">{opt.label}</div>
                    {opt.sublabel && (
                      <div className="truncate text-[10px] text-slate-500 dark:text-zinc-400">
                        {opt.sublabel}
                      </div>
                    )}
                  </div>
                  {isSelected && <Check className="h-3.5 w-3.5 shrink-0 opacity-80" />}
                </li>
              );
            })}

            {filtered.length === 0 && !quickAdd && (
              <li className="px-3 py-3 text-center text-slate-400 dark:text-zinc-500">
                No matching items
              </li>
            )}

            {quickAdd && trimmed && !exactExists && (
              <li className="border-t border-slate-100 dark:border-zinc-800 mt-1 pt-1 px-1.5">
                <button
                  type="button"
                  disabled={creating}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    void handleQuickAdd();
                  }}
                  className="w-full flex items-center gap-1.5 rounded-lg px-2.5 py-2 text-left text-xs font-semibold text-blue-700 hover:bg-blue-50 dark:text-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
                >
                  {creating ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" />
                  ) : (
                    <Plus className="h-3.5 w-3.5 shrink-0" />
                  )}
                  <span className="truncate">
                    Add &ldquo;{trimmed}&rdquo; to {quickAdd.placeholderLabel ?? "Master Data"}
                  </span>
                </button>
              </li>
            )}
          </ul>
        </div>
      )}
    </div>
  );
}
