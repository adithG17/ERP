import * as React from "react";
import { cn, formatErpLabel } from "@/lib/utils";

export type BadgeVariant =
  | "default"
  | "secondary"
  | "outline"
  | "success"
  | "warning"
  | "info"
  | "destructive";

const VARIANTS: Record<BadgeVariant, string> = {
  default: "bg-primary text-primary-foreground border-transparent",
  secondary: "bg-secondary text-secondary-foreground border-transparent",
  outline: "bg-transparent text-foreground border-border",
  success: "bg-success-subtle text-success-subtle-foreground border-success-border",
  warning: "bg-warning-subtle text-warning-subtle-foreground border-warning-border",
  info: "bg-info-subtle text-info-subtle-foreground border-info-border",
  destructive:
    "bg-destructive-subtle text-destructive-subtle-foreground border-destructive-border",
};

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant;
}

export function Badge({
  className,
  variant = "secondary",
  ...props
}: BadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 whitespace-nowrap rounded-md border px-2 py-0.5 text-[11px] font-medium leading-tight",
        VARIANTS[variant],
        className
      )}
      {...props}
    />
  );
}

const STATUS_VARIANT_MAP: Record<string, BadgeVariant> = {
  APPROVED: "success",
  ACTIVE: "success",
  COMPLETED: "success",
  POSTED: "success",
  PASSED: "success",
  PAID: "success",
  CONFIRMED: "info",
  OPEN: "info",
  IN_PROGRESS: "info",
  IN_PRODUCTION: "warning",
  DISPATCHED: "info",
  SUBMITTED: "warning",
  PENDING: "warning",
  PARTIAL: "warning",
  DELAYED: "warning",
  ON_HOLD: "warning",
  DRAFT: "secondary",
  CLOSED: "success",
  INACTIVE: "secondary",
  ARCHIVED: "outline",
  CANCELLED: "destructive",
  REJECTED: "destructive",
  DISABLED: "destructive",
  LOCKED: "destructive",
  FAILED: "destructive",
  OVERDUE: "destructive",
};

export function statusToBadgeVariant(status: string | null | undefined): BadgeVariant {
  if (!status) return "secondary";
  return STATUS_VARIANT_MAP[status.toUpperCase()] ?? "secondary";
}

export function StatusBadge({
  status,
  label,
  dot = true,
  className,
}: {
  status: string | null | undefined;
  label?: string;
  dot?: boolean;
  className?: string;
}) {
  const normalized = status?.toUpperCase();
  const isArchived = normalized === "ARCHIVED";
  return (
    <Badge
      variant={statusToBadgeVariant(status)}
      className={cn(
        isArchived && "border-dashed text-muted-foreground",
        className
      )}
    >
      {dot && (
        <span
          className={cn(
            "size-1.5 rounded-full shrink-0",
            isArchived ? "bg-muted-foreground/70" : "bg-current"
          )}
          aria-hidden="true"
        />
      )}
      {label ?? formatErpLabel(status)}
    </Badge>
  );
}
