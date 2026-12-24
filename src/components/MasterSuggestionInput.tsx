"use client";

import { useEffect, useId, useRef, useState } from "react";
import { cn } from "@/lib/utils";

export interface SuggestionOption {
  id: number;
  name: string;
  code?: string | null;
}

export function normalizeSuggestionText(value: string): string {
  return value.replace(/\s+/g, "").toLowerCase();
}

interface MasterSuggestionInputProps {
  id?: string;
  value: string;
  options: SuggestionOption[];
  onChange: (nextValue: string, matchedId: number) => void;
  placeholder?: string;
  required?: boolean;
  className?: string;
  inputClassName?: string;
}

export function MasterSuggestionInput({
  id,
  value,
  options,
  onChange,
  placeholder = "Type to search or enter...",
  required = false,
  className = "",
  inputClassName,
}: MasterSuggestionInputProps) {
  const listId = useId();
  const [open, setOpen] = useState(false);
  const [activeIdx, setActiveIdx] = useState(-1);
  const [dropdownRect, setDropdownRect] = useState<{
    top: number;
    left: number;
    width: number;
  } | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);

  const normalizedQuery = normalizeSuggestionText(value);
  const suggestions = options.filter((opt) => {
    if (!normalizedQuery) return true;
    return (
      normalizeSuggestionText(opt.name).includes(normalizedQuery) ||
      (opt.code ? normalizeSuggestionText(opt.code).includes(normalizedQuery) : false)
    );
  });

  function updateRect() {
    const el = inputRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const width = Math.max(rect.width, 180);
    setDropdownRect({
      top: rect.bottom + 4,
      left: Math.min(rect.left, Math.max(8, window.innerWidth - width - 8)),
      width: Math.min(width, window.innerWidth - 16),
    });
  }

  useEffect(() => {
    if (!open || activeIdx < 0 || !listRef.current) return;
    const el = listRef.current.querySelector<HTMLElement>(`[data-idx="${activeIdx}"]`);
    el?.scrollIntoView({ block: "nearest" });
  }, [activeIdx, open]);

  function pickOption(opt: SuggestionOption) {
    onChange(opt.name, opt.id);
    setOpen(false);
    setActiveIdx(-1);
  }

  return (
    <div className={cn("relative", className)}>
      <input
        id={id}
        ref={inputRef}
        required={required}
        value={value}
        autoComplete="off"
        role="combobox"
        aria-expanded={open && suggestions.length > 0}
        aria-controls={open && suggestions.length > 0 ? listId : undefined}
        aria-autocomplete="list"
        placeholder={placeholder}
        title={value || undefined}
        onFocus={() => {
          updateRect();
          setOpen(true);
        }}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        onChange={(e) => {
          const val = e.target.value;
          const norm = normalizeSuggestionText(val);
          const exact = options.find((opt) => normalizeSuggestionText(opt.name) === norm);
          onChange(val, exact ? exact.id : 0);
          updateRect();
          setOpen(true);
          setActiveIdx(-1);
        }}
        onKeyDown={(e) => {
          if (!open || suggestions.length === 0) return;
          if (e.key === "ArrowDown") {
            e.preventDefault();
            setActiveIdx((prev) => (prev + 1) % suggestions.length);
          } else if (e.key === "ArrowUp") {
            e.preventDefault();
            setActiveIdx((prev) => (prev <= 0 ? suggestions.length - 1 : prev - 1));
          } else if (e.key === "Enter") {
            e.preventDefault();
            pickOption(suggestions[activeIdx >= 0 ? activeIdx : 0]);
          } else if (e.key === "Escape") {
            setOpen(false);
          }
        }}
        className={cn(
          "flex h-9 w-full rounded-md border border-input bg-card px-3 py-1.5 text-sm text-foreground shadow-xs transition-colors placeholder:text-muted-foreground/80 focus-visible:outline-none focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/25",
          inputClassName
        )}
      />
      {open && suggestions.length > 0 && dropdownRect && (
        <ul
          ref={listRef}
          id={listId}
          role="listbox"
          style={{
            position: "fixed",
            top: dropdownRect.top,
            left: dropdownRect.left,
            width: dropdownRect.width,
          }}
          className="z-[110] max-h-48 overflow-auto rounded-lg border border-border bg-popover py-1 text-popover-foreground shadow-xl text-sm"
        >
          {suggestions.map((opt, idx) => {
            const fullText = opt.code ? `${opt.name} (${opt.code})` : opt.name;
            return (
              <li
                key={opt.id}
                data-idx={idx}
                role="option"
                aria-selected={idx === activeIdx}
                title={fullText}
                onMouseDown={(e) => {
                  e.preventDefault();
                  pickOption(opt);
                }}
                onMouseEnter={() => setActiveIdx(idx)}
                className={cn(
                  "cursor-pointer px-3 py-1.5 text-xs transition-colors",
                  idx === activeIdx
                    ? "bg-accent text-accent-foreground font-medium"
                    : "text-popover-foreground hover:bg-accent/60"
                )}
              >
                {opt.name}
                {opt.code ? (
                  <span className="ml-1.5 text-[11px] text-muted-foreground">({opt.code})</span>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
