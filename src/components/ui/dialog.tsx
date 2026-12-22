"use client";

import * as React from "react";
import { AlertTriangle, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "./button";

interface DialogProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: React.ReactNode;
  className?: string;
}

export function Dialog({
  open,
  onClose,
  title,
  description,
  children,
  className,
}: DialogProps) {
  const ref = React.useRef<HTMLDialogElement>(null);

  React.useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (open && !el.open) {
      el.showModal();
    } else if (!open && el.open) {
      el.close();
    }
  }, [open]);

  if (!open) return null;

  return (
    <dialog
      ref={ref}
      aria-labelledby="erp-dialog-title"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === ref.current) onClose();
      }}
      className={cn(
        "m-auto w-[calc(100vw-2rem)] max-w-lg rounded-xl border border-border bg-popover p-0 text-popover-foreground shadow-xl",
        className
      )}
    >
      <div className="flex items-start justify-between gap-4 border-b border-border px-5 py-4">
        <div className="flex flex-col gap-1 min-w-0">
          <h2 id="erp-dialog-title" className="text-sm font-semibold text-foreground">
            {title}
          </h2>
          {description && (
            <p className="text-xs text-muted-foreground leading-relaxed">{description}</p>
          )}
        </div>
        <Button
          variant="ghost"
          size="icon-xs"
          onClick={onClose}
          aria-label="Close dialog"
          className="shrink-0 text-muted-foreground"
        >
          <X />
        </Button>
      </div>
      <div className="px-5 py-4">{children}</div>
    </dialog>
  );
}

interface ConfirmOptions {
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: "default" | "destructive";
}

interface ConfirmContextValue {
  confirm: (options: ConfirmOptions) => Promise<boolean>;
}

const ConfirmContext = React.createContext<ConfirmContextValue | null>(null);

export function useConfirm() {
  const ctx = React.useContext(ConfirmContext);
  if (!ctx) {
    return async (opts: ConfirmOptions) =>
      typeof window !== "undefined" ? window.confirm(`${opts.title}\n\n${opts.description}`) : false;
  }
  return ctx.confirm;
}

export function ConfirmProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = React.useState<{
    options: ConfirmOptions;
    resolve: (ok: boolean) => void;
  } | null>(null);

  const confirm = React.useCallback((options: ConfirmOptions) => {
    return new Promise<boolean>((resolve) => {
      setState({ options, resolve });
    });
  }, []);

  function settle(ok: boolean) {
    if (!state) return;
    state.resolve(ok);
    setState(null);
  }

  return (
    <ConfirmContext.Provider value={{ confirm }}>
      {children}
      {state && (
        <Dialog
          open
          onClose={() => settle(false)}
          title={state.options.title}
          className="max-w-md"
        >
          <div className="flex flex-col gap-5">
            <div className="flex items-start gap-3">
              {state.options.variant === "destructive" && (
                <div className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-destructive-border bg-destructive-subtle text-destructive-subtle-foreground">
                  <AlertTriangle className="size-4" />
                </div>
              )}
              <p className="text-sm text-muted-foreground leading-relaxed">
                {state.options.description}
              </p>
            </div>
            <div className="flex items-center justify-end gap-2">
              <Button variant="outline" size="sm" onClick={() => settle(false)}>
                {state.options.cancelLabel ?? "Cancel"}
              </Button>
              <Button
                variant={state.options.variant === "destructive" ? "destructive" : "default"}
                size="sm"
                onClick={() => settle(true)}
                autoFocus
              >
                {state.options.confirmLabel ?? "Confirm"}
              </Button>
            </div>
          </div>
        </Dialog>
      )}
    </ConfirmContext.Provider>
  );
}
