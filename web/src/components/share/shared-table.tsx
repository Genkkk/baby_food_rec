import Link from "next/link";
import { MealSlotIcon } from "@/components/food-art/icons";
import { MealArt } from "@/components/food-art/meal-art";
import { Pip } from "@/components/pip/pip";
import { SourceBadge, type SourceKey } from "@/components/source-badge";
import { isIronRichRecipe, shortAllergen, SLOT_TONE } from "@/components/today/meal-facts";
import { Card, Chip, EmptyState, Sticker } from "@/components/ui";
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

      <header className="relative overflow-hidden rounded-card border-2 border-line bg-paper px-5 pb-6 pt-7 text-center shadow-card">
        <div className="pointer-events-none absolute -left-6 -top-8 h-28 w-28 rounded-full bg-butter-soft" aria-hidden />
        <div className="pointer-events-none absolute -bottom-10 -right-8 h-32 w-32 rounded-full bg-peach-soft" aria-hidden />
        <Pip mood="wave" size={72} animated />
        <p className="mt-2 text-[12px] font-bold uppercase tracking-wide text-cocoa-faint">{eyebrow}</p>
        <h1 className="mt-0.5 font-display text-[30px] font-extrabold leading-tight tracking-tight text-cocoa">{heading}</h1>
        <p className="nums mt-1 text-[14px] text-cocoa-soft">
          {span} · {meals} {meals === 1 ? "meal" : "meals"} · read-only
        </p>
        {host ? (
          <Chip tone="butter" className="mt-3">
            Preview — this is what your partner will see
          </Chip>
        ) : null}
      </header>

      <Card tone="cream" className="mt-4 flex items-start gap-2.5 p-4">
        <Pip mood="happy" size={30} className="mt-0.5 shrink-0" />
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
      </Card>

      {snapshot.days.map((day) => (
        <section key={day.date} aria-labelledby={"share-day-" + day.date}>
          <h2 id={"share-day-" + day.date} className="mb-2 mt-6 font-display text-[17px] font-bold tracking-tight text-cocoa">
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

/** One meal on the shared table — or, for an explicit empty slot, Pip's reason why. */
function SharedMeal({ slot, date, pick, emptyReason }: { slot: MealSlot; date: string; pick: PlanPick | null; emptyReason?: string }) {
  const recipe: Recipe | null = pick ? (RECIPES.find((r) => r.id === pick.recipeId) ?? null) : null;

  if (!pick || !recipe) {
    return (
      <Card style={{ borderStyle: "dashed" }} className="p-4">
        <Chip tone={SLOT_TONE[slot]}>
          <MealSlotIcon slot={slot} size={16} />
          <span>{MEAL_SLOT_LABELS[slot]}</span>
          <span aria-hidden>·</span>
          <span className="nums">{slotWindowLabel(slot)}</span>
        </Chip>
        <p className="mt-2 text-[13px] leading-snug text-cocoa-soft">
          {emptyReason ?? "Nothing planned for " + MEAL_SLOT_LABELS[slot].toLowerCase() + "."}
        </p>
      </Card>
    );
  }

  const totalMin = recipe.prepMin + recipe.cookMin;
  const href = "/cook/" + encodeURIComponent(recipe.id) + "?slot=" + slot + "&date=" + date;

  return (
    <Card className="p-4">
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <Chip tone={SLOT_TONE[slot]}>
            <MealSlotIcon slot={slot} size={16} />
            <span>{MEAL_SLOT_LABELS[slot]}</span>
            <span aria-hidden>·</span>
            <span className="nums">{slotWindowLabel(slot)}</span>
          </Chip>
          <h3 className="mt-2 font-display text-[20px] font-bold leading-tight tracking-tight text-cocoa">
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
            className="mt-3 inline-flex h-9 items-center justify-center rounded-full bg-peach px-3.5 font-display text-[13px] font-bold tracking-tight text-white shadow-pop transition-[transform,box-shadow,background-color] duration-150 ease-out hover:bg-peach-deep active:translate-y-[3px] active:shadow-none"
          >
            How to make
          </Link>
        </div>
        <Link
          href={href}
          aria-label={"How to make " + recipe.name}
          className="shrink-0 rounded-full transition-transform duration-150 ease-spring hover:scale-105 active:scale-95"
        >
          <MealArt recipeId={recipe.id} size={72} />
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
    <Card tone="butter" className="mt-8 p-4">
      <h2 className="font-display text-[17px] font-bold tracking-tight text-cocoa">
        For whoever’s feeding {name ?? "the baby"}
      </h2>
      <ul className="mt-2 space-y-2">
        {firstTastes.map((f) => (
          <li key={f.date + f.slot} className="rounded-2xl border-2 border-lilac bg-lilac-soft px-3 py-2 text-[13px] font-bold leading-snug text-lilac-deep">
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
