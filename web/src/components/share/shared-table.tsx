import Link from "next/link";
import { MealSlotIcon } from "@/components/food-art/icons";
import { MealArt } from "@/components/food-art/meal-art";
import { Pip } from "@/components/pip/pip";
import { SourceBadge, type SourceKey } from "@/components/source-badge";
import { isIronRichRecipe, shortAllergen } from "@/components/today/meal-facts";
import { Card, Chip, EmptyState, Plate, Sticker, type PlateTone } from "@/components/ui";
import { BUTTON_BASE, BUTTON_SIZE, BUTTON_VARIANT } from "@/components/ui/button";
import { RECIPES } from "@/data/recipes";
import { localIsoDate } from "@/lib/domain/tracking";
import { nextDay } from "@/lib/domain/tomorrow";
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
import { ShareViewTracker } from "./share-view-tracker";
import type { ShareSnapshot } from "./share-types";

/**
 * SharedTable — the public, read-only "Tonight's table" (TT-06), rendered
 * server-side for anyone holding the link: partner, daycare, grandma. No
 * account, no logging, no swaps — meals, times, the first-taste sticker, the
 * engine's safety notes verbatim with their source badges, and a "How to
 * make" link into cook mode. Plus a short card for whoever is feeding.
 */

/** Verbatim from the reaction flow (log-sheet / reaction-notice). */
export const EMERGENCY_COPY =
  "If your baby shows signs of a serious reaction — swelling, difficulty breathing, repeated vomiting — call emergency services now.";
/** Verbatim engine string (safety.ts, honey_under_12m) — never reworded. */
export const HONEY_LINE = "Honey is off the table before 12 months (infant botulism risk).";

const HONEY_SOURCES: SourceKey[] = ["FDA", "AAP"];
const SOURCE_KEYS: SourceKey[] = ["AAP", "NHS", "FDA", "WHO", "LEAP", "USDA"];

