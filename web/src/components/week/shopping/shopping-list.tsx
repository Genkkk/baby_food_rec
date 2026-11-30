"use client";

/**
 * The shopping list, reusable (Week + Today's tomorrow card).
 *
 *   import { ShoppingFlow, buildShoppingRows } from "@/components/week/shopping";
 *
 * Short by default (only what to buy, one total per food, aisles collapse,
 * ticked rows drop into "In the cart (N)" at the bottom). Actions never need
 * scrolling: on phones the list opens as its own tall Sheet with a sticky
 * footer; on desktop it is a pinned panel whose actions sit in its header.
 */

import { BasketIcon, CaretDownIcon, CaretRightIcon, CheckCircleIcon, CopyIcon, ExportIcon, PlusIcon } from "@phosphor-icons/react";
import { useEffect, useId, useState, type ReactNode } from "react";
import { Badge, Button, Dish, IconButton, Sheet, TextArea, cn, useToast } from "@/components/ds";
import { useApp } from "@/lib/app-state";
import { track } from "@/lib/track";
import { CheckRow } from "../check-row";
import { groupRows, shoppingListText, type ShopRow } from "./model";

/* ------------------------------------------------------------------ *
 * Actions (copy / share / add bought items to pantry, with Undo)
 * ------------------------------------------------------------------ */

export interface ShoppingActionsInput {
  rows: ShopRow[];
  checked: string[];
  /** First line of the copied text, e.g. "Mia's shopping for the week of Mon, Nov 30". */
  heading: string;
  /** Analytics: where the list lives ("week", "tomorrow"). */
  from: string;
}

export function useShoppingActions({ rows, checked, heading, from }: ShoppingActionsInput) {
  const app = useApp();
  const toast = useToast();
  const [copied, setCopied] = useState(false);
  const [fallbackText, setFallbackText] = useState<string | null>(null);
  const [canShare, setCanShare] = useState(false);
  useEffect(() => setCanShare(typeof navigator !== "undefined" && typeof navigator.share === "function"), []);

  const toBuy = rows.filter((r) => !checked.includes(r.key));
  const bought = [...new Set(rows.filter((r) => checked.includes(r.key)).map((r) => r.foodId))];
  const text = () => shoppingListText(rows, checked, heading);

  const copy = async () => {
    track("shopping_copied", { items: toBuy.length, from });
    try {
      if (!navigator.clipboard?.writeText) throw new Error("no_clipboard");
      await navigator.clipboard.writeText(text());
      setCopied(true);
      toast.show({ message: "Shopping list copied" });
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setFallbackText(text()); // no clipboard: show the text to copy by hand
    }
  };

  const share = async () => {
    try {
      await navigator.share({ title: "Shopping list", text: text() });
      track("shopping_shared", { items: toBuy.length, from });
    } catch {
      // dismissed: a choice, not an error
    }
  };

  const addBought = () => {
    if (bought.length === 0) return;
    const before = app.state.pantryFoodIds;
    app.setPantry([...new Set([...before, ...bought])]);
    track("pantry_add_bought", { items: bought.length, from });
    toast.show({
      message: bought.length + (bought.length === 1 ? " item" : " items") + " moved to your pantry",
      action: { label: "Undo", onClick: () => app.setPantry(before) },
    });
  };

  return { copy, copied, share, canShare, addBought, boughtCount: bought.length, toBuyCount: toBuy.length, fallbackText, clearFallback: () => setFallbackText(null) };
}

type Actions = ReturnType<typeof useShoppingActions>;

function ActionBar({ actions, compact = false }: { actions: Actions; compact?: boolean }) {
  const copyBtn = (
    <Button
      className="flex-1"
      size={compact ? "sm" : "md"}
      icon={actions.copied ? <CheckCircleIcon size={18} weight="bold" aria-hidden /> : <CopyIcon size={18} weight="bold" aria-hidden />}
      onClick={() => void actions.copy()}
      disabled={actions.toBuyCount === 0}
    >
      {actions.copied ? "Copied" : "Copy list"}
    </Button>
  );
  const shareBtn = actions.canShare ? (
    <IconButton label="Share list" variant="secondary" size={compact ? "sm" : "md"} onClick={() => void actions.share()} disabled={actions.toBuyCount === 0}>
      <ExportIcon size={18} weight="bold" aria-hidden />
    </IconButton>
  ) : null;
  const addBtn = (
    <Button
      className={compact ? "flex-1" : undefined}
      block={!compact}
      variant="secondary"
      size={compact ? "sm" : "md"}
      icon={<PlusIcon size={18} weight="bold" aria-hidden />}
      onClick={actions.addBought}
      disabled={actions.boughtCount === 0}
    >
      {compact ? "Add to pantry" : "Add bought items to pantry"}
    </Button>
  );
  if (compact) {
    return (
      <div className="flex items-center gap-2">
        {copyBtn}
        {shareBtn}
        {addBtn}
      </div>
    );
  }
  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2">
        {copyBtn}
        {shareBtn}
      </div>
      {addBtn}
    </div>
  );
}

