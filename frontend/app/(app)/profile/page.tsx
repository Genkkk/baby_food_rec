"use client";

import { useRouter } from "next/navigation";
import { CircleAlert, RefreshCw } from "lucide-react";

import { useBabyCtx } from "@/lib/baby-context";
import { LoadingSpinner } from "@/components/nav/loading-spinner";
import { CreateBabyForm } from "@/components/profile/create-baby-form";
import { ProfileEdit } from "@/components/profile/profile-edit";

/**
 * `/profile` — first-run onboarding + profile edit surface (P5c Tasks 2 + 3).
 *
 * Reads the SHARED baby context (`useBabyCtx`) — the same instance the `(app)`
 * layout's no-baby gate reads (P5c final-review fix C1). One shared fetch
 * instead of two, and a successful `CreateBabyForm` create flips the gate to
 * pass before `router.push("/")` lands the user on today.
 *
 * Four branches over `useBabyCtx()`:
 *   - loading → reused warm spinner
 *   - error   → 「加载失败」 + retry (real failure, distinct from "no baby")
 *   - baby===null → `<CreateBabyForm onCreated={() => router.push("/")} />`
 *   - baby present → `<ProfileEdit baby={baby} onUpdated={refetch} />`
 *
 * This route is the one surface the app-shell no-baby gate keeps reachable, so
 * the create form can always render regardless of `baby` state.
 */
export default function ProfilePage() {
  const router = useRouter();
  const { baby, loading, error, refetch } = useBabyCtx();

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

  return <ProfileEdit baby={baby} onUpdated={refetch} />;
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
