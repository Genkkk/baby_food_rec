"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  CalendarDays,
  CheckCircle2,
  CircleAlert,
  Heart,
  Leaf,
  ListChecks,
  Loader2,
  ShieldAlert,
  Sparkles,
  Utensils,
} from "lucide-react";

import { api, ApiError } from "@/lib/api";
import { ageMonths } from "@/lib/age";
import { useToast } from "@/lib/toast";
import { cn } from "@/lib/utils";
import type {
  Allergens,
  Baby,
  Ingredient,
  Preferences,
  TriedIngredient,
} from "@/lib/types";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { TagPicker } from "./tag-picker";

/**
 * Profile edit surface (P5c Task 3) — replaces Task 2's `/profile` placeholder
 * when a baby exists.
 *
 * Four independently-saved sections, each with its own loading/saving state:
 *   1. 基础信息    — name / birth_date (live 月龄) / gender → `updateBaby`
 *   2. 过敏        — confirmed + avoidance TagPickers → `putAllergens`
 *   3. 偏好        — liked + disliked TagPickers → `putPreferences`
 *   4. 已尝试食材  — read-only list from `getTriedIngredients` (status-mapped)
 *
 * Section-independence contract:
 *   - Each editable section loads its own data on mount, owns its draft state,
 *     and only writes on explicit 保存. A failed save does NOT roll back the
 *     draft — the user's in-progress edits are preserved so a transient
 *     network blip doesn't erase their typing (per spec).
 *   - Success → toast「已保存,推荐将按新档案更新」; failure → toast「保存失败,重试」.
 *
 * `api.getIngredients()` is fetched ONCE per mount (in this top-level
 * component) and the names are threaded down to each section that needs them
 * (TagPicker suggestions + tried-name lookup). The list is small (~30 rows);
 * a shared SWR cache is a later optimization.
 *
 * Visual vocabulary: each section is a soft `rounded-3xl` card with a subtle
 * ring + shadow, mirroring create-baby-form. The page stacks vertically on
 * mobile and centers at `max-w-3xl` on desktop (per brief).
 */
export interface ProfileEditProps {
  baby: Baby;
  /** Re-fetch the parent's baby record (e.g. after 基础信息 mutates name). */
  onUpdated?: () => void;
}

const GENDER_OPTIONS = [
  { value: "male", label: "男孩" },
  { value: "female", label: "女孩" },
  { value: "", label: "不填" },
] as const;
/**
 * When the baby already has a gender, the 「不填」 (clear) option is hidden in
 * edit mode. The backend's partial-PUT (`BabyUpdate.gender`) defaults to None
 * → `if req.gender is not None:` is False → an omitted field is left
 * unchanged, so a "clear" attempt silently no-ops (and the old code still
 * toasted「已保存」, lying to the user). Hiding the option keeps the UI honest:
 * the user can switch 男↔女 but can't pick an unsatisfiable clear. True
 * "clear gender" is a backend fast-follow (an explicit sentinel / nullable
 * PUT semantics) — not fixable from the frontend alone. (P5c review I1.)
 */
const GENDER_OPTIONS_NO_CLEAR = GENDER_OPTIONS.filter((o) => o.value !== "");

export function ProfileEdit({ baby, onUpdated }: ProfileEditProps) {
  // Fetch the ingredient master list ONCE per mount and thread the names down
  // to each section (TagPicker suggestions + tried-name lookup). Previously
  // each section fetched independently (3 GETs per mount); this is now the
  // single fetch site for `GET /api/ingredients` on `/profile`.
  const { suggestions, ingredients, loading: namesLoading } =
    useIngredientNames();
  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-5 sm:gap-6">
      <ProfileHeader baby={baby} />
      <BasicsSection baby={baby} onUpdated={onUpdated} />
      <AllergensSection suggestions={suggestions} />
      <PreferencesSection suggestions={suggestions} />
      <TriedSection ingredients={ingredients} namesLoading={namesLoading} />
    </div>
  );
}

/* ------------------------------------------------------------------ header */

/**
 * Compact page header — mirrors the create-baby-form hero vocabulary (warm
 * bloom + soft mark) but condensed since the real content lives below.
 */
