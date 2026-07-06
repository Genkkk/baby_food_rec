# P5a: Frontend Foundation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:subagent-driven-development. Use `frontend-design` skill for UI component creation. Steps use checkbox (`- [ ]`) tracking.

**Goal:** Scaffold a mobile-first Next.js frontend with a warm design system, SMS login, JWT auth, and a typed API client — the foundation P5b/P5c build pages on.

**Architecture:** Next.js 15 App Router with route groups `(auth)` (public) and `(app)` (JWT-protected). shadcn/ui components themed with warm orange/green palette. API client is a typed fetch wrapper with automatic JWT injection. AuthProvider (React Context) manages token in localStorage.

**Tech Stack:** Next.js 15, TypeScript, Tailwind CSS, shadcn/ui, React 19.

## Global Constraints

- **Use `frontend-design` skill** for all UI component creation (buttons, cards, inputs, layouts). The user explicitly requires high-quality UI, not generic AI aesthetics.
- **Responsive / multi-device (desktop + mobile BOTH first-class)**: every page adapts to phone (`<md`, 375px+) AND desktop (`md+`, 768px+). Mobile: bottom nav + single-column. Desktop: top header nav + centered max-width content (`max-w-3xl` forms/details, `max-w-5xl` card lists) + responsive grids (e.g. today page 早/午/晚/加餐 → 2×2). *(Updated per user 2026-07-07: this is a web product — both ends must work well; supersedes the earlier "desktop is a bonus" posture.)*
- Frontend code lives in `frontend/` (sibling to `backend/`).
- Node.js v25.8.0 + npm 11.11.0 available. No ALL_PROXY issue for npm (different from pip).
- Backend API at `http://localhost:8000` (dev). `NEXT_PUBLIC_API_URL` env var for prod.
- TDD where practical (Playwright E2E for login flow; component tests for auth). Visual quality verified by frontend-design.
- Opus for all subagents (core product).

---

## File Structure

```
frontend/
├── package.json
├── next.config.ts
├── tailwind.config.ts
├── tsconfig.json
├── .env.local                 # NEXT_PUBLIC_API_URL=http://localhost:8000
├── app/
│   ├── layout.tsx             # Root: html/body + fonts + AuthProvider
│   ├── globals.css            # Tailwind + CSS design-system variables
│   ├── (auth)/
│   │   └── login/
│   │       └── page.tsx       # SMS login (phone → code → JWT)
│   └── (app)/
│       ├── layout.tsx         # Auth guard + bottom navigation
│       └── page.tsx           # Today placeholder ("今日推荐" — P5b fills)
├── components/
│   └── ui/                    # shadcn/ui (button, card, input, etc.)
└── lib/
    ├── api.ts                 # Typed fetch wrapper + JWT injection
    ├── auth.tsx               # AuthProvider + useAuth hook
    └── types.ts               # API response/request types
```

---

## Task 1: Project scaffold + design system

**Goal:** Next.js project created, Tailwind + shadcn/ui initialized, warm design system applied.

**Commands:**
```bash
cd /Users/wangqin/Documents/GitHub/baby_food_rec
npx create-next-app@latest frontend --typescript --tailwind --app --no-src-dir --import-alias "@/*" --no-eslint --use-npm
cd frontend
npx shadcn@latest init -d  # defaults: Neutral base, CSS variables
```

**Design system (globals.css CSS variables):**
```css
:root {
  --primary: 25 95% 53%;           /* #F97316 warm orange */
  --primary-foreground: 0 0% 100%;
  --secondary: 142 71% 45%;        /* #22C55E healthy green */
  --secondary-foreground: 0 0% 100%;
  --background: 36 33% 98%;        /* #FFFBF5 warm white */
  --foreground: 20 14% 11%;        /* #1C1917 warm dark */
  --card: 0 0% 100%;
  --card-foreground: 20 14% 11%;
  --muted: 36 14% 92%;             /* warm gray */
  --muted-foreground: 20 5% 45%;
  --border: 30 15% 90%;            /* warm border */
  --radius: 1rem;                  /* large rounded */
}
```

