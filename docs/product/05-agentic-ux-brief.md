# TinyTable v3 — Agentic UX & Product Design Brief

> Doc: `docs/product/05-agentic-ux-brief.md` · Version: v3.0 · Date: 2026-11-23 · Status: build in progress
> Supersedes the "warm editorial" design system in [02-prd.md](02-prd.md) §6. The safety engine, planner, allergen scheduler and billing model referenced there are unchanged; this brief redefines everything the parent sees and how the product behaves.

## 0. What we are building, in one paragraph

TinyTable is a tiny helper that **sets the table for a baby's first foods**. A parent opens the app and the day is already planned: four meals on a cute table, each with a one-line "why", a **How to make** and a one-tap **How did it go**. A little chick named **Pip** is the agent: it plans, watches the clock and the allergen calendar, nudges when something needs a decision, answers questions ("can she have strawberries?"), and takes actions on request ("swap lunch", "we have zucchini", "he hated it") — always inside the safety engine, always in one tap, always undoable. Three jobs, three surfaces: **Today** (what's on the table), **Cook** (how to make it), **Journal** (how eating has been going).

## 1. Agentic principles (the contract for every screen)

1. **Answer first, controls second.** No screen opens on a form or a "Generate" button. The plan for today exists the moment onboarding ends; swaps, logging and adjustments are reactions to what the parent does, never prerequisites.
2. **One tap for the 90% path.** Logging a meal = one of three faces. Opening a recipe = one tap. Swapping = one tap (Pip picks). Everything else is optional.
3. **Pip does the work and shows it.** Every agent action produces a visible, plain-language result card: what changed, why, and an **Undo**. Nothing changes silently.
4. **Proactive, never noisy.** Pip surfaces at most **one** note at a time on Today (the highest-priority nudge), and only when there is a real decision or a celebration. Quiet is the default.
5. **Learn and remember.** Logs become preferences (loved ≥ 2 → like; refused ≥ 2 → dislike / rest the food), preferences shape the next plan, and the parent can see and edit what Pip learned.
6. **Safety is plain, never cute.** Kawaii lives in the chrome (mascot, colours, stickers, motion). Safety verdicts, redlines, allergen states and emergency copy are always literal, sourced (AAP/NHS/FDA/WHO/LEAP badges) and unabbreviated. The model never picks recipes (rules first, AI second, guardrail last).
7. **No dead ends.** Empty slots explain the binding filter and offer the next best action; quota walls show the plan that already exists; errors keep saved data.
8. **On device, by default.** Baby data stays in localStorage; the server sees only what a plan/agent request needs. Consent at onboarding, one-tap wipe in Me.

## 2. Who we are talking to, and how Pip sounds

Parents (mostly mums, 25–38) of 6–24-month-olds, phone in one hand, baby on the hip, often at 6 a.m. or 11:30 a.m. They want **reassurance + a decision**, not a course.

**Pip's voice:** warm, brief, specific, cheerful without exclamation overload. Speaks like a friend who already did the shopping list. Never preachy, never clinical, never medical. Examples:

| Situation | Pip says |
|---|---|
| Morning | "Morning! Milo's table is set — 4 meals, 2 iron-rich, a first taste of egg at lunch." |
| Swap | "Lunch is now salmon & sweet potato mash. It's an iron-rich pick and you have everything." |
| Refusal | "Noted — broccoli gets a rest for a bit. I'll try it in a new combo next week." |
| Allergen verdict | "Egg went well twice? I'll mark it cleared and keep it in rotation 2–3 times a week." |
| Safety block | "Honey is off the table before 12 months (infant botulism risk). — FDA/AAP" (verbatim from the engine) |
| Quota (free) | "Today's free plan is already on the table. Go Pro for unlimited plans, swaps and the pantry planner." |

Safety strings produced by the engine (`SafetyVerdict.messages/warnings`, `slotNotes`) are rendered **verbatim** and never reworded by Pip.

## 3. Information architecture

```
/                  Landing (marketing + "Can baby eat X?")  → profile exists? redirect /today
/onboarding        3 conversational steps with Pip → /today (plan auto-generated)
/today             HOME · Today's table (know today's menu)
/cook/[recipeId]   Cook mode (how to make) · ?slot=&date=
/journal           Journal: week strip, insights, add a meal (track recent eating)
/allergens         Allergen map (9 stickers, observation windows, Pro scheduler)
/explore           Library, search, "Can baby eat X?"
/recipes/[id]      Recipe detail (read) · "Cook this" → /cook/[id]
/pantry            What's in the house (Pro planner lives here)
/me                Baby profile, settings, Pro, privacy, pediatrician summary
/pricing           Pro (also a sheet from anywhere)
/styleguide        Dev-only component sheet (noindex)
```

