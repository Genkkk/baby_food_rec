"use client";

import { useEffect, useState } from "react";
import { Loader2, ShieldCheck } from "lucide-react";

import { api } from "@/lib/api";
import { useToast } from "@/lib/toast";
import { Button } from "@/components/ui/button";
import type { Plan } from "@/lib/types";

/**
 * Mock-payment confirmation modal (billing v2).
 *
 * Real-gateway flow would return a `pay_url` for an external redirect; the
 * backend's mock gateway is self-service (synchronous), so this sheet performs
 * `createMembershipOrder(plan_id)` → `payOrder(order_no)` in one tap and toasts
 * the result. On `status === "paid"` the parent's `onPaid` re-pulls
 * `/api/membership/status` (flipping the user to VIP everywhere in the app).
 *
 * Modal hygiene (per task brief):
 *   - `role="dialog" aria-modal="true"` + `aria-label` describing the sheet,
 *   - Esc closes; backdrop click closes; inner card stops propagation,
 *   - body scroll lock is intentionally NOT added — the sheet is short and
 *     the parent page has no scroll-critical content behind it; the brief
 *     calls this out explicitly.
 *
 * Visual vocabulary reuses SectionCard (`rounded-3xl bg-card` + ring + soft
 * shadow) so the sheet reads as a floating card from the same system rather
 * than a generic OS-style dialog.
 */
export function PaySheet({
  plan,
  onClose,
  onPaid,
}: {
  plan: Plan;
  onClose: () => void;
  onPaid: () => void;
}) {
  const { toast } = useToast();
  const [paying, setPaying] = useState(false);

  // Esc closes. Returns a cleanup that removes the listener.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !paying) onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose, paying]);

  async function confirm() {
    if (paying) return;
    setPaying(true);
    try {
      const order = await api.createMembershipOrder(plan.plan_id);
      const res = await api.payOrder(order.order_no);
      if (res.status === "paid") {
        toast("已开通会员,权益已生效", "success");
        onPaid();
        onClose();
      } else {
        toast("支付未完成,请重试", "error");
      }
    } catch {
      toast("支付失败,请重试", "error");
    } finally {
      setPaying(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-foreground/30 px-4 pb-[env(safe-area-inset-bottom)] backdrop-blur-sm sm:items-center sm:pb-0"
      role="dialog"
      aria-modal="true"
      aria-label={`确认支付 ${plan.label}`}
      onClick={() => {
        if (!paying) onClose();
      }}
    >
      <div
        className="animate-pay-sheet-rise overscroll-contain w-full max-w-sm rounded-3xl bg-card p-6 shadow-[0_24px_64px_-20px_rgba(28,25,23,0.42)] ring-1 ring-foreground/10"
        onClick={(e) => e.stopPropagation()}
      >
        <h3 className="text-lg font-bold tracking-tight text-foreground">
          确认开通
        </h3>
        <p className="mt-1 text-sm text-muted-foreground">
          {plan.label} · {plan.period_days} 天
        </p>

        {/* Itemized amount — the ¥ glyph is smaller than the digits to emphasize
            the number rather than the currency. */}
        <p className="mt-4 flex items-baseline gap-1.5 text-4xl font-bold tabular-nums tracking-tight text-foreground">
          <span className="text-2xl font-semibold text-foreground/70">¥</span>
          {plan.price_fen / 100}
          <span className="ml-1 text-sm font-normal text-muted-foreground">
            模拟支付
          </span>
        </p>

        <div className="mt-3 flex items-center gap-1.5 text-xs text-muted-foreground">
          <ShieldCheck
            className="size-3.5 text-secondary"
            strokeWidth={2.2}
            aria-hidden="true"
          />
          演示环境,不会产生真实扣费
        </div>

        <div className="mt-6 flex flex-col gap-2">
          <Button
            variant="default"
            size="lg"
            className="h-11 w-full shadow-sm shadow-primary/30"
            disabled={paying}
            onClick={confirm}
          >
            {paying ? (
              <Loader2
                className="size-4 animate-spin"
                strokeWidth={2.4}
                aria-hidden="true"
              />
            ) : null}
            {paying
              ? "处理中…"
              : `确认支付 ¥${plan.price_fen / 100}`}
          </Button>
          <Button
            variant="ghost"
            size="lg"
            className="h-11 w-full"
            disabled={paying}
            onClick={onClose}
          >
            取消
          </Button>
        </div>
      </div>
    </div>
  );
}