**Font (app/layout.tsx):** `next/font` with Inter (Latin) + Noto Sans SC (CJK). Apply `font-sans` class to `<body>`.

**shadcn components to install:** `button card input label`.

**Verify:** `npm run build` succeeds; `npm run dev` serves at localhost:3000.

**Commit:** `feat: scaffold Next.js + design system (warm orange/green)`

---

## Task 2: API client + types

**Goal:** Typed fetch wrapper with JWT injection + TypeScript types for all API responses.

**Files:** `lib/api.ts`, `lib/types.ts`.

**Interfaces:**
```typescript
// lib/types.ts
export interface User { id: number; phone: string; nickname: string | null }
export interface Baby { id: number; name: string; birth_date: string; age_months: number; gender: string | null }
export interface Allergens { confirmed: string[]; avoidance: string[] }
export interface Preferences { liked: string[]; disliked: string[] }
export interface DailyMeals { [meal: string]: { recipe_id: number } | null }
export interface RecommendResponse { meals: DailyMeals; llm_explanation: string | null }
export interface ByIngredientsResponse extends RecommendResponse { missing: string[] }

// lib/api.ts
export class ApiError extends Error {
  constructor(public status: number, message: string) { super(message) }
}

export async function apiFetch<T>(path: string, opts?: RequestInit): Promise<T>
// Reads JWT from localStorage; injects Authorization header; throws ApiError on !ok

export const api = {
  // Auth
  sendCode: (phone: string) => apiFetch<{ sent: boolean; code?: string }>('/auth/sms/send', { method: 'POST', body: JSON.stringify({ phone }) }),
  login: (phone: string, code: string) => apiFetch<{ token: string; user: User }>('/auth/sms/login', { method: 'POST', body: JSON.stringify({ phone, code }) }),
  refresh: () => apiFetch<{ token: string }>('/auth/refresh', { method: 'POST' }),
  // Baby
  getBaby: () => apiFetch<Baby>('/api/baby'),
  createBaby: (data: { name: string; birth_date: string; gender?: string }) => apiFetch<Baby>('/api/baby', { method: 'POST', body: JSON.stringify(data) }),
  // Allergens / Preferences
  getAllergens: () => apiFetch<Allergens>('/api/baby/allergens'),
  putAllergens: (data: Allergens) => apiFetch<Allergens>('/api/baby/allergens', { method: 'PUT', body: JSON.stringify(data) }),
  getPreferences: () => apiFetch<Preferences>('/api/baby/preferences'),
  putPreferences: (data: Preferences) => apiFetch<Preferences>('/api/baby/preferences', { method: 'PUT', body: JSON.stringify(data) }),
  // Recommend
  getToday: () => apiFetch<RecommendResponse>('/api/recommend/today'),
  swap: (meal: string, exclude_recipe_id: number) => apiFetch<RecommendResponse>('/api/recommend/swap', { method: 'POST', body: JSON.stringify({ meal, exclude_recipe_id }) }),
  byIngredients: (meal: string, ingredients: string[]) => apiFetch<ByIngredientsResponse>('/api/recommend/by-ingredients', { method: 'POST', body: JSON.stringify({ meal, ingredients }) }),
  // Feedback
  feedback: (data: { recipe_id: number; status: string; rating?: string; note?: string }) => apiFetch<{ feedback_id: number; tried_new: string[]; preferences_updated: boolean }>('/api/feedback', { method: 'POST', body: JSON.stringify(data) }),
}
```

**Commit:** `feat: add typed API client + response types`

---

## Task 3: Auth (AuthProvider + login page)

**Goal:** React Context auth state + SMS login page (phone → code → JWT → redirect).

**Files:** `lib/auth.tsx` (AuthProvider + useAuth), `app/(auth)/login/page.tsx`.

