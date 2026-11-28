# TinyTable 🥣 (v3 — the agentic rebuild)

**Pip sets the table: today's baby meals, how to make them, and how eating went — planned by an agent, guarded by pediatric rules.**

TinyTable is the overseas rebuild of the original Chinese-market 辅食推荐 app
(`frontend/` + `backend/`, kept for reference): a complete web product for
US / UK / EU / AU families. Product docs live in
[`docs/product/`](../docs/product/) — start with
[`05-agentic-ux-brief.md`](../docs/product/05-agentic-ux-brief.md), the v3
design brief this app is built against.

## The three jobs

1. **Know today's menu** — `/today`: four meals on a soft timeline, each with
   Pip's one-line "why", a first-taste sticker, and a one-tap
   **How did it go** (loved it · tried some · not today).
2. **Know how to make it** — `/cook/[id]`: focused cook mode with an
   ingredient checklist, big step cards, per-step timers, and the safety
   section (engine verdict verbatim, source badges).
3. **Know how eating's been going** — `/journal`: a week of stamped faces,
   Pip's insights, the allergen map, and a printable pediatrician summary.

## The agent (Pip)

A round chick that plans, watches the clock and the allergen calendar,
nudges (at most one note at a time), and takes requests in the chat:

```
parent sentence  ->  DeepSeek parses INTENT ONLY (strict JSON)
                 ->  rules engine filters a safe candidate pool
                 ->  deterministic selection inside that pool
                 ->  DeepSeek may narrate the result
```

The model never names a recipe, never bypasses a redline, and cannot log a
reaction without the parent confirming. Without a key, a keyword parser
yields the same intent shape. Swaps re-run the planner; logs and reactions
reshape tomorrow's plan; everything is undoable.

## Design language: v5 "Daylight"

Spec: [`docs/product/09-design-v5-daylight.md`](../docs/product/09-design-v5-daylight.md).
Calm, trustworthy, native-feeling on the web: a neutral daylight canvas,
white surfaces, one basil accent, Outfit headings + Geist text, large titles,
inset grouped lists, bottom sheets (drag to dismiss), spring feedback via
Motion, Phosphor icons. Color comes from the food art, not the chrome.
Five tabs (Today, Week, Foods, Progress, Me) plus one "Ask Pip" entry point;
cook mode is an immersive dark room. Primitives live in `src/components/ds`
(living styleguide at `/styleguide`); the shell in `src/components/shell`.
Safety strings stay verbatim in `Callout`s and are never cute-ified.

## Architecture

- **Next.js 16 (App Router) + React 19 + Tailwind CSS 4**, full-stack:
  static marketing + SSG pages, dynamic API routes for the agent and checkout.
- **Pure-TypeScript domain core** in `src/lib/domain/` — zero framework
  imports, fully unit-tested:
  - `safety.ts` — the redline engine (runs before + after planning)
  - `agent.ts` — slot-based planner: filter → score → day constraints → guardrail
  - `agent_intents.ts` — Pip's intent parsing + deterministic resolver
  - `nudges.ts` — the 7-priority proactive note builder
  - `allergens.ts` — Big-9 introduction scheduler + observation windows
  - `tracking.ts` — the Journal maths (week strip, streaks, insights, learning)
  - `adjust.ts` / `billing.ts` / `llm.ts` — plan adjustment, tiers, narration
- **Client state v2** (`src/lib/app-state.tsx`): one localStorage document —
  profile, plan, meal logs, exposures, pantry, entitlement — with a v1
  migration path. Baby data never leaves the device; the server sees only
  plan/agent requests.
- **Art** (`src/components/food-art`, `src/components/shell/logo.tsx`): Logo, FoodArt (bespoke art for every ingredient id), MealArt, MealSlotIcon,
  LogFace.
- **Payments:** `/api/checkout` is a Stripe-ready boundary (v3 simulates
  payment; swap in Stripe touches one file).

## PWA — installable, offline at the table, gentle reminders (TT-01)

TinyTable is an installable web app. No account, no push server: everything
below runs on the device.

- **`public/manifest.webmanifest`** — name TinyTable, `start_url` `/today`,
  standalone display, cream (`#FFF9F0`) theme, `any` + `maskable` icons.
