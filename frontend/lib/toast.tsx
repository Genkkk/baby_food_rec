"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";

import { cn } from "@/lib/utils";

/**
 * Minimal toast layer for the baby-food-rec app.
 *
 * A purpose-built, dependency-free alternative to pulling in sonner: just
 * enough surface to communicate swap/feedback outcomes ("换一个失败,重试",
 * "🍽 首次尝试: 西兰花"). Toasts auto-dismiss after a short timeout, stack
 * bottom-center on mobile (clearing the fixed bottom nav) and top-center on
 * desktop, and reuse the warm design tokens so they read as part of the brand
 * system rather than a generic overlay.
 *
 * The viewport is `pointer-events-none` (so it never blocks the card grid) and
 * each bubble re-enables pointer events so a tap dismisses early.
 */

type ToastVariant = "default" | "success" | "error";

interface ToastItem {
  id: number;
  message: string;
  variant: ToastVariant;
}

interface ToastContextValue {
  /** Show a toast. Defaults to the warm neutral variant. */
  toast: (message: string, variant?: ToastVariant) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

/** Auto-dismiss delay — long enough to read a short Chinese phrase comfortably. */
const AUTO_DISMISS_MS = 3200;

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  // Monotonic counter — avoids id collisions when two toasts land in the same ms.
  const nextId = useRef(1);
  // Pending auto-dismiss timer handles, tracked so they can be cancelled on
  // unmount. Without this, a `setTimeout` could fire `dismiss` (→ setState)
  // after the provider has unmounted — a no-op warning at best and a
  // post-unmount state update at worst. Stored in a ref (not state) because
  // mutation mustn't trigger re-render; the set is emptied on cleanup.
  const timers = useRef<Set<number>>(new Set());

  const dismiss = useCallback((id: number) => {
    setToasts((cur) => cur.filter((t) => t.id !== id));
  }, []);

  const toast = useCallback(
    (message: string, variant: ToastVariant = "default") => {
      const id = nextId.current++;
      setToasts((cur) => [...cur, { id, message, variant }]);
      // `window` guard keeps this no-op under SSR (and in the rare test that
      // never advances the clock).
      if (typeof window !== "undefined") {
        const handle = window.setTimeout(() => {
          dismiss(id);
          timers.current.delete(handle);
        }, AUTO_DISMISS_MS);
        timers.current.add(handle);
      }
    },
    [dismiss],
  );

  // Cancel any still-pending auto-dismiss timers on unmount so no `dismiss`
  // (→ setState) fires after the provider is gone.
  useEffect(() => {
    const pending = timers.current;
    return () => {
      if (typeof window !== "undefined") {
        for (const h of pending) window.clearTimeout(h);
      }
      pending.clear();
    };
  }, []);

  const value = useMemo(() => ({ toast }), [toast]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <ToastViewport toasts={toasts} onDismiss={dismiss} />
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error("useToast must be used within <ToastProvider>");
  }
  return ctx;
}

/**
 * Fixed toast stack. Hidden entirely when empty (no overlay). `inset-x-0`
 * + bottom on mobile (with padding to clear the bottom nav), top-center on
 * desktop. `aria-live="polite"` so screen readers announce toasts without
 * interrupting.
 */
function ToastViewport({
  toasts,
  onDismiss,
}: {
  toasts: ToastItem[];
  onDismiss: (id: number) => void;
}) {
  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      aria-atomic="false"
      className="pointer-events-none fixed inset-x-0 bottom-0 z-[100] flex flex-col items-center gap-2 px-4 pb-24 md:bottom-auto md:top-6 md:pb-0"
    >
      {toasts.map((t) => (
        <ToastBubble key={t.id} item={t} onDismiss={onDismiss} />
      ))}
    </div>
  );
}

function ToastBubble({
  item,
  onDismiss,
}: {
  item: ToastItem;
  onDismiss: (id: number) => void;
}) {
  return (
    <button
      type="button"
      onClick={() => onDismiss(item.id)}
      className={cn(
        "animate-login-rise pointer-events-auto max-w-sm rounded-2xl px-4 py-3 text-center text-sm font-medium shadow-lg ring-1 backdrop-blur-sm",
        "md:rounded-xl md:px-3.5 md:py-2.5 md:text-left",
        item.variant === "success" &&
          "bg-secondary text-secondary-foreground ring-secondary/30",
        item.variant === "error" &&
          "bg-destructive text-white ring-destructive/30",
        item.variant === "default" &&
          "bg-foreground/92 text-background ring-foreground/20",
      )}
    >
      {item.message}
    </button>
  );
}
