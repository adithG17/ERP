"use client";

import { useEffect, useId, useRef, useState } from "react";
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
  id?: string;
  "aria-label"?: string;
  "aria-invalid"?: boolean;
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
  id,
  "aria-label": ariaLabel,
  "aria-invalid": ariaInvalid,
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
  const listboxId = useId();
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
  const listRef = useRef<HTMLUListElement>(null);

  const selected = options.find(
    (o) =>
      String(o.value) === String(value ?? "") &&
      String(value ?? "") !== "" &&
      String(value ?? "") !== "0"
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
    const width = Math.max(r.width, 220);
    setRect({
      top: openUp ? r.top - 4 : r.bottom + 4,
      left: Math.min(r.left, Math.max(8, window.innerWidth - width - 8)),
      width: Math.min(width, window.innerWidth - 16),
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
    function onWinChange() {
      computePosition();
    }
    document.addEventListener("mousedown", onDocClick);
    window.addEventListener("resize", onWinChange);
    window.addEventListener("scroll", onWinChange, true);
    return () => {
      document.removeEventListener("mousedown", onDocClick);
      window.removeEventListener("resize", onWinChange);
      window.removeEventListener("scroll", onWinChange, true);
    };
  }, [open]);

  useEffect(() => {
    if (!open || !listRef.current) return;
    const el = listRef.current.querySelector<HTMLElement>(`[data-opt-idx="${activeIdx}"]`);
    el?.scrollIntoView({ block: "nearest" });
  }, [activeIdx, open]);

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

  const selectedFullText = selected
    ? selected.sublabel
      ? `${selected.label} • ${selected.sublabel}`
      : selected.label
    : undefined;

  return (
    <div className={cn("relative min-w-0", className)}>
      <button
        id={id}
        ref={triggerRef}
        type="button"
        role="combobox"
        aria-expanded={open}
        aria-controls={open ? listboxId : undefined}
        aria-haspopup="listbox"
        aria-label={ariaLabel}
        aria-invalid={ariaInvalid}
        disabled={disabled}
        title={selectedFullText}
        onClick={() => (open ? setOpen(false) : openMenu())}
        onKeyDown={handleTriggerKeyDown}
        className={cn(
          "flex w-full items-center justify-between gap-2 rounded-md border border-input bg-card text-left text-foreground shadow-xs transition-colors cursor-pointer hover:bg-muted/30 focus-visible:outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/25 disabled:cursor-not-allowed disabled:opacity-50 aria-[invalid=true]:border-destructive",
          compact ? "h-8 px-2 text-xs" : "h-9 px-3 text-sm"
        )}
      >
        <span className="truncate flex-1" title={selectedFullText}>
          {selected ? (
            <span className="font-medium text-foreground">
              {selected.label}
              {selected.sublabel && !compact ? (
                <span className="ml-1.5 text-[11px] font-normal text-muted-foreground">
                  • {selected.sublabel}
                </span>
              ) : null}
            </span>
          ) : (
            <span className="text-muted-foreground">
              {compact && !emptyOptionLabel ? "—" : emptyOptionLabel ?? placeholder}
            </span>
          )}
        </span>
        <ChevronDown
          className={cn(
            "shrink-0 text-muted-foreground transition-transform duration-150",
            compact ? "size-3.5" : "size-4",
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
          className="z-[110] rounded-lg border border-border bg-popover text-popover-foreground shadow-xl overflow-hidden"
        >
          <div className="flex items-center gap-2 border-b border-border px-2.5 py-2">
            <Search className="size-3.5 text-muted-foreground shrink-0" />
            <input
              ref={searchRef}
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setActiveIdx(0);
              }}
              onKeyDown={handleSearchKeyDown}
              placeholder={
                quickAdd ? "Search or type new to add..." : "Search options..."
              }
              className="w-full bg-transparent text-xs text-popover-foreground placeholder:text-muted-foreground focus:outline-none border-0 p-0"
            />
          </div>

          <ul
            ref={listRef}
            id={listboxId}
            role="listbox"
            className="max-h-56 overflow-y-auto py-1 text-xs"
          >
            {allowEmpty && emptyOptionLabel && !normQuery && (
              <li
                role="option"
                aria-selected={!selected}
                title={emptyOptionLabel}
                onMouseDown={(e) => {
                  e.preventDefault();
                  pick(typeof value === "number" ? 0 : "");
                }}
                className="cursor-pointer px-3 py-1.5 text-muted-foreground hover:bg-accent hover:text-accent-foreground"
              >
                {emptyOptionLabel}
              </li>
            )}

            {filtered.map((opt, idx) => {
              const isSelected = String(opt.value) === String(value ?? "");
              const isActive = idx === activeIdx;
              const optFullText = opt.sublabel
                ? `${opt.label} — ${opt.sublabel}`
                : opt.label;
              return (
                <li
                  key={`${opt.value}-${idx}`}
                  data-opt-idx={idx}
                  role="option"
                  aria-selected={isSelected}
                  title={optFullText}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    pick(opt.value);
                  }}
                  onMouseEnter={() => setActiveIdx(idx)}
                  className={cn(
                    "cursor-pointer px-3 py-1.5 flex items-center justify-between gap-2 transition-colors",
                    isActive
                      ? "bg-accent text-accent-foreground"
                      : "text-popover-foreground hover:bg-accent/60"
                  )}
                >
                  <div className="min-w-0">
                    <div className="truncate font-medium">{opt.label}</div>
                    {opt.sublabel && (
                      <div className="truncate text-[10px] text-muted-foreground">
                        {opt.sublabel}
                      </div>
                    )}
                  </div>
                  {isSelected && <Check className="size-3.5 shrink-0 text-primary" />}
                </li>
              );
            })}

            {filtered.length === 0 && !quickAdd && (
              <li className="px-3 py-3 text-center text-muted-foreground">
                No matching items
              </li>
            )}

            {quickAdd && trimmed && !exactExists && (
              <li className="border-t border-border mt-1 pt-1 px-1.5">
                <button
                  type="button"
                  disabled={creating}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    void handleQuickAdd();
                  }}
                  className="w-full flex items-center gap-1.5 rounded-md px-2.5 py-2 text-left text-xs font-semibold text-link hover:bg-accent cursor-pointer"
                >
                  {creating ? (
                    <Loader2 className="size-3.5 animate-spin shrink-0" />
                  ) : (
                    <Plus className="size-3.5 shrink-0" />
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