function ProfileHeader({ baby }: { baby: Baby }) {
  return (
    <header className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-primary/14 via-primary/5 to-background px-5 py-6 ring-1 ring-primary/10 sm:px-7 sm:py-7">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-8 -right-6 size-36 rounded-full bg-primary/15 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-10 -left-10 size-32 rounded-full bg-secondary/15 blur-3xl"
      />
      <div className="relative flex items-center gap-3.5">
        <span className="inline-flex size-12 items-center justify-center rounded-2xl bg-primary/12 text-primary ring-1 ring-primary/15">
          <Sparkles className="size-5" strokeWidth={2.2} aria-hidden="true" />
        </span>
        <div className="flex flex-col gap-0.5">
          <h1 className="text-lg leading-tight font-bold tracking-tight text-foreground sm:text-xl">
            宝宝档案
          </h1>
          <p className="text-xs text-muted-foreground sm:text-sm">
            {baby.name} · {baby.age_months} 个月
          </p>
        </div>
      </div>
    </header>
  );
}

/* ----------------------------------------------------------- shared scaff */

/**
 * Section card — gives all four sections the same soft frame (rounded-3xl,
 * ring-1 ring-foreground/5, soft shadow) so they read as one system.
 */
function SectionCard({
  icon,
  title,
  description,
  tone = "primary",
  children,
}: {
  icon: ReactNode;
  title: string;
  description?: string;
  /**
   * Header-icon semantic tone. `primary` (default) is the brand orange shared
   * by most sections; `warn` shifts the icon to amber to signal caution — used
   * only by the allergen section to echo the TriedSection status vocabulary
   * (observing_3d amber / cleared green / had_reaction red) at the header level.
   */
  tone?: "primary" | "warn";
  children: ReactNode;
}) {
  const toneClass =
    tone === "warn"
      ? "bg-amber-500/10 text-amber-700"
      : "bg-primary/10 text-primary";
  return (
    <section className="rounded-3xl bg-card px-5 py-5 shadow-[0_10px_40px_-18px_rgba(28,25,23,0.18)] ring-1 ring-foreground/5 sm:px-7 sm:py-6">
      <div className="mb-4 flex items-start gap-3">
        <span
          className={cn(
            "mt-0.5 inline-flex size-9 items-center justify-center rounded-xl",
            toneClass,
          )}
        >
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

/** Centered loading skeleton for a section body. */
function SectionLoading() {
  return (
    <div className="flex flex-col gap-2.5" aria-busy="true" aria-live="polite">
      <div className="h-3 w-1/3 animate-pulse rounded-full bg-muted" />
      <div className="h-10 w-full animate-pulse rounded-xl bg-muted" />
      <div className="h-10 w-2/3 animate-pulse rounded-xl bg-muted" />
      <span className="sr-only">加载中…</span>
    </div>
  );
}

/** Save button — primary action reused by every editable section. */
function SaveButton({
  saving,
  canSave,
}: {
  saving: boolean;
  canSave: boolean;
}) {
  return (
    <button
      type="submit"
      disabled={!canSave}
      className={cn(
        "inline-flex h-11 items-center justify-center gap-1.5 rounded-xl bg-primary px-5 text-sm font-semibold text-primary-foreground shadow-sm shadow-primary/30 transition-all active:translate-y-px",
        "hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-50",
      )}
    >
      {saving ? (
        <Loader2
          className="size-4 animate-spin"
          strokeWidth={2.4}
          aria-hidden="true"
        />
      ) : (
        <CheckCircle2
          className="size-4"
          strokeWidth={2.4}
          aria-hidden="true"
        />
      )}
      {saving ? "保存中…" : "保存"}
    </button>
  );
}

/** Section-level loading error — soft message + 重试 button. */
function SectionLoadError({
  message,
  onRetry,
}: {
  message: string;
  onRetry: () => void;
}) {
  return (
    <div className="flex flex-col items-start gap-2.5 rounded-2xl bg-destructive/5 px-4 py-4">
      <div className="flex items-center gap-2 text-destructive">
        <CircleAlert className="size-4" strokeWidth={2.2} aria-hidden="true" />
        <span className="text-sm font-medium">{message}</span>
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

/* --------------------------------------------------------- 1. 基础信息 */

function BasicsSection({
  baby,
  onUpdated,
}: {
  baby: Baby;
  onUpdated?: () => void;
}) {
  const { toast } = useToast();
  const [name, setName] = useState(baby.name);
  const [birthDate, setBirthDate] = useState(baby.birth_date);
  const [gender, setGender] = useState<string>(baby.gender ?? "");
  const [saving, setSaving] = useState(false);

  // Pull the parent baby into local draft whenever it changes (e.g. another
  // tab updated it and `onUpdated`→refetch re-rendered us with new props).
  useEffect(() => {
    setName(baby.name);
    setBirthDate(baby.birth_date);
    setGender(baby.gender ?? "");
  }, [baby.name, baby.birth_date, baby.gender]);

  const trimmedName = name.trim();
  const dirty =
    trimmedName !== baby.name ||
    birthDate !== baby.birth_date ||
    (gender || null) !== (baby.gender ?? null);
  const canSave = trimmedName.length > 0 && !!birthDate && dirty && !saving;

  // Live 月龄 from the DRAFT birthDate (not the saved `baby.age_months`) so the
  // badge moves as the user edits — matching the "修改出生日期会重新计算月龄"
  // hint. `ageMonths` returns null for an empty/invalid date, which keeps the
  // badge hidden (no stale value) until a valid date is entered.
  const months = ageMonths(birthDate);

  // Hide 「不填」 once a gender is set (P5c review I1): a clear can't be
  // honored by the backend's partial-PUT, so we don't offer it. See the
  // comment on GENDER_OPTIONS_NO_CLEAR above. The 男↔女 switch stays open.
  const genderOptions = baby.gender
    ? GENDER_OPTIONS_NO_CLEAR
    : GENDER_OPTIONS;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!canSave) return;
    setSaving(true);
    try {
      await api.updateBaby({
        name: trimmedName,
        birth_date: birthDate,
        // Omit gender entirely when "不填" so the backend stores null rather
        // than "" — the partial-PUT on the backend treats absent fields as
        // "leave unchanged", and an explicit "" reads as "clear". We want the
        // former when the user picked "不填".
        ...(gender ? { gender } : {}),
      });
      // Set expectations: the save doesn't just persist — Task 1's cache-
      // invalidation means the next /today visit re-generates against this
      // new profile (birth_date / allergens / preferences all reshape the plan).
      toast("已保存,推荐将按新档案更新", "success");
      onUpdated?.();
    } catch (err) {
      toast(
        err instanceof ApiError && err.message ? err.message : "保存失败,重试",
        "error",
      );
      // Keep draft — do not rollback.
    } finally {
      setSaving(false);
    }
  }

  return (
    <SectionCard
      icon={
        <ListChecks
          className="size-5"
          strokeWidth={2.2}
          aria-hidden="true"
        />
      }
      title="基础信息"
      description="宝宝昵称、出生日期与性别"
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
        <div className="flex flex-col gap-2">
          <Label htmlFor="baby-name" className="text-[0.95rem]">
            宝宝昵称
          </Label>
          <Input
            id="baby-name"
            type="text"
            autoComplete="nickname"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="h-13 rounded-xl text-[1rem]"
            maxLength={24}
          />
        </div>

        <div className="flex flex-col gap-2">
          <Label htmlFor="baby-birth" className="text-[0.95rem]">
            出生日期
          </Label>
          <div className="relative">
            <Input
              id="baby-birth"
              type="date"
              max={todayIso()}
              value={birthDate}
              onChange={(e) => setBirthDate(e.target.value)}
              className="h-13 rounded-xl text-[1rem]"
            />
            {months !== null && (
              <span
                aria-live="polite"
                className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 rounded-full bg-secondary/15 px-2.5 py-1 text-xs font-semibold text-secondary"
              >
                {months} 个月
              </span>
            )}
          </div>
          <p className="flex items-center gap-1 text-xs text-muted-foreground">
            <CalendarDays className="size-3.5" aria-hidden="true" />
            修改出生日期会重新计算月龄
          </p>
        </div>

        <fieldset className="flex flex-col gap-2">
          <legend className="text-[0.95rem] font-medium text-foreground">
            性别
            <span className="ml-1.5 text-xs font-normal text-muted-foreground">
              (选填)
            </span>
          </legend>
          <div
            role="radiogroup"
            aria-label="性别"
            className={cn(
              "grid gap-2",
              genderOptions.length === 2 ? "grid-cols-2" : "grid-cols-3",
            )}
          >
            {genderOptions.map((opt) => {
              const selected = gender === opt.value;
              return (
                <label
                  key={opt.value || "unset"}
                  className={cn(
                    "flex h-11 cursor-pointer items-center justify-center rounded-xl border text-sm font-medium transition-all select-none",
                    selected
                      ? "border-primary bg-primary/10 text-primary shadow-sm shadow-primary/20"
                      : "border-border bg-background text-muted-foreground hover:bg-muted hover:text-foreground",
                  )}
                >
                  <input
                    type="radio"
                    name="gender"
                    value={opt.value}
                    checked={selected}
                    onChange={() => setGender(opt.value)}
                    className="sr-only"
                  />
                  {opt.label}
                </label>
              );
            })}
          </div>
        </fieldset>

        <div className="flex justify-end">
          <SaveButton saving={saving} canSave={canSave} />
        </div>
      </form>
    </SectionCard>
  );
}

/* ----------------------------------------------------------- 2. 过敏 */

function AllergensSection({ suggestions }: { suggestions: string[] }) {
  return (
    <SectionCard
      icon={
        <ShieldAlert
          className="size-5"
          strokeWidth={2.2}
          aria-hidden="true"
        />
      }
      title="过敏"
      description="已确认过敏源与暂不引入的食材"
      tone="warn"
    >
      <AllergensBody suggestions={suggestions} />
    </SectionCard>
  );
}

function AllergensBody({ suggestions }: { suggestions: string[] }) {
  const { toast } = useToast();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [confirmed, setConfirmed] = useState<string[]>([]);
  const [avoidance, setAvoidance] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  // Snapshot of the last server-loaded values, for dirty detection.
  const loadedRef = useRef<Allergens>({ confirmed: [], avoidance: [] });

  const reload = useCallback(async () => {
    setLoading(true);
    setError(false);
    try {
      const data = await api.getAllergens();
      loadedRef.current = data;
      setConfirmed(data.confirmed);
      setAvoidance(data.avoidance);
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void reload();
  }, [reload]);

  const isDirty =
    !loading &&
    !error &&
    (listsDiffer(confirmed, loadedRef.current.confirmed) ||
      listsDiffer(avoidance, loadedRef.current.avoidance));

  async function handleSave() {
    if (saving) return;
    setSaving(true);
    try {
      const data: Allergens = { confirmed, avoidance };
      await api.putAllergens(data);
      loadedRef.current = data;
      toast("已保存,推荐将按新档案更新", "success");
    } catch (err) {
      toast(
        err instanceof ApiError && err.message ? err.message : "保存失败,重试",
        "error",
      );
      // Keep draft — do not rollback.
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <SectionLoading />;
  if (error) return <SectionLoadError message="加载过敏信息失败" onRetry={() => void reload()} />;

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void handleSave();
      }}
      className="flex flex-col gap-5"
    >
      <div className="flex flex-col gap-2">
        <Label className="text-[0.95rem]">已确认过敏源</Label>
        <TagPicker
          value={confirmed}
          onChange={setConfirmed}
          suggestions={suggestions}
          placeholder="例如:鸡蛋、牛奶、花生"
          hint="过敏源检测确认的食材,每次新增请谨慎观察"
        />
      </div>
      <div className="flex flex-col gap-2">
        <Label className="text-[0.95rem]">暂不引入</Label>
        <TagPicker
          value={avoidance}
          onChange={setAvoidance}
          suggestions={suggestions}
          placeholder="例如:海鲜、坚果、蜂蜜"
          hint="家族过敏或医生建议暂不引入的食材"
        />
      </div>
      <div className="flex justify-end">
        <SaveButton saving={saving} canSave={isDirty} />
      </div>
    </form>
  );
}

/* ----------------------------------------------------------- 3. 偏好 */

function PreferencesSection({ suggestions }: { suggestions: string[] }) {
  return (
    <SectionCard
      icon={<Heart className="size-5" strokeWidth={2.2} aria-hidden="true" />}
      title="偏好"
      description="宝宝喜欢的与暂时不喜欢的味道"
    >
      <PreferencesBody suggestions={suggestions} />
    </SectionCard>
  );
}

function PreferencesBody({ suggestions }: { suggestions: string[] }) {
  const { toast } = useToast();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [liked, setLiked] = useState<string[]>([]);
  const [disliked, setDisliked] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const loadedRef = useRef<Preferences>({ liked: [], disliked: [] });

  const reload = useCallback(async () => {
    setLoading(true);
    setError(false);
    try {
      const data = await api.getPreferences();
      loadedRef.current = data;
      setLiked(data.liked);
      setDisliked(data.disliked);
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void reload();
  }, [reload]);

  const isDirty =
    !loading &&
    !error &&
    (listsDiffer(liked, loadedRef.current.liked) ||
      listsDiffer(disliked, loadedRef.current.disliked));

  async function handleSave() {
    if (saving) return;
    setSaving(true);
    try {
      const data: Preferences = { liked, disliked };
      await api.putPreferences(data);
      loadedRef.current = data;
      toast("已保存,推荐将按新档案更新", "success");
    } catch (err) {
      toast(
        err instanceof ApiError && err.message ? err.message : "保存失败,重试",
        "error",
      );
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <SectionLoading />;
  if (error)
    return <SectionLoadError message="加载偏好失败" onRetry={() => void reload()} />;

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void handleSave();
      }}
      className="flex flex-col gap-5"
    >
      <div className="flex flex-col gap-2">
        <Label className="text-[0.95rem]">喜欢吃</Label>
        <TagPicker
          value={liked}
          onChange={setLiked}
          suggestions={suggestions}
          placeholder="例如:南瓜、苹果、西兰花"
          hint="宝宝明显喜欢的食材,推荐时优先安排"
        />
      </div>
      <div className="flex flex-col gap-2">
        <Label className="text-[0.95rem]">不太喜欢</Label>
        <TagPicker
          value={disliked}
          onChange={setDisliked}
          suggestions={suggestions}
          placeholder="例如:胡萝卜、芹菜"
          hint="接受度不高的食材,推荐时减少频次"
        />
      </div>
      <div className="flex justify-end">
        <SaveButton saving={saving} canSave={isDirty} />
      </div>
    </form>
  );
}

/* ------------------------------------------------- 4. 已尝试食材 (只读) */

const TRIED_STATUS_LABEL: Record<TriedIngredient["status"], string> = {
  observing_3d: "观察中",
  cleared: "已适应",
  had_reaction: "有反应",
};

const TRIED_STATUS_TONE: Record<
  TriedIngredient["status"],
  { dot: string; text: string; chip: string }
> = {
  observing_3d: {
    dot: "bg-amber-500",
    text: "text-amber-700",
    chip: "bg-amber-500/12",
  },
  cleared: {
    dot: "bg-secondary",
    text: "text-secondary",
    chip: "bg-secondary/12",
  },
  had_reaction: {
    dot: "bg-destructive",
    text: "text-destructive",
    chip: "bg-destructive/10",
  },
};

function TriedSection({
  ingredients,
  namesLoading,
}: {
  ingredients: Map<number, string>;
  namesLoading: boolean;
}) {
  return (
    <SectionCard
      icon={
        <Utensils className="size-5" strokeWidth={2.2} aria-hidden="true" />
      }
      title="已尝试食材"
      description="系统自动记录,展示每样食材的最新观察状态"
    >
      <TriedBody ingredients={ingredients} namesLoading={namesLoading} />
    </SectionCard>
  );
}

function TriedBody({
  ingredients,
  namesLoading,
}: {
  ingredients: Map<number, string>;
  namesLoading: boolean;
}) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [items, setItems] = useState<TriedIngredient[]>([]);

  const reload = useCallback(async () => {
    setLoading(true);
    setError(false);
    try {
      const data = await api.getTriedIngredients();
      // Sort by first_tried_date desc (most recent first). Stable on equal
      // dates via ingredient_id asc so the order never flickers between renders.
      const sorted = [...data].sort((a, b) => {
        if (a.first_tried_date !== b.first_tried_date) {
          return a.first_tried_date < b.first_tried_date ? 1 : -1;
        }
        return a.ingredient_id - b.ingredient_id;
      });
      setItems(sorted);
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void reload();
  }, [reload]);

  // Hold the skeleton until both the rows + the name map resolve, so we never
  // flash "#1" placeholders before ingredient names are in.
  if (loading || (items.length > 0 && namesLoading)) return <SectionLoading />;
  if (error)
    return (
      <SectionLoadError
        message="加载已尝试食材失败"
        onRetry={() => void reload()}
      />
    );

  if (items.length === 0) {
    return (
      <div className="flex flex-col items-center gap-2 rounded-2xl bg-muted/40 px-5 py-8 text-center">
        <Leaf className="size-6 text-secondary" strokeWidth={2} aria-hidden="true" />
        <p className="text-sm font-medium text-foreground">还没有尝试记录</p>
        <p className="text-xs text-muted-foreground">
          反馈「已尝试」的食材会出现在这里,方便观察 3 天
        </p>
      </div>
    );
  }

  return (
    <ul className="flex flex-col divide-y divide-border" aria-label="已尝试食材列表">
      {items.map((it) => {
        const name = ingredients.get(it.ingredient_id);
        const tone = TRIED_STATUS_TONE[it.status];
        return (
          <li
            key={it.ingredient_id}
            className="flex items-center justify-between gap-3 py-3"
          >
            <div className="flex min-w-0 flex-col gap-0.5">
              <span className="truncate text-sm font-medium text-foreground">
                {name ?? `#${it.ingredient_id}`}
              </span>
              <span className="text-xs text-muted-foreground">
                {formatDate(it.first_tried_date)} 首次尝试
              </span>
            </div>
            <span
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold",
                tone.chip,
                tone.text,
              )}
            >
              <span
                aria-hidden="true"
                className={cn("size-1.5 rounded-full", tone.dot)}
              />
              {TRIED_STATUS_LABEL[it.status]}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

/* ----------------------------------------------------------- hooks/utils */

/**
 * Fetches the ingredient master list ONCE per `/profile` mount (called from
 * the top-level `ProfileEdit`) and exposes:
 *   - `suggestions`: list of names (TagPicker autocomplete source, threaded
 *     into the allergen + preference pickers)
 *   - `ingredients`: id→name map (threaded into TriedSection for name lookup)
 *   - `loading`     : true until the first fetch settles
 *
 * This is the single fetch site for `GET /api/ingredients` on the profile
 * page — exactly one network call per mount.
 */
function useIngredientNames(): {
  suggestions: string[];
  ingredients: Map<number, string>;
  loading: boolean;
} {
  const [list, setList] = useState<Ingredient[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const data = await api.getIngredients();
        if (cancelled) return;
        setList(data);
      } catch {
        // Non-fatal: TagPicker still works free-text, tried list falls back
        // to "#id" labels.
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const ingredients = useMemo(() => {
    const m = new Map<number, string>();
    for (const i of list) m.set(i.id, i.name);
    return m;
  }, [list]);

  const suggestions = useMemo(() => list.map((i) => i.name), [list]);

  return { suggestions, ingredients, loading };
}

/** Order-insensitive list comparison — used for dirty detection per section. */
function listsDiffer(a: string[], b: string[]): boolean {
  if (a.length !== b.length) return true;
  const sb = new Set(b);
  for (const v of a) if (!sb.has(v)) return true;
  return false;
}

/** Today's date as YYYY-MM-DD (local) — caps the date input. */
function todayIso(): string {
  const d = new Date();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${mm}-${dd}`;
}

/** "7月8日" — readable Chinese date label for tried-ingredient rows. */
function formatDate(iso: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!m) return iso;
  return `${Number(m[2])}月${Number(m[3])}日`;
}
