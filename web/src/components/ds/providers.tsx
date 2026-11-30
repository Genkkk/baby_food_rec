"use client";

import { IconContext } from "@phosphor-icons/react";
import { MotionConfig } from "motion/react";
import type { ReactNode } from "react";
import { ToastProvider } from "./toast";

/**
 * v5 global providers: one icon style (Phosphor, 20px, regular), Motion that
 * honours the OS reduced-motion setting, and the toast queue.
 */
export function DsProviders({ children }: { children: ReactNode }) {
  return (
    <MotionConfig reducedMotion="user" transition={{ type: "spring", stiffness: 520, damping: 40, mass: 0.9 }}>
      <IconContext.Provider value={{ size: 20, weight: "regular", mirrored: false }}>
        <ToastProvider>{children}</ToastProvider>
      </IconContext.Provider>
    </MotionConfig>
  );
}