- **`public/sw.js`** — a dependency-free service worker (`src/lib/pwa.ts`
  registers it in production only):
  - *install*: precaches the app shell (`/`, `/today`, `/journal`,
    `/explore`, `/me`, `/styleguide`) plus the manifest and icons.
  - *navigations* (and Next's full RSC navigations): network first, then the
    last-seen copy — every page she has opened once opens offline. An
    unvisited page gets a small "You're offline → Today" fallback, never a
    dead end.
  - `/_next/static` and other static assets: stale-while-revalidate (bounded,
    so old deploys' chunks fall out).
  - `/api/*` is never touched: `/api/plan` stays network-only and
    `use-planner` falls back to the on-device planner (TT-08); `/api/agent`
    and `/api/checkout` are never cached.
  - `skipWaiting` + `clients.claim`; caches are namespaced by `VERSION`.
- **Icons** — `public/icons/*` are rendered from the mascot itself:
  `node scripts/make-icons.mjs` (Playwright's chromium headless shell) draws
  `<Pip mood="happy">` on a butter rounded square at 192/512 (`any`),
  full-bleed `maskable` versions inside the 80 % safe zone, the 180px
  `apple-touch-icon.png` and `favicon.ico`. Re-run it whenever Pip changes.
- **Reminders (opt-in, off by default)** — Me → *Gentle reminders*: three
  toggles (Breakfast 7am · Lunch 11:30am · Dinner 5:30pm — the Today
  timeline's windows). The first switch asks the browser for notification
  permission; `<PwaRegister/>` mirrors today's meal names to
  `localStorage["tinytable.today"]` and posts the schedule to the service
  worker, which shows a local notification ("Lunchtime — Sweet potato & cod
  purée is on the table.") at the window start. Honest limits: this works
  **only while TinyTable is open or installed** (there is no push server);
  the page re-posts every 10 minutes and when it becomes visible, a slot
  never rings twice a day, and nothing rings while she is looking at the app
  (Today's nudge rail already speaks). Periodic Background Sync is registered
  where it exists (Chrome, installed apps). On iOS, notifications only work
  once the app is on the home screen — the Me copy says so.
- **Install card** — `<InstallCard/>` renders only after the browser fired
  `beforeinstallprompt` (never on iOS Safari, never when installed) and
  stays quiet for the session once dismissed.

### Mounting (app/layout.tsx)

```tsx
import { PwaRegister } from "@/components/pwa/pwa-register";

export const metadata: Metadata = {
  // …existing fields…
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, title: "TinyTable", statusBarStyle: "default" },
  icons: { icon: "/icons/icon-192.png", apple: "/icons/apple-touch-icon.png" },
};

export const viewport: Viewport = {
  // …existing fields…
  viewportFit: "cover",
};

<AppStateProvider>
  <PwaRegister /> {/* registers the SW, mirrors today's meals, schedules reminders */}
  {children}
</AppStateProvider>
```

Raw HTML equivalent: `<link rel="manifest" href="/manifest.webmanifest">`,
`<meta name="theme-color" content="#FFF9F0">`,
`<meta name="apple-mobile-web-app-capable" content="yes">`,
`<meta name="apple-mobile-web-app-title" content="TinyTable">`,
`<meta name="apple-mobile-web-app-status-bar-style" content="default">`,
`<link rel="apple-touch-icon" sizes="180x180" href="/icons/apple-touch-icon.png">`.

`<InstallCard/>` goes wherever the day-1 aha happens (Today, below the praise
card) or in Me; `<ReminderSettings/>` is a Me section card.

### Testing the offline behaviour

The service worker only registers from a production build (`next dev`
rebuilds chunks on every edit and a stale shell cache would shadow them):

```bash
npm run build && npm start          # http://localhost:3000
```

Then in Chrome DevTools → Application: *Service workers* (Offline checkbox),
*Cache storage* (`tinytable-v1-pages` / `tinytable-v1-assets`) and
*Notifications* (allow, switch Lunch on, move the clock).
`src/components/pwa/sw.test.ts` runs `public/sw.js` inside a fake
service-worker context (controllable clock, caches, IndexedDB) so the caching
and reminder logic is covered without a browser.

## Run it

```bash
cd web
npm install
npm run dev        # http://localhost:3000
npm test           # 208 tests: domain, tracking, components
npm run build      # production build
```

Optional: set `DEEPSEEK_API_KEY` (+ `DEEPSEEK_BASE_URL`, `DEEPSEEK_MODEL`) in
`web/.env.local` to let the model parse intents and narrate replies. Without
a key everything works with the keyword fallback.

## Test coverage

- `safety.test.ts` — every redline, age gating, allergen blocking, choking
  shapes, unknown-ingredient defense, warnings
- `agent.test.ts` / `adjust.test.ts` — slot filling, ≤1 new allergen/day,
  diet styles, variety, cooldowns, pantry scoring, swaps, determinism
- `agent_intents.test.ts` — all 16 intents, confirmation gating for
  reactions, can-eat answers from the real engine
- `nudges.test.ts` — priority ordering, quiet-when-quiet, quota gating
- `tracking.test.ts` — 73 tests: week maths across time zones, slot states,
  streaks, insights, learning thresholds
- component suites — onboarding consent gating, paywall checkout, meal card
  logging, log sheet fields, explore lookup, journal flows
