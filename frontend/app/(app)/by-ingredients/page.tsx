"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Check,
  CircleAlert,
  Clock,
  Lightbulb,
  Loader2,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  Soup,
  Utensils,
  X,
} from "lucide-react";

import { api, ApiError } from "@/lib/api";
import { useMembership } from "@/lib/membership-context";
import { cn } from "@/lib/utils";
import type { ByIngredientsResponse, Ingredient, MealPick } from "@/lib/types";
import {
  MealCard,
  MEALS,
  type MealKey,
} from "@/components/today/meal-card";

/**
 * 「按食材找」 — the second first-class entry of the app (spec §「一等入口」).
 *
 * A mom picks ingredients she has on hand (or wants to use up) + a meal slot,
 * taps 「找食谱」, and the backend matches a recipe that uses as many of those
 * ingredients as possible — surfacing any gaps via a 「还差」 callout. The match
 * is rendered through the same P5b `MealCard` used on the today page so the
 * visual vocabulary stays unified; the actions row is hidden because swap /
 * feedback aren't meaningful in this search-result context.
 *
 * Layout (mobile-first, max-w-5xl on desktop from the app shell):
 *   1. Hero — warm bloom + bowl mark + page intent
 *   2. Ingredient picker — search box + 「已选」 removable chips + grouped
 *      catalog chips (toggle selected) + free-text add when no catalog match
 *   3. Meal selector — 4 single-select options (早 / 午 / 晚 / 加餐)
 *   4. Submit — 「找食谱」 disabled until ≥1 ingredient + 1 meal chosen
 *   5. Result area — idle hint / loading / matched MealCard + AI explanation +
 *      「还差」 callout / no-match empty / error-with-retry
 *
 * The by-ingredients LLM call is metered by P5b's MeteredLLM (one credit_ledger
 * row per call) — no new credit work here.
 */

type ResultState =
  | { kind: "idle" }
  | { kind: "loading" }
  | { kind: "success"; data: ByIngredientsResponse; meal: MealKey }
  | { kind: "no-match" }
  | { kind: "vip-gated" }
  | { kind: "quota-exhausted"; message: string }
  | { kind: "error"; message: string };

