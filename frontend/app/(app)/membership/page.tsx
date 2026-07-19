"use client";

import { useEffect, useState } from "react";
import { Crown, Loader2, Receipt, Sparkles } from "lucide-react";

import { api } from "@/lib/api";
import { useMembership } from "@/lib/membership-context";
import { cn } from "@/lib/utils";
import type { Order, Plan } from "@/lib/types";
import { PricingCard } from "@/components/membership/pricing-card";
import { PaySheet } from "@/components/membership/pay-sheet";

/**
 * `/membership` — the billing-v2 upgrade surface (FE-T4).
 *
 * Two states (driven by `useMembership().isVip`):
 *
 *   FREE → hero ("升级会员,解锁更多权益") + 月卡/年卡 pricing grid +
 *          order history. CTA: 开通月卡 / 开通年卡 → opens `<PaySheet>`.
 *
 *   VIP  → richer hero (gradient + sparkle mark + 到期 label) + a status
 *          block ("剩余会员天数 N 天" + 已开通 pill) + the SAME pricing grid
 *          (CTAs switch to 续费月卡 / 续费年卡 — paying again extends the
 *          current expiry) + order history.
 *
 * Visual vocabulary REUSES the ProfileEdit system (per brief):
 *   - hero mirrors `ProfileHeader` (gradient + two blurred bloom circles +
 *     soft icon mark in a rounded-2xl tile),
 *   - status / history blocks mirror `SectionCard` (`rounded-3xl bg-card` +
 *     `ring-1 ring-foreground/5` + the `0_10px_40px_-18px` shadow),
 *   - `<PricingCard>` mirrors the same SectionCard with extra highlight cues
 *     for the recommended yearly plan.
 *
 * Pay flow:
 *   open PaySheet → createOrder → payOrder → on `status==="paid"`: toast
 *   「已开通会员,权益已生效」 + `refresh()` (re-pulls /api/membership/status,
 *   flipping the user to VIP in the nav upgrade button + quota chip +
 *   everywhere else the shared MembershipContext feeds).
 */
function daysLeft(expiresAt: string | null): number | null {
  if (!expiresAt) return null;
  const ms = new Date(expiresAt).getTime() - Date.now();
  return ms > 0 ? Math.ceil(ms / 86_400_000) : 0;
}

