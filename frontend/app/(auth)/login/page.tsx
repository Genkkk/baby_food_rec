"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";

import { api, ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

/**
 * SMS login.
 *
 * Mobile-first (375px), Chinese copy, built on the warm design tokens. The hero
 * uses a hand-drawn bowl-and-sprout illustration to tie the orange/green brand
 * to "nourishment + growth" — the one element meant to be remembered. The form
 * floats over a soft orange bloom with a staggered CSS entrance (see
 * globals.css); tap targets are sized for one-handed phone use.
 *
 * Dev/mock mode: the backend's MockVerificationService returns the code in the
 * send response. When `code` is present we surface a subtle dev badge so login
 * is testable without real SMS — gated on the response, never unconditional.
 */
const PHONE_RE = /^1[3-9]\d{9}$/;
const CODE_COUNTDOWN_SECONDS = 60;

export default function LoginPage() {
  const router = useRouter();
  const { login } = useAuth();

  const [phone, setPhone] = useState("");
  const [code, setCode] = useState("");
  const [countdown, setCountdown] = useState(0);
  const [sending, setSending] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [devCode, setDevCode] = useState<string | null>(null);

  const countdownTimer = useRef<ReturnType<typeof setInterval> | null>(null);

  // Tick the "resend in Ns" countdown down to zero, then release the button.
  useEffect(() => {
    if (countdown <= 0) {
      if (countdownTimer.current) {
        clearInterval(countdownTimer.current);
        countdownTimer.current = null;
      }
      return;
    }
    countdownTimer.current = setInterval(() => {
      setCountdown((n) => (n <= 1 ? 0 : n - 1));
    }, 1000);
    return () => {
      if (countdownTimer.current) {
        clearInterval(countdownTimer.current);
        countdownTimer.current = null;
      }
    };
  }, [countdown]);

  const phoneValid = PHONE_RE.test(phone);
  const codeReady = code.length === 6;
  const canSendCode = phoneValid && countdown === 0 && !sending;
  const canLogin = phoneValid && codeReady && !submitting;

  function handlePhoneChange(value: string) {
    setPhone(value.replace(/\D/g, "").slice(0, 11));
    if (error) setError(null);
  }

  function handleCodeChange(value: string) {
    setCode(value.replace(/\D/g, "").slice(0, 6));
    if (error) setError(null);
  }

  async function handleSendCode() {
    if (!canSendCode) return;
    setSending(true);
    setError(null);
    try {
      const res = await api.sendCode(phone);
      setCountdown(CODE_COUNTDOWN_SECONDS);
      if (res.code) setDevCode(res.code);
    } catch (err) {
      setError(toUserMessage(err) ?? "验证码发送失败，请稍后重试");
    } finally {
      setSending(false);
    }
  }

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    if (!canLogin) return;
    setSubmitting(true);
    setError(null);
    try {
      const { token, user } = await api.login(phone, code);
      login(token, user);
      router.push("/");
    } catch (err) {
      setError(toUserMessage(err) ?? "登录失败，请稍后重试");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="relative mx-auto flex min-h-dvh w-full max-w-md flex-col bg-background">
      {/* Warm hero bloom — orange → cream, with the brand illustration */}
      <header className="animate-login-pop relative flex flex-col items-center overflow-hidden rounded-b-[2.5rem] bg-gradient-to-b from-primary/22 via-primary/8 to-background px-6 pb-10 pt-14">
        <HeroIllustration />
        <h1 className="mt-5 text-center text-[1.6rem] leading-tight font-bold tracking-tight text-foreground">
          给宝宝的每一口
          <br />
          都用心搭配
        </h1>
        <p className="mt-2 text-center text-sm text-muted-foreground">
          6–24 个月宝宝辅食智能推荐
        </p>
      </header>

      {/* Floating form card — overlaps the hero for the soft mobile stack feel */}
      <section
        className="animate-login-rise -mt-6 rounded-3xl bg-card px-6 py-8 shadow-[0_10px_40px_-18px_rgba(28,25,23,0.18)] ring-1 ring-foreground/5"
        style={{ animationDelay: "120ms" }}
      >
        <form onSubmit={handleLogin} className="flex flex-col gap-5" noValidate>
          {/* Phone — fixed +86 decoration, 11-digit China mobile */}
          <div className="flex flex-col gap-2">
            <Label htmlFor="phone" className="text-[0.95rem] text-foreground">
              手机号
            </Label>
            <div className="relative">
              <span
                aria-hidden="true"
                className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 select-none text-base font-medium text-foreground"
              >
                +86
              </span>
              <span
                aria-hidden="true"
                className="pointer-events-none absolute top-1/2 left-13 -translate-y-1/2 h-5 w-px bg-border"
              />
              <Input
                id="phone"
                name="phone"
                type="tel"
                inputMode="numeric"
                autoComplete="tel-national"
                placeholder="请输入手机号"
                value={phone}
                onChange={(e) => handlePhoneChange(e.target.value)}
                className="h-14 pl-[4.25rem] text-[1.05rem] tracking-wide rounded-xl"
                aria-invalid={phone.length > 0 && !phoneValid}
              />
            </div>
          </div>

          {/* Send-code — full width for a generous tap target at 375px */}
          <Button
            type="button"
            variant="outline"
            onClick={handleSendCode}
            disabled={!canSendCode}
            className="h-11 w-full rounded-xl border-primary/30 text-primary"
          >
            {sending
              ? "发送中…"
              : countdown > 0
                ? `${countdown}s 后重试`
                : phoneValid || phone.length === 0
                  ? "获取验证码"
                  : "请先输入正确手机号"}
          </Button>

          {/* Code — 6 digits, centered + tracked for a confident entry feel */}
          <div
            className="animate-login-rise flex flex-col gap-2"
            style={{ animationDelay: "220ms" }}
          >
            <Label htmlFor="code" className="text-[0.95rem] text-foreground">
              验证码
            </Label>
            <Input
              id="code"
              name="code"
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="\d{6}"
              placeholder="6 位验证码"
              value={code}
              onChange={(e) => handleCodeChange(e.target.value)}
              className="h-14 rounded-xl text-center text-2xl font-semibold tracking-[0.5em]"
            />
          </div>

          {/* Inline error */}
          {error && (
            <p
              role="alert"
              className="animate-login-rise rounded-lg bg-destructive/8 px-3 py-2 text-sm text-destructive"
            >
              {error}
            </p>
          )}

          {/* Primary action */}
          <Button
            type="submit"
            disabled={!canLogin}
            className="animate-login-rise h-13 w-full rounded-xl py-3.5 text-base font-semibold shadow-sm shadow-primary/30"
            style={{ animationDelay: "320ms" }}
          >
            {submitting ? "登录中…" : "登录"}
          </Button>

          <p className="text-center text-xs leading-relaxed text-muted-foreground">
            登录即代表同意
            <span className="text-foreground/70">《服务协议》</span>
            与
            <span className="text-foreground/70">《隐私政策》</span>
          </p>
        </form>

        {/* Dev/mock badge — only when the backend returns the code. Never shown
            in a production SMS path, where `res.code` is absent. */}
        {devCode && (
          <button
            type="button"
            onClick={() => setCode(devCode)}
            className="mt-4 flex w-full items-center justify-center gap-2 rounded-lg border border-dashed border-secondary/50 bg-secondary/8 px-3 py-2 text-xs text-secondary-foreground/80 transition-colors hover:bg-secondary/15"
          >
            <span className="rounded bg-secondary/80 px-1.5 py-0.5 text-[0.65rem] font-bold tracking-wide text-secondary-foreground">
              DEV
            </span>
            <span className="text-secondary">开发模式 · 验证码</span>
            <span className="font-mono text-base font-bold text-secondary">
              {devCode}
            </span>
            <span className="text-muted-foreground">（点击填入）</span>
          </button>
        )}
      </section>

      <footer className="mt-auto px-6 pt-8 pb-10 text-center">
        <p className="text-xs text-muted-foreground">
          未注册的手机号将自动创建账号
        </p>
      </footer>
    </main>
  );
}

/** Bowl + sprouting-leaf mark in the warm palette — nourishment / growth. */
function HeroIllustration() {
  return (
    <svg
      viewBox="0 0 120 120"
      role="img"
      aria-label="宝宝辅食 logo"
      className="h-24 w-24 drop-shadow-[0_6px_14px_rgba(249,115,22,0.18)]"
    >
      {/* Soft green backdrop disc — ties to the "healthy" secondary */}
      <circle cx="60" cy="60" r="50" fill="var(--secondary)" opacity="0.12" />
      {/* Steam — gentle warmth rising */}
      <g
        stroke="var(--primary)"
        strokeWidth="2.5"
        strokeLinecap="round"
        fill="none"
        opacity="0.55"
      >
        <path d="M50 34 C 46 30 54 26 50 22" />
        <path d="M70 34 C 74 30 66 26 70 22" />
      </g>
      {/* Sprout — two leaves above the bowl */}
      <g fill="var(--secondary)">
        <path d="M60 58 C 52 52 44 52 40 56 C 44 64 54 66 60 60 Z" opacity="0.92" />
        <path d="M60 58 C 68 50 78 50 82 55 C 78 64 66 66 60 60 Z" opacity="0.78" />
      </g>
      <path
        d="M60 60 L 60 70"
        stroke="var(--secondary)"
        strokeWidth="2.5"
        strokeLinecap="round"
      />
      {/* Bowl rim */}
      <ellipse
        cx="60"
        cy="70"
        rx="30"
        ry="7"
        fill="none"
        stroke="var(--primary)"
        strokeWidth="3"
      />
      {/* Bowl body */}
      <path
        d="M30 70 A 30 28 0 0 0 90 70 Z"
        fill="var(--primary)"
        opacity="0.18"
        stroke="var(--primary)"
        strokeWidth="3"
        strokeLinejoin="round"
      />
      {/* A small spoon resting on the rim */}
      <ellipse cx="74" cy="67" rx="5" ry="3" fill="var(--primary)" opacity="0.9" />
    </svg>
  );
}

/**
 * Maps an ApiError (or anything thrown) to a user-facing Chinese message.
 * Falls back to `null` when there is no clean message, so callers can supply
 * their own default. apiFetch already parses FastAPI's `{"detail": ...}`.
 */
function toUserMessage(err: unknown): string | null {
  if (err instanceof ApiError && err.message) return err.message;
  if (err instanceof Error && err.message) return err.message;
  return null;
}
