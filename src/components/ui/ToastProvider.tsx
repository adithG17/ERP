"use client";

import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { CheckCircle2, AlertCircle, Info, X } from "lucide-react";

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
        className="no-print fixed bottom-4 right-4 z-[120] flex flex-col gap-2 max-w-sm w-[calc(100vw-2rem)] sm:w-96 pointer-events-none"
      >
        {toasts.map((t) => (
          <div
            key={t.id}
            role="status"
            className={`pointer-events-auto flex items-start gap-2.5 rounded-xl border px-3.5 py-2.5 shadow-lg text-sm transition-all ${
              t.kind === "success"
                ? "bg-emerald-50 border-emerald-200 text-emerald-800 dark:bg-zinc-900 dark:border-emerald-700/60 dark:text-emerald-300"
                : t.kind === "error"
                  ? "bg-red-50 border-red-200 text-red-800 dark:bg-zinc-900 dark:border-red-700/60 dark:text-red-300"
                  : "bg-white border-slate-200 text-slate-800 dark:bg-zinc-900 dark:border-zinc-700 dark:text-zinc-100"
            }`}
          >
            {t.kind === "success" ? (
              <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5 text-emerald-600 dark:text-emerald-400" />
            ) : t.kind === "error" ? (
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-red-600 dark:text-red-400" />
            ) : (
              <Info className="h-4 w-4 shrink-0 mt-0.5 text-slate-600 dark:text-zinc-400" />
            )}
            <span className="flex-1 text-xs font-medium leading-relaxed">{t.message}</span>
            <button
              type="button"
              onClick={() => setToasts((prev) => prev.filter((x) => x.id !== t.id))}
              aria-label="Dismiss notification"
              className="opacity-60 hover:opacity-100 cursor-pointer shrink-0"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}