function expireLabel(expiresAt: string | null): string {
  if (!expiresAt) return "—";
  return new Date(expiresAt).toLocaleDateString("zh-CN", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
}

const ORDER_STATUS_LABEL: Record<Order["status"], string> = {
  pending: "待支付",
  paid: "已支付",
  cancelled: "已取消",
  refunded: "已退款",
};

const ORDER_STATUS_TONE: Record<Order["status"], string> = {
  pending: "bg-amber-500/12 text-amber-700",
  paid: "bg-secondary/12 text-secondary",
  cancelled: "bg-muted text-muted-foreground",
  refunded: "bg-destructive/10 text-destructive",
};

export default function MembershipPage() {
  const { isVip, expiresAt, plans, refresh } = useMembership();
  const [paying, setPaying] = useState<Plan | null>(null);
  const [history, setHistory] = useState<Order[] | null>(null);

  // Load order history on mount and whenever the user's tier flips (a
  // successful pay writes a new paid row, so we want to re-pull to show it).
  useEffect(() => {
    let cancelled = false;
    api
      .listMembershipOrders()
      .then((rows) => {
        if (!cancelled) setHistory(rows);
      })
      .catch(() => {
        if (!cancelled) setHistory([]);
      });
    return () => {
      cancelled = true;
    };
  }, [isVip]);

  const left = daysLeft(expiresAt);

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-5 sm:gap-6">
      <MembershipHero isVip={isVip} expiresAt={expiresAt} />

      {isVip ? <VipStatusBlock daysLeft={left} /> : null}

      {/* Pricing */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-5">
        {plans.map((p) => (
          <PricingCard
            key={p.plan_id}
            plan={p}
            highlight={p.plan_id === "yearly"}
            ctaLabel={isVip ? `续费${p.label}` : `开通${p.label}`}
            onOpen={() => setPaying(p)}
          />
        ))}
      </div>

      <OrderHistoryBlock history={history} />

      {paying && (
        <PaySheet
          plan={paying}
          onClose={() => setPaying(null)}
          onPaid={() => {
            void refresh();
          }}
        />
      )}
    </div>
  );
}

/* ----------------------------------------------------------- hero */

/**
 * Mirrors `ProfileHeader` vocabulary (gradient + two blurred blooms + a soft
 * icon mark) — but the VIP state is more celebratory: a second sparkle mark
 * sits next to the title, the gradient is one notch deeper, and the subtitle
 * surfaces the expiry date (the piece of info a paying user actually wants).
 */
function MembershipHero({
  isVip,
  expiresAt,
}: {
  isVip: boolean;
  expiresAt: string | null;
}) {
  return (
    <header
      className={cn(
        "relative overflow-hidden rounded-3xl px-5 py-6 ring-1 transition-colors sm:px-7 sm:py-7",
        isVip
          ? "bg-gradient-to-br from-primary/20 via-primary/8 to-background ring-primary/15"
          : "bg-gradient-to-br from-primary/14 via-primary/5 to-background ring-primary/10",
      )}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-8 -right-6 size-36 rounded-full bg-primary/15 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-10 -left-10 size-32 rounded-full bg-secondary/15 blur-3xl"
      />
      <div className="relative flex items-center gap-3.5">
        <span
          className={cn(
            "inline-flex size-12 items-center justify-center rounded-2xl text-primary ring-1",
            isVip
              ? "bg-primary/16 ring-primary/25"
              : "bg-primary/12 ring-primary/15",
          )}
        >
          <Crown className="size-5" strokeWidth={2.2} aria-hidden="true" />
        </span>
        <div className="flex flex-col gap-0.5">
          <h1 className="flex items-center gap-1.5 text-lg leading-tight font-bold tracking-tight text-foreground sm:text-xl">
            会员中心
            {isVip && (
              <Sparkles
                className="size-4 text-primary"
                strokeWidth={2.4}
                aria-hidden="true"
              />
            )}
          </h1>
          <p className="text-xs text-muted-foreground sm:text-sm">
            {isVip
              ? `会员有效期至 ${expireLabel(expiresAt)}`
              : "升级会员,解锁更多权益"}
          </p>
        </div>
      </div>
    </header>
  );
}

/* -------------------------------------------------------- VIP status */

/**
 * Status card shown ONLY to VIPs — surfaces the remaining days as the primary
 * number (large, tabular) and a "已开通" pill on the right. Mirrors the
 * SectionCard vocabulary but condensed (no header row — the two ends of a
 * single flex row carry the meaning).
 */
function VipStatusBlock({ daysLeft: left }: { daysLeft: number | null }) {
  return (
    <section className="rounded-3xl bg-card px-5 py-5 shadow-[0_10px_40px_-18px_rgba(28,25,23,0.18)] ring-1 ring-foreground/5 sm:px-7 sm:py-6">
      <div className="flex items-center justify-between">
        <div className="flex flex-col gap-1">
          <p className="text-sm text-muted-foreground">剩余会员天数</p>
          <p className="text-2xl font-bold tabular-nums tracking-tight text-foreground">
            {left ?? "—"}
            <span className="ml-1 text-base font-semibold text-muted-foreground">
              天
            </span>
          </p>
        </div>
        <span className="inline-flex items-center gap-1 rounded-full bg-secondary/10 px-2.5 py-1 text-xs font-semibold text-secondary ring-1 ring-secondary/25">
          <Crown
            className="size-3"
            strokeWidth={2.4}
            aria-hidden="true"
          />
          已开通
        </span>
      </div>
    </section>
  );
}

/* -------------------------------------------------------- order history */

/**
 * Order history — mirrors SectionCard vocabulary. Each row shows the plan
 * label (left) and amount + a tone-colored status pill (right). Tone mapping:
 *   paid → secondary green (positive), pending → amber (action needed),
 *   cancelled → muted (neutral), refunded → destructive (negative).
 */
function OrderHistoryBlock({ history }: { history: Order[] | null }) {
  return (
    <section className="rounded-3xl bg-card px-5 py-5 shadow-[0_10px_40px_-18px_rgba(28,25,23,0.18)] ring-1 ring-foreground/5 sm:px-7 sm:py-6">
      <div className="mb-3 flex items-center gap-2">
        <Receipt
          className="size-4 text-muted-foreground"
          strokeWidth={2.2}
          aria-hidden="true"
        />
        <h2 className="text-sm font-semibold text-foreground">我的订单</h2>
      </div>
      {history === null ? (
        <div
          className="flex items-center gap-2 text-sm text-muted-foreground"
          aria-busy="true"
          aria-live="polite"
        >
          <Loader2
            className="size-4 animate-spin"
            strokeWidth={2.4}
            aria-hidden="true"
          />
          加载中…
        </div>
      ) : history.length === 0 ? (
        <p className="text-sm text-muted-foreground">暂无订单</p>
      ) : (
        <ul className="flex flex-col divide-y divide-foreground/5">
          {history.map((o) => (
            <li
              key={o.order_no}
              className="flex items-center justify-between gap-3 py-2.5"
            >
              <span className="text-sm font-medium text-foreground">
                {o.plan_id === "yearly" ? "年卡" : "月卡"}
              </span>
              <div className="flex items-center gap-2">
                <span className="text-sm tabular-nums text-muted-foreground">
                  ¥{o.amount_fen / 100}
                </span>
                <span
                  className={cn(
                    "inline-flex items-center rounded-full px-2 py-0.5 text-[0.7rem] font-semibold",
                    ORDER_STATUS_TONE[o.status],
                  )}
                >
                  {ORDER_STATUS_LABEL[o.status]}
                </span>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
