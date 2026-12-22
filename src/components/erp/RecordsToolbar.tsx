"use client";

import * as React from "react";
import { ArrowUpDown, Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function RecordsToolbar({
  search,
  onSearchChange,
  searchPlaceholder = "Search records...",
  count,
  countLabel,
  sortDir,
  onToggleSort,
  sortLabel,
  filters,
  className,
}: {
  search: string;
  onSearchChange: (value: string) => void;
  searchPlaceholder?: string;
  count?: number;
  countLabel?: string;
  sortDir?: "asc" | "desc";
  onToggleSort?: () => void;
  sortLabel?: string;
  filters?: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-col sm:flex-row sm:flex-wrap lg:grid lg:grid-cols-[1fr_minmax(0,28rem)_1fr] items-stretch sm:items-center gap-2.5",
        className
      )}
    >
      <div className="flex flex-wrap items-center gap-2 min-w-0 empty:hidden lg:empty:block">
        {filters}
      </div>
      <div className="relative w-full sm:flex-1 sm:max-w-md sm:mx-auto lg:flex-none lg:w-full">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
        <Input
          value={search}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder={searchPlaceholder}
          aria-label={searchPlaceholder}
          className="pl-10 pr-4 h-9 rounded-full"
        />
      </div>
      <div className="flex items-center justify-end gap-2 shrink-0">
        {onToggleSort && (
          <Button
            variant="outline"
            size="sm"
            onClick={onToggleSort}
            title="Toggle sort order"
          >
            <ArrowUpDown data-icon="inline-start" />
            {sortLabel ?? (sortDir === "asc" ? "Oldest first" : "Newest first")}
          </Button>
        )}
        {typeof count === "number" && (
          <span className="text-xs text-muted-foreground tabular-nums whitespace-nowrap">
            {count} {countLabel ?? (count === 1 ? "record" : "records")}
          </span>
        )}
      </div>
    </div>
  );
}