/* ------------------------------------------------------------------ *
 * The list body
 * ------------------------------------------------------------------ */

function Group({
  title,
  count,
  defaultOpen,
  children,
  muted = false,
}: {
  title: string;
  count: number;
  defaultOpen: boolean;
  children: ReactNode;
  muted?: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const id = useId();
  return (
    <div>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen((o) => !o)}
        className="flex min-h-11 w-full items-center gap-2 rounded-control px-1 text-left transition-colors hover:bg-fg/[0.03]"
      >
        {open ? <CaretDownIcon size={14} weight="bold" aria-hidden className="text-fg-subtle" /> : <CaretRightIcon size={14} weight="bold" aria-hidden className="text-fg-subtle" />}
        <span className={cn("t-footnote flex-1 font-semibold", muted ? "text-fg-subtle" : "text-fg-muted")}>{title}</span>
        <span className="t-footnote tabular text-fg-subtle">{count}</span>
      </button>
      {open ? (
        <ul id={id} aria-label={title} className="divide-y divide-hairline overflow-hidden rounded-panel bg-surface ring-1 ring-inset ring-hairline">
          {children}
        </ul>
      ) : null}
    </div>
  );
}

function Row({ row, checked, onToggle }: { row: ShopRow; checked: boolean; onToggle: () => void }) {
  return (
    <CheckRow
      checked={checked}
      onToggle={onToggle}
      label={row.name}
      leading={<Dish foodId={row.foodId} size={36} tone="neutral" />}
      title={row.name}
      subtitle={row.amount ?? undefined}
      trailing={row.uses > 1 ? <Badge className="tabular">used {row.uses}×</Badge> : undefined}
    />
  );
}

export function ShoppingListBody({
  rows,
  checked,
  onToggle,
  emptyBody = "Everything these meals need is already in your pantry.",
}: {
  rows: ShopRow[];
  checked: string[];
  onToggle: (key: string) => void;
  emptyBody?: string;
}) {
  const { groups, inCart } = groupRows(rows, checked);
  if (rows.length === 0 || (groups.length === 0 && inCart.length === 0)) {
    return (
      <div className="flex flex-col items-center px-4 py-10 text-center">
        <span className="flex h-12 w-12 items-center justify-center rounded-full bg-ok-soft text-ok-fg">
          <CheckCircleIcon size={26} weight="fill" aria-hidden />
        </span>
        <p className="t-headline mt-3 text-fg">You&rsquo;re all set</p>
        <p className="t-callout mt-1 max-w-[34ch] text-fg-muted">{emptyBody}</p>
      </div>
    );
  }
  return (
    <div className="space-y-2">
      {groups.length === 0 ? (
        <p className="t-callout flex items-center gap-2 rounded-panel bg-ok-soft px-4 py-3 text-ok-fg">
          <CheckCircleIcon size={18} weight="fill" aria-hidden /> You&rsquo;re all set. Everything is in the cart.
        </p>
      ) : null}
      {groups.map((g) => (
        <Group key={g.aisle} title={g.aisle} count={g.rows.length} defaultOpen>
          {g.rows.map((r) => (
            <Row key={r.key} row={r} checked={false} onToggle={() => onToggle(r.key)} />
          ))}
        </Group>
      ))}
      {inCart.length > 0 ? (
        <Group title={"In the cart (" + inCart.length + ")"} count={inCart.length} defaultOpen={false} muted>
          {inCart.map((r) => (
            <Row key={r.key} row={r} checked onToggle={() => onToggle(r.key)} />
          ))}
        </Group>
      ) : null}
    </div>
  );
}

function FallbackCopy({ actions }: { actions: Actions }) {
  if (actions.fallbackText === null) return null;
  return (
    <div className="mb-3 rounded-panel bg-sunken p-3">
      <TextArea label="Copy this list" readOnly value={actions.fallbackText} rows={6} />
      <Button variant="plain" size="sm" className="mt-1" onClick={actions.clearFallback}>
        Done
      </Button>
    </div>
  );
}

function countLine(rows: ShopRow[], checked: string[]): string {
  const left = rows.filter((r) => !checked.includes(r.key)).length;
  const inCart = rows.length - left;
  if (rows.length === 0) return "Nothing to buy";
  if (left === 0) return "All " + rows.length + " in the cart";
  return left + (left === 1 ? " item" : " items") + " to buy" + (inCart ? " · " + inCart + " in the cart" : "");
}

