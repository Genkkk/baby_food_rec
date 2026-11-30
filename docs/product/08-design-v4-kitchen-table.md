# TinyTable v4: "Kitchen Table" design system and redesign brief

Status: active. Supersedes §7 of `05-agentic-ux-brief.md` (the v3 "sticker-book" look).
Product logic, copy contracts, safety strings and test hooks from the v3 brief still apply.

## 1. Review of v3 (why it had to change)

| # | v3 problem | Effect on a tired parent at 6pm |
|---|---|---|
| 1 | **Card soup.** 116 `<Card>`s, every block a 28px-radius white box with a 2px beige border and an offset shadow. Today stacks praise, tomorrow, welcome-back, health, nudge, install, then 4 meal cards | Nothing is the hero, so the eye doesn't know where to land. The page reads as a feed rather than a plan |
| 2 | **Duolingo clone.** 3D offset button edges, stamp/wiggle motion, Baloo 2 rounded font, stickers rotated -2deg | Feels like a kids' game. The parent is the user, so it undercuts the safety/medical credibility |
| 3 | **Pastel everything, no dominant color.** Seven equal pastel accents (peach, butter, mint, sky, berry, lilac) as small chips | No brand memory. Chips compete with safety signals |
| 4 | **The core metaphor is unused.** The product is called *TinyTable*, but there is no table, plate or day anywhere in the layout. Meals are a vertical list with a dashed line | Generic "list of cards" layout |
| 5 | **Pip is everywhere at the same volume** (30 `PipBubble`s, all speech-bubble cards) | Becomes noise. The agent voice should be one line, set large, and confident |
| 6 | **Data isn't visualized.** Journal, allergens and streaks are mostly text in cards | Weak sense of progress, and progress is the main retention emotion in this category |
| 7 | Dot-grid background, beige hairline borders on beige | Low contrast and a muddy surface hierarchy |

Reference set (best in class, adjacent categories): **Solid Starts** (food-first database, big food imagery),
**Huckleberry** (calm, day-shaped schedule), **Apple Fitness/Activity** (rings as progress),
**Oura** (one hero number plus a narrative line), **NYT Cooking / Mela** (editorial recipe and cook
mode), **Headspace** (warm, flat, confident color fields), **iOS 26** (floating tab bar, sheets).

## 2. Concept: "the table is the interface"

* Every meal is a **plate** (a circular dish with a rim) sitting on a **placemat**, a full-bleed color
  field in the meal's color. Plates are the product's unit, at large scale.
* A day is a **sun arc**: breakfast to dinner on a curve, with a "now" sun dot. Time is spatial, not a list.
* Progress is **collected**: foods tried are stamps in a passport grid, and allergens are a 9-segment ring.
* Pip speaks **once per screen**, as a large display line ("Pip says"), and not as stacked bubbles.
* Cook mode switches the room: a **warm dark "stove" theme**, huge step numbers, one step per screen.

## 3. Tokens (all in `web/src/app/globals.css`)

Token *names* are kept (cocoa/peach/butter/mint/sky/berry/lilac/cream/line) so all code keeps
compiling; their *values* are re-tuned, and new tokens are added.

| Token | Value | Use |
|---|---|---|
| `oat` / `cream` | `#F5EEE3` | app background (with a subtle paper grain, no dots) |
| `paper` | `#FFFBF5` | raised surfaces |
| `cream-deep` | `#ECE2D3` | wells, inactive fills |
| `cocoa` (ink) | `#2A1D17` | text and the **ink** surfaces (tab bar, hero chips) |
| `cocoa-soft` | `#5B4A41` | secondary text (7:1 on oat) |
| `cocoa-faint` | `#6F5D52` | meta text (5.4:1 on oat) |
| `peach` (persimmon, THE accent) | `#CC4B1E` (white text 4.6:1), deep `#A33A14`, soft `#FBDCCB` | primary actions, lunch |
| `butter` (saffron) | `#F2B43C`, deep `#8A5A00`, soft `#FBEBC4` | breakfast, "tried some" |
| `mint` (sage) | `#8CC5A0`, deep `#22684A`, soft `#DCEFE2` | safe / cleared, snack |
| `plum` (new) | `#46325F`, soft `#E6DEF0` | dinner placemat (evening), allergens |
| `lilac` | `#B9A6E8`, deep `#55399E`, soft `#ECE5FA` | first taste / allergen accents |
| `sky` | `#9CCBEA`, deep `#1F5F8F`, soft `#E1EFF8` | info |
| `berry` | `#C73A52`, deep `#A92A43`, soft `#FBDDE2` | danger / reaction only |
| `line` | `rgba(42,29,23,.09)` | hairlines (1px, never 2px beige) |

