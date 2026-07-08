"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { CalendarDays, CircleAlert, Sparkles } from "lucide-react";

import { api, ApiError } from "@/lib/api";
import { useBabyCtx } from "@/lib/baby-context";
import { useToast } from "@/lib/toast";
import { cn } from "@/lib/utils";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

/**
 * First-run baby onboarding form (P5c Task 2).
 *
 * Three fields → `POST /api/baby` → `router.push("/")`:
 *   - 宝宝昵称   (name, required)
 *   - 出生日期   (birth_date, YYYY-MM-DD; live 月龄 badge)
 *   - 性别       (男 / 女 / 不填 — segmented radio group, optional)
 *
 * Validation: name non-empty + valid calendar date. Age outside 6–24 月龄 is
 * warned (not blocked) — the app is most useful there but a 4-month or 28-month
 * baby still deserves a profile.
 *
 * Visual vocabulary mirrors the login hero (warm blooms, bowl mark, staggered
 * login-rise entrance) so onboarding reads as the next beat of the same welcome
 * rather than a separate form system. Constrained to `max-w-md` and centered so
 * it sits comfortably inside the app shell's `max-w-5xl` content well.
 */
const GENDER_OPTIONS = [
  { value: "male", label: "男孩" },
  { value: "female", label: "女孩" },
  { value: "", label: "不填" },
] as const;

/** Target辅食 range — drives the age badge color + the out-of-range tip. */
const MIN_MONTHS = 6;
const MAX_MONTHS = 24;