/** Source badges named inside a safety string — rendered next to it, verbatim. */
function badgesFor(text: string) {
  const found = SOURCE_KEYS.filter((k) => new RegExp("\\b" + k + "\\b").test(text));
  return found.length > 0 ? (
    <span className="inline-flex gap-1 align-middle">
      {found.map((k) => (
        <SourceBadge key={k} source={k} />
      ))}
    </span>
  ) : null;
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

export interface SharedTableProps {
  snapshot: ShareSnapshot;
  /** ISO timestamp the link stops working. */
  expiresAt: string;
  /** ISO timestamp the link was made. */
  createdAt?: string;
  /** The parent opening their own preview link (?host=1). */
  host?: boolean;
  /** Today's local ISO date — injectable for tests. */
  today?: string;
}

export function SharedTable({ snapshot, expiresAt, createdAt, host = false, today = localIsoDate() }: SharedTableProps) {
  const name = snapshot.babyName?.trim();
  const heading = name ? possessive(name) + " table" : snapshot.title;
  const eyebrow = name ? snapshot.title : "Shared from TinyTable";
  const first = snapshot.days[0];
  const last = snapshot.days[snapshot.days.length - 1];
  const span =
    first && last && first.date !== last.date
      ? formatDateShort(first.date) + " – " + formatDateShort(last.date)
      : formatDateShort(snapshot.date);
  const meals = countMeals(snapshot);
  const expiresOn = formatDateShort(localIsoDate(new Date(expiresAt)));

  return (
    <main id="main" className="mx-auto w-full max-w-3xl px-4 pb-16 pt-6">
      <ShareViewTracker days={snapshot.days.length} host={host} />

      <header className="relative overflow-hidden rounded-[28px] bg-ink px-5 pb-6 pt-6 text-cream shadow-float">
        <span aria-hidden className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full border-[20px] border-cream/[0.06]">
          <span className="absolute inset-7 rounded-full border-[10px] border-cream/[0.05]" />
        </span>
        <div className="relative flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="kicker text-butter">{eyebrow}</p>
            <h1 className="mt-2 font-display text-[38px] font-extrabold leading-[1.02] tracking-[-0.02em] text-cream">{heading}</h1>
          </div>
          <Pip mood="wave" size={64} animated className="shrink-0" />
        </div>
        <p className="nums relative mt-3 text-[14px] text-cream/75">
          {span} · {meals} {meals === 1 ? "meal" : "meals"} · read-only
        </p>
        {host ? (
          <Chip tone="butter" className="relative mt-4">
            Preview — this is what your partner will see
          </Chip>
        ) : null}
      </header>

      <div className="mt-5 flex items-start gap-3 px-1">
        <Pip mood="happy" size={32} className="mt-0.5 shrink-0" />
        <p className="text-[14px] leading-relaxed text-cocoa">
          {name ? (
            <>
              Hi, I’m Pip — I plan {name}’s meals. Everything on this table was screened for {name}’s age,
              allergens and choking rules. Tap <strong className="font-bold">How to make</strong> when it’s time.
            </>
          ) : (
            <>
              Hi, I’m Pip — I planned this table. Every meal was screened for age, allergens and choking
              rules. Tap <strong className="font-bold">How to make</strong> when it’s time.
            </>
          )}
        </p>
      </div>

      {snapshot.days.map((day) => (
        <section key={day.date} aria-labelledby={"share-day-" + day.date}>
          <h2 id={"share-day-" + day.date} className="mb-3 mt-8 font-display text-[22px] font-bold tracking-[-0.01em] text-cocoa">
            {dayHeading(day.date, today)}
          </h2>
          <ul className="stagger space-y-3">
            {SLOT_ORDER.map((slot) => {
              if (!(slot in day.meals)) return null;
              return (
                <li key={slot}>
                  <SharedMeal slot={slot} date={day.date} pick={day.meals[slot] ?? null} emptyReason={day.slotNotes?.[slot]} />
                </li>
              );
            })}
          </ul>
        </section>
      ))}

      <CaregiverCard snapshot={snapshot} />

      <footer className="mt-8 text-center text-[12px] leading-relaxed text-cocoa-faint">
        <p>
          Shared from TinyTable · read-only · expires {expiresOn}
          {createdAt ? " · shared " + formatDateShort(localIsoDate(new Date(createdAt))) : ""}
        </p>
        <p className="mx-auto mt-1 max-w-md">
          TinyTable offers educational information, not medical advice. Always check with your pediatrician,
          especially for allergies and feeding concerns.{" "}
          <Link href="/privacy" className="whitespace-nowrap font-bold text-cocoa-soft underline underline-offset-2">
            Privacy policy
          </Link>
        </p>
      </footer>
    </main>
  );
}

const SLOT_PLATE: Record<MealSlot, PlateTone> = { breakfast: "butter", lunch: "peach", snack: "mint", dinner: "plum" };
const SLOT_DOT: Record<MealSlot, string> = { breakfast: "bg-butter", lunch: "bg-peach", snack: "bg-mint", dinner: "bg-plum" };

/** "● BREAKFAST · 7am–10am": the slot as a kicker with its placemat colour. */
function SlotKicker({ slot }: { slot: MealSlot }) {
  return (
    <p className="kicker flex items-center gap-1.5 text-cocoa-faint">
      <span aria-hidden className={"h-2 w-2 rounded-full " + SLOT_DOT[slot]} />
      <span>{MEAL_SLOT_LABELS[slot]}</span>
      <span aria-hidden>·</span>
      <span className="nums normal-case tracking-normal">{slotWindowLabel(slot)}</span>
    </p>
  );
}

/** One meal on the shared table — or, for an explicit empty slot, Pip's reason why. */
function SharedMeal({ slot, date, pick, emptyReason }: { slot: MealSlot; date: string; pick: PlanPick | null; emptyReason?: string }) {
  const recipe: Recipe | null = pick ? (RECIPES.find((r) => r.id === pick.recipeId) ?? null) : null;

  if (!pick || !recipe) {
    return (
      <div className="flex items-center gap-4 rounded-card bg-cream-deep/60 p-4">
        <Plate size={64} empty>
          <MealSlotIcon slot={slot} size={26} />
        </Plate>
        <div className="min-w-0 flex-1">
          <SlotKicker slot={slot} />
          <p className="mt-1 text-[13px] leading-snug text-cocoa-soft">
            {emptyReason ?? "Nothing planned for " + MEAL_SLOT_LABELS[slot].toLowerCase() + "."}
          </p>
        </div>
      </div>
    );
  }

  const totalMin = recipe.prepMin + recipe.cookMin;
  const href = "/cook/" + encodeURIComponent(recipe.id) + "?slot=" + slot + "&date=" + date;

  return (
    <Card className="overflow-hidden p-4">
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <SlotKicker slot={slot} />
          <h3 className="mt-1.5 font-display text-[21px] font-bold leading-tight tracking-[-0.01em] text-cocoa">
            <Link href={href} className="rounded-lg transition-colors hover:text-peach-deep">
              {recipe.name}
            </Link>
          </h3>
          <p className="nums mt-0.5 text-[12px] font-bold text-cocoa-soft">
            {totalMin} min total · {TEXTURE_LABELS[recipe.texture]}
          </p>
          {pick.reason ? <p className="mt-1 text-[13px] leading-snug text-cocoa-soft">{pick.reason}</p> : null}

          {pick.introducesAllergen || isIronRichRecipe(recipe) ? (
            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              {pick.introducesAllergen ? <Sticker tone="lilac">First {shortAllergen(pick.introducesAllergen)} taste</Sticker> : null}
              {isIronRichRecipe(recipe) ? <Chip tone="peach">Iron-rich</Chip> : null}
            </div>
          ) : null}

          {pick.safetyNotes.length > 0 ? (
            <ul className="mt-2 space-y-1">
              {pick.safetyNotes.map((note, i) => (
                <li key={i} className="flex flex-wrap items-start gap-1.5 text-[13px] font-bold leading-snug text-cocoa">
                  <span className="rounded-full bg-butter-soft px-2 py-0.5">{note}</span>
                  {badgesFor(note)}
                </li>
              ))}
            </ul>
          ) : null}

          <Link
            href={href}
            className={"mt-3 " + BUTTON_BASE + " " + BUTTON_VARIANT.ink + " " + BUTTON_SIZE.md}
          >
            How to make
          </Link>
        </div>
        <Link
          href={href}
          aria-label={"How to make " + recipe.name}
          className="-mr-1 shrink-0 rounded-full transition-transform duration-150 ease-out hover:-translate-y-0.5 active:scale-95"
        >
          <Plate size={96} tone={SLOT_PLATE[slot]}>
            <MealArt recipeId={recipe.id} size={74} />
          </Plate>
        </Link>
      </div>
    </Card>
  );
}

/**
 * The short card for whoever is feeding: first tastes to watch, the honey
 * redline while the baby is under one, and the emergency copy — all verbatim.
 */
function CaregiverCard({ snapshot }: { snapshot: ShareSnapshot }) {
  const name = snapshot.babyName?.trim();
  const firstTastes = snapshot.days.flatMap((day) =>
    SLOT_ORDER.filter((slot) => day.meals[slot]?.introducesAllergen).map((slot) => ({
      date: day.date,
      slot,
      group: day.meals[slot]!.introducesAllergen!,
    })),
  );
  // Stage 1–2 plans mean the baby is 6–11 months: honey is still off the table.
  const underOne = snapshot.days.every((d) => d.stageId <= 2);

  return (
    <Card tone="butter" className="mt-8 p-5">
      <p className="kicker text-butter-deep">Caregiver notes</p>
      <h2 className="mt-1 font-display text-[22px] font-bold tracking-[-0.01em] text-cocoa">
        For whoever’s feeding {name ?? "the baby"}
      </h2>
      <ul className="mt-2 space-y-2">
        {firstTastes.map((f) => (
          <li key={f.date + f.slot} className="rounded-2xl bg-lilac-soft px-3.5 py-2.5 text-[13px] font-bold leading-snug text-lilac-deep">
            First {shortAllergen(f.group)} taste at {MEAL_SLOT_LABELS[f.slot].toLowerCase()} — serve early in the
            day and watch for any reaction over the next 2 days ({ALLERGEN_LABELS[f.group]}).
          </li>
        ))}
        {underOne ? (
          <li className="flex flex-wrap items-start gap-1.5 text-[13px] font-bold leading-snug text-cocoa">
            <span>{HONEY_LINE}</span>
            <span className="inline-flex gap-1 align-middle">
              {HONEY_SOURCES.map((s) => (
                <SourceBadge key={s} source={s} />
              ))}
            </span>
          </li>
        ) : null}
        <li className="text-[13px] leading-relaxed text-cocoa-soft">{EMERGENCY_COPY}</li>
      </ul>
    </Card>
  );
}

/** Expired or unknown token — kind, no dead end. */
export function ShareExpired() {
  return (
    <main id="main" className="mx-auto w-full max-w-3xl px-4 pb-16 pt-10">
      <EmptyState
        art={<Pip mood="worried" size={56} />}
        title="This table link has closed"
        body="Shared tables are read-only and expire after 7 days. Ask the parent to share again — it takes one tap."
      />
    </main>
  );
}
