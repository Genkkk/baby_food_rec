import { CookingPotIcon, EyeIcon, LinkBreakIcon, WarningIcon, WarningOctagonIcon } from "@phosphor-icons/react/dist/ssr";
import Link from "next/link";
import type { ReactNode } from "react";
import { Badge, ButtonLink, Dish, EmptyState } from "@/components/ds";
import { Logo } from "@/components/shell/logo";
import { SOURCES, type SourceKey } from "@/components/source-badge";
import { isIronRichRecipe, shortAllergen } from "@/components/today/meal-facts";
import { RECIPES } from "@/data/recipes";
import { localIsoDate } from "@/lib/domain/tracking";
import { nextDay } from "@/lib/domain/tomorrow";
import { weekdayLongOf } from "@/lib/domain/week";
import {
  ALLERGEN_LABELS,
  MEAL_SLOT_LABELS,
  SLOT_ORDER,
  TEXTURE_LABELS,
  type MealSlot,
  type PlanPick,
  type Recipe,
} from "@/lib/domain/types";
import { formatDateShort, slotWindowLabel } from "@/lib/format";
import { PrintButton } from "./print-button";
import { ShareViewTracker } from "./share-view-tracker";
import type { ShareSnapshot } from "./share-types";

/**
 * SharedTable: the public, read-only shared table (TT-06), rendered on the
 * server for anyone holding the link: partner, daycare staff, grandparents.
 * No account, no app chrome, no logging, no swaps. A light header with the
 * logo, the notes whoever is feeding must know (verbatim), then each day's
 * meals with times, the engine's safety notes verbatim with their source
 * badges, and "How to make" into cook mode. Prints cleanly on one or two
 * pages for the daycare fridge.
 */

/** Verbatim from the reaction flow (log-sheet / reaction-notice). */
export const EMERGENCY_COPY =
  "If your baby shows signs of a serious reaction — swelling, difficulty breathing, repeated vomiting — call emergency services now.";
/** Verbatim engine string (safety.ts, honey_under_24m): never reworded. */
export const HONEY_LINE = "No honey before 2 years. Medical guidance sets the minimum at 12 months (infant botulism risk); TinyTable waits until age 2 to be extra careful.";

const HONEY_SOURCES: SourceKey[] = ["FDA", "AAP"];
const SOURCE_KEYS: SourceKey[] = ["AAP", "NHS", "FDA", "WHO", "LEAP", "USDA"];

const SLOT_TEXT: Record<MealSlot, string> = {
  breakfast: "text-breakfast",
  lunch: "text-lunch",
  snack: "text-snack",
  dinner: "text-dinner",
};

/** Guidance bodies named inside the safety strings on this table. */
function sourcesIn(texts: string[]): SourceKey[] {
  return SOURCE_KEYS.filter((k) => texts.some((t) => new RegExp("\\b" + k + "\\b").test(t)));
}

/** "AAP and FDA" / "AAP, FDA and NHS", each linked: one plain line per page. */
function SourceList({ keys }: { keys: SourceKey[] }) {
  return (
    <>
      {keys.map((k, i) => (
        <span key={k}>
          {i > 0 ? (i === keys.length - 1 ? " and " : ", ") : null}
          <a
            href={SOURCES[k].href}
            target="_blank"
            rel="noopener noreferrer"
            title={SOURCES[k].tip + " (opens in a new tab)"}
            className="font-semibold text-fg-muted underline underline-offset-2 hover:text-fg"
          >
            {SOURCES[k].label}
          </a>
        </span>
      ))}
    </>
  );
}

/** "Milo" → "Milo’s" · "James" → "James’". */
export function possessive(name: string): string {
  const n = name.trim();
  return n + (/s$/i.test(n) ? "’" : "’s");
}

/** "Today · Wed, Nov 25" for today/tomorrow, otherwise just the date. */
export function dayHeading(date: string, today: string): string {
  const label = date === today ? "Today" : date === nextDay(today) ? "Tomorrow" : "";
  return label ? label + " · " + formatDateShort(date) : formatDateShort(date);
}

function countMeals(snapshot: ShareSnapshot): number {
  return snapshot.days.reduce((n, d) => n + SLOT_ORDER.filter((s) => d.meals[s]).length, 0);
}

/* ------------------------------------------------------------------ *
 * Public page frame: light header with the logo, no app chrome
 * ------------------------------------------------------------------ */