**AuthProvider:**
```tsx
interface AuthState { user: User | null; token: string | null; login: (token: string, user: User) => void; logout: () => void; isLoading: boolean }
```
- `login(token, user)`: localStorage.setItem('token', token) + setState
- `logout()`: localStorage.removeItem('token') + setState + router.push('/login')
- Init: read localStorage → if token → decode exp → valid → setState; invalid → clear

**Login page UX (frontend-design drives visual):**
1. 手机号输入(11 位,`+86` 前缀固定显示)
2. "获取验证码" 按钮 → `api.sendCode(phone)` → 倒计时 60s(按钮变灰+倒计时)
3. 验证码输入(6 位数字)
4. "登录" 按钮 → `api.login(phone, code)` → 成功: `login(token, user)` + `router.push('/')`;失败: 错误提示
5. Dev 模式: mock verification 返回验证码 → 显示在 UI 上(方便测试)

**Root layout (app/layout.tsx):** wrap children in `<AuthProvider>`.

**Commit:** `feat: add AuthProvider + SMS login page`

---

## Task 4: App shell + auth guard + today placeholder

**Goal:** Protected layout (auth guard + bottom nav) + today placeholder page.

**Files:** `app/(app)/layout.tsx`, `app/(app)/page.tsx`.

**(app)/layout.tsx:**
```tsx
'use client'
import { useAuth } from '@/lib/auth'
import { redirect } from 'next/navigation'

export default function AppLayout({ children }) {
  const { token, isLoading } = useAuth()
  if (isLoading) return <LoadingSpinner />
  if (!token) redirect('/login')
  return <div className="min-h-screen pb-16">{children}<BottomNav /></div>
}
```

**Navigation (responsive — desktop + mobile, see spec §4.4):**
- Mobile (`<md`): fixed bottom nav, 3 tabs — 今日推荐(home) / 宝宝档案(user) / 按食材(search). P5a: only 今日推荐 active; others placeholders ("即将推出"/disabled, no 404 dead-ends).
- Desktop (`md+`): top header — logo + horizontal nav links (same 3 destinations, same active/placeholder rules). Content area below is centered max-width.
- Implementation: one nav with responsive variants (e.g. `BottomNav` shown `md:hidden` + `TopHeader` shown `hidden md:flex`), destinations shared. Keep DRY.

**(app)/page.tsx (today placeholder):**
```tsx
export default function TodayPage() {
  return <div className="p-4"><h1 className="text-2xl font-bold">今日推荐</h1><p className="text-muted-foreground">P5b 填充推荐内容</p></div>
}
```

**Verify:**
1. `npm run build` succeeds
2. Visit `localhost:3000` → redirected to `/login`
3. Login (phone + code from mock) → redirected to `/` → see "今日推荐" placeholder + nav (bottom on mobile, top header on desktop)
4. Refresh → still logged in (localStorage JWT)
5. Resize mobile↔desktop → nav swaps bottom↔top header, content reflows responsively

**Commit:** `feat: add app shell + auth guard + today placeholder`

---

## Definition of Done (P5a)

- `frontend/` Next.js project runs (`npm run dev`)
- Login flow: phone → SMS code (mock) → JWT → redirect to today
- Auth guard: no token → redirect login; refresh → stays logged in
- Design system: warm orange/green, large radius, CJK font — applied to all components
- `npm run build` succeeds
- Navigation visible on BOTH breakpoints: bottom nav on mobile (`<md`) + top header on desktop (`md+`); 3 tabs, 今日推荐 active
- Foundation ready for P5b (today page content + feedback) and P5c (profile + by-ingredients)

## Next Session Handoff

**To resume P5a execution in a new session:**
1. Memory files at `~/.claude/projects/.../memory/` have full project context
2. Spec: `docs/superpowers/specs/2026-07-06-p5a-frontend-foundation-design.md`
3. This plan: `docs/superpowers/plans/2026-07-06-p5a-frontend-foundation.md`
4. SDD ledger: `.superpowers/sdd/progress.md`
5. Say: "继续 P5a 执行" — the session will read memory + plan + execute via SDD (opus + frontend-design)
