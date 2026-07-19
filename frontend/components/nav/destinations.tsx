import { Baby, Crown, Search, Soup, type LucideIcon } from "lucide-react";

/**
 * Single source of truth for the app's navigation tabs.
 *
 * Consumed by BOTH navigation variants — the mobile `BottomNav` (fixed at the
 * foot of the screen, `<md`) and the desktop `TopHeader` (sticky at the top,
 * `md+`). Keeping the list in one place means the two stay in sync as tabs are
 * added/enabled in P5b/P5c.
 *
 * P5a shipped only "今日推荐" (the others as disabled placeholders). P5c
 * enables 宝宝档案 (/profile) + 按食材 (/by-ingredients). `enabled` is the
 * contract the nav components use: false → disabled "即将推出" affordance;
 * true → a real link.
 *
 * Icons lean into the brand: `Soup` for meals (warmer than a generic "home"),
 * `Baby` for the baby profile (literally on-theme), `Search` for "by-ingredient"
 * (matches the brief).
 */
export interface NavDestination {
  /** Route the tab resolves to once enabled. */
  href: string;
  /** Chinese label shown under/beside the icon. */
  label: string;
  /** Two-character glyph hint for tight mobile slots. */
  shortLabel: string;
  /** Lucide icon component. */
  icon: LucideIcon;
  /** When false, the tab is rendered disabled with a "即将推出" badge. */
  enabled: boolean;
}

export const NAV_DESTINATIONS: readonly NavDestination[] = [
  {
    href: "/",
    label: "今日推荐",
    shortLabel: "推荐",
    icon: Soup,
    enabled: true,
  },
  {
    href: "/profile",
    label: "宝宝档案",
    shortLabel: "档案",
    icon: Baby,
    enabled: true,
  },
  {
    href: "/by-ingredients",
    label: "按食材",
    shortLabel: "食材",
    icon: Search,
    enabled: true,
  },
  {
    href: "/membership",
    label: "会员",
    shortLabel: "会员",
    icon: Crown,
    enabled: true,
  },
] as const;

/**
 * A tab is "active" when its href matches the current pathname exactly (the
 * three destinations are all top-level; no nested route hierarchy to consider).
 * Exposed so both nav variants apply the same active rule.
 */
export function isDestinationActive(
  href: string,
  pathname: string | null,
): boolean {
  if (!pathname) return false;
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}