function PublicFrame({ children, actions }: { children: ReactNode; actions?: ReactNode }) {
  return (
    <div className="min-h-dvh bg-canvas text-fg print:bg-white">
      <header className="sticky top-0 z-20 border-b border-hairline bg-canvas/85 backdrop-blur-md print:static print:border-none print:bg-white">
        <div className="mx-auto flex h-14 w-full max-w-[720px] items-center justify-between gap-3 px-4">
          <Link href="/" aria-label="TinyTable home" className="-ml-1 inline-flex min-h-11 items-center rounded-full px-1">
            <Logo size={26} />
          </Link>
          {actions ? <div className="flex items-center gap-2">{actions}</div> : null}
        </div>
      </header>
      {children}
    </div>
  );
}

export interface SharedTableProps {
  snapshot: ShareSnapshot;
  /** ISO timestamp the link stops working. */
  expiresAt: string;
  /** ISO timestamp the link was made. */
  createdAt?: string;
  /** The parent opening their own preview link (?host=1). */
  host?: boolean;
  /** Today's local ISO date, injectable for tests. */
  today?: string;
}

export function SharedTable({ snapshot, expiresAt, createdAt, host = false, today = localIsoDate() }: SharedTableProps) {
  const name = snapshot.babyName?.trim();
  const heading = name ? possessive(name) + " table" : snapshot.title;
  const overline = name ? snapshot.title : "Shared from TinyTable";
  const first = snapshot.days[0];
  const last = snapshot.days[snapshot.days.length - 1];
  const span =
    first && last && first.date !== last.date
      ? formatDateShort(first.date) + " to " + formatDateShort(last.date)
      : formatDateShort(snapshot.date);
  const meals = countMeals(snapshot);
  const expiresOn = formatDateShort(localIsoDate(new Date(expiresAt)));
  const multiDay = snapshot.days.length > 1;

  return (
    <PublicFrame
      actions={
        <>
          <Badge icon={<EyeIcon size={13} weight="bold" aria-hidden />}>Read-only</Badge>
          <PrintButton />
        </>
      }
    >
      <main id="main" className="mx-auto w-full max-w-[720px] px-4 pb-16 pt-6 print:pt-0">
        <ShareViewTracker days={snapshot.days.length} host={host} />

        {host ? (
          <div className="mb-5 flex items-start gap-3 rounded-panel bg-info-soft px-4 py-3.5 print:hidden">
            <EyeIcon size={20} weight="fill" aria-hidden className="mt-px shrink-0 text-info" />
            <p className="t-callout text-fg">
              <span className="font-semibold">Preview.</span> This is what your partner will see. Nothing here can be edited.
            </p>
          </div>
        ) : null}

        <div>
          <p className="t-footnote text-fg-subtle">{overline}</p>
          <h1 className="t-title mt-1 text-fg md:text-[2rem]">{heading}</h1>
          <p className="t-callout tabular mt-1.5 text-fg-muted">
            {span} · {meals} {meals === 1 ? "meal" : "meals"} · read-only
          </p>
          <p className="t-callout mt-3 max-w-[60ch] text-fg-muted">
            {name
              ? "Every meal here was screened for " + possessive(name) + " age, allergens and choking rules."
              : "Every meal here was screened for age, allergens and choking rules."}{" "}
            <span className="print:hidden">Tap How to make when it’s time to cook.</span>
          </p>
        </div>

        <CaregiverNotes snapshot={snapshot} multiDay={multiDay} />

        {snapshot.days.map((day) => (
          <section key={day.date} aria-labelledby={"share-day-" + day.date} className="mt-8 print:mt-6">
            <h2 id={"share-day-" + day.date} className="t-headline mb-3 text-fg">
              {dayHeading(day.date, today)}
            </h2>
            <ul className="divide-y divide-hairline overflow-hidden rounded-panel bg-surface shadow-raised print:shadow-none print:ring-1 print:ring-hairline-strong">
              {SLOT_ORDER.map((slot) => {
                if (!(slot in day.meals)) return null;
                return (
                  <SharedMeal
                    key={slot}
                    slot={slot}
                    date={day.date}
                    pick={day.meals[slot] ?? null}
                    emptyReason={day.slotNotes?.[slot]}
                  />
                );
              })}
            </ul>
          </section>
        ))}

        <footer className="t-footnote mt-10 border-t border-hairline pt-6 text-center text-fg-subtle">
          <p className="tabular">
            Shared from TinyTable · read-only · expires {expiresOn}
            {createdAt ? " · shared " + formatDateShort(localIsoDate(new Date(createdAt))) : ""}
          </p>
          <p className="mx-auto mt-1.5 max-w-md">
            TinyTable offers educational information, not medical advice. Always check with your pediatrician,
            especially for allergies and feeding concerns.{" "}
            <Link
              href="/privacy"
              className="-my-3 inline-flex min-h-11 items-center whitespace-nowrap font-semibold text-fg-muted underline underline-offset-2 print:hidden"
            >
              Privacy policy
            </Link>
          </p>
          <p className="mt-4 print:hidden">
            <Link href="/" className="inline-flex min-h-11 items-center font-semibold text-brand hover:underline">
              Plan your own baby’s meals with TinyTable
            </Link>
          </p>
        </footer>
      </main>
    </PublicFrame>
  );
}

