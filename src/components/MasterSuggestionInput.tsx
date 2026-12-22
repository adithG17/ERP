"use client";

import { useRef, useState } from "react";

export interface SuggestionOption {
  id: number;
  name: string;
  code?: string | null;
}

export function normalizeSuggestionText(value: string): string {
  return value.replace(/\s+/g, "").toLowerCase();
}

interface MasterSuggestionInputProps {
  value: string;
  options: SuggestionOption[];
  onChange: (nextValue: string, matchedId: number) => void;
  placeholder?: string;
  required?: boolean;
  className?: string;
  inputClassName?: string;
}

export function MasterSuggestionInput({
  value,
  options,
  onChange,
  placeholder = "Type to search or enter...",
  required = false,
  className = "",
  inputClassName = "w-full rounded-lg border border-slate-300 px-3 py-2 text-sm",
}: MasterSuggestionInputProps) {
  const [open, setOpen] = useState(false);
  const [activeIdx, setActiveIdx] = useState(-1);
  const [dropdownRect, setDropdownRect] = useState<{
    top: number;
    left: number;
    width: number;
  } | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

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
    setDropdownRect({
      top: rect.bottom + 4,
      left: rect.left,
      width: Math.max(rect.width, 180),
    });
  }

  function pickOption(opt: SuggestionOption) {
    onChange(opt.name, opt.id);
    setOpen(false);
    setActiveIdx(-1);
  }

  return (
    <div className={`relative ${className}`}>
      <input
        ref={inputRef}
        required={required}
        value={value}
        autoComplete="off"
        placeholder={placeholder}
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
        className={inputClassName}
      />
      {open && suggestions.length > 0 && dropdownRect && (
        <ul
          style={{
            position: "fixed",
            top: dropdownRect.top,
            left: dropdownRect.left,
            width: dropdownRect.width,
          }}
          className="z-50 max-h-48 overflow-auto rounded-lg border border-slate-200 bg-white py-1 shadow-lg text-sm"
        >
          {suggestions.map((opt, idx) => (
            <li
              key={opt.id}
              onMouseDown={(e) => {
                e.preventDefault();
                pickOption(opt);
              }}
              className={`cursor-pointer px-3 py-1.5 ${
                idx === activeIdx
                  ? "bg-slate-100 text-slate-900 font-medium"
                  : "text-slate-700 hover:bg-slate-50"
              }`}
            >
              {opt.name}
              {opt.code ? (
                <span className="ml-1.5 text-xs text-slate-400">({opt.code})</span>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