export default function ByIngredientsPage() {
  // Only `setRemaining` is needed (to sync the global indicator post-submit).
  const { setRemaining } = useMembership();

  // Ingredient catalog (one fetch per mount; small list ~30 rows).
  const [ingredients, setIngredients] = useState<Ingredient[]>([]);
  const [catalogLoading, setCatalogLoading] = useState(true);
  const [catalogError, setCatalogError] = useState(false);

  const reloadCatalog = useCallback(async () => {
    setCatalogLoading(true);
    setCatalogError(false);
    try {
      const data = await api.getIngredients();
      setIngredients(data);
    } catch {
      setCatalogError(true);
    } finally {
      setCatalogLoading(false);
    }
  }, []);

  useEffect(() => {
    void reloadCatalog();
  }, [reloadCatalog]);

  // Picker state.
  const [selected, setSelected] = useState<string[]>([]);
  const [query, setQuery] = useState("");

  // Meal selector state (null until the mom picks one).
  const [meal, setMeal] = useState<MealKey | null>(null);

  // Result state machine.
  const [result, setResult] = useState<ResultState>({ kind: "idle" });

  const submitting = result.kind === "loading";
  const canSubmit =
    selected.length > 0 && meal !== null && !submitting;

  const toggleIngredient = useCallback((name: string) => {
    setSelected((prev) =>
      prev.includes(name)
        ? prev.filter((n) => n !== name)
        : [...prev, name],
    );
  }, []);

  const removeSelected = useCallback((name: string) => {
    setSelected((prev) => prev.filter((n) => n !== name));
  }, []);

  const addCustom = useCallback(
    (raw: string) => {
      const trimmed = raw.trim();
      if (!trimmed) return;
      const lower = trimmed.toLowerCase();
      // Case-insensitive dedupe against both the catalog and the selected set
      // so「鸡蛋」 can't sneak in twice as a custom add.
      const exists =
        ingredients.some((i) => i.name.toLowerCase() === lower) ||
        selected.some((n) => n.toLowerCase() === lower);
      if (exists) {
        setQuery("");
        return;
      }
      setSelected((prev) => [...prev, trimmed]);
      setQuery("");
    },
    [ingredients, selected],
  );

  const handleSubmit = useCallback(async () => {
    if (!canSubmit || !meal) return;
    setResult({ kind: "loading" });
    try {
      const data = await api.byIngredients(meal, selected);
      // Keep the global quota indicator in sync with the authoritative
      // post-call count from the backend (journey-UX Task 3).
      setRemaining(data.remaining_free_calls);
      // No candidate for the requested slot → no-match empty state (distinct
      // from a network error so the user gets actionable guidance).
      if (!data.meals[meal]) {
        setResult({ kind: "no-match" });
      } else {
        setResult({ kind: "success", data, meal });
      }
    } catch (err) {
      // 403 = by-ingredients is a VIP-only feature and the user is on the free
      // tier — distinct from a 402 (quota spent, come back tomorrow). A free
      // user hits this BEFORE any quota is charged (the backend gates at the
      // route), so no setRemaining(0) here. Route to the VIP-gate state, which
      // surfaces the 开通会员 CTA.
      if (err instanceof ApiError && err.status === 403) {
        setResult({ kind: "vip-gated" });
      } else if (err instanceof ApiError && err.status === 402) {
        // Reflect the exhausted count in the global indicator.
        setRemaining(0);
        setResult({
          kind: "quota-exhausted",
          message: err.message || "今日额度已用完,明日再试",
        });
      } else {
        setResult({
          kind: "error",
          message:
            err instanceof ApiError && err.message
              ? err.message
              : "网络异常,请稍后重试",
        });
      }
    }
  }, [canSubmit, meal, selected, setRemaining]);

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-6 sm:gap-7">
      <PageHero />

      <IngredientPickerSection
        ingredients={ingredients}
        loading={catalogLoading}
        error={catalogError}
        onRetryCatalog={reloadCatalog}
        selected={selected}
        query={query}
        onQueryChange={setQuery}
        onToggle={toggleIngredient}
        onAddCustom={addCustom}
        onRemove={removeSelected}
      />

      <MealSelectorSection meal={meal} onSelect={setMeal} />

      <SubmitRow
        canSubmit={canSubmit}
        submitting={submitting}
        onSubmit={handleSubmit}
      />

      <ResultArea state={result} onRetry={handleSubmit} />
    </div>
  );
}

/* ------------------------------------------------------------------ hero */

/**
 * Warm page hero — echoes the today page's bloom + bowl vocabulary so the two
 * first-class entries read as siblings. Tagline orients a first-time mom to
 * what this surface does (vs. today's auto-plan).
 */
function PageHero() {
  return (
    <header className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-primary/15 via-primary/5 to-background px-5 py-7 ring-1 ring-primary/10 sm:px-8 sm:py-9">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-12 -right-10 size-44 rounded-full bg-primary/15 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-12 -left-8 size-40 rounded-full bg-secondary/15 blur-3xl"
      />

      <div className="relative flex items-center gap-4">
        <span className="inline-flex size-12 shrink-0 items-center justify-center rounded-2xl bg-primary/12 text-primary ring-1 ring-primary/15 sm:size-14">
          <Soup className="size-5 sm:size-6" strokeWidth={2.2} aria-hidden="true" />
        </span>
        <div className="flex flex-col gap-1">
          <h1 className="text-xl leading-tight font-bold tracking-tight text-foreground sm:text-2xl">
            按食材找食谱
          </h1>
          <p className="text-sm text-muted-foreground">
            手边有什么食材?选出来,我帮您搭一餐。
          </p>
        </div>
      </div>
    </header>
  );
}

/* ------------------------------------------------------- shared section */

/**
 * Section card — same frame as `ProfileEdit`'s SectionCard (rounded-3xl,
 * ring-1 ring-foreground/5, soft shadow) so the page reads as one system with
 * profile-edit.
 */
function SectionCard({
  icon,
  title,
  description,
  children,
}: {
  icon: ReactNode;
  title: string;
  description?: string;
  children: ReactNode;
}) {
  return (
    <section className="rounded-3xl bg-card px-5 py-5 shadow-[0_10px_40px_-18px_rgba(28,25,23,0.18)] ring-1 ring-foreground/5 sm:px-7 sm:py-6">
      <div className="mb-4 flex items-start gap-3">
        <span className="mt-0.5 inline-flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
          {icon}
        </span>
        <div className="flex flex-col gap-0.5">
          <h2 className="text-base font-semibold tracking-tight text-foreground">
            {title}
          </h2>
          {description && (
            <p className="text-xs text-muted-foreground sm:text-sm">
              {description}
            </p>
          )}
        </div>
      </div>
      {children}
    </section>
  );
}

