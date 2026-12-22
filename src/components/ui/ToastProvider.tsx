"use client";

import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { CheckCircle2, AlertCircle, Info, X } from "lucide-react";
import { cn } from "@/lib/utils";

type ToastKind = "success" | "error" | "info";

interface ToastItem {
  id: number;
  kind: ToastKind;
  message: string;
}

interface ToastContextValue {
  success: (message: string) => void;
  error: (message: string) => void;
  info: (message: string) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

let globalEmit: ((kind: ToastKind, message: string) => void) | null = null;

export const appToast = {
  success(message: string) {
    globalEmit?.("success", message);
  },
  error(message: string) {
    globalEmit?.("error", message);
  },
  info(message: string) {
    globalEmit?.("info", message);
  },
};

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  return ctx ?? appToast;
}

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const pushToast = useCallback((kind: ToastKind, message: string) => {
    const id = Date.now() + Math.floor(Math.random() * 10000);
    setToasts((prev) => [...prev.slice(-4), { id, kind, message }]);
    const ttl = kind === "error" ? 6000 : 4000;
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, ttl);
  }, []);

  useEffect(() => {
    globalEmit = pushToast;
    return () => {
      if (globalEmit === pushToast) globalEmit = null;
    };
  }, [pushToast]);

  const value: ToastContextValue = {
    success: (m) => pushToast("success", m),
    error: (m) => pushToast("error", m),
    info: (m) => pushToast("info", m),
  };

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div
        aria-live="polite"
        className="no-print fixed bottom-20 lg:bottom-4 right-4 z-[120] flex flex-col gap-2 max-w-sm w-[calc(100vw-2rem)] sm:w-96 pointer-events-none"
      >
        {toasts.map((t) => (
          <div
            key={t.id}
            role={t.kind === "error" ? "alert" : "status"}
            className={cn(
              "animate-toast-in pointer-events-auto flex items-start gap-2.5 rounded-lg border px-3.5 py-2.5 shadow-lg text-sm",
              t.kind === "success" &&
                "bg-popover border-success-border text-foreground",
              t.kind === "error" &&
                "bg-popover border-destructive-border text-foreground",
              t.kind === "info" && "bg-popover border-border text-popover-foreground"
            )}
          >
            {t.kind === "success" ? (
              <CheckCircle2 className="size-4 shrink-0 mt-0.5 text-success" />
            ) : t.kind === "error" ? (
              <AlertCircle className="size-4 shrink-0 mt-0.5 text-destructive" />
            ) : (
              <Info className="size-4 shrink-0 mt-0.5 text-info" />
            )}
            <span className="flex-1 text-xs font-medium leading-relaxed">{t.message}</span>
            <button
              type="button"
              onClick={() => setToasts((prev) => prev.filter((x) => x.id !== t.id))}
              aria-label="Dismiss notification"
              className="rounded p-0.5 text-muted-foreground hover:text-foreground hover:bg-accent cursor-pointer shrink-0 transition-colors"
            >
              <X className="size-3.5" />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}
