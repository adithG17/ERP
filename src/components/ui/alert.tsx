import * as React from "react";
import { cn } from "@/lib/utils";

type AlertVariant = "default" | "info" | "warning" | "destructive" | "success";

const ALERT_VARIANTS: Record<AlertVariant, string> = {
  default: "border-border bg-card text-foreground",
  info: "border-info-border bg-info-subtle text-info-subtle-foreground",
  warning: "border-warning-border bg-warning-subtle text-warning-subtle-foreground",
  destructive:
    "border-destructive-border bg-destructive-subtle text-destructive-subtle-foreground",
  success: "border-success-border bg-success-subtle text-success-subtle-foreground",
};

export function Alert({
  className,
  variant = "default",
  ...props
}: React.HTMLAttributes<HTMLDivElement> & { variant?: AlertVariant }) {
  return (
    <div
      role={variant === "destructive" ? "alert" : "status"}
      className={cn(
        "flex items-start gap-2.5 rounded-lg border px-3.5 py-2.5 text-sm leading-relaxed [&>svg]:mt-0.5 [&>svg]:size-4 [&>svg]:shrink-0",
        ALERT_VARIANTS[variant],
        className
      )}
      {...props}
    />
  );
}

export function AlertTitle({
  className,
  ...props
}: React.HTMLAttributes<HTMLHeadingElement>) {
  return <h5 className={cn("text-xs font-semibold", className)} {...props} />;
}

export function AlertDescription({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("text-xs opacity-90", className)} {...props} />;
}