/* ----------------------------------------------- 1. ingredient picker */

function IngredientPickerSection({
  ingredients,
  loading,
  error,
  onRetryCatalog,
  selected,
  query,
  onQueryChange,
  onToggle,
  onAddCustom,
  onRemove,
}: {
  ingredients: Ingredient[];
  loading: boolean;
  error: boolean;
  onRetryCatalog: () => void;
  selected: string[];
  query: string;
  onQueryChange: (next: string) => void;
  onToggle: (name: string) => void;
  onAddCustom: (raw: string) => void;
  onRemove: (name: string) => void;
}) {
  // Group ingredients by category, filtered by the search query (case-
  // insensitive substring match). Empty groups are dropped so a search never
  // surfaces a "蔬菜" header with nothing under it.
  const grouped = useMemo(() => {
    const q = query.trim().toLowerCase();
    const map = new Map<string, Ingredient[]>();
    for (const ing of ingredients) {
      if (q && !ing.name.toLowerCase().includes(q)) continue;
      const arr = map.get(ing.category);
      if (arr) arr.push(ing);
      else map.set(ing.category, [ing]);
    }
    return Array.from(map.entries());
  }, [ingredients, query]);

  const trimmedQuery = query.trim();
  const lowerQuery = trimmedQuery.toLowerCase();
  // Free-text add is offered only when the query is non-empty AND it isn't
  // already an exact catalog item (the catalog chip itself is the discoverable
  // affordance in that case) AND it isn't already in the selected set.
  const canAddCustom =
    trimmedQuery.length > 0 &&
    !ingredients.some((i) => i.name.toLowerCase() === lowerQuery) &&
    !selected.some((n) => n.toLowerCase() === lowerQuery);

  return (
    <SectionCard
      icon={
        <Search className="size-5" strokeWidth={2.2} aria-hidden="true" />
      }
      title="选食材"
      description="可多选,也可直接添加自定义食材"
    >
      <div className="flex flex-col gap-4">
        {/* Search box — narrows the chip grid below. */}
        <div className="relative">
          <Search
            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
            strokeWidth={2.4}
            aria-hidden="true"
          />
          <input
            type="text"
            value={query}
            onChange={(e) => onQueryChange(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && canAddCustom) {
                e.preventDefault();
                onAddCustom(trimmedQuery);
              }
            }}
            placeholder="搜索食材,如:南瓜、鸡蛋"
            aria-label="搜索食材"
            className="h-12 w-full rounded-xl border border-input bg-background pl-9 pr-3 text-[0.95rem] text-foreground outline-none transition-colors placeholder:text-muted-foreground focus:border-ring focus:ring-3 focus:ring-ring/30"
          />
        </div>

        {/* Selected row — chips are removable (× hit area ≥44px via -m-2 trick). */}
        {selected.length > 0 && (
          <div className="flex flex-col gap-2">
            <span className="text-xs font-medium tracking-wide text-muted-foreground">
              已选 {selected.length} 样
            </span>
            <div className="flex flex-wrap gap-1.5">
              {selected.map((name) => (
                <SelectedChip
                  key={`sel-${name}`}
                  label={name}
                  onRemove={() => onRemove(name)}
                />
              ))}
            </div>
          </div>
        )}

        {/* Catalog — loading skeleton / error / grouped chips / empty search. */}
        {loading ? (
          <PickerSkeleton />
        ) : error ? (
          <CatalogError onRetry={onRetryCatalog} />
        ) : grouped.length === 0 ? (
          <EmptySearchResult query={trimmedQuery} />
        ) : (
          <div className="flex flex-col gap-4">
            {grouped.map(([category, ings]) => (
              <div key={category} className="flex flex-col gap-2">
                <span className="text-xs font-semibold tracking-wide text-foreground/70">
                  {category}
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {ings.map((ing) => (
                    <CatalogChip
                      key={ing.id}
                      label={ing.name}
                      selected={selected.some(
                        (n) => n.toLowerCase() === ing.name.toLowerCase(),
                      )}
                      allergen={!!ing.allergen_group}
                      onClick={() => onToggle(ing.name)}
                    />
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Free-text add — surfaces only when the query isn't in the catalog.
            Lets a mom add「坚果」/「自家做的酱」etc. that aren't in the master list. */}
        {canAddCustom && (
          <button
            type="button"
            onClick={() => onAddCustom(trimmedQuery)}
            className="inline-flex h-11 items-center justify-center gap-1.5 self-start rounded-xl border border-dashed border-primary/40 bg-primary/5 px-4 text-sm font-medium text-primary transition-colors hover:bg-primary/10 active:translate-y-px"
          >
            <Plus className="size-4" strokeWidth={2.4} aria-hidden="true" />
            添加「{trimmedQuery}」为自定义食材
          </button>
        )}
      </div>
    </SectionCard>
  );
}

/** Selected-row chip — compact visual with an embedded × button on a ≥44px hit area. */
function SelectedChip({
  label,
  onRemove,
}: {
  label: string;
  onRemove: () => void;
}) {
  return (
    <span className="inline-flex min-h-9 items-center gap-1 rounded-full bg-primary/10 py-1 pr-1 pl-3 text-sm font-medium text-primary">
      <span className="max-w-[12rem] truncate">{label}</span>
      <button
        type="button"
        onClick={onRemove}
        aria-label={`移除 ${label}`}
        className="group -m-2 inline-flex min-h-11 min-w-11 items-center justify-center rounded-full active:translate-y-px"
      >
        <span className="inline-flex size-7 items-center justify-center rounded-full text-primary/70 transition-colors group-hover:bg-primary/15 group-hover:text-primary">
          <X className="size-3.5" strokeWidth={2.6} aria-hidden="true" />
        </span>
      </button>
    </span>
  );
}

/**
 * Catalog chip — a toggle (aria-pressed). ≥44px tap target (min-h-11).
 * Selected = filled primary; unselected = muted with a quiet hover.
 * Allergen-flagged ingredients get a tiny dot so a mom can spot potential
 * triggers at a glance (informational only — allergen avoidance lives on the
 * profile page).
 */
function CatalogChip({
  label,
  selected,
  allergen,
  onClick,
}: {
  label: string;
  selected: boolean;
  allergen: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      className={cn(
        "inline-flex min-h-11 items-center justify-center gap-1.5 rounded-full px-4 text-sm font-medium transition-all active:translate-y-px",
        selected
          ? "bg-primary text-primary-foreground shadow-sm shadow-primary/25 ring-1 ring-primary/30"
          : "bg-muted/50 text-foreground/80 ring-1 ring-transparent hover:bg-muted hover:text-foreground",
      )}
    >
      {selected ? (
        <Check className="size-3.5" strokeWidth={2.6} aria-hidden="true" />
      ) : (
        allergen && (
          <span
            aria-hidden="true"
            className={cn(
              "size-1.5 rounded-full",
              selected ? "bg-primary-foreground/80" : "bg-amber-500",
            )}
          />
        )
      )}
      {label}
    </button>
  );
}

/** Catalog loading skeleton — mirrors the chip layout so the mount transition is calm. */
function PickerSkeleton() {
  return (
    <div className="flex flex-col gap-4" aria-busy="true" aria-live="polite">
      {[0, 1].map((g) => (
        <div key={g} className="flex flex-col gap-2">
          <div className="h-3 w-16 animate-pulse rounded-full bg-muted" />
          <div className="flex flex-wrap gap-1.5">
            {[0, 1, 2, 3, 4].map((i) => (
              <div
                key={i}
                className="h-11 w-20 animate-pulse rounded-full bg-muted"
              />
            ))}
          </div>
        </div>
      ))}
      <span className="sr-only">正在加载食材列表…</span>
    </div>
  );
}

function CatalogError({ onRetry }: { onRetry: () => void }) {
  return (
    <div className="flex flex-col items-start gap-2.5 rounded-2xl bg-destructive/5 px-4 py-4">
      <div className="flex items-center gap-2 text-destructive">
        <CircleAlert className="size-4" strokeWidth={2.2} aria-hidden="true" />
        <span className="text-sm font-medium">加载食材列表失败</span>
      </div>
      <button
        type="button"
        onClick={onRetry}
        className="inline-flex h-9 items-center justify-center rounded-lg border border-destructive/30 px-3 text-xs font-semibold text-destructive transition-colors hover:bg-destructive/10"
      >
        重试
      </button>
    </div>
  );
}

function EmptySearchResult({ query }: { query: string }) {
  return (
    <div className="flex flex-col items-start gap-1 rounded-2xl bg-muted/40 px-4 py-5 text-sm text-muted-foreground">
      <p>没有找到「{query}」相关的食材</p>
      <p className="text-xs">可以通过下方按钮把它加为自定义食材</p>
    </div>
  );
}

/* ---------------------------------------------------- 2. meal selector */

/**
 * Single-select meal picker — radiogroup semantics. Mirrors profile-edit's
 * gender selector vocabulary (3-col grid → 4-col here, same selected/unselected
 * treatment) so the two pages read as one system.
 */
function MealSelectorSection({
  meal,
  onSelect,
}: {
  meal: MealKey | null;
  onSelect: (next: MealKey) => void;
}) {
  return (
    <SectionCard
      icon={
        <Utensils className="size-5" strokeWidth={2.2} aria-hidden="true" />
      }
      title="选餐次"
      description="这餐想做什么?"
    >
      <fieldset
        role="radiogroup"
        aria-label="餐次"
        className="grid grid-cols-2 gap-2 sm:grid-cols-4"
      >
        {MEALS.map((m) => {
          const selected = meal === m.key;
          return (
            <label
              key={m.key}
              className={cn(
                "flex h-11 cursor-pointer items-center justify-center rounded-xl border text-sm font-medium transition-all select-none",
                selected
                  ? "border-primary bg-primary/10 text-primary shadow-sm shadow-primary/20"
                  : "border-border bg-background text-muted-foreground hover:bg-muted hover:text-foreground",
              )}
            >
              <input
                type="radio"
                name="meal"
                value={m.key}
                checked={selected}
                onChange={() => onSelect(m.key)}
                className="sr-only"
              />
              {m.label}
            </label>
          );
        })}
      </fieldset>
    </SectionCard>
  );
}

/* ----------------------------------------------------------- 3. submit */

function SubmitRow({
  canSubmit,
  submitting,
  onSubmit,
}: {
  canSubmit: boolean;
  submitting: boolean;
  onSubmit: () => void;
}) {
  return (
    <div className="flex justify-end">
      <button
        type="button"
        onClick={onSubmit}
        disabled={!canSubmit}
        className={cn(
          "inline-flex h-12 items-center justify-center gap-2 rounded-2xl bg-primary px-7 text-sm font-semibold text-primary-foreground shadow-sm shadow-primary/30 transition-all",
          "hover:bg-primary/90 active:translate-y-px",
          "disabled:cursor-not-allowed disabled:opacity-50 disabled:shadow-none",
        )}
      >
        {submitting ? (
          <Loader2 className="size-4 animate-spin" strokeWidth={2.4} aria-hidden="true" />
        ) : (
          <Sparkles className="size-4" strokeWidth={2.4} aria-hidden="true" />
        )}
        {submitting ? "查找中…" : "找食谱"}
      </button>
    </div>
  );
}

/* ------------------------------------------------------------- result */

function ResultArea({
  state,
  onRetry,
}: {
  state: ResultState;
  onRetry: () => void;
}) {
  if (state.kind === "idle") return <IdleHint />;

  if (state.kind === "loading") {
    return (
      <div
        role="status"
        aria-live="polite"
        className="flex flex-col items-center justify-center gap-3 rounded-3xl bg-card px-6 py-12 text-center shadow-[0_10px_40px_-18px_rgba(28,25,23,0.18)] ring-1 ring-foreground/5"
      >
        <Loader2
          className="size-7 animate-spin text-primary"
          strokeWidth={2.4}
          aria-hidden="true"
        />
        <p className="text-sm font-medium text-muted-foreground">
          正在为您匹配食谱…
        </p>
      </div>
    );
  }

  if (state.kind === "no-match") return <NoMatchState />;

  if (state.kind === "vip-gated") return <VipGatedState />;

  if (state.kind === "quota-exhausted")
    return <QuotaExhaustedState message={state.message} />;

  if (state.kind === "error") {
    return <ErrorState message={state.message} onRetry={onRetry} />;
  }

  // success — defensive: backend contract says meals[meal] is present here,
  // but a null pick still falls through to the no-match UI rather than crash.
  const pick: MealPick | null = state.data.meals[state.meal] ?? null;
  if (!pick) return <NoMatchState />;

  return <SuccessResult data={state.data} meal={state.meal} pick={pick} />;
}

/** Friendly idle hint — explains what arrives after「找食谱」. */
function IdleHint() {
  return (
    <div className="flex flex-col items-center justify-center gap-3 rounded-3xl border border-dashed border-border bg-card/40 px-6 py-12 text-center">
      <span className="inline-flex size-12 items-center justify-center rounded-2xl bg-primary/8 text-primary/70">
        <Soup className="size-6" strokeWidth={1.8} aria-hidden="true" />
      </span>
      <div className="flex flex-col gap-1">
        <p className="text-sm font-medium text-foreground">
          选好食材和餐次,点「找食谱」
        </p>
        <p className="text-xs text-muted-foreground">
          会按您手边的食材匹配最合适的一餐
        </p>
      </div>
    </div>
  );
}

/**
 * Match success — MealCard (reused from P5b, actions hidden) + AI explanation
 * inset + 「还差」 callout when the backend reports missing ingredients.
 */
function SuccessResult({
  data,
  meal,
  pick,
}: {
  data: ByIngredientsResponse;
  meal: MealKey;
  pick: MealPick;
}) {
  return (
    <div className="flex flex-col gap-4">
      {data.missing.length > 0 && <MissingCallout missing={data.missing} />}

      <MealCard meal={meal} pick={pick} index={0} hideActions />

      {data.llm_explanation && (
        <AiExplanation text={data.llm_explanation} />
      )}
    </div>
  );
}

/**
 * 「还差」callout — warm amber tone (not destructive red, since the match is
 * still useful), with the missing ingredients joined by「、」per the brief's
 * 「还差:`A、B`」 format. Sits ABOVE the MealCard so the gap is framed as
 * "here's what you'd need to complete this match" before the recipe itself.
 */
function MissingCallout({ missing }: { missing: string[] }) {
  return (
    <div
      role="note"
      className="flex items-start gap-3 rounded-2xl bg-amber-500/10 px-4 py-3.5 ring-1 ring-amber-500/25"
    >
      <span className="mt-0.5 inline-flex size-7 shrink-0 items-center justify-center rounded-full bg-amber-500/15 text-amber-700">
        <AlertTriangle
          className="size-4"
          strokeWidth={2.4}
          aria-hidden="true"
        />
      </span>
      <div className="flex flex-col gap-0.5">
        <p className="text-sm font-semibold text-amber-800">
          还差 {missing.length} 样
        </p>
        <p className="text-sm text-amber-700/90">
          {missing.join("、")}
        </p>
      </div>
    </div>
  );
}

/**
 * AI rationale inset — mirrors the today page's inset card (translucent card,
 * Lightbulb in a primary chip, "AI 搭配理由" heading) so the two surfaces read
 * as one system.
 */
function AiExplanation({ text }: { text: string }) {
  return (
    <div className="animate-login-rise rounded-2xl bg-card p-4 ring-1 ring-primary/15">
      <div className="flex items-start gap-3">
        <span className="mt-0.5 inline-flex size-8 shrink-0 items-center justify-center rounded-full bg-primary/12 text-primary">
          <Lightbulb className="size-4" strokeWidth={2.4} aria-hidden="true" />
        </span>
        <div className="flex flex-col gap-1">
          <span className="text-xs font-semibold tracking-wide text-primary">
            AI 搭配理由
          </span>
          <p className="text-sm leading-relaxed text-foreground/90">{text}</p>
        </div>
      </div>
    </div>
  );
}

/** No-match empty — actionable guidance (add more / change meal slot). */
function NoMatchState() {
  return (
    <div className="flex flex-col items-center justify-center gap-4 rounded-3xl bg-card px-6 py-12 text-center shadow-[0_10px_40px_-18px_rgba(28,25,23,0.18)] ring-1 ring-foreground/5">
      <div className="relative flex size-16 items-center justify-center">
        <span
          aria-hidden="true"
          className="absolute inset-0 rounded-full bg-primary/10 blur-md"
        />
        <span className="relative inline-flex size-12 items-center justify-center rounded-full bg-primary/10 text-primary">
          <Soup className="size-6" strokeWidth={2} aria-hidden="true" />
        </span>
      </div>
      <div className="flex flex-col gap-1">
        <p className="text-base font-semibold text-foreground">没找到</p>
        <p className="max-w-sm text-sm text-muted-foreground">
          试试加更多食材,或换个餐次
        </p>
      </div>
    </div>
  );
}

/**
 * Quota-exhausted state — by-ingredients submit returned 402. Distinct from a
 * generic 查找失败: warm amber tone (not destructive red), a clock mark framing
 * "come back tomorrow", and NO retry button (resets at 0:00). Mirrors the today
 * page's `QuotaExhaustedState` (heading + parsed backend message) so both
 * surfaces read as one system and the「明日 0:00 重置」nuance is preserved.
 */
function QuotaExhaustedState({ message }: { message: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-4 rounded-3xl bg-card px-6 py-12 text-center shadow-[0_10px_40px_-18px_rgba(28,25,23,0.18)] ring-1 ring-foreground/5">
      <div className="relative flex size-16 items-center justify-center">
        <span
          aria-hidden="true"
          className="absolute inset-0 rounded-full bg-amber-500/10 blur-md"
        />
        <span className="relative inline-flex size-12 items-center justify-center rounded-full bg-amber-500/10 text-amber-700">
          <Clock className="size-6" strokeWidth={2.2} aria-hidden="true" />
        </span>
      </div>
      <div className="flex flex-col gap-1">
        <p className="text-base font-semibold text-foreground">
          今日额度已用完
        </p>
        <p className="max-w-sm text-sm text-muted-foreground">{message}</p>
      </div>
    </div>
  );
}

/**
 * VIP-gate state — by-ingredients submit returned 403. 「按食材搭配」 is a
 * member-only feature; a free user hits this BEFORE any quota is charged (the
 * backend gates at the route). Distinct from `QuotaExhaustedState` (402): a
 * primary Sparkles mark (not amber Clock) frames it as "upgrade to unlock"
 * rather than "come back tomorrow", and the CTA is the canonical primary
 * upgrade button → /membership. Reuses the same card frame as the other result
 * states so the surface reads as one system.
 */
function VipGatedState() {
  return (
    <div className="flex flex-col items-center justify-center gap-4 rounded-3xl bg-card px-6 py-12 text-center shadow-[0_10px_40px_-18px_rgba(28,25,23,0.18)] ring-1 ring-foreground/5">
      <div className="relative flex size-16 items-center justify-center">
        <span
          aria-hidden="true"
          className="absolute inset-0 rounded-full bg-primary/10 blur-md"
        />
        <span className="relative inline-flex size-12 items-center justify-center rounded-full bg-primary/10 text-primary">
          <Sparkles className="size-6" strokeWidth={2.2} aria-hidden="true" />
        </span>
      </div>
      <div className="flex flex-col gap-1">
        <p className="text-base font-semibold text-foreground">会员专享功能</p>
        <p className="max-w-sm text-sm text-muted-foreground">
          「按食材搭配」为会员功能,开通会员即可使用
        </p>
      </div>
      <Link
        href="/membership"
        className="inline-flex h-11 items-center justify-center gap-1.5 rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground shadow-sm shadow-primary/30 transition-colors hover:bg-primary/90 active:translate-y-px"
      >
        开通会员
      </Link>
    </div>
  );
}

function ErrorState({
  message,
  onRetry,
}: {
  message: string;
  onRetry: () => void;
}) {
  return (
    <div className="flex flex-col items-center justify-center gap-4 rounded-3xl bg-card px-6 py-12 text-center shadow-[0_10px_40px_-18px_rgba(28,25,23,0.18)] ring-1 ring-foreground/5">
      <div className="relative flex size-16 items-center justify-center">
        <span
          aria-hidden="true"
          className="absolute inset-0 rounded-full bg-destructive/10 blur-md"
        />
        <span className="relative inline-flex size-12 items-center justify-center rounded-full bg-destructive/10 text-destructive">
          <CircleAlert className="size-6" strokeWidth={2.2} aria-hidden="true" />
        </span>
      </div>
      <div className="flex flex-col gap-1">
        <p className="text-base font-semibold text-foreground">查找失败</p>
        <p className="max-w-sm text-sm text-muted-foreground">{message}</p>
      </div>
      <button
        type="button"
        onClick={onRetry}
        className="inline-flex h-11 items-center justify-center gap-1.5 rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground shadow-sm shadow-primary/30 transition-colors hover:bg-primary/90 active:translate-y-px"
      >
        <RefreshCw className="size-4" strokeWidth={2.4} aria-hidden="true" />
        重试
      </button>
    </div>
  );
}