Slot placemats: breakfast = butter, lunch = peach, snack = mint, dinner = plum.

**Type.** Display: **Bricolage Grotesque** (700/800, tight `-0.02em`, optical size on). Body: **Figtree**.
Scale: 40/32/24/19/16/14/12. Numbers are tabular (`.nums`). Kickers: 12px, 700, `+0.08em`, uppercase.

**Shape.** Surfaces 24px (`rounded-card`), sheets 32px, inputs 16px, pills full. Plates are circles.
No 2px borders on surfaces: elevation is a 1px `line` ring + `shadow-card` (soft, layered, no offset edge).

**Motion.** Strong ease-out, under 300ms for UI. Springs only for logging feedback. No wiggle or idle bobbing except Pip.
Everything sits behind `prefers-reduced-motion`.

## 4. Primitives (`web/src/components/ui`)

* `Button`: pill, solid. Variants: `primary` (persimmon), `ink` (dark), `secondary` (paper + ring),
  `ghost`, `mint`/`berry`/`lilac` (soft tints with deep text). `:active` scale .97. No 3D edge.
* `Card`: paper + 1px ring + soft shadow, radius 24. `tone` gives flat tinted fields (no shadow).
* `Chip`: 26px pill, 12px/700. `Sticker` is now a flat label (no rotation, no white border).
* `Kicker` (new): small uppercase label. `SectionTitle`: 22px display with optional kicker/action.
* `Plate` (new, `ui/plate.tsx`): a circular dish with a rim and a shadow, wrapping `MealArt`/`FoodArt`.
* `Ring` (new, `ui/ring.tsx`): segmented or continuous SVG progress ring.
* `Sheet`: paper, radius 32, grabber, 1px ring.
* `PipBubble`: no longer a bordered card bubble; it's Pip + a line of text on a soft tint field.

## 5. Shell

Floating **ink capsule tab bar** (bottom, 12px inset, radius 999, blurred dark), with active tab as a
persimmon pill and Pip as a raised saffron button in the middle. The top bar is transparent and scrolls away;
pages own their own large titles (iOS large-title pattern).

## 6. Screen direction (v4)

* **Today**: a large-title date header plus a **sun-arc day rail** with 4 plate nodes and a "now" dot. Below it, the
  **"Up next" hero**: a full-width placemat in the slot color, a 200px plate, the recipe name at 32px, Pip's
  reason as one line, and primary "How to make" + Swap. The other meals are **compact plate rows**. Nudges
  collapse into ONE "Pip says" strip. Praise, tomorrow, install and health secondary cards sit below the meals.
* **Journal**: hero stats (foods tried, big number, plus a streak), a week strip of plates (logged = filled
  plate with face), a **tasting passport** grid of stamps, and insights as a numbered editorial list.
* **Allergens**: a **9-segment ring** hero (cleared/observing/untried), a "next up" placemat, and the grid
  as a tidy list with status dots.
* **Explore / recipes**: editorial. Big search, category rails, recipe tiles as color fields with oversized
  plates bleeding off the edge, and the recipe detail as a placemat hero with an ingredient list in two columns.
* **Cook**: dark stove theme, step counter "02 / 05" in huge numerals, one step per view, timers as rings.
* **Landing**: editorial hero with huge type, a big plate composition, and proof blocks as color fields (not 3 identical cards).
* **Onboarding / Me / Pricing**: large titles, grouped iOS-style lists (inset grouped), and pricing as two
  plates (monthly/annual) on a placemat.

## 7. Guardrails

* Safety strings render verbatim. Never style them as cute, and never truncate them.
* Keep every `aria-*`, role, label and test-visible copy unless you update the test with it.
  `npm test` and `npm run typecheck` must pass.
* Touch targets of 44px or more, contrast as in §3, and no em dashes in new copy.
