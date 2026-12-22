"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowLeft, ExternalLink, RotateCcw } from "lucide-react";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";

/**
 * Focused, flat workspace shell for dedicated data-entry routes.
 * Avoids wrapping the entire form in a card so sections breathe directly
 * on the page canvas separated by headings and subtle horizontal rules.
 */
export function EntryPageShell({
  title,
  description,
  recordsHref,
  recordsLabel = "Records",
  isDirty = false,
  onDiscardDraft,
  headerExtra,
  maxWidth = "max-w-5xl",
  children,
}: {
  title: React.ReactNode;
  description?: React.ReactNode;
  recordsHref: string;
  recordsLabel?: string;
  isDirty?: boolean;
  onDiscardDraft?: () => void;
  headerExtra?: React.ReactNode;
  maxWidth?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={cn("flex flex-col gap-6 w-full", maxWidth)}>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between border-b border-border pb-4">
        <div className="flex items-start gap-3 min-w-0">
          <Link
            href={recordsHref}
            aria-label={`Back to ${recordsLabel}`}
            title={`Back to ${recordsLabel} (unsaved draft is preserved)`}
            className={cn(buttonVariants({ variant: "outline", size: "icon-sm" }), "mt-0.5 shrink-0")}
          >
            <ArrowLeft />
          </Link>
          <div className="flex flex-col gap-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-lg font-semibold tracking-tight text-foreground">
                {title}
              </h1>
              {isDirty && (
                <Badge variant="warning" className="font-normal">
                  Unsaved draft saved
                </Badge>
              )}
            </div>
            {description && (
              <p className="text-xs text-muted-foreground leading-relaxed">
                {description}
              </p>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {headerExtra}
          {isDirty && onDiscardDraft && (
            <Button variant="ghost" size="sm" onClick={onDiscardDraft}>
              <RotateCcw data-icon="inline-start" /> Discard Draft
            </Button>
          )}
          <a
            href={recordsHref}
            target="_blank"
            rel="noopener noreferrer"
            className={buttonVariants({ variant: "outline", size: "sm" })}
            title={`Open ${recordsLabel} in a new tab without leaving this form`}
          >
            <ExternalLink data-icon="inline-start" />
            View {recordsLabel}
          </a>
        </div>
      </div>

      {children}
    </div>
  );
}

/**
 * Flat form section organized by a clear heading, optional description,
 * and subtle top separator rather than nested card containers.
 */
export function FormSection({
  title,
  description,
  action,
  first = false,
  className,
  children,
}: {
  title: string;
  description?: string;
  action?: React.ReactNode;
  first?: boolean;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <section
      className={cn(
        "flex flex-col gap-4",
        !first && "pt-6 border-t border-border",
        className
      )}
    >
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div className="flex flex-col gap-0.5">
          <h2 className="text-sm font-semibold text-foreground">{title}</h2>
          {description && (
            <p className="text-xs text-muted-foreground">{description}</p>
          )}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

/**
 * Flat, single-axis bordered container for editable line-item grids inside forms.
 */
export function LineItemsTableWrapper({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "w-full overflow-x-auto border-y border-border bg-card/40",
        className
      )}
    >
      {children}
    </div>
  );
}

/**
 * Visually distinct elevated section for repeatable particulars / line items.
 * Main header fields sit directly on the open page canvas (`FormSection`), while
 * line items sit in this single flat surface with a shaded toolbar, row index,
 * single-header table, and optional live totals footer.
 */
export function LineItemsSection({
  title,
  count,
  countLabel,
  meta,
  action,
  footer,
  className,
  children,
}: {
  title: string;
  count?: number;
  countLabel?: string;
  meta?: React.ReactNode;
  action?: React.ReactNode;
  footer?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
}) {
  const unit = countLabel ?? (count === 1 ? "line" : "lines");
  return (
    <section
      className={cn(
        "mt-1 flex flex-col rounded-lg border border-border bg-card shadow-xs overflow-hidden",
        className
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-muted/50 px-4 py-2.5">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <h2 className="text-sm font-semibold text-foreground">{title}</h2>
          {typeof count === "number" && (
            <Badge variant="secondary" className="tabular-nums font-medium">
              {count} {unit}
            </Badge>
          )}
          {meta && (
            <span className="text-xs text-muted-foreground tabular-nums">{meta}</span>
          )}
        </div>
        {action && <div className="flex items-center gap-2 shrink-0">{action}</div>}
      </div>
      <div className="w-full overflow-x-auto">{children}</div>
      {footer && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border bg-muted/25 px-4 py-2 text-xs text-muted-foreground tabular-nums">
          {footer}
        </div>
      )}
    </section>
  );
}

/**
 * Consistent bottom action bar for dedicated data-entry forms.
 * Keeps Cancel / Back to Records and primary Save / Submit actions aligned across all modules.
 */
export function FormActionBar({
  cancelHref,
  cancelLabel = "Back to Records",
  onReset,
  summary,
  children,
}: {
  cancelHref?: string;
  cancelLabel?: string;
  onReset?: () => void;
  summary?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="sticky bottom-14 lg:bottom-0 z-10 -mx-4 sm:-mx-6 px-4 sm:px-6 py-2.5 sm:py-3 mt-2 border-t border-border bg-background/95 backdrop-blur-sm flex flex-wrap items-center justify-between gap-2">
      <div className="flex flex-wrap items-center gap-2">
        {cancelHref && (
          <Link
            href={cancelHref}
            className={buttonVariants({ variant: "outline", size: "sm" })}
          >
            {cancelLabel}
          </Link>
        )}
        {onReset && (
          <Button variant="ghost" size="sm" onClick={onReset}>
            Clear Form
          </Button>
        )}
        {summary && (
          <div className="hidden sm:block text-xs text-muted-foreground tabular-nums">{summary}</div>
        )}
      </div>
      <div className="flex flex-wrap items-center justify-end gap-2 ml-auto">{children}</div>
    </div>
  );
}
