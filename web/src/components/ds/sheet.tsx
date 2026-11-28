"use client";

import { XIcon } from "@phosphor-icons/react";
import { AnimatePresence, motion, useDragControls, useReducedMotion, type PanInfo } from "motion/react";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { cn } from "./cn";

export interface SheetProps {
  open: boolean;
  onClose: () => void;
  /** Visible title; also the dialog's accessible name. */
  title: ReactNode;
  /** One short line under the title. */
  description?: ReactNode;
  children: ReactNode;
  /** Sticky action area (one primary + max one secondary). */
  footer?: ReactNode;
  /** Accessible name when the title is not plain text. */
  ariaLabel?: string;
  /** "auto" hugs content; "tall" opens near full height (lists, chat). */
  size?: "auto" | "tall";
  className?: string;
}

const FOCUSABLE = 'a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';

function useIsDesktop(): boolean {
  const [desktop, setDesktop] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(min-width: 768px)");
    const sync = () => setDesktop(mq.matches);
    sync();
    mq.addEventListener?.("change", sync);
    return () => mq.removeEventListener?.("change", sync);
  }, []);
  return desktop;
}

/**
 * v5 Sheet. A bottom sheet on phones (drag the grabber or swipe down to
 * dismiss), a centred dialog on md+. Escape closes, focus moves in on open,
 * is trapped while open, and returns to the trigger on close.
 */
export function Sheet({ open, onClose, title, description, children, footer, ariaLabel, size = "auto", className }: SheetProps) {
  const [mounted, setMounted] = useState(false);
  const titleId = useId();
  const descId = useId();
  const panelRef = useRef<HTMLDivElement>(null);
  const restoreRef = useRef<HTMLElement | null>(null);
  const drag = useDragControls();
  const desktop = useIsDesktop();
  const reduce = useReducedMotion();
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => setMounted(true), []);

  useEffect(() => {
    if (!open) return;
    restoreRef.current = document.activeElement as HTMLElement | null;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const raf = requestAnimationFrame(() => {
      const panel = panelRef.current;
      if (!panel) return;
      const first = panel.querySelector<HTMLElement>("[data-autofocus]") ?? panel;
      first.focus({ preventScroll: true });
    });
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        closeRef.current();
        return;
      }
      if (e.key !== "Tab" || !panelRef.current) return;
      const nodes = Array.from(panelRef.current.querySelectorAll<HTMLElement>(FOCUSABLE)).filter((n) => n.offsetParent !== null || n === document.activeElement);
      if (nodes.length === 0) return;
      const first = nodes[0];
      const last = nodes[nodes.length - 1];
      if (e.shiftKey && (document.activeElement === first || document.activeElement === panelRef.current)) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      cancelAnimationFrame(raf);
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prevOverflow;
      restoreRef.current?.focus?.({ preventScroll: true });
    };
  }, [open]);

  const onDragEnd = (_: unknown, info: PanInfo) => {
    if (info.offset.y > 120 || info.velocity.y > 600) onClose();
  };

  if (!mounted) return null;

  const mobileMotion = reduce
    ? { initial: { opacity: 0 }, animate: { opacity: 1 }, exit: { opacity: 0 } }
    : { initial: { y: "100%" }, animate: { y: 0 }, exit: { y: "100%" } };
  const desktopMotion = reduce
    ? { initial: { opacity: 0 }, animate: { opacity: 1 }, exit: { opacity: 0 } }
    : { initial: { opacity: 0, scale: 0.96, y: 8 }, animate: { opacity: 1, scale: 1, y: 0 }, exit: { opacity: 0, scale: 0.98, y: 4 } };

  return createPortal(
    <AnimatePresence>
      {open ? (
        <div className="fixed inset-0 z-[60] flex items-end justify-center md:items-center md:p-6" role="presentation">
          <motion.div
            aria-hidden
            className="absolute inset-0 bg-overlay backdrop-blur-[2px]"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2, ease: [0.23, 1, 0.32, 1] }}
            onClick={onClose}
          />
          <motion.div
            ref={panelRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby={ariaLabel ? undefined : titleId}
            aria-label={ariaLabel}
            aria-describedby={description ? descId : undefined}
            tabIndex={-1}
            {...(desktop ? desktopMotion : mobileMotion)}
            transition={desktop ? { type: "spring", stiffness: 520, damping: 38 } : { type: "spring", stiffness: 420, damping: 40, mass: 0.9 }}
            drag={desktop || reduce ? false : "y"}
            dragListener={false}
            dragControls={drag}
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0, bottom: 0.6 }}
            onDragEnd={onDragEnd}
            className={cn(
              "relative flex w-full flex-col bg-surface shadow-modal outline-none",
              "rounded-t-modal md:max-w-lg md:rounded-modal md:shadow-floating",
              size === "tall" ? "h-[92dvh] md:h-[min(760px,88dvh)]" : "max-h-[92dvh] md:max-h-[88dvh]",
              className,
            )}
          >
            {/* Grabber: the drag handle (also a big touch target) */}
            <div
              aria-hidden
              onPointerDown={(e) => drag.start(e)}
              className="flex h-6 shrink-0 cursor-grab touch-none items-center justify-center md:hidden"
            >
              <span className="h-[5px] w-9 rounded-full bg-fg/15" />
            </div>
            <div
              onPointerDown={(e) => {
                if ((e.target as HTMLElement).closest("button")) return;
                drag.start(e);
              }}
              className="flex shrink-0 touch-none items-start justify-between gap-3 px-5 pb-2 pt-1 md:touch-auto md:px-6 md:pt-5"
            >
              <div className="min-w-0 pt-1.5">
                <h2 id={titleId} className="t-headline text-fg">
                  {title}
                </h2>
                {description ? (
                  <p id={descId} className="t-footnote mt-1 text-fg-subtle">
                    {description}
                  </p>
                ) : null}
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close"
                className="-mr-1.5 flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-fg-muted transition-colors hover:bg-fg/[0.06] hover:text-fg"
              >
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-sunken">
                  <XIcon size={16} weight="bold" aria-hidden />
                </span>
              </button>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-5 pt-2 md:px-6">{children}</div>
            {footer ? (
              <div className="shrink-0 border-t border-hairline bg-surface px-5 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] md:rounded-b-modal md:px-6 md:pb-4">
                {footer}
              </div>
            ) : (
              <div aria-hidden className="h-[env(safe-area-inset-bottom)] shrink-0" />
            )}
          </motion.div>
        </div>
      ) : null}
    </AnimatePresence>,
    document.body,
  );
}
