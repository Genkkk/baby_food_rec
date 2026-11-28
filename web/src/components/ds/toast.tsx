"use client";

import { CheckCircleIcon } from "@phosphor-icons/react";
import { AnimatePresence, motion } from "motion/react";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";

/**
 * Transient confirmation with an optional single action (usually Undo).
 * One toast at a time, bottom-centred above the tab bar, 5s, polite live region.
 *
 *   const toast = useToast();
 *   toast.show({ message: "Lunch logged", action: { label: "Undo", onClick: undo } });
 */
export interface ToastInput {
  message: ReactNode;
  action?: { label: string; onClick: () => void };
  /** ms; default 5000 */
  duration?: number;
  icon?: ReactNode;
}

interface ToastApi {
  show: (t: ToastInput) => void;
  dismiss: () => void;
}

const Ctx = createContext<ToastApi | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<(ToastInput & { id: number }) | null>(null);
  const timer = useRef<number | null>(null);
  const seq = useRef(0);

  const dismiss = useCallback(() => {
    if (timer.current) window.clearTimeout(timer.current);
    setToast(null);
  }, []);

  const show = useCallback((t: ToastInput) => {
    if (timer.current) window.clearTimeout(timer.current);
    seq.current += 1;
    setToast({ ...t, id: seq.current });
    timer.current = window.setTimeout(() => setToast(null), t.duration ?? 5000);
  }, []);

  useEffect(() => () => {
    if (timer.current) window.clearTimeout(timer.current);
  }, []);

  const api = useMemo(() => ({ show, dismiss }), [show, dismiss]);

  return (
    <Ctx.Provider value={api}>
      {children}
      <div
        aria-live="polite"
        className="pointer-events-none fixed inset-x-0 bottom-[calc(env(safe-area-inset-bottom)+5.75rem)] z-[70] flex justify-center px-4 md:bottom-8"
      >
        <AnimatePresence>
          {toast ? (
            <motion.div
              key={toast.id}
              role="status"
              initial={{ opacity: 0, y: 16, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.98, transition: { duration: 0.15 } }}
              className="pointer-events-auto flex min-h-12 max-w-md items-center gap-3 rounded-full bg-[#1b211e] py-1.5 pl-4 pr-1.5 text-[15px] font-medium text-white shadow-floating"
            >
              <span className="shrink-0 text-[#8fd3b0]">{toast.icon ?? <CheckCircleIcon size={20} weight="fill" aria-hidden />}</span>
              <span className="min-w-0 flex-1 py-1.5">{toast.message}</span>
              {toast.action ? (
                <button
                  type="button"
                  onClick={() => {
                    toast.action?.onClick();
                    dismiss();
                  }}
                  className="h-10 shrink-0 rounded-full px-4 font-semibold text-[#8fd3b0] transition-colors hover:bg-white/10"
                >
                  {toast.action.label}
                </button>
              ) : (
                <span className="w-2.5" />
              )}
            </motion.div>
          ) : null}
        </AnimatePresence>
      </div>
    </Ctx.Provider>
  );
}

/** Safe outside the provider (tests): falls back to a no-op. */
export function useToast(): ToastApi {
  return useContext(Ctx) ?? { show: () => {}, dismiss: () => {} };
}