/** One meal on the shared table, or, for an explicit empty slot, the planner's reason why. */
function SharedMeal({ slot, date, pick, emptyReason }: { slot: MealSlot; date: string; pick: PlanPick | null; emptyReason?: string }) {
  const recipe: Recipe | null = pick ? (RECIPES.find((r) => r.id === pick.recipeId) ?? null) : null;

  const slotLine = (
    <p className={"t-footnote flex flex-wrap items-center gap-x-1.5 font-semibold " + SLOT_TEXT[slot]}>
      <span>{MEAL_SLOT_LABELS[slot]}</span>
      <span aria-hidden className="text-fg-subtle">
        ·
      </span>
      <span className="tabular font-normal text-fg-subtle">{slotWindowLabel(slot)}</span>
    </p>
  );

  if (!pick || !recipe) {
    return (
      <li className="flex items-center gap-4 px-4 py-4 break-inside-avoid">
        <Dish size={56} tone="neutral" />
        <div className="min-w-0 flex-1">
          {slotLine}
          <p className="t-callout mt-0.5 text-fg-muted">
            {emptyReason ?? "Nothing planned for " + MEAL_SLOT_LABELS[slot].toLowerCase() + "."}
          </p>
        </div>
      </li>
    );
  }

  const totalMin = recipe.prepMin + recipe.cookMin;
  const href = "/cook/" + encodeURIComponent(recipe.id) + "?slot=" + slot + "&date=" + date;
  const ironRich = isIronRichRecipe(recipe);

  return (
    <li className="flex items-start gap-4 px-4 py-4 break-inside-avoid md:px-5">
      <Link
        href={href}
        aria-label={"How to make " + recipe.name}
        className="shrink-0 rounded-full transition-transform duration-150 ease-[var(--ease-snappy)] hover:-translate-y-0.5 active:scale-95"
      >
        <Dish recipeId={recipe.id} size={72} tone={slot} />
      </Link>
      <div className="min-w-0 flex-1">
        {slotLine}
        <h3 className="mt-0.5 font-heading text-[18px] font-semibold leading-snug tracking-[-0.01em] text-fg">
          <Link href={href} className="rounded-sm hover:text-brand">
            {recipe.name}
          </Link>
        </h3>
        <p className="t-footnote tabular mt-0.5 text-fg-subtle">
          {recipe.timeNotStated ? "" : totalMin + " min total · "}
          {TEXTURE_LABELS[recipe.texture]}
        </p>
        {recipe.source?.publisher ? (
          <p className="t-footnote mt-0.5 text-fg-subtle">
            From{" "}
            {recipe.source.url ? (
              <a href={recipe.source.url} target="_blank" rel="noopener noreferrer" className="font-semibold text-fg-muted underline underline-offset-2 hover:text-fg">
                {recipe.source.publisher}
              </a>
            ) : (
              <span className="font-semibold">{recipe.source.publisher}</span>
            )}
          </p>
        ) : null}
        {pick.reason ? <p className="t-callout mt-1.5 text-fg-muted">{pick.reason}</p> : null}

        {pick.introducesAllergen || ironRich ? (
          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            {pick.introducesAllergen ? <Badge tone="info">First {shortAllergen(pick.introducesAllergen)} taste</Badge> : null}
            {ironRich ? <Badge tone="neutral">Iron-rich</Badge> : null}
          </div>
        ) : null}

        {pick.safetyNotes.length > 0 ? (
          <ul className="mt-3 space-y-1.5 rounded-control bg-warn-soft px-3 py-2.5">
            {pick.safetyNotes.map((note, i) => (
              <li key={i} className="t-footnote flex items-start gap-2 text-fg">
                <WarningIcon size={16} weight="fill" aria-hidden className="mt-0.5 shrink-0 text-warn" />
                <span className="min-w-0">
                  <span className="font-medium">{note}</span>
                </span>
              </li>
            ))}
          </ul>
        ) : null}

        <ButtonLink
          href={href}
          variant="secondary"
          size="sm"
          icon={<CookingPotIcon size={16} weight="bold" aria-hidden />}
          className="mt-3 print:hidden"
        >
          How to make
        </ButtonLink>
      </div>
    </li>
  );
}

