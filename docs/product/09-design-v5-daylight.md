# TinyTable v5 "Daylight": frontend rebuild brief

Status: active. Supersedes `08-design-v4-kitchen-table.md` (visuals) and §7 of `05-agentic-ux-brief.md`.
Product logic, safety contracts and the domain core (`web/src/lib/**`, `web/src/data/**`, `web/src/app/api/**`) are unchanged.

## 0. Design read

> A mobile-first consumer PWA (plus SEO landing and food pages) for US moms of 6 to 24 month olds, who use it
> tired, one-handed, between other jobs. Calm, trustworthy, quietly warm. Apple-grade native feel on the web:
> large titles, inset grouped lists, bottom sheets, spring feedback. Color comes from the food, not the chrome.

Dials: `DESIGN_VARIANCE 5` (product UI, predictable), `MOTION_INTENSITY 5` (feedback, not decoration), `VISUAL_DENSITY 4`.

What v4 got wrong for her: placemats in four saturated colors fight each other, a cream + persimmon "kitchen" palette
reads as a recipe blog rather than a health tool, Pip shows up in every corner, and Today stacks 8 cards of
equal weight. v5 answers: **one accent, one hero per screen, one assistant entry point, one tap to log.**

## 1. Principles (apply in this order when they conflict)

1. **Safety is never decorative.** Safety strings render verbatim in `Callout` (warn/danger). Never truncate, restyle as cute, or paywall them.
2. **Answer first.** Every screen opens on the answer (today's meals, the food verdict, the week). No screen opens on a blank "Generate" button.
3. **One thumb.** Primary actions sit in the bottom half on phones. Targets >= 44px. Quick actions open sheets, not pages.
4. **One hero per view.** Exactly one primary (brand) button per view. Everything else is secondary/tonal/plain.
5. **Quiet chrome, colorful food.** Neutral daylight canvas, white surfaces, basil accent. Food art and the four soft slot tints are the only color fields.
6. **Motion is feedback.** Springs on state change (log, toggle, sheet). No idle loops, no bobbing, no confetti storms. `MotionConfig reducedMotion="user"` is global.
7. **Undo over confirm.** Reversible actions act immediately and offer Undo in a toast. Confirm dialogs only for destructive, irreversible actions.

## 2. Tokens (`web/src/app/globals.css`, v5 block)

Use semantic names only. Never raw hex in screens (food art excepted).

| Role | Utility | Value |
|---|---|---|
| canvas | `bg-canvas` | #F5F6F3 |
| surface | `bg-surface` | #FFFFFF |
| sunken (wells, skeleton, inactive) | `bg-sunken` | #ECEEE9 |
| text | `text-fg` / `text-fg-muted` / `text-fg-subtle` | #121614 / #464E49 / #646C67 (all AA on canvas and surface) |
| hairline | `border-hairline`, `divide-hairline`, `ring-hairline-strong` | ink at 8% / 16% |
| brand (THE accent) | `bg-brand`, `text-brand`, `bg-brand-soft`, `text-brand-fg` | basil #1D6F4F |
| warn / danger / info | `text-warn` + `bg-warn-soft`, etc. | status only |
| slots | `bg-breakfast-soft text-breakfast`, `lunch`, `snack`, `dinner` | soft halos + tag text only |

**Type.** Headings: Outfit 600 (`font-heading`). Text and numbers: Geist (`font-sans`, default). Scale utilities:
`t-display` (hero, landing only) · `t-title` 28 (page titles) · `t-headline` 20 (sections, sheet titles) ·
`t-body-strong` / `t-body` 16 · `t-callout` 15 · `t-footnote` 13 · `t-caption` 12. Numbers: `tabular`.
No uppercase tracked eyebrows. Sentence case everywhere. No em dashes in new copy (use a colon, comma or period).

**Shape.** One scale: controls `rounded-control` 14 · panels `rounded-panel` 20 · sheets `rounded-modal` 28 ·
buttons, chips, segmented, tab indicators: full pill · food art always sits on a round `Dish`.

**Elevation.** `shadow-raised` (panels, lists) · `shadow-floating` (popovers, toasts) · `shadow-modal` (sheets). Shadows are ink-tinted.

## 3. Components (`web/src/components/ds`, import from `@/components/ds`)

| Component | Use |
|---|---|
| `Button`, `ButtonLink`, `IconButton` | variants `primary` (one per view), `secondary`, `tonal`, `plain`, `danger`, `inverse`; sizes sm/md/lg; `loading`, `icon`, `trailingIcon`, `block` |
| `PageHeader` | large title page header: `overline` (date/age line, sentence case), `title`, `subtitle`, `actions` |
| `SectionHeader`, `Section` | section title with one optional text action ("See all"); vertical rhythm |
| `Panel` | the only card. tones: surface, sunken, brand, warn, danger, info, slot names |
| `List`, `ListItem` | inset grouped lists (settings, rows of meals/foods). Rows are >= 56px, whole row is the target |
| `Sheet` | bottom sheet on phones (drag to dismiss), dialog on md+. `title`, `description`, `footer`, `size="tall"` |
| `Segmented`, `Switch`, `Chip`, `Badge`, `Ring` | controls and status |
| `TextField`, `TextArea`, `SelectField`, `SearchField` | label above, hint, error below. 16px text |
| `Callout` | inline guidance; `tone="warn"/"danger"` for safety copy |
| `useToast()` | `toast.show({ message, action: { label: "Undo", onClick } })` |
| `Dish` | the plate visual for a `recipeId` or `foodId`, with an optional slot halo |
| `Skeleton`, `EmptyState`, `Stat` | loading, empty, numbers |

Icons: **Phosphor only** (`@phosphor-icons/react`, use the `XxxIcon` names; server components import from
`@phosphor-icons/react/dist/ssr`). Default 20px regular; active nav uses `weight="fill"`. No emoji as UI icons. No hand-drawn SVG icons.
Food illustrations (`components/food-art`) are content assets and stay.

## 4. Shell and information architecture

Five destinations (bottom tab bar on phones, left sidebar on md+):

| Tab | Routes | Job |
|---|---|---|
| **Today** | `/today` | what to feed now, log it in one tap, tomorrow's prep in the evening |
| **Week** | `/week` | the next 7 days, batch cooking, shopping list |
| **Foods** | `/explore`, `/foods/[id]`, `/recipes/[id]`, `/pantry` | "can my baby eat X?", recipes, cook from what you have |
| **Progress** | `/journal`, `/allergens` | how eating is going, allergen introductions, pediatrician summary |
| **Me** | `/me`, `/pricing` | baby profile, family/daycare, reminders, backup, plan |

**Ask Pip** is one entry point: the top bar button (phone) / sidebar button (desktop), opening the assistant as a tall sheet.
Pip is a voice, not a mascot sprinkled on every card: at most one Pip line per screen.
`/cook/[id]` is immersive (no chrome). Public pages (`/`, `/foods/[id]`, `/onboarding`, `/privacy`, `/s/[token]`) have their own light header.
URL slugs are unchanged (SEO, shared links, PWA start_url).

Column widths: 720px for reading/task screens, 1040px for Foods, Week and Progress on desktop.

## 5. Screen direction

* **Today.** Overline date, title "Good morning" style greeting with the baby's name. A compact 4-step day timeline
  (breakfast, lunch, snack, dinner) showing logged/next state. The **Up next** hero: large Dish, recipe name,
  one-line why, prep time, primary "How to make it", and the one-tap log row ("Loved it / Ate some / Not today").
  Other meals as a List with Dish thumbnails. ONE Pip note (top nudge) as a plain line with an action. Evening: tomorrow's prep.
  Logging is instant with an Undo toast; notes/reaction open a sheet.
* **Cook.** Immersive dark room. One step per screen, huge step number, swipe/keyboard between steps, timers, wake lock, safety section verbatim.
* **Foods.** Search-first: "Can my baby eat…" field at the top with instant answers; category chips; recipe grid with Dish art; food guide pages are editorial and SEO-friendly.
* **Progress.** One hero number (foods tried) + streak, a week strip, allergen ring (9 groups) with next-up, insights as a short numbered list, pediatrician summary.
* **Week.** 7-day horizontal day picker, meals per day as lists, batch session, shopping list with checkboxes.
* **Me.** Inset grouped settings. Pro status at top. Family, daycare, reminders, backup, privacy.
* **Landing.** Left-aligned hero with a real product composition (live components, not screenshots), the "can my baby eat" lookup as the interactive proof, safety sources, pricing, FAQ.
* **Onboarding.** 3 short steps, one question per screen, big targets, progress bar, plan generates at the end.

## 6. Quality bar (every screen, before it is "done")

* Loading (shape-matched skeleton), empty, error, offline and quota states exist.
* Every interactive element: hover, focus-visible ring, active press, disabled. Icon-only buttons have `label`.
* 390px phone: no horizontal overflow, targets >= 44px, primary action reachable by thumb. 1280px desktop looks intentional.
* Contrast AA. `npm run typecheck`, `npm test`, `npm run build` pass. `node scripts/ui-audit.mjs` clean for the route.
* Copy: American English, warm and brief, sentence case, no em dashes, no exclamation stacking, no fake stats.

## 7. Rules added after the first visual QA pass

* **One selection language.** Selected chips, pills, day pickers, filter tabs: `bg-brand text-fg-inverse` (ds `Chip` does this). Segmented controls keep the white thumb. Ink (`bg-fg`) is reserved for the cook room, toasts and tooltips, never for "selected".
* **No emoji anywhere in UI chrome** (lists, chips, staples, shopping rows). Use `Dish`/`FoodArt` for foods and Phosphor for everything else.
* **Text fits, it doesn't get cut.** Recipe and food names wrap to 2 lines (`line-clamp-2`), never a mid-word single-line ellipsis. Selects/labels must not be hard-clipped.
* **Safety hierarchy.** Engine "blocked"/redline copy (honey under 12 months, choking shapes not allowed yet, avoid list) uses `Callout tone="danger"`; cautions use `tone="warn"`. Safety copy is never an inline colored text line.
* **Degraded states are designed screens**, not leftovers: plan error, quota, locked Pro days, zero-data accounts each get a composed state with one clear action.
* **Desktop** uses the column width (1040px on Foods/Week/Progress): sections align to the same grid edges; no 600px islands with dead space beside them.

## 8. v6 warm palette ("Kitchen light", 2026-11-29)

Owner asked for a cozier feel. Same semantic token names, warmer values: cream canvas `#FBF6EE`, warm white surfaces, warm ink text,
**caramel** brand `#B05F22` (actions, selection), and a new **ok** family (sage `#3B7A57`: `bg-ok`, `bg-ok-soft`, `text-ok-fg`, Badge `tone="ok"`)
for meaning "safe", "cleared", "done". Never use brand to mean safe. Food pictures are Fluent 3D illustrations (see food-art).
