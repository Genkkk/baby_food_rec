"use client";

import { CheckIcon } from "@phosphor-icons/react";
import { AnimatePresence, motion } from "motion/react";
import type { ReactNode } from "react";
import { cn } from "@/components/ds";

/**
 * One checklist row (shopping list, batch checklist). The whole row is the
 * target; a real checkbox covers the full row for pointer, keyboard and
 * screen readers, the square tick is the visual (sage `ok` fill + check: "done"; the
 * same check language as the rest of the app). Checked rows fade and strike through in place
 * (no reordering under her thumb).
 */
export function CheckRow({
  checked,
  onToggle,
  label,
  leading,
  title,
  subtitle,
  trailing,
}: {
  checked: boolean;
  onToggle: () => void;
  /** Accessible name of the checkbox. */
  label: string;
  leading?: ReactNode;
  title: ReactNode;
  subtitle?: ReactNode;
  trailing?: ReactNode;
}) {
  return (
    <li>
      <label
        className={cn(
          "relative flex min-h-14 cursor-pointer items-center gap-3 px-4 py-2 transition-colors duration-150",
          "hover:bg-fg/[0.03] active:bg-fg/[0.06] has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-inset has-[:focus-visible]:ring-ok",
        )}
      >
        <input
          type="checkbox"
          checked={checked}
          onChange={onToggle}
          aria-label={label}
          className="absolute inset-0 h-full w-full cursor-pointer appearance-none opacity-0"
        />
        <span
          aria-hidden
          className={cn(
            "flex h-[22px] w-[22px] shrink-0 items-center justify-center rounded-[7px] transition-colors duration-150",
            checked ? "bg-ok text-fg-inverse" : "bg-surface ring-[1.5px] ring-inset ring-hairline-strong",
          )}
        >
          <AnimatePresence initial={false}>
            {checked ? (
              <motion.span
                key="tick"
                className="inline-flex"
                initial={{ scale: 0.3, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.3, opacity: 0, transition: { duration: 0.1 } }}
                transition={{ type: "spring", stiffness: 700, damping: 28 }}
              >
                <CheckIcon size={14} weight="bold" />
              </motion.span>
            ) : null}
          </AnimatePresence>
        </span>
        {leading ? <span className={cn("shrink-0 transition-opacity", checked && "opacity-50")}>{leading}</span> : null}
        <span className="min-w-0 flex-1">
          <span className={cn("t-body block transition-colors", checked ? "text-fg-subtle line-through" : "text-fg")}>{title}</span>
          {subtitle ? <span className="t-footnote block truncate text-fg-subtle">{subtitle}</span> : null}
        </span>
        {trailing ? <span className="shrink-0">{trailing}</span> : null}
      </label>
    </li>
  );
}