/**
 * What whoever is feeding must know: first tastes to watch, the honey redline
 * while the baby is under one, and the emergency copy. All verbatim.
 */
function CaregiverNotes({ snapshot, multiDay }: { snapshot: ShareSnapshot; multiDay: boolean }) {
  const name = snapshot.babyName?.trim();
  const firstTastes = snapshot.days.flatMap((day) =>
    SLOT_ORDER.filter((slot) => day.meals[slot]?.introducesAllergen).map((slot) => ({
      date: day.date,
      slot,
      group: day.meals[slot]!.introducesAllergen!,
    })),
  );
  // Stage 1 to 3 plans mean the baby is under 2: honey is still off the table (TinyTable waits until 24 months).
  const underTwo = snapshot.days.every((d) => d.stageId <= 3);
  const noteTexts = snapshot.days.flatMap((d) => SLOT_ORDER.flatMap((s) => d.meals[s]?.safetyNotes ?? []));
  const checkedAgainst = sourcesIn(underTwo ? [...noteTexts, HONEY_SOURCES.join(" ")] : noteTexts);

  return (
    <section aria-labelledby="share-caregiver" className="mt-6 break-inside-avoid">
      <h2 id="share-caregiver" className="t-headline mb-3 text-fg">
        For whoever’s feeding {name ?? "the baby"}
      </h2>
      <ul className="space-y-2">
        {firstTastes.map((f) => (
          <li key={f.date + f.slot} className="flex gap-3 rounded-panel bg-info-soft px-4 py-3">
            <EyeIcon size={20} weight="fill" aria-hidden className="mt-px shrink-0 text-info" />
            <p className="t-callout text-fg">
              First {shortAllergen(f.group)} taste at {multiDay ? weekdayLongOf(f.date) + " " : ""}
              {MEAL_SLOT_LABELS[f.slot].toLowerCase()}. Serve it early in the day and watch for any reaction over the
              next 2 days ({ALLERGEN_LABELS[f.group]}).
            </p>
          </li>
        ))}
        {underTwo ? (
          <li className="flex gap-3 rounded-panel bg-danger-soft px-4 py-3">
            <WarningOctagonIcon size={20} weight="fill" aria-hidden className="mt-px shrink-0 text-danger" />
            <p className="t-callout text-fg">
              {HONEY_LINE}
            </p>
          </li>
        ) : null}
        <li className="flex gap-3 rounded-panel bg-danger-soft px-4 py-3">
          <WarningOctagonIcon size={20} weight="fill" aria-hidden className="mt-px shrink-0 text-danger" />
          <p className="t-callout text-fg">{EMERGENCY_COPY}</p>
        </li>
      </ul>
      {checkedAgainst.length > 0 ? (
        <p className="t-footnote mt-3 px-1 text-fg-subtle">
          Checked against <SourceList keys={checkedAgainst} /> guidance.
        </p>
      ) : null}
    </section>
  );
}

/** Expired or unknown token: kind, no dead end. */
export function ShareExpired() {
  return (
    <PublicFrame>
      <main id="main" className="mx-auto w-full max-w-[720px] px-4 pb-16 pt-10">
        <EmptyState
          art={
            <span className="flex h-16 w-16 items-center justify-center rounded-full bg-sunken text-fg-muted">
              <LinkBreakIcon size={28} aria-hidden />
            </span>
          }
          title="This table link has closed"
          body="Shared tables are read-only and expire after 7 days. Ask the parent to share again. It takes one tap."
          action={
            <ButtonLink href="/" variant="secondary">
              What is TinyTable?
            </ButtonLink>
          }
        />
      </main>
    </PublicFrame>
  );
}