/* ------------------------------------------------------------------ *
 * Sheet (phone, or anywhere a page wants the list on demand)
 * ------------------------------------------------------------------ */

export interface ShoppingSheetProps extends ShoppingActionsInput {
  open: boolean;
  onClose: () => void;
  /** Sheet title, e.g. "Shopping for tomorrow". */
  title: string;
  onToggle: (key: string) => void;
  emptyBody?: string;
}

export function ShoppingSheet({ open, onClose, title, rows, checked, onToggle, heading, from, emptyBody }: ShoppingSheetProps) {
  const actions = useShoppingActions({ rows, checked, heading, from });
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={title}
      description={countLine(rows, checked)}
      size="tall"
      footer={rows.length > 0 ? <ActionBar actions={actions} /> : undefined}
    >
      <FallbackCopy actions={actions} />
      <ShoppingListBody rows={rows} checked={checked} onToggle={onToggle} emptyBody={emptyBody} />
    </Sheet>
  );
}

/* ------------------------------------------------------------------ *
 * Summary card (opens the sheet) and desktop panel
 * ------------------------------------------------------------------ */

export function ShoppingSummaryCard({ rows, checked, onOpen, title = "Shopping list", className }: { rows: ShopRow[]; checked: string[]; onOpen: () => void; title?: string; className?: string }) {
  const left = rows.filter((r) => !checked.includes(r.key)).length;
  const preview = rows.filter((r) => !checked.includes(r.key)).slice(0, 4);
  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label={title + ", " + countLine(rows, checked) + ". Open the list"}
      className={cn(
        "flex min-h-16 w-full items-center gap-3 rounded-panel bg-surface px-4 py-3 text-left shadow-raised transition-[background-color,transform] duration-150 hover:bg-fg/[0.02] active:scale-[0.99]",
        className,
      )}
    >
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-soft text-brand-fg">
        <BasketIcon size={20} weight="bold" aria-hidden />
      </span>
      <span className="min-w-0 flex-1">
        <span className="t-body-strong block text-fg">
          {title}
          {rows.length > 0 ? <span className="font-normal text-fg-muted"> · {left === 0 ? "all set" : left + (left === 1 ? " item" : " items")}</span> : null}
        </span>
        <span className="t-footnote mt-0.5 block truncate text-fg-subtle">
          {rows.length === 0 ? "You're all set: everything is in the pantry." : left === 0 ? "Everything is in the cart." : preview.map((r) => r.name).join(", ") + (left > preview.length ? "…" : "")}
        </span>
      </span>
      <CaretRightIcon size={16} weight="bold" aria-hidden className="shrink-0 text-fg-subtle" />
    </button>
  );
}

export function ShoppingPanel({ rows, checked, onToggle, heading, from, title = "Shopping list", emptyBody, className }: ShoppingActionsInput & { onToggle: (key: string) => void; title?: string; emptyBody?: string; className?: string }) {
  const actions = useShoppingActions({ rows, checked, heading, from });
  const headingId = useId();
  return (
    <section aria-labelledby={headingId} className={cn("flex max-h-[calc(100dvh-3rem)] flex-col overflow-hidden rounded-panel bg-surface shadow-raised", className)}>
      <header className="shrink-0 space-y-3 border-b border-hairline px-4 pb-3 pt-4">
        <div className="flex items-end justify-between gap-3">
          <h2 id={headingId} className="t-headline text-fg">
            {title}
          </h2>
          <p className="t-footnote tabular text-fg-subtle" aria-live="polite">
            {countLine(rows, checked)}
          </p>
        </div>
        {rows.length > 0 ? <ActionBar actions={actions} compact /> : null}
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 py-3">
        <FallbackCopy actions={actions} />
        <ShoppingListBody rows={rows} checked={checked} onToggle={onToggle} emptyBody={emptyBody} />
      </div>
    </section>
  );
}

/**
 * The whole flow in one: a summary card that opens the Sheet. With
 * layout="auto" (Week) desktop shows the pinned panel instead of the card.
 */
export function ShoppingFlow(props: ShoppingActionsInput & { onToggle: (key: string) => void; title?: string; sheetTitle?: string; emptyBody?: string; layout?: "auto" | "card"; className?: string }) {
  const { layout = "card", title = "Shopping list", sheetTitle, className, ...rest } = props;
  const [open, setOpen] = useState(false);
  return (
    <div className={className}>
      <ShoppingSummaryCard rows={rest.rows} checked={rest.checked} onOpen={() => setOpen(true)} title={title} className={layout === "auto" ? "xl:hidden" : undefined} />
      {layout === "auto" ? <ShoppingPanel {...rest} title={title} className="hidden xl:flex" /> : null}
      <ShoppingSheet {...rest} open={open} onClose={() => setOpen(false)} title={sheetTitle ?? title} />
    </div>
  );
}
