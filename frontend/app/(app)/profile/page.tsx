"use client";

import { useRouter } from "next/navigation";
import { CircleAlert, RefreshCw } from "lucide-react";

import { useBaby } from "@/lib/use-baby";
import type { Baby } from "@/lib/types";
import { LoadingSpinner } from "@/components/nav/loading-spinner";
import { CreateBabyForm } from "@/components/profile/create-baby-form";

/**
 * `/profile` — first-run onboarding surface (P5c Task 2).
 *
 * Three branches over `useBaby()`:
 *   - loading → reused warm spinner
 *   - error   → 「加载失败」 + retry (real failure, distinct from "no baby")
 *   - baby===null → `<CreateBabyForm onCreated={() => router.push("/")} />`
 *   - baby present → minimal placeholder (Task 3 replaces with `<ProfileEdit>`)
 *
 * This route is the one surface the app-shell no-baby gate keeps reachable, so
 * the create form can always render regardless of `baby` state.
 */
export default function ProfilePage() {
  const router = useRouter();
  const { baby, loading, error, refetch } = useBaby();

  if (loading) return <LoadingSpinner label="正在加载宝宝档案…" />;

  if (error) {
    return (
      <ProfileErrorState
        message={
          error.message || "网络异常,请稍后重试"
        }
        onRetry={refetch}
      />
    );
  }

  if (baby === null) {
    return <CreateBabyForm onCreated={() => router.push("/")} />;
  }

  return <ProfilePlaceholder baby={baby} />;
}

/**
 * Minimal placeholder for the baby-exists branch (Task 2 scope). Task 3 swaps
 * this for the full `<ProfileEdit>` UI (allergens / preferences / tried).
 */
function ProfilePlaceholder({ baby }: { baby: Baby }) {
  return (
    <section className="mx-auto w-full max-w-md">
      <header className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-primary/14 via-primary/5 to-background px-6 py-8 text-center ring-1 ring-primary/10">
        <h1 className="text-xl font-bold tracking-tight text-foreground">
          宝宝档案
        </h1>
        <p className="mt-1 text-xs text-muted-foreground">
          即将在下一步完善
        </p>
      </header>
      <div className="-mt-4 rounded-3xl bg-card px-6 py-6 shadow-[0_10px_40px_-18px_rgba(28,25,23,0.18)] ring-1 ring-foreground/5">
        <dl className="flex flex-col divide-y divide-border">
          <Row label="昵称" value={baby.name} />
          <Row label="出生日期" value={baby.birth_date} />
          <Row
            label="月龄"
            value={`${baby.age_months} 个月`}
          />
          <Row
            label="性别"
            value={
              baby.gender === "male"
                ? "男孩"
                : baby.gender === "female"
                  ? "女孩"
                  : "未填写"
            }
          />
        </dl>
      </div>
    </section>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-4 py-3">
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="text-sm font-medium text-foreground">{value}</dd>
    </div>
  );
}

/** Centered error state — mirrors the today page's error vocabulary. */
function ProfileErrorState({
  message,
  onRetry,
}: {
  message: string;
  onRetry: () => void;
}) {
  return (
    <div className="flex flex-col items-center justify-center gap-4 px-6 py-20 text-center">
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
        <p className="text-base font-semibold text-foreground">加载失败</p>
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