**Tab bar (5):** Today · Journal · **Pip (centre, round, opens the agent chat)** · Explore · Me. Cook mode is a focused mode (no tab bar), reached from a meal card.

**Universal agent surfaces:** the Pip centre button (everywhere in the app) and **one** proactive note slot on Today (`<NudgeRail/>`).

## 4. Screen specifications

### 4.1 Today (`/today`) — "what's on the table?"
- **Header:** greeting by time of day + baby name + age in months (and days in the first year) + stage sticker. Soft sunrise blob behind it. Pip (mood by time: wave in the morning, happy by day, sleepy after 19:00) sits on the header with a one-line bubble (the day summary in Pip's voice, or the first-run welcome).
- **Day summary strip:** meals planned · iron-rich count · first taste badge (lilac sticker) · "free plan used" chip for free users.
- **Praise card (reward):** the moment every planned meal of the day is logged, `<PraiseCard/>` appears above the nudge slot — Pip excited, a confetti burst, and the streak sticker (1 *Full day* · 2 *Two in a row* · 3 *Hat-trick* · 5 *Five streak* · 7 *Golden week* · 14 *Fortnight* · 30 *Monthly star*), plus how many days until the next sticker. Dismissed once per day. The Journal keeps the collected stickers ("Streak stickers" row, with locked ones as goals).
- **Praise card (reward):** the moment every planned meal of the day is logged, `<PraiseCard/>` appears above the nudge slot — Pip excited, a confetti burst, and the streak sticker (1 *Full day* · 2 *Two in a row* · 3 *Hat-trick* · 5 *Five streak* · 7 *Golden week* · 14 *Fortnight* · 30 *Monthly star*), plus how many days until the next sticker. Dismissed once per day. The Journal keeps the collected stickers ("Streak stickers" row, with locked ones as goals).
- **Evening routine (tomorrow, sorted):** from 16:00, once today's meals are all logged, `<TomorrowCard/>` appears below the praise card and Pip **sets tomorrow's table by itself** (same planner, dated tomorrow; free tier: that is tomorrow's 1 free plan, so the morning after never needs a generation). The card lists the four meals (How to · Swap), a **shopping list** of what the pantry lacks, grouped in supermarket order (Produce → Meat & fish → Dairy & eggs → Pantry) with check-off, "Copy list" for a partner, and "I've got them all" (moves the items into the pantry); plus **Tonight** prep hints from recipe facts ("Cook the roast tonight (40 min) and reheat tomorrow"). At midnight (or on the next open) the stored plan is promoted to today's `plan`; the list is consumed.
- **Nudge slot:** `<NudgeRail/>` renders at most one note (see §5.2).
- **Meals as a vertical timeline** in slot order (breakfast, lunch, snack, dinner). Each **MealCard** shows: slot chip (colour + icon) and time window, `<MealArt/>`, recipe name (display font), Pip's one-line reason, badges (first taste sticker, iron-rich, time), and **the log row** (three faces) when the slot's time has arrived or passed: Loved it · Tried some · Not today. Before then the row shows **How to make →** (primary) and a small **Swap** ghost button. Past slots show the stamped face (tap again to change) and a tiny "Reaction?" link when relevant.
- **Slot states:** upcoming (soft) · next (highlighted, slight lift) · logged (sticker stamped, card slightly muted) · empty (Pip explains the binding filter + "Loosen filters" action) · rejected (swap offered).
- **Footer actions:** "Ask Pip" (opens chat) and print/share (Pro). Units live in Me → Settings only (one place, no duplication).
- **First run after onboarding:** plan generates automatically; while generating, cards show a gentle skeleton with Pip "thinking". If the free quota is already used server-side, show the quota note with the existing plan untouched.
- **Under 4 months:** gentle education screen (readiness signs, WHO/AAP badges), no plan; library and "Can baby eat X?" remain.

### 4.2 Cook mode (`/cook/[recipeId]?slot=lunch`) — "how to make it"
Focused, hands-busy, high-contrast. Sticky header with `<MealArt/>`, name, total time, servings, close. Sections as **full-width cards**:
1. **You'll need** — ingredient list with `<FoodArt/>`, amount in the profile's units (other unit in parentheses), tap-to-check.
2. **Let's cook** — steps as big tappable cards that advance a progress bar; a step that mentions minutes shows a **timer chip** that starts a countdown (with a soft chime). Current step is large (18px+).
3. **Serve it safe** — texture, BLW shape tips, storage, engine warnings and source badges (verbatim).
4. **All done → How did it go?** — sticky bottom button opens the shared `<LogSheet/>`.
Uses the Wake Lock API when available; disables it on leave. Back/close preserves progress in session state.

### 4.3 Journal (`/journal`) — "how has eating been going?"
- **Week strip:** 7 columns (Mon–Sun of the current week, today highlighted), 4 slot cells per day with stamped faces; tap a cell → that day's meals; tap a logged cell → edit log.
- **This week card:** meals logged, loved %, iron-rich days, new allergens tried, streak (days with every planned meal logged).
- **Pip's notes:** 1–3 insight cards (loved foods, foods at rest, "egg cleared Tuesday", "3 days in a row logged — nice").
- **Add a meal** (bottom): ad-hoc log (slot "extra", pick foods, amount, reaction).
- **Allergen map →** link card; **Pediatrician summary** (Pro, print) link.
- Days with no logs show "Nothing logged" with "Add a meal" — never a blank page.

### 4.4 Allergen map (`/allergens`)
Nine stickers (Big-9) in a 3×3 grid: untried (dashed outline), observing (butter with countdown "1 day left"), cleared (mint with a check), reacted (berry with a cross + note), avoided (grey, "avoid"). Top: "Next up: Egg" card with a spotlight first-taste recipe and the observation explanation. **Verdict sheet:** after the window, "How did egg go?" → All good (cleared) / Reaction (berry sheet with emergency copy). Pro: 14-day introduction scheduler timeline.

### 4.5 Explore (`/explore`) and Recipe detail (`/recipes/[id]`)
- **Can baby eat X?** search at the top (answers for foods with the personal verdict: yes-from-age / not yet / avoid / choking shape).
- Filters as cute chips: stage, slot, ≤ 15 min, iron-rich, freezer-friendly, vegetarian; diet style is always applied.
- Recipe cards: `<MealArt/>`, name, time, stage sticker, personal verdict chip (Safe / First taste / Not for Milo yet).
- Recipe detail: everything in the data (both units, steps preview, tips, nutrition, source note, verdict) + **Cook this** + favourite (Pro) + "Add to today's table" (replaces a slot via the planner's safety check).

### 4.6 Pantry (`/pantry`, Pro planner; free users can browse)
Searchable food grid with `<FoodArt/>`; "Plan from my pantry" button; shopping-gap list for today's plan.

### 4.7 Me (`/me`)
Baby card (avatar colour, name, age, stage, edit), feeding approach, diet style, allergies, units, likes/dislikes Pip learned (editable), notifications (time-of-day toggles for "lunchtime" style nudges; v3 = in-app only), Pro status & pricing, privacy (data stays on device, clear all data with confirmation), pediatrician summary (Pro), disclaimer.

### 4.8 Onboarding (`/onboarding`) — 3 steps, Pip-led
1. **Who's at the table?** name + birthday (big date controls), live age/stage sticker. Future date rejected inline. < 4 months → education screen.
2. **Any food rules?** approach (purées / finger foods / a bit of both), diet style chips, allergies (Big-9 multi-select, "none" default).
3. **Units + consent.** US / metric; consent checkbox (verbatim PRD §4.4). "Set the table" → plan auto-generates → Today with Pip's welcome.
Skippable except birthday + consent. Defaults: mixed approach, no restrictions, US units.

### 4.9 Landing (`/`)
Hero: Pip setting a tiny table, "What's on your baby's table today?" + the three jobs as three illustrated steps. "Can baby eat X?" lookup. Pricing teaser. Footer disclaimer. Profile exists → `/today`.

## 5. The agent (Pip)

### 5.1 Capability matrix

| Parent says | Intent | What Pip does | Confirm? | Result card |
|---|---|---|---|---|
| "swap lunch" / "something else for dinner" | swap_slot | re-plans that slot via the planner (excluding the current pick) | no | "Lunch is now X." Undo |
| "not this" (on a card) | reject_current | marks rejected, picks an alternative, rests the food for 10 days | no | "Noted — broccoli gets a rest." Undo |
| "we have zucchini and chicken" | prefer_food | swaps the slot(s) to recipes using those foods | no | "Updated lunch with what you have." Undo |
| "no dairy today" | avoid_food | replaces meals containing the food | no | "Took dairy out of lunch and dinner." Undo |
| "start the day over" | swap_all | re-plans all slots | no | "Reworked 3 meals." Undo |
| "she loved lunch" / "he only ate half" / "refused dinner" | log_meal | writes a log for that slot (and learns) | no | "Logged: loved it." Undo |
| "rash after egg" | reaction | marks the allergen reacted → added to avoid list everywhere | **yes** | "Egg is now on the avoid list. Every plan will skip it." |
| "egg went fine" | clear_allergen | marks cleared | yes | "Egg cleared — keeping it in rotation." |
| "add strawberries to pantry" / "we're out of rice" | pantry_add / pantry_remove | updates pantry | no | "Pantry updated." Undo |
| "he hates banana" / "she loves sweet potato" | like / dislike | updates learned preferences | no | "Noted." Undo |
| "can she have strawberries?" | can_eat | answers from the safety engine for this baby (age, allergen, choking rule) + source | — | Answer bubble with food art |
| "what's for lunch?" / "why this?" | plan_question | answers from the plan / pick reason | — | Answer bubble with card |
| "help" | help | lists what Pip can do | — | Chips |
| anything else | question | asks one clarifying question with chips | — | — |

Contract: the language model **parses intent only** (strict JSON, keyword fallback); the deterministic engine resolves every action; the model may narrate. The client applies actions to local state and shows the result card.

`POST /api/agent` → `{ text, profile, plan, history, exposures, logs, pantryFoodIds }` → `{ message, intent, parsedBy, actions, needsConfirmation?, suggestions?, changes? }`.

### 5.2 Proactive notes (nudges), priority order
1. Reaction follow-up (awaiting verdict after an observation window) — "How did egg go?" [All good] [Reaction]
2. First taste today in a past slot not yet logged — "First peanut taste at lunch — how did it go?"
3. Meal time with a plan not logged (by slot window) — "Lunchtime! Sweet potato purée is on the table." [Open cook mode]
4. Pantry gap for the next meal — "You're missing 1 thing for dinner." [See pantry]
5. Food at rest — "Broccoli refused twice this week — I'll give it a rest." [Undo]
6. Allergen cleared celebration — "egg cleared!" (streaks are celebrated by the Praise card the moment a day is complete, see §4.1)
7. Quota (free, after the plan exists) — gentle Pro note.
Max one visible on Today; the rest are available in the chat as "Pip's notes".

### 5.3 Learning rules (visible, editable, conservative)
- loved ≥ 2 of a food in 14 days → liked; none ≥ 2 → disliked and rested 10 days in planning.
- A reaction → allergen group `reacted` → avoid list (every surface) until the parent clears it.
- Refused recipe (Not today) → planner cooldown 10 days (already in the engine via history "rejected").
- Every learned change appears in Journal → "Pip learned" with Undo.

## 6. Tracking model
`MealLog { id, date, mealSlot (breakfast|lunch|snack|dinner|extra), recipeId|null, foodIds, amount: loved|some|none, reaction, reactionNote?, note?, createdAt }` in `types.ts`.
State v2 keeps `logs` alongside `history`; `history` entries are still written so the existing planner's variety/cooldown logic keeps working. Week = Mon–Sun local. Insights are computed from logs + exposures only (pure functions in `tracking.ts`).

## 7. Design system — "Tiny Table" (soft, round, sticker-book)

### 7.1 Tokens (CSS variables in `globals.css` @theme; Tailwind utilities generated from them)
| Token | Value | Use |
|---|---|---|
| `--cream` | `#FFF9F0` | page background (+ faint 18px dot grid at 6% cocoa) |
| `--cream-deep` | `#FBEEDC` | section alt background, chips |
| `--paper` | `#FFFFFF` | cards, sheets |
| `--cocoa` | `#3F2E27` | primary text, outlines |
| `--cocoa-soft` | `#6B564D` | secondary text |
| `--cocoa-faint` | `#9C8A80` | tertiary, placeholders (≥ 4.5:1 on cream) |
| `--peach` `--peach-deep` `--peach-soft` | `#FF8A5B` `#E8602F` `#FFE4D6` | primary action, lunch, highlights (cocoa text on peach) |
| `--butter` `--butter-deep` `--butter-soft` | `#FFD66B` `#A86B00` `#FFF1C9` | today, breakfast, observing, Pip's body, "tried some" |
| `--mint` `--mint-deep` `--mint-soft` | `#8FDDB9` `#1E7F5C` `#DDF6EA` | safe / success / cleared / snack |
| `--sky` `--sky-deep` `--sky-soft` | `#9ED5FF` `#2563A8` `#E3F2FF` | info, BLW, dinner, "not today" |
| `--berry` `--berry-deep` `--berry-soft` | `#FF7A90` `#C4304F` `#FFE3E8` | reaction / danger, and "loved it" (pink = love) |
| `--lilac` `--lilac-deep` `--lilac-soft` | `#C9B6FF` `#5B3FC4` `#EEE7FF` | allergens, first taste, dinner alt |
| `--line` / `--line-strong` | `#F0E2D2` / `#E2CFB8` | hairlines / sticker borders |

**Type:** display `Baloo 2` (headings, numbers, buttons; 600–800), body `Nunito` (400/600/700/800). Scale: 12 / 13 / 15 (body) / 17 / 20 / 24 / 30 / 38. Line-height 1.5 body, 1.15 display. Tabular numbers for times/ages.
**Shape:** cards radius 28px; buttons/chips 999px; sheets top radius 32px; inputs 18px. Sticker = 2px white border + 2px soft shadow + optional ±2–3° rotation (decorative labels only).
**Depth:** solid offset shadows (`0 4px 0`) on buttons, always the **darker shade of the button's own colour** (peach → peach-deep, mint → mint-deep …), never grey; cards `0 6px 0 rgba(63,46,39,.05), 0 12px 28px rgba(63,46,39,.06)`. Pressed = translateY(4px), shadow 0 (the button "sits down" on its edge).
**Illustration style (Duolingo-grade):** characters and food are **bold and saturated** (`#FFC93C` butter, `#FF7A45` peach, `#4ED29A` mint, `#6FC3FF` sky, `#FF5C78` berry, `#A895FF` lilac), outlined in a **darker shade of their own fill** (never black), with **two-tone shading** (a darker crescent lower-right + one white highlight) and almost no micro-detail; glyphs fill ~80% of the 96-box so they read at 24px. Pip: one round body, **big white eyes with glinting pupils**, lighter belly, tiny orange feet, amber tone-on-tone outline. The soft pastel UI is the stage; the art is the punch.
**Motion (benchmark: Duolingo):** UI transitions stay under 300 ms with a strong ease-out (`cubic-bezier(.23,1,.32,1)`); entrances and feedback use a **spring** (`cubic-bezier(.34,1.56,.64,1)`, slight overshoot) and never start from scale(0) (0.95 + fade). **Pip is alive everywhere**: breathes (3.4 s), blinks (5.2 s), looks around (7 s); excited/wave Pips hop once with squash-and-stretch. Lists stagger in (Today's table, 50 ms steps); log faces **stamp** with overshoot; checklist ticks draw on and the box hops; buttons press down on their edge; the tab-bar Pip squashes on tap; nudges and chat bubbles pop in; celebrations use a **radial confetti burst** (`<Confetti/>`, 12–24 pieces, palette colours, deterministic). Idle motion belongs to Pip only; nothing else moves on its own. Haptic `navigator.vibrate(8)` on log taps. All of it is disabled under `prefers-reduced-motion`.
**Touch:** min 44px targets; sticky bottom actions; safe-area insets.
**Accessibility:** AA contrast on all text (cocoa on cream/white/peach/mint/butter/sky/lilac-soft; deep tones for small text on soft backgrounds); focus ring 3px peach; headings hierarchical; every icon button has aria-label; sheets trap focus; live region for agent replies.

### 7.2 Components (`web/src/components/ui/*`)
`Button` (primary peach / secondary paper / ghost / mint / berry; sm md lg; icon; full), `IconButton`, `Card` (+ `CardTitle`), `Chip` (tone), `Sticker` (rotated label), `Sheet` (bottom sheet, focus trap, close on esc/backdrop), `Segmented`, `Toggle`, `Field`/`TextInput`/`Select`, `ProgressBar`, `EmptyState`, `SectionTitle`, `Stack`/`Row` helpers. Bespoke: `Pip`, `PipBubble`, `Logo`, `FoodArt`, `MealArt`, `MealSlotIcon`, `LogFace`, `SafetyChip`, `AllergenSticker`, `SourceBadge`, `AppShell` (tab bar), `MealCard`, `LogSheet`, `NudgeRail`, `PipFab`, `PipChat`.

### 7.3 Art style (SVG, no external assets)
Flat kawaii: 2.5px cocoa outline (round joins), fills from the palette, one white 60% highlight, dot eyes with a tiny glint, blush `#FF9A8B` 70%, no gradients, no text, viewBox 0 0 96 96. Foods are "food with a tiny face" only when it helps recognition (broccoli, strawberry, egg); staple shapes (rice, flour) come as bowls. MealArt = a peach-rimmed bowl/plate with up to three ingredient arts.
**Pip:** round butter-yellow chick, tiny orange beak, blush, wing nubs, tuft; moods: happy, wave, excited (sparkles), thinking (bubble with "…"), sleepy (zzz, nightcap), worried (sweat drop), cook (bib + spoon). Body doubles as the centre tab button and the chat avatar.

## 8. Safety UX rules (non-negotiable)
- Engine strings verbatim; one source badge set per redline; badge key: AAP, NHS Start4Life, FDA, WHO, LEAP/NIAID, USDA.
- First-taste meals always carry the observation reminder and a "How did it go?" action.
- Reaction flow shows the emergency copy and the educational disclaimer; removing a reaction needs a confirm that explains the implication.
- Empty slot → explain binding filter (from `plan.slotNotes`) + "Loosen filters" link to Me.
- Free tier never loses safety: tracker, reactions, lookups and the daily plan are free.

## 9. Monetization UX
Pro ("TinyTable Pro", $12.99/mo · $79.99/yr · 7-day trial) unlocks: unlimited plans/swaps/regenerations, pantry planner, allergen scheduler, pediatrician summary/print, favourites, week view. Paywalls are sheets from the moment of proven value (swap #3, pantry, scheduler, print). Copy is honest ("Demo — no card charged" on the mock checkout). Pricing is shown in a cute comparison with Pip. **Quota is per planned day, not per request day:** the free tier gets one generation for each calendar day being planned, so planning tomorrow the evening before costs tomorrow's plan, never today's.

## 10. Acceptance checklist (build gate)
- [ ] `/` → onboarding → first plan in ≤ 3 taps after step 1; plan generated automatically.
- [ ] Today shows 4 slots, reasons, badges, log rows; one-tap log works offline; Undo on every agent change.
- [ ] Cook mode: checklist, step progress, timer chips, safety section, logs the meal at the end.
- [ ] Journal: week strip stamps, summary numbers, insights, add-a-meal, allergen map link, print (Pro).
- [ ] Agent chat handles every intent in §5.1 with keyword fallback; reaction requires confirmation; nudges show at most one on Today.
- [ ] Explore "Can baby eat X?" answers with age/allergen/choking; recipe detail → Cook this.
- [ ] Me: profile edit, learned likes/dislikes editable, units toggle, clear data, Pro.
- [ ] `npm test` green (domain + new tests), `npm run build` green, Playwright screenshots of /today, /cook, /journal, chat at 390×844 reviewed.

## 11. Non-goals (v3)
Accounts/sync, push notifications, real payments, multiple babies, non-English locales, UGC, growth tracking. Keep hooks for v4 (state versioned as v2; entitlement boundary unchanged).

## 12. Team file ownership (write scopes)
| Owner | Paths |
|---|---|
| lead | `web/src/app/layout.tsx`, `globals.css`, `page.tsx`, `(app)/layout.tsx`, `styleguide/`, `components/ui/*`, `components/app-shell.tsx`, `components/source-badge.tsx`, `components/safety/*`, `lib/app-state.tsx`, `lib/format.ts`, `lib/use-planner.ts`, `lib/domain/types.ts`, `docs/product/05-agentic-ux-brief.md`, `web/README.md` |
| pip-artist | `components/pip/*`, `components/food-art/*` |
| agent-brain | `lib/domain/agent_intents.ts` (+test), `lib/domain/nudges.ts` (+test), `lib/domain/adjust.ts` (+test), `app/api/agent/route.ts`, `app/api/adjust/route.ts`, `lib/use-agent.ts`, `components/agent/*` |
| journal-keeper | `lib/domain/tracking.ts` (+test), `components/journal/*`, `app/(app)/journal/*`, `app/(app)/allergens/*` |
| today-cook | `components/today/*`, `app/(app)/today/*`, `app/(app)/cook/*` |
| shell-pages | `app/onboarding/*`, `app/(auth)`/`page.tsx` landing components `components/landing/*`, `components/onboarding/*`, `app/(app)/me/*`, `components/profile/*`, `app/(app)/pricing/*`, `components/pricing/*` |
| explorer | `app/(app)/explore/*`, `app/(app)/recipes/*`, `app/(app)/pantry/*`, `components/explore/*`, `components/recipes/*`, `components/pantry/*` |
