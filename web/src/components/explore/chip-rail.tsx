import type { ReactNode } from "react";
import { cn } from "@/components/ds";

/**
 * ChipRail: a row of chips that scrolls sideways on phones and wraps on md+.
 * On phones a visible fade sits over the trailing edge and the row ends with
 * breathing room, so a chip cut at the screen edge reads as "more this way"
 * rather than a clipped word. `on` names the surface behind the rail so the
 * fade blends into it.
 */
export function ChipRail({
  label,
  children,
  on = "canvas",
  className,
  wrapOnDesktop = true,
}: {
  label: string;
  children: ReactNode;
  on?: "canvas" | "surface";
  className?: string;
  /** false keeps it scrolling at every width (narrow desktop columns). */
  wrapOnDesktop?: boolean;
}) {
  const fade = on === "surface" ? "from-surface" : "from-canvas";
  return (
    <div className={cn("relative", className)}>
      <div
        role="group"
        aria-label={label}
        data-scroll-x
        className={cn(
          "-mx-4 flex gap-2 overflow-x-auto px-4 py-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden",
          // On the page canvas the rail bleeds to the screen edge; inside a panel, to the panel edge.
          on === "canvas" && "sm:-mx-6 sm:px-6",
          // Trailing room so the last chip can scroll fully clear of the fade.
          "after:block after:w-8 after:shrink-0 after:content-['']",
          wrapOnDesktop && "md:mx-0 md:flex-wrap md:overflow-visible md:px-0 md:after:hidden",
          !wrapOnDesktop && "md:mx-0 md:px-0",
        )}
      >
        {children}
      </div>
      <span
        aria-hidden
        className={cn(
          "pointer-events-none absolute inset-y-0 -right-4 w-12 bg-linear-to-l to-transparent",
          on === "canvas" && "sm:-right-6",
          fade,
          wrapOnDesktop && "md:hidden",
          !wrapOnDesktop && "md:right-0",
        )}
      />
    </div>
  );
}
