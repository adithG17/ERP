"use client";

import { useCallback, useEffect, useRef, useSyncExternalStore } from "react";

const DRAFT_PREFIX = "erp_draft:";
const DRAFT_EVENT = "erp-draft-change";

function emitDraftChange() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(DRAFT_EVENT));
  }
}

function subscribeDraft(callback: () => void) {
  window.addEventListener(DRAFT_EVENT, callback);
  window.addEventListener("storage", callback);
  return () => {
    window.removeEventListener(DRAFT_EVENT, callback);
    window.removeEventListener("storage", callback);
  };
}

function readRawDraft(storageKey: string): string | null {
  try {
    return window.sessionStorage.getItem(storageKey);
  } catch {
    return null;
  }
}

function parseDraft<T>(raw: string | null, fallback: T): T {
  if (raw === null) return fallback;
  try {
    const parsed = JSON.parse(raw) as T;
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      return { ...fallback, ...parsed };
    }
    return parsed;
  } catch {
    return fallback;
  }
}

export function useHasDraft(draftKey: string | string[]): boolean {
  const keys = Array.isArray(draftKey) ? draftKey : [draftKey];
  const joined = keys.join("\0");
  return useSyncExternalStore(
    subscribeDraft,
    () => joined.split("\0").some((k) => readRawDraft(`${DRAFT_PREFIX}${k}`) !== null),
    () => false
  );
}

/**
 * React 19 sessionStorage-backed draft hook.
 * Users can navigate freely to historical records (or refresh) and return
 * without losing unsaved form data.
 */
export function useFormDraft<T>(draftKey: string, initialValue: T) {
  const storageKey = `${DRAFT_PREFIX}${draftKey}`;
  const initialRef = useRef<T>(initialValue);
  const initialJsonRef = useRef<string>(JSON.stringify(initialValue));

  useEffect(() => {
    initialRef.current = initialValue;
    initialJsonRef.current = JSON.stringify(initialValue);
  });

  const raw = useSyncExternalStore(
    subscribeDraft,
    () => readRawDraft(storageKey),
    () => null
  );

  const isDirty = raw !== null;
  const value = parseDraft<T>(raw, initialValue);

  const setValue = useCallback(
    (updater: T | ((prev: T) => T)) => {
      const currentVal = parseDraft<T>(readRawDraft(storageKey), initialRef.current);
      const next =
        typeof updater === "function"
          ? (updater as (p: T) => T)(currentVal)
          : updater;
      try {
        const nextJson = JSON.stringify(next);
        if (nextJson === initialJsonRef.current) {
          window.sessionStorage.removeItem(storageKey);
        } else {
          window.sessionStorage.setItem(storageKey, nextJson);
        }
        emitDraftChange();
      } catch {
        // ignore storage quota errors
      }
    },
    [storageKey]
  );

  const clearDraft = useCallback(() => {
    try {
      window.sessionStorage.removeItem(storageKey);
      emitDraftChange();
    } catch {
      // ignore storage errors
    }
  }, [storageKey]);

  return {
    value,
    setValue,
    clearDraft,
    isDirty,
  };
}