export function CreateBabyForm({
  onCreated,
}: {
  /** Override the default `router.push("/")` — used by tests + future flows. */
  onCreated?: () => void;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const { refetch } = useBabyCtx();

  const [name, setName] = useState("");
  const [birthDate, setBirthDate] = useState("");
  const [gender, setGender] = useState<string>("");
  const [submitting, setSubmitting] = useState(false);
  const [attempted, setAttempted] = useState(false);

  const trimmedName = name.trim();
  const nameValid = trimmedName.length > 0;
  const dateValid = useMemo(() => isValidDate(birthDate), [birthDate]);
  const ageMonths = useMemo(
    () => (dateValid ? computeAgeMonths(birthDate) : null),
    [birthDate, dateValid],
  );
  const inRange =
    ageMonths !== null && ageMonths >= MIN_MONTHS && ageMonths <= MAX_MONTHS;
  const canSubmit = nameValid && dateValid && !submitting;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setAttempted(true);
    if (!canSubmit) return;

    setSubmitting(true);
    try {
      await api.createBaby({
        name: trimmedName,
        birth_date: birthDate,
        // Omit gender entirely when "不填" so the backend stores null rather
        // than the literal empty string.
        ...(gender ? { gender } : {}),
      });
      // Refresh the SHARED baby context BEFORE navigating so the app-shell
      // no-baby gate (which reads the same context) sees the new baby and
      // doesn't bounce us back to /profile (P5c final-review fix C1). Must be
      // awaited: `router.push("/")` reads `baby` on the next render.
      await refetch();
      if (onCreated) onCreated();
      else router.push("/");
    } catch (err) {
      const msg =
        err instanceof ApiError && err.message
          ? err.message
          : err instanceof Error && err.message
            ? err.message
            : "建档失败,请稍后重试";
      toast(msg, "error");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="mx-auto w-full max-w-md">
      {/* Hero — warm bloom + bowl mark + 建档引导 copy */}
      <header
        className="animate-login-pop relative flex flex-col items-center overflow-hidden rounded-3xl bg-gradient-to-br from-primary/18 via-primary/6 to-background px-6 pb-12 pt-9 text-center ring-1 ring-primary/10"
        style={{ animationDelay: "60ms" }}
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-10 -right-8 size-40 rounded-full bg-primary/15 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-10 -left-10 size-36 rounded-full bg-secondary/15 blur-3xl"
        />
        <BowlMark className="relative size-20 drop-shadow-[0_6px_16px_rgba(249,115,22,0.20)]" />
        <h1 className="relative mt-4 text-[1.5rem] leading-tight font-bold tracking-tight text-foreground">
          给宝宝建档
        </h1>
        <p className="relative mt-2 text-sm leading-relaxed text-muted-foreground">
          先给宝宝建档,才能为你搭配
          <br />
          每日辅食推荐
        </p>
      </header>

      {/* Floating form card — overlaps the hero for the soft mobile-stack feel */}
      <div
        className="animate-login-rise -mt-7 rounded-3xl bg-card px-6 py-7 shadow-[0_10px_40px_-18px_rgba(28,25,23,0.18)] ring-1 ring-foreground/5"
        style={{ animationDelay: "160ms" }}
      >
        <form onSubmit={handleSubmit} className="flex flex-col gap-5" noValidate>
          {/* 宝宝昵称 */}
          <div className="flex flex-col gap-2">
            <Label
              htmlFor="baby-name"
              className="text-[0.95rem] text-foreground"
            >
              宝宝昵称
            </Label>
            <Input
              id="baby-name"
              name="name"
              type="text"
              autoComplete="nickname"
              placeholder="给宝宝起个名字"
              value={name}
              onChange={(e) => setName(e.target.value)}
              aria-invalid={attempted && !nameValid}
              className="h-13 rounded-xl text-[1rem]"
              maxLength={24}
            />
            {attempted && !nameValid && (
              <FieldTip kind="error">请输入宝宝的昵称</FieldTip>
            )}
          </div>

          {/* 出生日期 + 月龄 badge */}
          <div className="flex flex-col gap-2">
            <Label
              htmlFor="baby-birth"
              className="text-[0.95rem] text-foreground"
            >
              出生日期
            </Label>
            <div className="relative">
              <Input
                id="baby-birth"
                name="birth_date"
                type="date"
                max={todayIso()}
                value={birthDate}
                onChange={(e) => setBirthDate(e.target.value)}
                aria-invalid={attempted && !dateValid}
                className="h-13 rounded-xl text-[1rem]"
              />
              {ageMonths !== null && (
                <span
                  aria-live="polite"
                  className={cn(
                    "pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 rounded-full px-2.5 py-1 text-xs font-semibold",
                    inRange
                      ? "bg-secondary/15 text-secondary"
                      : "bg-amber-500/15 text-amber-600",
                  )}
                >
                  {ageMonths} 个月
                </span>
              )}
            </div>
            {attempted && !dateValid && (
              <FieldTip kind="error">请选择宝宝的出生日期</FieldTip>
            )}
            {dateValid && ageMonths !== null && !inRange && (
              <FieldTip kind="warn">
                推荐面向 {MIN_MONTHS}–{MAX_MONTHS} 月龄,建档后仍可使用
              </FieldTip>
            )}
          </div>

          {/* 性别 — segmented radio group */}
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
              className="grid grid-cols-3 gap-2"
            >
              {GENDER_OPTIONS.map((opt) => {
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

          {/* Primary action */}
          <button
            type="submit"
            disabled={!canSubmit}
            className="mt-1 inline-flex h-13 w-full items-center justify-center gap-2 rounded-xl bg-primary px-5 text-base font-semibold text-primary-foreground shadow-sm shadow-primary/30 transition-colors hover:bg-primary/90 active:translate-y-px disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Sparkles className="size-4" strokeWidth={2.4} aria-hidden="true" />
            {submitting ? "建档中…" : "完成建档"}
          </button>
        </form>
      </div>
    </section>
  );
}

/** Compact bowl + sprouting-leaf mark — mirrors the login hero vocabulary. */
function BowlMark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 120 120"
      role="img"
      aria-label="宝宝辅食"
      className={className}
    >
      <circle cx="60" cy="60" r="50" fill="var(--secondary)" opacity="0.12" />
      <g
        stroke="var(--primary)"
        strokeWidth="3"
        strokeLinecap="round"
        fill="none"
        opacity="0.55"
      >
        <path d="M50 36 C 46 32 54 28 50 24" />
        <path d="M70 36 C 74 32 66 28 70 24" />
      </g>
      <g fill="var(--secondary)">
        <path d="M60 58 C 52 52 44 52 40 56 C 44 64 54 66 60 60 Z" opacity="0.92" />
        <path d="M60 58 C 68 50 78 50 82 55 C 78 64 66 66 60 60 Z" opacity="0.78" />
      </g>
      <path
        d="M60 60 L 60 70"
        stroke="var(--secondary)"
        strokeWidth="3"
        strokeLinecap="round"
      />
      <ellipse
        cx="60"
        cy="70"
        rx="30"
        ry="7"
        fill="none"
        stroke="var(--primary)"
        strokeWidth="3.5"
      />
      <path
        d="M30 70 A 30 28 0 0 0 90 70 Z"
        fill="var(--primary)"
        opacity="0.18"
        stroke="var(--primary)"
        strokeWidth="3.5"
        strokeLinejoin="round"
      />
      <ellipse cx="74" cy="67" rx="5" ry="3" fill="var(--primary)" opacity="0.9" />
    </svg>
  );
}

/** Inline validation tip with two tones — matches the warm palette. */
function FieldTip({
  kind,
  children,
}: {
  kind: "error" | "warn";
  children: React.ReactNode;
}) {
  return (
    <p
      role={kind === "error" ? "alert" : undefined}
      className={cn(
        "flex items-start gap-1.5 rounded-lg px-2.5 py-1.5 text-xs leading-relaxed",
        kind === "error" && "bg-destructive/8 text-destructive",
        kind === "warn" && "bg-amber-500/8 text-amber-700",
      )}
    >
      {kind === "error" && (
        <CircleAlert className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
      )}
      {kind === "warn" && (
        <CalendarDays className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
      )}
      <span>{children}</span>
    </p>
  );
}

/** True when `value` parses to a real calendar date in YYYY-MM-DD form. */
function isValidDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!m) return false;
  const [, y, mo, d] = m;
  const dt = new Date(Number(y), Number(mo) - 1, Number(d));
  if (Number.isNaN(dt.getTime())) return false;
  // Guard against rollover (e.g. Feb 30 → Mar 2): round-trip must match.
  return (
    dt.getFullYear() === Number(y) &&
    dt.getMonth() + 1 === Number(mo) &&
    dt.getDate() === Number(d)
  );
}

/**
 * Calendar-correct month count between `birth` (YYYY-MM-DD) and today.
 * Day-of-month is respected: if today's day hasn't reached the birth day yet,
 * subtract one so "8 months + 5 days" reads as 8, "8 months + 0 days" reads as
 * 8, and "8 months - 1 day" reads as 7. Returns 0 for future dates (defensive).
 */
function computeAgeMonths(birth: string): number {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(birth);
  if (!m) return 0;
  const birthDate = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  const now = new Date();
  let months =
    (now.getFullYear() - birthDate.getFullYear()) * 12 +
    (now.getMonth() - birthDate.getMonth());
  if (now.getDate() < birthDate.getDate()) months -= 1;
  return Math.max(months, 0);
}

/** Today's date as YYYY-MM-DD (local) — caps the date input so birth can't be future. */
function todayIso(): string {
  const d = new Date();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${mm}-${dd}`;
}
