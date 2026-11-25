# TinyTable — US Mom Journey Map & Feature-Gap Review

> Doc: `docs/product/06-us-mom-journeys.md` · Version: v1.0 · Date: 2026-11-24 · Status: ready to plan against
> Builds on: [01-market-research.md](01-market-research.md), [02-prd.md](02-prd.md), [03-user-stories.md](03-user-stories.md), [05-agentic-ux-brief.md](05-agentic-ux-brief.md) (v3 = what the app *is*), [web/README.md](../../web/README.md).
> Code claims verified against branch `feat/tinytable-overseas-rebuild` on 2026-11-24 (57 recipes, 119 foods, 208 tests). Nothing in this doc changes code.

**How to read this document**

| Part | What it is | Use it for |
|---|---|---|
| §1 US context | Ten facts that shape every journey, with sources | Sanity-check any new feature against US reality |
| §2 Personas | Five primary personas + four secondary actors | Name the persona in every ticket |
| **Part A** (A0–A12) | Twelve journeys, stage by stage, plus a master map | Find the moment you are designing for |
| **Part B** (B1–B10) | The ten highest-leverage moments, described as ideal experiences | Write the spec for "what Pip does" |
| **Part C** (C1–C7) | Honest coverage review of the *current* app, backlog, quick wins, bigger bets, anti-scope | The next 3 months of work |

Legend for Part C: ✅ covered and verified in code · 🟡 partial (works, but with a gap that a US mom will hit) · ❌ missing.

---

## 0. TL;DR

1. TinyTable's **daily loop is real and good**: auto-plan, one-tap log, cook mode, evening "tomorrow + shopping list", one nudge at a time. That is the product's spine and it should not be touched for 3 months.
2. The product is built for **one parent on one phone with one baby**. US feeding is done by **daycare, partners, grandparents and sitters** — none of whom can see today's table. The only handoff is a clipboard "Copy list".
3. **Nothing reminds her.** No push, no PWA, no service worker, no email. Retention depends on her remembering to open a bookmark. This is the single biggest retention gap.
4. **Data dies with the browser tab.** localStorage only; no account, no backup. A lost phone = a lost journal, a lost allergen history, a lost Pro status.
5. **The learning loop is half-wired.** `learnedFromLogs` (loved ≥ 2 → liked) is computed for Journal display but never written to the profile; the planner only learns when she *types* "she loves sweet potato" to Pip.
6. **A reaction logged on a meal does not mark the allergen.** The LogSheet shows the emergency copy and tells her to go to the allergen map; it does not add the group to the avoid list.
7. **Health moments are invisible.** AAP well visits at 6/9/12/15/18/24 months, illness, teething, constipation, the 9-month texture wall — none change what Pip plans or says.
8. **Monetization is a demo.** Checkout is simulated, Pro is a localStorage flag, quota is an in-memory server map that swaps bypass and that resets on deploy.
9. **Trust details leak**: source badges are not links; the 2-day observation window contradicts the CDC handout's "3 to 5 days"; there is no CDC badge.
10. **Opportunity**: the wedge is still right (safety-first, reactive, cook-what-you-have). The next 3 months should be *retention plumbing* (reminders, accounts/share, health moments, real billing), not more recipes.

---

## 1. US context that shapes every journey

| # | US reality | Fact (sourced) | What it means for TinyTable |
|---|---|---|---|
| 1 | **Well visits are the calendar** | AAP/Bright Futures schedule well-child visits at **6, 9, 12, 15, 18 and 24 months** ([HealthyChildren.org](https://www.healthychildren.org/English/family-life/health-management/Pages/Well-Child-Care-A-Check-Up-for-Success.aspx)) | Six predictable "moments" in the 6–24m window when she is *already* thinking about feeding. Each should be a Pip moment, not a surprise. |
| 2 | **CDC guidance she will have read** | Solids at about 6 months, never before 4; no required food order; **"wait 3 to 5 days between each new food"**; introduce allergenic foods *with* other foods; vary infant cereals (oat, barley, multigrain) instead of only rice; no cow's milk as a drink before 12 months but yogurt/cheese OK ([CDC, Apr 2026](https://www.cdc.gov/infant-toddler-nutrition/foods-and-drinks/when-what-and-how-to-introduce-solid-foods.html)) | Our 2-day allergen window is defensible (AAP/LEAP) but she will notice the mismatch with the CDC page. Copy must explain, not ignore. Rice rotation is right. |
| 3 | **She goes back to work early** | Only **27% of civilian workers** have paid family leave; **14%** in the lowest wage quartile vs 48% in the top decile; 13 states + DC have paid-leave laws ([CBS/Pittsburgh citing BLS, 2024](https://www.cbsnews.com/pittsburgh/news/more-us-parents-than-ever-have-paid-leave-this-mothers-day-but-most-still-dont-2/)) | The 6-month solids start usually collides with the return to work, pumping, and daycare. Weekday plans must assume *someone else* feeds the baby lunch. |
| 4 | **Daycare feeds lunch by a federal pattern** | CACFP infant pattern for 6–11 months at lunch/supper: **6–8 fl oz breast milk or formula, plus 0–½ oz-equiv infant cereal *or* meat/fish/poultry/whole egg/beans *or* 0–2 oz cheese *or* cottage cheese *or* yogurt, plus 0–2 Tbsp vegetable or fruit** ([USDA FNA](https://fns-prod.azureedge.us/cacfp/nutrition-standards/infant-meal-patterns)). Parents receive a daily sheet via apps like [brightwheel](https://mybrightwheel.com/childcare-centers/preschool-daily-report/). | A "daycare lunch" is a *packable, label-able, nut-free-classroom* meal with a protein + a fruit/veg. Our lunch plan should have a "pack for daycare" variant and a one-tap "what to tell daycare" card. |
| 5 | **WIC shapes the pantry** | WIC infant package 6–11 months: **8 oz infant cereal (16 oz if fully breastfeeding), 128 oz baby food fruits & vegetables, 40 oz baby food meat (fully breastfeeding only)**; children 12–23 months get a $26/mo fruit-and-veg benefit ([USDA WIC maximum monthly allowances](https://fns-prod.azureedge.us/wic/food-packages/maximum-monthly-allowances)) | For a WIC mom the "pantry" is jars and pouches, not 119 whole foods. Our pantry model cannot represent a jar of baby food. |
| 6 | **Mental load is the product category** | Motherly's 2018–2025 survey: **62% of moms in 2025 have left the workforce or cut hours**; 82% of Gen Z moms considered leaving in 2024 ([Motherly State of Motherhood](https://mother.ly/state-of-motherhood/)) | She is not asking for a course. She is asking for one fewer decision. Every screen must *answer first* (brief §1.1) and never add a form. |
| 7 | **What she already pays for** | Solid Starts: $19.99/mo · $59.99/3 mo · $99.99/yr, 7-day trial, gift plans, clinical team on the masthead ([Solid Starts app](https://solidstarts.com/app/), [market research §2](01-market-research.md)); Huckleberry freemium Plus $11.99/mo ([research](01-market-research.md)) | $12.99/mo · $79.99/yr is well-positioned. What she pays for is *authority* (named clinicians, linked sources) and *the plan being done* — not features. |
| 8 | **Allergen intro is mainstream pediatric advice** | Early peanut introduction ~4–6 months for high-risk infants ([ACAAI](https://acaai.org/resource/introducing-peanuts-early-what-parents-should-know-about-preventing-peanut-allergy/)); AAP reported peanut allergies **declined** after the early-introduction recommendation ([AAP, 2025](https://www.aap.org/en/news-room/news-releases/pediatrics2/2025/peanut-allergies-declined-following-recommendation-for-early-introduction/)) | Pediatricians *tell* parents to do this. The allergen map is the feature most likely to be recommended by a pediatrician — if it produces a clean record. |
| 9 | **Safety she can verify** | FDA Closer to Zero lead action levels (Jan 2025) and 100 ppb inorganic arsenic for infant rice cereal ([FDA lead](https://www.fda.gov/regulatory-information/search-fda-guidance-documents/guidance-industry-action-levels-lead-processed-food-intended-babies-and-young-children), [FDA arsenic](https://www.fda.gov/food/chemical-metals-natural-toxins-pesticides-guidance-documents-regulations/supporting-document-action-level-inorganic-arsenic-rice-cereals-infants)); WHO complementary feeding ~6 months ([WHO](https://www.who.int/health-topics/complementary-feeding)) | Badges must *link*. A US mom checks. Today they are plain `<span title>` chips. |
| 10 | **Emotional load** | Comparison culture (Instagram feeding accounts), guilt about daycare/purées-vs-BLW, fatigue of the 12-week return, "is she eating enough" at every well visit (synthesised from personas below; see Motherly above for the workload context) | Pip's voice is already right (warm, brief, never preachy). The gap is *behaviour*: no empathy on streak loss, no reassurance at the 9-month refusal wall, no "this is normal" at well visits. |

---

## 2. Personas

### 2.1 Primary personas

| | **Maya — the 12-week returner** | **Jenna — the SAHM of two on a budget** | **Priya — the BLW believer** | **Danielle — the allergy-anxious second-time mom** | **Marcus — the dad who cooks weekends** |
|---|---|---|---|---|---|
| Age · city | 31 · Austin, TX | 28 · rural Ohio | 34 · Seattle, WA | 36 · suburban Atlanta, GA | 33 · Chicago, IL |
| Baby | Theo, 6.5 mo, first | Lily, 8 mo; Cole, 3 y | Anaya, 9 mo, first | Marcus Jr., 7 mo; Ava, 4 y (peanut + egg allergy, EpiPen at preschool) | Zoe, 11 mo, first |
| Work | UX researcher; returned at 12 weeks (unpaid FMLA + 2 wks PTO); daycare 3 days/wk, brightwheel daily sheet | SAHM; husband hourly warehouse worker; WIC; church co-op childcare 2 mornings | Software PM; 16 weeks paid (state plan); nanny share 4 days/wk | Paralegal; hybrid; Ava's preschool is nut-free; MIL watches Marcus Jr. 2 days/wk | High-school teacher; partner Nicole is a nurse on 3×12-h shifts |
| Tech comfort | High — iPhone, Instacart, Apple Pay, shares calendar with husband | Medium — Android, Facebook groups, Walmart+ | Very high — iPhone, Solid Starts paid, Reddit r/BabyLedWeaning | Medium-high — iPhone, a Google Doc tracking Ava's reactions | High — Android, YouTube cooking, smart speaker |
| Feeding approach | Purées → mixed; daycare requires labelled bottles and jars; nut-free classroom | Purées + some finger food; buys WIC jars/pouches; budget-first | Strict BLW; family foods (dal, idli, roti); metric + imperial | Purées; introduces allergens on pediatrician's advice; separate cutting board | Mixed; Saturday batch cook; big-step recipes |
| Goals | Know Theo ate *something* at daycare; never pack the "wrong" thing; stop thinking about solids at 6 a.m. | Fewer wasted jars; one dinner everyone eats; not spend more | Finger-food plan with shape guidance that fits family meals; zero choking scares | Every introduction documented with timestamps; hand the pediatrician a record; never see peanut or egg | Sunday 90-min batch session; Nicole sees what he planned and logged |
| Frustrations | Daycare sheet says "ate most of lunch" — of *what*?; guilt; apps assume she is home | Apps assume fresh ingredients; two dinners; 3-year-old "food noise" | Purée-default apps; viral choking videos; US-only units | Apps recommend "may contain" items; cross-contact fear at home; husband sceptical | The plan lives on Nicole's phone; steps too small while holding a baby |
| Willingness to pay | $80/yr if the daycare handoff works | Low; would use free tier; WIC-budgeted | $60–100/yr if BLW shapes are excellent | $100+/yr without blinking — the pediatrician record is the trigger | Pays if it saves a Sunday; wants a shared view |
| What "success" looks like | Sunday 20-min plan → the week runs itself; Theo's daycare sheet matches Pip's plan | Lily's jars get eaten; one family dinner; grocery bill flat | Anaya eats what we eat; no panic | A printed/wireless record the pediatrician praises | Sunday batch done by noon; Nicole opens the app and sees the week |
| Day-in-the-life | See 2.2 | See 2.2 | See 2.2 | See 2.2 | See 2.2 |

### 2.2 Day-in-the-life timelines

**Maya (Tue, a daycare day)**

| Time | What's happening | Feeding moment | TinyTable touchpoint today |
|---|---|---|---|
| 5:45 | Pump, shower, pack the diaper bag | "What do I send for lunch?" | Opens /today: lunch card + "How to" — no "pack for daycare" variant |
| 6:50 | Drop-off, signs the bottle label | Tells the teacher "he's had egg, not peanut yet" | Nothing to hand over; she recites from memory |
| 8:30 | Commute, first meeting | — | — |
| 12:15 | Pumping room, glances at brightwheel | "Ate most of lunch" (no detail) | Nothing; she logs lunch herself from the daycare sheet |
| 17:30 | Pick-up, home, baby on hip | Dinner in 20 min | Cook mode, timer; logs dinner |
| 20:30 | Theo down; she collapses on the couch | Tomorrow's bottles + lunch | TomorrowCard appears after all meals logged → shopping list → "Copy list" to husband |

**Jenna (Thu)**

| Time | What's happening | Feeding moment | Touchpoint today |
|---|---|---|---|
| 6:30 | Cole up first; Lily up 7:00 | Cereal for Cole, jar for Lily | — (two-kid breakfast not modelled) |
| 9:00 | WIC pickup / Walmart+ order | "Which jars this month?" | Pantry cannot hold jars; shopping list assumes fresh ingredients |
| 12:00 | Lily nap, Cole lunch | — | — |
| 17:30 | One dinner for four | "Will Lily eat this?" | Recipe detail: "family-meal" tag exists on 18 recipes, but no "serve to baby this way" card |
| 20:00 | Both down, 30 min of quiet | Scrolls Facebook group | Journal: "Lily gets a rest" insight; no reassurance about refusals |

**Priya (Sat)**

| Time | What's happening | Feeding moment | Touchpoint today |
|---|---|---|---|
| 8:00 | Family breakfast | Idli + dal for Anaya | "Can baby eat…?" in Explore answers lentils/idli? (119 foods; coverage varies) |
| 10:00 | Instagram: a choking video | Panic → checks Solid Starts | TinyTable has shape rules but no "how to cut idli" and no choking-vs-gagging explainer |
| 12:30 | Lunch at a friend's | "Can she have this?" | Must open Explore and type; no camera/no quick check from Today |
| 18:00 | Dinner | Dal with the family | Recipe reason says "Iron-rich"; no BLW shape illustration beyond text tips |

**Danielle (Mon)**

| Time | What's happening | Feeding moment | Touchpoint today |
|---|---|---|---|
| 7:00 | MIL arrives to watch Marcus Jr. | "He can have yogurt; no egg, no peanut" | Nothing to show MIL; the allergen map is on Danielle's phone |
| 9:00 | Pediatrician's nurse emails: "introduce egg at 9 months" | Adds a note | No well-visit plan; next-up card says peanut is next (priority order), conflicting with her pediatrician's advice |
| 12:30 | First peanut taste (thin pb) | Watches for 2 hours | LogSheet first-taste notice; observation starts; "How did it go?" nudge in 2 days |
| 14:30 | Rash on cheeks | Panic | Reaction flow: emergency copy, allergen map → mark reacted. Good — but the LogSheet path does *not* mark it. |
| 20:00 | Updates her Google Doc for Ava's allergist | — | Pediatrician summary is Pro + print only; no shareable link |

**Marcus (Sun)**

| Time | What's happening | Feeding moment | Touchpoint today |
|---|---|---|---|
| 7:30 | Nicole leaves for a shift | Zoe's breakfast | Plan is on Nicole's phone (her profile); Marcus's phone has nothing |
| 9:30 | Grocery run with Zoe | List from the app? | TomorrowCard list is for *tomorrow* only; no weekly consolidated list |
| 11:00 | Batch cook: 3 recipes | Steps on the counter | Cook mode: big steps, timer, wake lock — works well one-handed |
| 14:00 | Freeze 12 portions | — | No freezer inventory; "freezer-friendly" tag exists but nothing tracks what's frozen |
| 19:00 | Nicole home; "how did she eat?" | — | Marcus can log on *his* phone only if he has the profile; there is no sharing |

### 2.3 Secondary actors (who must be served *through* the mom, not as users)

| Actor | What they need from TinyTable | What they need *from her* | Current support |
|---|---|---|---|
| **Partner / dad** | Today's meals, what to buy, how to make it, how to log | A shared view or a link | ❌ none; "Copy list" text only |
| **Daycare provider** | A one-glance "what's OK / what's not / how to serve it" card; allergen list; "new food today" flag | A printed or texted card | ❌ none |
| **Grandparent caregiver** | The same, larger type, no jargon, "no honey" in plain words | A link that opens without an account | ❌ none |
| **Pediatrician** | Exposure dates, reactions, what's avoided, meals/day, iron days | A one-page summary (paper or portal upload) | 🟡 printable summary exists (Pro); no share link, no visit-prep |
| **WIC counselor / lactation consultant** | What baby eats per day | — | ❌ none |

---

## PART A — JOURNEY INVENTORY

### A0. Master map

| # | Journey | Key moments | Owning screen (today) | Coverage |
|---|---|---|---|---|
| 1 | Discovery → first value | Google "can baby eat X" · landing · onboarding · first plan · first log · day-1 aha | `/` → `/onboarding` → `/today` | 🟡 |
| 2 | The daily loop | 6 a.m. glance · mealtime · cook mode · one-tap log · evening tomorrow+list · praise | `/today`, `/cook/[id]` | ✅ (with 🟡 edges) |
| 3 | The weekly rhythm | Sunday plan · shopping · batch-cook · eating out · partner handoff | `/today` (TomorrowCard), `/journal` | 🟡 |
| 4 | Allergen introduction | plan · first taste · observe · verdict · maintenance · reaction · pediatrician talk | `/allergens`, `/today` | ✅ core · 🟡 maintenance · 🟡 reaction-from-meal |
| 5 | Stage transitions | 6 mo start · 9 mo textures · 12 mo toddler · 18 mo family table · 24 mo graduation | `/today`, `/me` | 🟡 (implicit) · ❌ (no moments) |
| 6 | Health & development | well visits · iron/weight · illness · teething · constipation · picky phase · growth spurt | — | ❌ |
| 7 | Life logistics | daycare · grandma · partner · travel · restaurants · return to work · sitter | `/explore` (lookup), `/today` (copy list) | ❌ mostly |
| 8 | The emotional journey | anxiety → confidence · guilt · comparison · fatigue · praise · streak loss · quitting | `/today` (PraiseCard), `/journal` (insights) | 🟡 |
| 9 | Monetization | free → proven value → trial → paid → renewal → cancel/win-back | `/pricing`, `/me` | 🟡 (demo) |
| 10 | Retention, lapse & return | vacation · refusal streak · app fatigue · re-engagement | `/today` (nudge) | ❌ |
| 11 | Trust, privacy & data | consent · "where is my data" · pediatrician export · delete · partner sharing | `/me`, onboarding step 3 | 🟡 |
| 12 | Next baby / multi-child | pregnancy · newborn · two profiles · graduate the first | `/me` | ❌ |

### A1. Discovery → first value

| Stage | Moment / trigger | What she's thinking | What she does | TinyTable touchpoint | Emotion | Pain points today | Opportunity | Success metric |
|---|---|---|---|---|---|---|---|---|
| 1 Trigger | Baby just had the 4-month visit; pediatrician says "start around 6 months" · or a friend sends a Reel | "I don't even know where to start. Everyone says something different." | Googles "can baby eat strawberries 6 months", "baby first foods list" | ❌ No SEO food pages; landing has no lookup input (link to /explore only) | Overwhelmed | The search ends on Solid Starts / CDC, not on us | Programmatic "can baby eat X" pages from the 119-food database; lookup box on `/` | % of visits that start with a lookup |
| 2 Landing | Lands on `/` | "Is this another ad-filled app? Is it a doctor thing? Will it ask me to pay?" | Scans hero, looks for proof, checks the price | `/`: hero + 3 jobs + badges (AAP/NHS/WHO) + footer disclaimer; no pricing teaser, no social proof, no CDC badge | Skeptical | Cannot try the lookup without leaving the page; no price visible | Inline "Can baby eat X?" → `/explore?q=`; price line under hero; CDC badge | Landing → onboarding ≥ 40% (PRD §5.2) |
| 3 Onboarding step 1 | Taps "Set the table" | "Name and birthday — fine, that's fair." | Types name + birthday; sees age/stage sticker | `/onboarding`: `baby-basics.tsx`; future date rejected inline; < 4 mo → readiness screen | Willing | Asks nothing about *where she is*: has she started solids? Who else feeds baby? Daycare? | Add one optional chip row: "Just started / Starting this week / A few weeks in" + "Who else feeds [baby]?" (partner/daycare/grandparent) | Onboarding start → first plan ≥ 80% |
| 4 Onboarding step 2 | "Any food rules?" | "I don't know what BLW is yet. Is 'mixed' okay?" | Picks purées or mixed; maybe ticks an allergy | `food-rules.tsx`: approach, diet, Big-9 avoid | Unsure | Approach is a permanent-sounding choice; no "not sure" | Default "A bit of both" is right; add helper line "You can change this any time — Pip adapts" | — |
| 5 Onboarding step 3 | Units + consent | "Why does it need my consent? Oh — because it's about my baby. Good." | Checks the box, "Set the table" | `consent-check.tsx`; units picker | Briefly reassured | Consent copy does not say "no account, stays on this device" in the same breath | Add the one-liner to the consent card | — |
| 6 First plan | Lands on /today; skeleton "Setting the table…" | "Okay… what am I feeding her?" | Watches four cards appear | `today/page.tsx` auto-generates via `use-planner.ts` → `POST /api/plan` | Curious → relieved | If the network is down or the server restarts (in-memory quota), the first screen is an error | Client-side fallback planner for the *first* plan (same `generatePlan` is pure TS) | TTFP < 3 min; first-plan success ≥ 99% |
| 7 First meal logged | Taps a face after breakfast | "That was easy." | "Loved it" → sheet → Save → confetti | `meal-card.tsx` faces → `log-sheet.tsx` | Pleased | Log requires a second tap (sheet → Save) even for the 90% path | One-tap log with an undo chip (brief §1.2 says one tap; today it is two) | % day-1 users who log ≥ 1 meal |
| 8 Day-1 aha | Evening: all meals logged → TomorrowCard appears | "Wait — it already planned tomorrow? And a shopping list?" | Reads the list, taps "Copy list" | `tomorrow-card.tsx` (≥ 16:00 & day complete) | Delighted | Aha requires *every* meal logged; a missed snack hides it | Show TomorrowCard when ≥ 2 meals logged, with "plan tomorrow anyway" | % day-1 users who see TomorrowCard |

### A2. The daily loop

| Stage | Moment / trigger | What she's thinking | What she does | TinyTable touchpoint | Emotion | Pain points today | Opportunity | Success metric |
|---|---|---|---|---|---|---|---|---|
| 1 6 a.m. glance | Wakes, baby on hip, one hand | "What's for breakfast? Is there anything I need to know today?" | Opens the app from the browser tab / bookmark | `/today` header (Pip by time), day summary strip, meals timeline | Groggy | No icon on the home screen; no PWA; Safari tab may have reloaded and lost hydration | PWA manifest + service worker; cached plan renders instantly | /today LCP < 2.5 s; W4 ≥ 15% |
| 2 Mealtime | Slot window arrives | "Is this the one with egg? How much?" | Taps "How to make" | Nudge 3 "Lunchtime!" → `/cook/[id]?slot=` | Focused | Nothing *notifies* her if she is not in the app | In-app nudge exists ✅; web push "Lunchtime — X is on the table" (needs SW) | % planned meals opened in cook mode |
| 3 Cook mode | Hands busy | "How long? Which step? Did I add salt?" | Checks ingredients, advances steps, starts timer | `cook/[recipeId]/page.tsx`: checklist, step cards, timer chips + chime, "Serve it safe", wake lock | Confident | Steps are text-only; no "cut like this" illustration for BLW shapes | Shape illustrations per food (SVG, same style) | Cook-mode completion rate |
| 4 One-tap log | Meal done | "She loved it." | Face → sheet → Save | `meal-card.tsx` / `log-sheet.tsx` | Satisfied | Two taps; the sheet opens a form for the 90% path | One tap + undo (see A1) | Log rate per planned meal |
| 5 Learning | Logs accumulate | "Will it remember she hates peas?" | Nothing — expects it | ❌ `learnedFromLogs` never applied; refusals do reach the planner via `history` | (silent disappointment) | "Pip learns" is shown in Journal ("X is a keeper") but not *used* | Wire `learnedFromLogs` into `logMeal`; show "Pip learned" + Undo | % profiles with ≥ 1 learned preference by day 7 |
| 6 Evening | 16:00+, all logged | "Tomorrow's sorted? What do I need to buy?" | Reads TomorrowCard, checks items, copies list | `tomorrow-card.tsx`: auto-plan, store-order list, "Copy list", "I've got them all", "Tonight" hints | Relief | List is tomorrow-only; no week view; "Copy list" is clipboard text | `navigator.share`; weekly list (A3) | % evenings with tomorrow planned |
| 7 Praise | Day complete | "I did it." | Sees PraiseCard + confetti + sticker | `praise-card.tsx` + `praise.ts` tiers 1/2/3/5/7/14/30 | Proud | Streak loss is silent; nothing when the streak breaks | "Welcome back" variant; streak freeze n/a (keep it kind) | 7-day streak rate |

### A3. The weekly rhythm

| Stage | Moment / trigger | What she's thinking | What she does | TinyTable touchpoint | Emotion | Pain points today | Opportunity | Success metric |
|---|---|---|---|---|---|---|---|---|
| 1 Sunday plan | 7:30 p.m., kids down | "Let me get the week roughly right." | Opens the app hoping for a week view | ❌ none; only tomorrow | Determined → deflated | PRD lists "week view" as Pro; it does not exist | Sunday "Plan the week" card: 7 days from `generatePlan` + one consolidated store-order list | % Sunday sessions |
| 2 Shopping | Monday Walmart+/Instacart | "One order, nothing wasted." | Copies list into another app | `tomorrow.ts` `shoppingText` (clipboard) | Practical | Only tomorrow's items; no "staples" list; no WIC items | Weekly list; "Add staples" (cereal, prunes, yogurt); share to Instacart later (not now) | List copied/shared rate |
| 3 Batch-cook Sunday | Saturday a.m. | "Three things in 90 minutes." | Opens three cook modes in a row | Cook mode works per recipe; `prepHints` suggest batch cooks | Productive | No batch session; no "cool + freeze in 12 portions" guidance; no freezer inventory | "Batch session" mode: queue 3 recipes, one consolidated ingredient checklist, freeze labels | Batch sessions / week |
| 4 Weekend eating out | Sat dinner at a friend's | "Can she have this?" | Opens Explore, types the food | `/explore` lookup (yes / not yet / avoided / redline) via the real safety engine ✅ | Anxious → reassured | Must navigate away from Today; no quick access; no "restaurant kid menu" guidance | Quick-check from Today header; "Eating out?" card with 5 safe swaps | Lookup usage / weekend |
| 5 Partner handoff | Partner cooks Wednesday | "I'll text him the recipe." | Copies the shopping list | "Copy list" only | resigned | He cannot see the plan, log, or cook mode | Read-only share link "Tonight's table" (no account needed) | % households with 2+ devices |
| 6 Review | Sunday 9 p.m. | "How did the week go?" | Opens Journal | `/journal`: week strip, this-week card, stickers, ≤ 4 insights | Reflective | No "next week" suggestion; insights are descriptive, not prescriptive | "Next week Pip will…" (3 bullets, derived from insights) | Journal opens / week |

### A4. Allergen introduction

| Stage | Moment / trigger | What she's thinking | What she does | TinyTable touchpoint | Emotion | Pain points today | Opportunity | Success metric |
|---|---|---|---|---|---|---|---|---|
| 1 Plan | 6-month visit: "start peanut" | "Which one first? When?" | Opens the allergen map | `/allergens`: "Next up" card (priority peanut → egg → milk …), spotlight recipe ✅ | Motivated | Priority order is fixed; cannot follow her pediatrician's "egg first" advice | "Pediatrician said X first?" → override button | % who start allergen 1 within 7 days |
| 2 First taste | Lunch, thin peanut butter | "How much? What do I watch for?" | Serves; logs the meal | MealCard first-taste sticker; `log-sheet.tsx` first-taste notice; `introduceAllergen` → observing ✅ | Nervous | Notice says "watch for any reaction over the next 2 days" — CDC page says 3–5 days for new foods | Copy: "Pip watches for 2 days, then asks. CDC suggests waiting 3–5 days before the *next* new food — Pip schedules that." | First-taste → verdict completion |
| 3 Observe | Next 48 h | "Is that a rash or just drool?" | Watches; maybe logs a note | Observation countdown on the tile; planner blocks new allergens while observing ✅ (`agent.ts` `observingNow`) | Hypervigilant | No "what's normal vs. call the doctor" mini-guide during the window | In-window card: gagging vs. choking, contact rash vs. hives, "when to call" | — |
| 4 Verdict | Day 3 nudge | "It went fine." | "All good" | Nudge 1 → `verdict-sheet.tsx` → cleared ✅ | Relieved | Verdict requires her to be in the app | Push/in-app reminder exists ✅ (in-app); push ❌ | Verdict rate |
| 5 Maintenance | Weeks after | "Do I keep giving egg? How often?" | Forgets | `buildScheduler` rotates cleared groups (Pro); planner +1.5 for maintenance ✅ (soft) | Forgets | No "last served" tracking; no "egg hasn't appeared in 9 days" nudge | Track last-served date per cleared group; nudge "Egg in 9 days?" | Cleared groups served ≥ 2×/wk |
| 6 Reaction | Rash 20 min after | "Oh no. Is this serious?" | Logs reaction | VerdictSheet reaction step / Pip "rash after egg" (confirm) → `markReacted` → avoid list ✅ | Scared | **LogSheet "Any reaction?" does NOT mark the allergen**; it points to the map | Auto-mark when the meal is a first taste; "which food?" chips otherwise | Reaction → exclusion < 1 s (PRD) |
| 7 Pediatrician talk | 12-month visit | "I need to show the dates." | Prints summary | `pediatrician-summary.tsx` (Pro, `window.print()`) ✅ | Prepared | Pro-only; print-only; no PDF/share; no visit-prep | Free export (safety should never be paywalled — PRD §8) + share link | Summary exports / visit |

### A5. Stage transitions

| Stage | Moment / trigger | What she's thinking | What she does | TinyTable touchpoint | Emotion | Pain points today | Opportunity | Success metric |
|---|---|---|---|---|---|---|---|---|
| 6 mo — start | Pediatrician clears solids | "Today's the day." | Onboards (baby is 6 mo) | Stage 1 "First Tastes"; purées/mash; iron-rich scoring ✅ | Excited | Nothing marks *the day*; no "first 3 days" plan | "First week of solids" mini-plan: 1 food/day, CDC-aligned | Day-1 and day-3 retention |
| 9 mo — textures | Baby starts refusing smooth; gagging on lumps | "Is something wrong? Should I go back to purées?" | Keeps serving purées | Stage 2 auto via `stageForAge`; recipes by texture ✅ (implicit) | Worried | No moment, no reassurance, no "ladder" | Stage-change Pip note: "Lumps are normal now — here's the 2-week ladder"; "refusing lumps is a phase, not a setback" | Stage-2 recipe acceptance |
| 12 mo — toddler | First birthday; honey OK; cow's milk OK | "Can she have honey now? Whole milk?" | Nothing changes visibly | `safety.ts` redlines lift automatically (honey/salt at 12 mo) ✅ (silent) | Curious | No celebration, no "what changes at 12 months" card; still no cow's-milk guidance | "Big-kid table" card: honey ✓, whole milk ✓, cups, family meals | 12-mo retention |
| 18 mo — family table | Toddler eats what we eat | "Can I stop cooking separately?" | — | Stage 4; 18 "family-meal" recipes tagged ✅ | Relieved | No "one dinner, three ways" view | Family-meal mode: recipe + "for baby: cut smaller / no salt / serve deconstructed" | Family-meal serves |
| 24 mo — graduation | TinyTable's window ends | "Do I still need this?" | — | ❌ `stageForAge` returns null > 24 mo; planner falls back to `stageId: 1`; recipes blocked by `recipe_age_out_of_range` → empty slots; label "Big-kid table" only | Confused | The product breaks silently at 25 months | Graduation moment: "You did it — 18 months of TinyTable" + farewell card + referral ask + "keep the journal" export | Graduation export rate |

### A6. Health & development moments

| Stage | Moment / trigger | What she's thinking | What she does | TinyTable touchpoint | Emotion | Pain points today | Opportunity | Success metric |
|---|---|---|---|---|---|---|---|---|
| Well visits 6/9/12/15/18/24 | Appointment on the calendar | "What will they ask? Is she eating enough iron?" | Nothing | ❌ no visit model | Anxious | Summary is Pro-only and print-only; no pre-visit prompts | Visit-prep card 3 days before: "Bring: allergen map, meals/day, iron days"; post-visit: "Doctor said X" note that Pip honours | Export at visit rate |
| Iron / weight concern | Pediatrician: "offer more iron-rich" | "Which foods? How often?" | Opens Explore → iron-rich filter | Explore iron-rich filter ✅; planner iron scoring ✅ | Worried | No way to set a *goal* ("iron 2×/day") | "Goal: iron 2× a day" toggle from a visit note | Iron days ≥ 5/7 |
| Illness | Cold, low appetite | "Should I push food? What's gentle?" | Offers less | ❌ no illness mode; "Not today" cooldown rests foods for 10 days (`tracking.ts` `REST_COOLDOWN_DAYS`) | Guilty | A sick week *trains* Pip to dislike her favourites | "Sick this week" mode: pause learning + cooldowns, prefer gentle/hydrating foods | % who re-engage after illness |
| Teething | Refuses spoon, drools | "Teething?" | — | 1 recipe tagged "teething" | Tired | Nothing | Teething card: cold foods, soft shapes, "appetite dips are normal" | — |
| Constipation | Hard stools after starting solids | "What helps?" | Googles | 2 recipes tagged "constipation-helper" | Worried | Tags exist but no moment, no "prunes/pear/peach" bundle | Symptom → food bundle (educational, cited) | Lookup usage |
| Picky phase | 14–24 mo refusal spike | "Is she eating enough?" | — | Rest/rest-cooldown ✅; "refused twice" nudge ✅ | Discouraged | No "this is a normal phase" framing; no "division of responsibility" note | Picky-phase card (AAP Ellyn Satter framing) | Retention through the phase |
| Growth spurt | Eats everything for 3 days | "More?" | — | ❌ | — | No "she's hungrier" signal | "Growth spurt?" quick toggle → bigger snacks | — |

### A7. Life logistics

| Stage | Moment / trigger | What she's thinking | What she does | TinyTable touchpoint | Emotion | Pain points today | Opportunity | Success metric |
|---|---|---|---|---|---|---|---|---|
| Daycare handoff | Night before / 7 a.m. | "What do I pack? What do I tell them?" | Packs jars, texts the teacher | ❌ nothing; `tomorrow.ts` list is for shopping, not packing | Stressed | No packable variant, no "how to serve" card for a caregiver | "Pack for daycare" → lunch card: CACFP-shaped (protein + F/V), nut-free badge, label text, "new food today" flag, caregiver card | Daycare card shares |
| Grandma handoff | Sunday evening | "Mom, no honey, cut grapes." | Texts | ❌ nothing | Anxious | Everything lives on her phone | Read-only link for Grandma (no account) | — |
| Partner sharing | Daily | "He has no idea what's planned." | Texts | ❌ none (clipboard list) | Frustrated | One device only | Shared household (accounts) | 2-device households |
| Travel | Flight / hotel weekend | "No kitchen, no blender." | Buys pouches | ❌ no travel mode; plan keeps generating cooked meals | Helpless | The plan is wrong for the week | "Away this weekend" → no-cook/pouch-friendly plan | — |
| Restaurants | Ordering | "Can she have the salmon? The bread?" | Looks it up in Explore | Explore lookup ✅ | Anxious | No Today quick access | Quick-check on Today; "restaurant swaps" card | Lookup from Today |
| Return to work | 12 weeks | "Pump, pack, plan." | — | ❌ nothing; TinyTable is for 6 mo+ but daycare begins at 12 weeks | Overwhelmed | — | "Back to work" prep sequence at 5.5 mo | — |
| Babysitter | Saturday 6 p.m. | "Dinner's in the fridge." | Writes a note | ❌ nothing | — | — | "Tonight's babysitter card" (same as caregiver card) | — |
| Time-poor weekdays | 6 p.m. | "15 minutes." | Taps the "N min" chip | Planner prefers ≤ 15 min at dinner (`agent.ts`) ✅; chip shown only if ≤ 15 | Rushed | Cannot *set* a time budget | "Tonight: 10 / 20 / 40 min" segmented on Today | ≤ 15-min pick rate |

### A8. The emotional journey

| Stage | Moment / trigger | What she's thinking | What she does | TinyTable touchpoint | Emotion | Pain points today | Opportunity | Success metric |
|---|---|---|---|---|---|---|---|---|
| Anxiety | Days 1–14 | "What if she chokes? What if it's an allergy?" | Checks everything twice | Verdict chips, first-taste notice, emergency copy, "Serve it safe" ✅ | Anxious | Reassurance is rule-based; no "what's normal" content | Gagging-vs-choking, rash-vs-hives cards at the right moment | Day-14 retention |
| Confidence | Weeks 3–8 | "I've got this." | Logs less diligently | Insights "X is a keeper" ✅ | Calm | Logging is all-or-nothing; a missed day breaks the streak silently | "Logged 4 of 6 today — still counts" | W4 |
| Guilt | Daycare day; purées when friends do BLW | "Am I doing it wrong?" | — | Pip voice is non-judgemental ✅ | Guilty | Nothing names it | "Fed is best" copy on approach switch; no BLW purée-shaming | — |
| Comparison | Instagram | "Her baby eats everything." | — | ❌ | Inadequate | No private-by-default framing of progress | Private "our week" card, no social features (keep it) | — |
| Fatigue | 12-week return | "I can't think." | Skips the app | ❌ | Exhausted | The app asks the same effort on a hard day | Low-effort mode: "Just dinner tonight?" | — |
| Praise lands | Streak sticker | "Nice." | Taps to dismiss | PraiseCard ✅ | Pleased | Praise is only for *complete* days | Praise for "came back", "first taste done", "cleared" | Praise seen / dismissed |
| Streak loss | Missed a day | "Ugh, lost it. Why bother." | Closes the app | ❌ streak silently resets to 0 (`computeStreak`) | Deflated | No acknowledgement | "Welcome back — streaks here are for you, not for us" + keep the stickers earned | Return after lapse |
| Quitting | Week 5 | "The baby eats; I don't need this." | Stops opening | ❌ no exit interview, no downgrade path to a "lite" mode | Indifferent | No reason capture | Exit survey (1 question) when opening after 7+ days | — |

### A9. Monetization

| Stage | Moment / trigger | What she's thinking | What she does | TinyTable touchpoint | Emotion | Pain points today | Opportunity | Success metric |
|---|---|---|---|---|---|---|---|---|
| Free value | Week 1 | "This is useful and free." | Uses daily plan + logs | Free: 1 plan/day (per planned day), unlimited logs, allergen map, lookup ✅ | Satisfied | Quota is in-memory per device (`api/plan/route.ts` `counters`) and resets on deploy; swaps bypass it | Server-side quota keyed to an account | Free → activated |
| Proven value | Swap #3, pantry, scheduler | "I'd pay for tomorrow every evening." | Hits a sheet | PaywallSheet from pantry/scheduler/favourite/print ✅ | Open | Paywall copy lists 5 Pro items; "week view" is *not* listed (good) but PRD promises it | Paywall at the *moment*: "Pip can set tomorrow every evening — Pro" | Paywall → trial ≥ 8% |
| Trial | Checkout | "No card? Okay." | Taps "Start free trial (demo)" | `paywall.tsx` → `POST /api/checkout` (`simulated: true`) → entitlement for the **full period** (30/365 d); `trialDaysLeft` is cosmetic | — | No real payment; "trial" is a full grant; no card, no reminder before charge | Stripe Checkout + webhook; trial = `trialEndsAt`; 3-day pre-charge email | Trial starts |
| Paid | Day 7 | "It's $6.67/mo — fine." | (nothing happens today) | `billing.ts` PLANS; `isProActive` reads `expiresAt` | — | No receipt, no manage/cancel with a provider | Stripe customer portal | Trial → paid ≥ 40% |
| Renewal | Day 365 | "Do I still need it?" | — | ❌ no renewal moment | — | Silent expiry | Renewal nudge 7 days before with "what Pip did this year" | Renewal rate |
| Cancel / win-back | "Downgrade to free" | "Baby's eating fine now." | Taps downgrade (confirm sheet) | `pro-card.tsx` `downgrade()` ✅ (local) | — | No reason capture, no win-back, no "keep my journal" reassurance | 1-tap reason chips + "pause 2 months" option + win-back at 9 & 15 mo | Cancel reason mix |

### A10. Retention, lapse & return

| Stage | Moment / trigger | What she's thinking | What she does | TinyTable touchpoint | Emotion | Pain points today | Opportunity | Success metric |
|---|---|---|---|---|---|---|---|---|
| Vacation | Week at the beach | "No app this week." | Doesn't open | Plan for "today" is stale on return; `promoteIfDue` only handles tomorrow | Relaxed | Stale plan on return; no "we're back" | "We're back" card: re-plan today, keep streak stickers | Return within 48 h of trip end |
| Baby refuses everything | 3-day refusal streak | "Nothing works." | Keeps logging "Not today" | Rest cooldown + "refused twice" nudge ✅ | Defeated | Logging refusals *hides* recipes, shrinking the pool; no reassurance | "Refusal phase" mode: shrink to 3 safe winners, pause learning | Logs during refusal phase |
| App fatigue | Week 6 | "Same thing every day." | Opens less | Nudges are quiet when quiet ✅ | Bored | The product looks identical every day; no novelty | Weekly "new this week" (recipe/stage/goal) | W6 retention |
| Re-engagement | 7+ days away | "Oh right, that app." | Nothing | ❌ no channel, no win-back | — | No push/email; landing redirects to /today with a stale plan | Win-back push/email (needs accounts) + "Pip kept your journal" | Reactivation rate |

### A11. Trust, privacy & data

| Stage | Moment / trigger | What she's thinking | What she does | TinyTable touchpoint | Emotion | Pain points today | Opportunity | Success metric |
|---|---|---|---|---|---|---|---|---|
| Consent | Onboarding step 3 | "What am I agreeing to?" | Checks the box | `consent-check.tsx` verbatim PRD §4.4 ✅ | Neutral | Does not mention "no account / on device" | Add the line | — |
| "Where is my data?" | First time she thinks about it | "Is my baby's data being sold?" | Opens Me → Privacy | `privacy-card.tsx`: "stays on this device… no account" ✅ | Reassured | True — but it also means **no backup**; clearing Safari data wipes everything | Account-free *encrypted* backup (passphrase) or accounts | Data-loss tickets |
| Pediatrician export | Before a visit | "I need a record." | Prints | `pediatrician-summary.tsx` Pro + print ✅ | — | Pro-only (safety-adjacent); print-only | Free PDF/share link | Export rate |
| Delete | Done having kids | "Remove everything." | Me → Clear all my data → confirm | `privacy-card.tsx` `reset()` ✅ | Final | Good | — | — |
| Partner sharing | Wants partner to see | "Can he log in too?" | No | ❌ | — | Single-device model | Household invite | — |
| Verify a claim | Sees a redline | "Says who?" | Taps the badge | `source-badge.tsx` — plain `<span title>`, **no link** ❌ | Doubtful | PRD FR-04 AC2 requires links | Make badges links; add CDC | Badge tap rate |

### A12. Next baby / multi-child

| Stage | Moment / trigger | What she's thinking | What she does | TinyTable touchpoint | Emotion | Pain points today | Opportunity | Success metric |
|---|---|---|---|---|---|---|---|---|
| Pregnant again | Baby is ~12 mo | "Can I keep this for both?" | — | ❌ single `profile: BabyProfile \| null` | — | No way to add a second child | Multi-profile with a switcher in Me | — |
| Newborn arrives | Birth | "Two tables now." | — | ❌ | Overwhelmed | — | Toddler + newborn views; "one dinner, two ways" | — |
| Graduate the first | 24 mo | "Keep Zoe's journal." | — | ❌ | Sentimental | — | Archive profile + export | — |


---

## PART B — MOMENTS THAT MATTER MOST

Ten moments where TinyTable either earns a permanent place on her home screen or loses it. Each is written as the *ideal* experience; "today" is the verified current behaviour so the delta is explicit. Every "one tap" respects the v3 contract: Pip acts first, the parent confirms with one tap, everything is undoable, safety strings stay verbatim.

### B1. The 6 a.m. "what's for breakfast?" glance (Maya, every day)

| | |
|---|---|
| **What she feels** | Groggy, one hand, 90 seconds before the pump alarm. She wants *an answer*, not a screen to operate. |
| **What Pip says** | "Morning, Maya — Theo's table is set: 4 meals, 2 iron-rich, first wheat taste at lunch. You're missing 1 thing for dinner (zucchini)." |
| **What the screen shows** | Installed from the home screen (PWA), the plan renders from cache before the network answers. Header with time-of-day Pip, the day strip (4 meals · 2 iron · first-taste sticker), the *next* meal card lifted. The other three cards are present but soft. |
| **The one tap** | "How to make →" on the next card opens cook mode with the ingredient checklist ticked for pantry items. |
| **Behind the tap** | Service worker serves the cached plan and recipe; `/api/plan` is only needed for a *new* day. |
| **Today vs ideal** | Today: the plan exists and the header/strip/next-card are right ✅, but there is no installable icon, no service worker (`public/` is empty), and a new day's plan needs the network. |

### B2. The first reaction scare (Danielle, 14:30 on a Monday)

| | |
|---|---|
| **What she feels** | Adrenaline. Rash on the cheeks 20 minutes after peanut. She needs: *is this serious?* and *make sure this never happens again* — in that order, in under 10 seconds. |
| **What Pip says** | Emergency copy verbatim first ("If your baby shows signs of a serious reaction — swelling, difficulty breathing, repeated vomiting — call emergency services now." — AAP badge). Then, only after she has read it: "Mark peanut as reacted? Every plan will skip it until you say otherwise." [Mark peanut] [Not sure yet] |
| **What the screen shows** | The LogSheet turns berry. A big "Call 911" link and the copy at the top. Below: the one decision, pre-filled with the allergen the meal introduced. |
| **The one tap** | "Mark peanut as reacted" → exposure `reacted`, `allergenAvoid` updated, today's and tomorrow's plans re-screened, every recipe verdict updated. Undo chip available ("Undo — this was a mistake"). |
| **Behind the tap** | `useAllergenActions.markReacted` already does the state work ✅. What is missing is *calling it from the LogSheet* and inferring the group from `pick.introducesAllergen`. |
| **Today vs ideal** | Today the LogSheet shows the emergency copy and says "Mark it on the allergen map" with a link — the exclusion does **not** happen. The exclusion works only via the verdict sheet or the Pip chat intent (with confirmation). |

### B3. The daycare handoff (Maya, Sunday 7 p.m. / Monday 5:45 a.m.)

| | |
|---|---|
| **What she feels** | "I have to pack lunch, label two bottles, and tell the teacher what he's allowed — from memory." |
| **What Pip says** | "Theo's lunch for daycare: salmon & sweet potato mash (protein + veg, no nuts, no egg yet). Tap to pack it." |
| **What the screen shows** | The lunch card gains a **"Pack for daycare"** variant: a CACFP-shaped meal (protein + fruit/veg), a "nut-free classroom ✓" chip, a label line ("Theo · lunch · 6/17 · salmon"), a "New food today" flag when the meal introduces an allergen, and a **Caregiver card**: name · age · "No: honey (under 12 mo), egg (not yet tried), whole grapes" · "Serve: mash, spoon" · "Call: Maya 512-…" |
| **The one tap** | "Send to daycare" → `navigator.share` (text to the teacher via the daycare app) or "Copy"; the caregiver card renders as an image for the cubby folder. |
| **Behind the tap** | Reuses the recipe's safety verdict and the exposure board; no new data model beyond a `daycare: { name, nutFree: boolean }` field on the profile. |
| **Today vs ideal** | ❌ Nothing exists. The TomorrowCard shopping list is about *buying*, not *packing*. No packable variants, no caregiver card, no share. |

### B4. The 12-month checkup (Danielle / Maya, month 12)

| | |
|---|---|
| **What she feels** | "They'll ask what she eats, how much, and whether the allergens are done. I want to look like I have it together." |
| **What Pip says** (3 days before) | "Marcus's 12-month visit is Thursday. Pip has your one-pager ready: 9 allergens tried (7 cleared, 1 watching, 1 reacted), 21 iron-rich days in the last 30, and 3 foods at rest. Anything the doctor should know? [Add a note] [Share]" |
| **What Pip says** (after) | "How did it go? [All good] [Doctor wants more iron] [Doctor said to avoid something] [New instruction]" |
| **What the screen shows** | A visit-prep card on Today (3 days before, 1 day before). The pediatrician summary as a clean, free, shareable page (link or PDF): profile, exposure board with dates, reactions, avoided groups, meals/day, iron days. After the visit, a 30-second note sheet whose answers become *goals* Pip honours. |
| **The one tap** | "Share" → link (no account needed, expires in 30 days) or PDF. "Doctor wants more iron" → planner target 2 iron-rich meals/day for 30 days. |
| **Behind the tap** | `pediatricianSummary()` already produces the data ✅. Visit dates derive from birth date + the AAP schedule (6/9/12/15/18/24). Goals extend `AgentInput` with an optional `goals: { ironPerDay?: number }`. |
| **Today vs ideal** | 🟡 Summary exists but is Pro-only and print-only (`window.print()`). No visit model, no goals, no post-visit capture. |

### B5. The Sunday "plan the week" moment (Jenna / Marcus, 7:30 p.m.)

| | |
|---|---|
| **What she feels** | "Give me a rough week so I can shop once and stop thinking." |
| **What Pip says** | "Here's the week: 5 dinners, 2 batch-cook nights (Wed, Fri), 3 iron-rich days, peanut on Tuesday. One shopping list, in store order — 14 things, 9 of them you already have." |
| **What the screen shows** | A 7-day strip (Mon–Sun) with 4 slot dots per day; tap a day to expand. One consolidated shopping list (`sectionShopping` already groups Produce → Meat & fish → Dairy & eggs → Pantry). "Staples" row (infant cereal, prunes, yogurt, frozen veg). "Add to pantry" after shopping. |
| **The one tap** | "Plan the week" on a Sunday card (or any day) → 7 plans from `generatePlan` (deterministic, same guardrail), each dated. Swap any meal later with the existing swap. |
| **Behind the tap** | The planner is per-day; a week is 7 calls. The free quota is 1 plan/day — a weekly plan needs Pro (this is the right paywall moment) or a "Sunday free plan". |
| **Today vs ideal** | ❌ No week view (PRD lists it under Pro; the paywall copy does not list it). TomorrowCard handles one day. |

### B6. "Can she have this?" at a restaurant / grandma's (Priya, Saturday lunch)

| | |
|---|---|
| **What she feels** | "The salmon has a soy-ginger glaze. The bread has honey butter. Is the bread okay? She's 9 months." |
| **What Pip says** | "Salmon — yes from 6 months, omega-3 pick; watch for bones. Honey butter — **not before 12 months (infant botulism risk)** — FDA/AAP. Ask for plain butter. Bread — yes, strips, toasted." |
| **What the screen shows** | A lookup field pinned to the top of Explore *and* reachable from Today's header ("Ask Pip"). Results as food-art cards with the verdict chip (yes-from-age / not yet / avoid / choking shape) and the shape rule text. |
| **The one tap** | Type → answer. "Add to today's table" replaces a slot via the planner's safety check ✅. |
| **Behind the tap** | `lookup-engine.ts` wraps the food in a synthetic recipe and runs `checkRecipe` ✅ — answers can never drift from the planner. |
| **Today vs ideal** | ✅ the lookup exists and is correct; 🟡 it is two taps away from Today and has no "dish" awareness (glaze, honey butter). A dish-level lookup ("honey butter") is a content question, not an engine one. |

### B7. The evening wind-down — tomorrow, sorted (Maya, 20:30)

| | |
|---|---|
| **What she feels** | "If tomorrow is sorted, I can go to sleep." |
| **What Pip says** | "Tomorrow's table is set. You have everything except zucchini and yogurt. Oats need 10 minutes tomorrow — or soak them tonight." |
| **What the screen shows** | TomorrowCard: four meals (How to · Swap), the store-order shopping list with check-offs, "Copy list" / "Send to [partner]", "I've got them all", and "Tonight" prep hints. |
| **The one tap** | "Send to Dan" → `navigator.share` to her partner; he opens a read-only "Tomorrow's table" link (no account) and sees meals + how to make. |
| **Behind the tap** | Everything exists today ✅ except the share. `shoppingText` is clipboard text; `navigator.share` is one line when available. |
| **Today vs ideal** | ✅ strong moment. 🟡 hidden behind "every meal logged" (a missed snack suppresses it) and "Copy list" is the only handoff. |

### B8. The 9-month texture wall (Priya / Maya, months 9–10)

| | |
|---|---|
| **What she feels** | "She gagged on the lumps and now refuses the spoon. Did I break her?" |
| **What Pip says** | "Lumps are a skill, not a preference — gagging is how she practices (choking is silent; gagging is loud). For 2 weeks Pip will go: soft mash → tiny soft pieces → finger food, one step at a time. [Show the ladder]" |
| **What the screen shows** | A stage-change card the day the baby turns 9 months (or the first time "Not today" repeats on a Stage-2 texture): a 2-week texture ladder, three example meals per rung, a 60-second "gagging vs. choking" card with the NHS/AAP badge, and "Keep purées for now" (respected, no shame). |
| **The one tap** | "Start the ladder" → the planner prefers the next rung's texture for lunch only, keeping breakfast safe. |
| **Behind the tap** | Stage 2 already widens textures (`stages.ts`). The ladder needs a `texturePreference` input to the planner (an ordinal between the stage's textures). |
| **Today vs ideal** | ❌ No moment, no ladder, no reassurance. The stage changes silently on the birthday; refusals just rest recipes. |

### B9. Return-to-work Monday (Maya, 12 weeks → 6 months)

| | |
|---|---|
| **What she feels** | "Pump, pack, drop-off, work, pick-up, dinner. Solids started the same month." |
| **What Pip says** | "Back to work this week? Three things: (1) Theo's lunch will be daycare-friendly Mon/Wed/Fri; (2) breakfast stays 5 minutes; (3) I'll set tomorrow every evening at 8. [Set my weekdays]" |
| **What the screen shows** | A one-time "weekdays" setup: which days are daycare days, who feeds lunch (daycare / grandma / partner), the time budget on work nights. Then Today shows a small "Daycare · pack lunch" chip on those days. |
| **The one tap** | "Set my weekdays" → saved to the profile; the planner uses it (lunch prefers packable recipes on daycare days). |
| **Behind the tap** | Profile gains `weekdays: { daycare: number[]; lunchBy: "daycare" \| "grandma" \| "partner" \| "me" }`; recipes gain a `packable` tag. |
| **Today vs ideal** | ❌ The product has no model of weekdays, daycare, or who feeds the baby. |

### B10. The 24-month graduation (Maya, month 24)

| | |
|---|---|
| **What she feels** | "He eats everything. I kind of don't need this anymore." (A little proud, a little sad.) |
| **What Pip says** | "Eighteen months, 1,240 meals, 9 allergens cleared, 14 foods at rest and back. You did that — Pip just set the table. [Download the book] [Tell a friend] [Keep going in Big-kid mode]" |
| **What the screen shows** | A graduation card with the numbers (from `weekSummary`/praise data), a year-in-review (favourite foods, iron days, stickers), and three actions. Big-kid mode continues with Stage-4 recipes until she closes the profile. |
| **The one tap** | "Download the book" → PDF of the journal + the stickers. |
| **Behind the tap** | Needs: an age > 24 mo path in the planner (today `stageForAge` returns null and the plan falls back to `stageId: 1` with recipes blocked by `recipe_age_out_of_range`), plus a journal export. |
| **Today vs ideal** | ❌ At 25 months the product degrades silently: empty slots, "none suit N months yet", no goodbye. |

---

## PART C — GAP REVIEW OF THE CURRENT PRODUCT

### C1. Coverage matrix (every journey × stage)

Evidence paths are relative to `web/`. "Verified" means read in code on 2026-11-24.

#### C1.1 Discovery → first value

| Stage | Coverage | Evidence / gap |
|---|---|---|
| Trigger (search, pediatrician, Reel) | ❌ | No SEO food pages; `src/app/page.tsx` has no lookup input (link to `/explore` only); no CDC badge (`components/source-badge.tsx` SOURCES = AAP, NHS, FDA, WHO, LEAP, USDA) |
| Landing | 🟡 | `src/app/page.tsx`: hero, 3 jobs, lookup teaser, AAP/NHS/WHO line, footer disclaimer ✅ · no pricing teaser, no social proof, no "no account — stays on your phone" line in the hero |
| Onboarding | ✅ | `components/onboarding/onboarding-wizard.tsx` (3 steps), `baby-basics.tsx` (future date rejected), `food-rules.tsx`, `consent-check.tsx`; < 4 mo → education screen |
| Onboarding context questions | ❌ | No "already started solids?", "who else feeds baby?", "daycare?" — `BabyProfile` (`lib/domain/types.ts`) has no fields for them |
| First plan | 🟡 | `app/(app)/today/page.tsx` auto-generates via `lib/use-planner.ts` → `app/api/plan/route.ts` ✅ · **needs the network**; no client fallback; server quota map is in-memory and resets on deploy (`api/plan/route.ts` `counters`) |
| First log | 🟡 | `components/today/meal-card.tsx` faces → `log-sheet.tsx` Save ✅ · two taps for the 90% path |
| Day-1 aha (TomorrowCard) | 🟡 | `components/today/tomorrow-card.tsx` ✅ · only after `dayComplete` (every planned slot logged) and ≥ 16:00 |

#### C1.2 Daily loop

| Stage | Coverage | Evidence / gap |
|---|---|---|
| 6 a.m. glance | 🟡 | Today renders saved plan from localStorage ✅ · no PWA manifest / service worker (`public/` empty; no `manifest`/`serviceWorker` anywhere in `src`) |
| Mealtime nudge | 🟡 | `lib/domain/nudges.ts` #3 (in-app only, max one) ✅ · no push/Notification API (grep: none) |
| Cook mode | ✅ | `app/(app)/cook/[recipeId]/page.tsx`: checklist, step progress, timer chips + WebAudio chime, "Serve it safe", wake lock, log at end |
| One-tap log | 🟡 | faces + sheet ✅ · Save is a second tap |
| Learning | 🟡 | `lib/domain/tracking.ts` `learnedFromLogs` exists and is tested but **has no caller** outside tests; likes/dislikes are written only by the Pip `like`/`dislike` intents (`lib/use-agent.ts`). Refusals do reach the planner via `history` `rejected` entries (`lib/app-state.tsx` `logMeal`) |
| Evening tomorrow + list | ✅ | `tomorrow-card.tsx`, `lib/domain/tomorrow.ts` (store-order sections, `shoppingText`, `prepHints`) |
| Praise | ✅ | `components/today/praise-card.tsx`, `lib/domain/praise.ts` (tiers 1/2/3/5/7/14/30) |

#### C1.3 Weekly rhythm

| Stage | Coverage | Evidence / gap |
|---|---|---|
| Sunday plan / week view | ❌ | No week plan anywhere; `TomorrowCard` is one day; paywall copy (`components/pricing/paywall.tsx` PRO_UNLOCKS) does not list a week view |
| Shopping | 🟡 | One-day list, clipboard "Copy list" (`tomorrow-card.tsx`) · no `navigator.share`, no staples, no WIC items (pantry = 119 whole foods; jars/pouches are not foods in `data/foods.ts`) |
| Batch-cook | 🟡 | `prepHints` suggest batch cooks (`lib/domain/tomorrow.ts`); 28 recipes tagged `batch-cook`, 29 `freezer-friendly` · no batch session, no freezer inventory |
| Eating out | 🟡 | Explore lookup ✅ (`components/explore/lookup-engine.ts`) · not reachable from Today; no "eating out" card |
| Partner handoff | ❌ | Clipboard text only |
| Weekly review | 🟡 | `components/journal/journal-screen.tsx`: week strip, this-week card, stickers, ≤ 4 insights ✅ · insights descriptive, no "next week" |

#### C1.4 Allergen introduction

| Stage | Coverage | Evidence / gap |
|---|---|---|
| Plan / next up | 🟡 | `lib/domain/allergens.ts` PRIORITY_ORDER + `nextToIntroduce` + `components/journal/allergens/next-up-card.tsx` ✅ · order is fixed; cannot follow a pediatrician's "egg first" |
| First taste | ✅ | sticker on MealCard; `log-sheet.tsx` notice + `introduceAllergen` → observing; `OBSERVATION_DAYS = 2` (`lib/domain/agent.ts`) — copy says "watch … over the next 2 days" while the CDC page says 3–5 days for new foods (trust friction, not a bug) |
| Observe | 🟡 | Countdown on tile ✅; planner blocks new allergens while observing ✅ (`agent.ts` `observingNow`) · no in-window guidance (gagging vs. choking, rash vs. hives) |
| Verdict | ✅ | `nudges.ts` #1 → `verdict-sheet.tsx` (cleared / reacted) ✅ |
| Maintenance | 🟡 | `buildScheduler` rotates cleared groups (Pro); planner +1.5 for maintenance ✅ · **no last-served tracking** (`AllergenExposure` has no `lastServedDate`), so "egg in 9 days?" is impossible |
| Reaction | 🟡 | VerdictSheet / Pip intent → `use-allergen-actions.ts` `markReacted` → avoid list ✅ · **LogSheet "Any reaction?" does not mark the group** (`log-sheet.tsx` `save()` writes `MealLog.reaction` only) |
| Pediatrician talk | 🟡 | `lib/domain/tracking.ts` `pediatricianSummary` + `components/journal/pediatrician-summary.tsx` ✅ · Pro-only, `window.print()` only, no share/PDF, no visit model |

#### C1.5 Stage transitions

| Stage | Coverage | Evidence / gap |
|---|---|---|
| 6 mo start | 🟡 | Stage 1 via `stageForAge` (`lib/domain/stages.ts`); iron scoring ✅ · no "first week" plan, no day-one moment |
| 9 mo textures | ❌ | Stage changes silently; no ladder, no reassurance |
| 12 mo toddler | 🟡 | `safety.ts` honey/salt redlines lift at 12 mo ✅ (silent) · no "what changes" card, no cow's-milk guidance |
| 18 mo family table | 🟡 | 18 recipes tagged `family-meal` ✅ · no "one dinner, baby version" view |
| 24 mo graduation | ❌ | `stageForAge` returns null > 24; `generatePlan` falls back to `stageId: 1`; recipes with `maxAgeMonths` ≤ 24 are blocked (`recipe_age_out_of_range`) → empty slots; only label is "Big-kid table" (`components/onboarding/baby-basics.tsx` `stageNameFor`) |

#### C1.6 Health & development moments

| Stage | Coverage | Evidence / gap |
|---|---|---|
| Well visits 6/9/12/15/18/24 | ❌ | No visit model; no prep; summary is Pro/print |
| Iron / weight | 🟡 | Explore iron-rich filter; planner iron scoring; "Iron on track" insight ✅ · no goal setting |
| Illness | ❌ | No illness mode; `REST_COOLDOWN_DAYS = 10` rests foods after a sick week |
| Teething / constipation | ❌ | Tags on 1 and 2 recipes respectively (`data/recipes.ts`); no moment, no bundle |
| Picky phase | 🟡 | Rest cooldown + "refused twice" nudge ✅ · no "normal phase" framing |
| Growth spurt | ❌ | — |

#### C1.7 Life logistics

| Stage | Coverage | Evidence / gap |
|---|---|---|
| Daycare handoff | ❌ | No packable variant, no caregiver card, no share; `BabyProfile` has no daycare/weekdays field |
| Grandma / babysitter | ❌ | — |
| Partner sharing | ❌ | Single `profile` + localStorage; no accounts (grep: no auth/sync SDK) |
| Travel | ❌ | — |
| Restaurants | 🟡 | Explore lookup ✅ · not from Today |
| Return to work | ❌ | — |
| Time-poor weekdays | 🟡 | Planner prefers ≤ 15 min at dinner/lunch (`agent.ts`); "N min" chip ✅ · no user-set time budget |

#### C1.8 Emotional journey

| Stage | Coverage | Evidence / gap |
|---|---|---|
| Anxiety → confidence | 🟡 | Verdict chips, first-taste notice, emergency copy, "Serve it safe" ✅ · no gagging-vs-choking content |
| Guilt / comparison | 🟡 | Non-judgemental Pip voice ✅ · nothing names it; no private-by-default framing |
| Fatigue | ❌ | No low-effort mode |
| Praise | ✅ | PraiseCard + stickers ✅ (complete days only) |
| Streak loss | ❌ | `computeStreak` (`tracking.ts`) resets to 0 silently; no acknowledgement |
| Quitting | ❌ | No exit capture |

#### C1.9 Monetization

| Stage | Coverage | Evidence / gap |
|---|---|---|
| Free value | 🟡 | Free tier generous ✅ · quota = in-memory per-device map, swaps bypass, `pro` is client-asserted (`api/plan/route.ts`) |
| Proven value → paywall | ✅ | `components/pricing/pricing-sheet.tsx`, `paywall.tsx` from pantry / scheduler / favourite / print ✅ |
| Trial / checkout | 🟡 | `app/api/checkout/route.ts` returns `simulated: true` and an entitlement for the **full period**; `trialDaysLeft` is cosmetic · no Stripe, no card, no reminder |
| Paid / renewal | ❌ | `billing.ts` `isProActive` reads `expiresAt` ✅ · no renewal moment, no receipt |
| Cancel / win-back | 🟡 | `components/profile/pro-card.tsx` downgrade with confirm ✅ · no reason capture, no pause, no win-back |

#### C1.10 Retention, lapse & return

| Stage | Coverage | Evidence / gap |
|---|---|---|
| Vacation / return | ❌ | `promoteIfDue` (`app-state.tsx`) promotes tomorrow only; stale plan on return |
| Refusal streak | 🟡 | Cooldown + nudge ✅ · logging refusals shrinks the pool; no reassurance |
| App fatigue | 🟡 | Quiet-when-quiet nudges ✅ · no novelty |
| Re-engagement | ❌ | No channel (no push/email), no analytics (grep: none) |

#### C1.11 Trust, privacy & data

| Stage | Coverage | Evidence / gap |
|---|---|---|
| Consent | ✅ | `consent-check.tsx`; `consentAcceptedAt` stored |
| "Where is my data?" | 🟡 | `privacy-card.tsx` honest ✅ · but no backup; clearing browser data loses everything |
| Export | 🟡 | Pro/print only |
| Delete | ✅ | `reset()` with a confirm that names what is deleted |
| Partner sharing | ❌ | — |
| Verify a claim | ❌ | `SourceBadge` is a `<span title>` — no `href` (PRD FR-04 AC2 unmet); no CDC badge |

#### C1.12 Next baby / multi-child

| Stage | Coverage | Evidence / gap |
|---|---|---|
| Any | ❌ | `state.profile: BabyProfile \| null` — single child by design (brief §11) |


### C2. Verified-capability ledger (what actually ships today)

Read in code on 2026-11-24. Use this as the ground truth when estimating; anything not on this list does not exist.

| Capability | State | Where |
|---|---|---|
| Landing with 3 jobs + lookup teaser + disclaimer; redirect to /today when a profile exists | ✅ | `src/app/page.tsx` |
| 3-step onboarding; future-birth-date rejected; < 4 mo education screen; consent checkbox gates finish | ✅ | `components/onboarding/*` |
| Auto-plan on first Today visit; per-day plan; swap slot; honest empty-slot diagnosis | ✅ | `app/(app)/today/page.tsx`, `lib/use-planner.ts`, `lib/domain/agent.ts` (`diagnoseEmptySlot`) |
| MealCard: reason, first-taste sticker, iron-rich, time, verbatim safety notes, 3 faces, How to make, Swap | ✅ | `components/today/meal-card.tsx` |
| LogSheet: faces, reaction toggle + note, verbatim emergency copy, first-taste → observing | ✅ | `components/today/log-sheet.tsx` |
| Praise card with streak tiers (1/2/3/5/7/14/30), confetti, dismiss-once-per-day; Journal stickers | ✅ | `components/today/praise-card.tsx`, `lib/domain/praise.ts`, `components/journal/reward-stickers.tsx` |
| TomorrowCard (≥ 16:00 & day complete): auto-plan tomorrow, store-order shopping list, check-offs, Copy list, I've got them all, Tonight hints | ✅ | `components/today/tomorrow-card.tsx`, `lib/domain/tomorrow.ts` |
| NudgeRail: 7 priorities, at most one on Today (verdict · first taste · mealtime · pantry gap · rest · cleared · quota) | ✅ | `lib/domain/nudges.ts`, `components/agent/nudge-rail.tsx` |
| Cook mode: ingredient checklist, step cards + progress, timer chips + chime, Serve it safe, log at end, wake lock | ✅ | `app/(app)/cook/[recipeId]/page.tsx` |
| Journal: week strip, this-week card, stickers, ≤ 4 insights, add-a-meal (slot, foods, amount, reaction, note) | ✅ | `components/journal/*`, `lib/domain/tracking.ts` |
| Allergen map: 3×3 grid, next-up card, verdict sheet, group sheet with confirm-on-remove; Pro 14-day scheduler | ✅ | `components/journal/allergens/*`, `lib/domain/allergens.ts` |
| Explore: "Can baby eat X?" (yes / avoided / redline / not yet) through the real engine; filters; recipe detail; favourite (Pro); add-to-today | ✅ | `components/explore/*`, `components/recipes/*` |
| Pantry: food grid, plan-from-pantry (Pro), shopping gap | ✅ | `components/pantry/*` |
| Me: baby card + edit, learned foods chips (removable), approach / diet / allergies / units, Pro card (downgrade w/ confirm), pediatrician card, privacy card (clear all data w/ confirm) | ✅ | `app/(app)/me/page.tsx`, `components/profile/*` |
| Pip chat: 16 intents, keyword fallback, LLM intent parse + narration (env-gated), reaction requires confirmation, Undo cards | ✅ | `lib/domain/agent_intents.ts`, `lib/use-agent.ts`, `components/agent/pip-chat.tsx` |
| Safety engine: honey < 12 mo, salt < 12, sugar < 24, caffeine, juice < 12, always-forbidden, mercury, recipe age window, food min age, allergen match, choking processing / shape, unknown ingredient; warnings for first taste, rice rotation, active reaction | ✅ | `lib/domain/safety.ts` |
| Print via `window.print()` (Today, Pro; pediatrician summary, Pro) | ✅ | `today/page.tsx`, `components/journal/pediatrician-summary.tsx` |
| Data: 57 recipes (Stage 1 17 · 2 15 · 3 15 · 4 10), 119 foods, 208 tests | ✅ | `src/data/recipes.ts`, `src/data/foods.ts` |
| Auto-learning "loved ≥ 2 → liked" | 🟡 | `tracking.ts` `learnedFromLogs` computed + tested, **never applied** (no caller); only Pip `like`/`dislike` intents write `likedFoodIds` |
| Reaction on a meal marks the allergen | 🟡 | only via verdict sheet / chat; LogSheet leaves it to the map |
| Allergen maintenance tracking | 🟡 | scheduler rotates; no `lastServedDate` |
| Free quota (1 plan/day) | 🟡 | in-memory per-device map, resets on deploy, swaps bypass, `pro` client-asserted (`app/api/plan/route.ts`) |
| Trial | 🟡 | checkout grants the full period; `trialDaysLeft` cosmetic (`app/api/checkout/route.ts`) |
| Source badges | 🟡 | non-clickable `<span title>` (`components/source-badge.tsx`); no CDC |
| Over 24 months | 🟡 | "Big-kid table" label only; planner degrades |
| Offline | 🟡 | saved plan renders; a new plan needs the network; no service worker |
| Partner handoff | 🟡 | "Copy list" clipboard text |
| Pediatrician summary | 🟡 | Pro + print only |
| Push / reminders / email / SMS; notification toggles in Me (brief §4.7 lists them) | ❌ | none in `src` |
| Accounts / sync / backup | ❌ | localStorage only (`lib/app-state.tsx`) |
| Multi-baby | ❌ | single `profile` |
| Caregiver / daycare / partner sharing | ❌ | — |
| PWA manifest / service worker / install | ❌ | `public/` empty |
| Real payments / receipts / renewal / cancel reasons / win-back | ❌ | mock only |
| Well visits / growth notes / illness / teething / constipation modes | ❌ | — |
| Stage-change moments (9 mo, 12 mo, 18 mo, 24 mo) | ❌ | — |
| Week view / weekly list | ❌ | — |
| Streak-loss handling / re-engagement | ❌ | — |
| Analytics / event counters (PRD FR-11 AC3 "first-party event counters") | ❌ | none |
| Share (`navigator.share`) / share links / PDF export | ❌ | clipboard only |
| Spanish locale | ❌ | `lang="en"` (`app/layout.tsx`) |

### C3. Prioritized backlog

Impact 1–5 (5 = moves retention or safety materially) · Effort S ≤ 1 day · M 2–5 days · L > 1 week. Every proposal names the screen and the one tap. "Journey" refers to Part A.

| ID | Journey | Gap (from C1) | Proposal — what to build, concretely | Impact | Effort | Priority | Metric it moves |
|---|---|---|---|---|---|---|---|
| TT-01 | A2, A10 | No reminders; no PWA; no offline | **Installable PWA.** Manifest + service worker: cache the app shell, the current plan and every recipe in it; render before the network. After the day-1 aha, Today shows one Pip card: "Add TinyTable to your home screen?" [Add]. In-app nudge #3 becomes a local notification when the app is installed and the slot window starts. | 5 | M | **P0** | Install rate; D14 return; /today LCP < 2.5 s offline |
| TT-02 | A4 | LogSheet reaction does not mark the allergen | **Reaction → exclusion in one tap.** In `LogSheet`, after the emergency copy, when the meal has a single candidate group (`pick.introducesAllergen`, or the recipe's only untried/observing group): "Mark {group} as reacted? Every plan will skip it." [Mark] [Not sure]. Calls `markReacted`; shows an Undo chip. Otherwise: "Which food?" chips of the meal's allergen groups. | 5 | S | **P0** | reaction → exclusion < 1 s; % reactions marked without visiting the map |
| TT-03 | A2, A8 | Learning never applied | **Close the learning loop.** On every log save, run `learnedFromLogs`; apply new likes/dislikes to the profile; Journal shows "Pip learned: sweet potato is a keeper" with [Undo]. Me → "What Pip knows" becomes the audit of *both* typed and learned preferences. | 4 | S | **P0** | % profiles with ≥ 1 learned pref by day 7; swap rate ↓ |
| TT-04 | A11 | Badges are not links; no CDC | **Make every badge a link.** `SourceBadge` → `<a target=_blank rel=noopener>` to the source hub; add CDC (solids page) and link FDA lead/arsenic pages from the rice warning. | 3 | S | **P0** | badge tap rate (needs TT-05) |
| TT-05 | All | No analytics at all | **Privacy-first first-party counters.** POST /api/events (deviceId only, no profile fields): plan_generated, meal_logged, cook_opened, tomorrow_planned, paywall_view, trial_start, lookup, badge_tap, share_open. Enough to compute W4, TTFP, funnel. | 4 | M | **P0** | Exists; W4 reportable |
| TT-06 | A3, A7, A11 | No partner/caregiver sharing | **Read-only "Tonight's table" link.** From TomorrowCard and MealCard: [Send to partner] → `navigator.share` + copyable URL with a token (no account; read-only; expires in 7 days). Page shows meals, how-to, the safety line and a caregiver card (name · age · avoid list · "no honey before 12 mo" · serve shape · emergency copy). | 4 | M | **P0** | % households with ≥ 2 devices; caregiver-page views |
| TT-07 | A4, A6 | Pediatrician export is Pro/print-only; no visit model | **Well-visit companion.** Derive 6/9/12/15/18/24-mo dates from the birth date. Three days before: prep card on Today ("Bring: allergen map, meals/day, iron days") + [Share one-pager] (free, link/PDF). After: 30-second note [All good] [More iron] [Avoid something] [New instruction] → becomes a planner goal for 30 days. | 4 | M | **P0** | Export-at-visit rate; retention through the visit month |
| TT-08 | A1, A2 | First plan needs the network; quota resets on deploy | **Client-side first plan.** When `/api/plan` fails, run `generatePlan` locally (it is pure TS) and show the plan with a "offline plan — will re-sync" note. | 3 | S | **P0** | First-plan success ≥ 99% |
| TT-09 | A3 | No week view | **Sunday "Plan the week" (Pro).** Sunday card on Today → `/week`: 7-day strip, consolidated store-order list (reuse `sectionShopping`), "Staples" row, swap any meal. Free: a preview of Monday with [Pro]. | 4 | M | **P1** | % Sunday sessions; trial starts from the week preview |
| TT-10 | A7 | Nothing for daycare | **Weekdays + "Pack for daycare".** Optional onboarding chip + Me section: daycare days, who feeds lunch, nut-free classroom. Lunch card on daycare days gets a "Pack for daycare" variant (protein + fruit/veg; `packable` recipe tag; CACFP-shaped) + [Send to daycare] (share card from TT-06). | 4 | M | **P1** | Daycare cards shared / week; D30 of daycare personas |
| TT-11 | A8 | Streak loss is silent | **Welcome back, kindly.** When `computeStreak` drops from ≥ 2 to 0 on return, PraiseCard renders a "welcome back" variant: keeps earned stickers, says "streaks are for you, not for us", offers [Just dinner tonight?] (low-effort mode: plan only dinner). | 3 | S | **P1** | Return within 48 h after a lapse |
| TT-12 | A4 | No maintenance tracking | **"Egg in 9 days?"** Add `lastServedDate` to exposures (set on log when the recipe contains a cleared group). Nudge (new priority 6b): "{group} hasn't been served in N days" [Plan it at lunch]. Scheduler shows *actual* vs planned cadence. | 3 | S | **P1** | Cleared groups served ≥ 2×/wk |
| TT-13 | A11 | Data dies with the browser | **Backup first, accounts second.** Me → Privacy: [Save an encrypted backup] (passphrase → file) and [Restore]. Then accounts (email magic link, COPPA notice) with encrypted sync → enables TT-06 without tokens and TT-14 quota. | 4 | M → L | **P1** | Data-loss tickets → 0; restore rate |
| TT-14 | A9 | Payments are mock; quota is advisory | **Stripe + real quota.** `/api/checkout` → Stripe Checkout; webhook grants entitlement with `trialEndsAt`; 3-day pre-charge email. Server quota keyed to account (or deviceId until accounts); free = 1 plan/day + 2 swaps, enforced. | 3 | M | **P1** | Trial → paid ≥ 40%; quota bypass → 0 |
| TT-15 | A4 | Fixed allergen priority | **"Pediatrician said X first?"** Override on the next-up card: pick a group → reorder; Pip keeps the "one new per day" rule. | 2 | S | **P1** | Allergen 1 started within 7 days |
| TT-16 | A4 | 2-day watch vs CDC 3–5 days; nudge says "about a week" but cooldown is 10 days | **Say what we do and why.** Observation copy: "Pip watches for 2 days, then asks. CDC suggests waiting 3–5 days before the next *new* food — Pip schedules that automatically." Setting "Watch for 3 days". Fix the nudge string to "10 days". | 2 | S | **P1** | Verdict completion; support questions ↓ |
| TT-17 | A2 | Two-tap log | **One-tap log + Undo.** Face tap logs immediately (haptic, stamp) with an "Undo / add note" chip; the sheet opens only from the chip or "Reaction?". | 3 | S | **P1** | Log rate per planned meal |
| TT-18 | A1 | Landing has no lookup, price, or CDC | **Landing that answers.** Inline "Can baby eat X?" → `/explore?q=`; price line under the hero ("$12.99/mo · $79.99/yr · 7-day trial · no card for the trial"); CDC badge; "No account — stays on your phone". | 3 | S | **P1** | Landing → onboarding ≥ 40%; lookup usage |
| TT-19 | A1 | No SEO food pages | **Programmatic "can baby eat X" pages.** SSG one page per food (119) with the engine verdict by age band, the shape rule, sources, FAQ schema; CTA into onboarding with the food pre-answered. | 3 | M | **P1** | Organic sessions; lookup → onboarding |
| TT-20 | A5 | Over 24 months degrades; no graduation | **Big-kid mode + graduation.** `stageForAge` returns Stage 4 through 36 mo; at 24 mo a graduation card (meals, allergens, stickers) + [Download the book] (journal PDF) + [Tell a friend]. | 3 | S | **P1** | Churn at 24–25 mo ↓; referral clicks |
| TT-21 | A6 | No illness / teething / constipation modes | **"Sick this week?"** One-tap mode on Today: pause learning and cooldowns, prefer gentle foods, shrink to 3 safe winners; symptom bundles (prunes/pear/peach; cold foods for teething) — educational, cited, never dosing advice. | 3 | S | **P2** | Re-engagement after illness; refusals during illness ↓ |
| TT-22 | A5 | No 9-month texture moment | **Texture ladder.** Stage-change card at 9 mo (or on repeated Stage-2 refusals): 2-week ladder (mash → soft pieces → finger food), gagging-vs-choking card, `texturePreference` ordinal feeds the planner for lunch only. | 3 | M | **P2** | Stage-2 acceptance; "went back to purées" ↓ |
| TT-23 | A3 | No batch session / freezer inventory | **Sunday batch session.** Queue 3 recipes → one consolidated ingredient checklist → cook mode per recipe → "froze N portions" → freezer inventory feeds "Tonight: reheat" hints. | 2 | M | **P2** | Batch sessions / week |
| TT-24 | A10 | No travel / return handling | **"Away this week?"** Travel mode: no-cook, pouch-friendly plan; on return a "We're back — re-plan today" card. | 2 | S | **P2** | Return within 48 h of trip end |
| TT-25 | A8 | No exit capture | **One question on the way out.** After 7+ days away: "What changed?" chips (baby eats fine / too much logging / plan didn't fit / went back to Solid Starts / other) + [Pause for 2 months]. | 2 | S | **P2** | Cancel/lapse reason mix |
| TT-26 | A2 | No time budget | **"Tonight: 10 / 20 / 40 min"** segmented control on Today → planner time filter. | 2 | S | **P2** | ≤ time-budget pick rate |
| TT-27 | A12 | Single child | **Profiles switcher** (Me): add baby, switch, "one dinner, two ways". | 2 | L | **P2** | Multi-child households |

### C4. Quick wins (≤ 1 day each, in ship order)

| # | Item | Why first | Files |
|---|---|---|---|
| 1 | TT-02 Reaction → mark allergen from the LogSheet | Safety promise ("a logged reaction excludes the group everywhere") currently has a hole on the most-traumatic path | `components/today/log-sheet.tsx`, `components/journal/use-allergen-actions.ts` |
| 2 | TT-03 Wire `learnedFromLogs` into log save + "Pip learned" Undo | The product *says* it learns; today it only displays. One function call + one card | `lib/app-state.tsx`, `components/journal/journal-screen.tsx` |
| 3 | TT-04 Badge links + CDC badge | Trust wedge; PRD AC unmet; ~20 lines | `components/source-badge.tsx` |
| 4 | TT-16 Observation copy + nudge "10 days" | Removes a contradiction a US mom will spot against the CDC page | `components/today/log-sheet.tsx`, `lib/domain/nudges.ts` |
| 5 | TT-17 One-tap log + Undo | The brief's own principle #2 ("one tap for the 90% path") is not met today | `components/today/meal-card.tsx` |
| 6 | TT-18 Landing lookup + price line + CDC | Acquisition; the SEO wedge has no entry point on the page | `app/page.tsx` |
| 7 | TomorrowCard at ≥ 2 meals logged + `navigator.share` | Un-hides the best moment; one API call for sharing | `components/today/tomorrow-card.tsx` |
| 8 | Free the pediatrician summary | PRD §8: safety is never paywalled; the export is the pediatrician-recommendation trigger | `components/journal/journal-screen.tsx`, `components/profile/pediatrician-card.tsx` |
| 9 | TT-11 Welcome-back variant | Kindness at the moment of lapse; copy + one branch | `components/today/praise-card.tsx` |

### C5. Bigger bets (sequence, not parallel)

| Order | Bet | Why this order | Depends on |
|---|---|---|---|
| 1 | **TT-05 analytics** | Nothing below can be evaluated without W4 and funnel numbers | — |
| 2 | **TT-01 PWA + service worker** | Biggest retention lever that needs no account; also fixes "6 a.m. flaky Wi-Fi" | — |
| 3 | **TT-06 share link + caregiver card → TT-10 daycare** | Turns the product from "mom's phone" into "the household's table"; daycare is the US weekday reality | TT-01 (install) helps; no hard dep |
| 4 | **TT-07 well-visit companion** | Six built-in moments; makes the pediatrician a distribution channel | TT-06 (share), TT-08 |
| 5 | **TT-13 backup → accounts** | Required before charging real money and before push to a second device | TT-05 |
| 6 | **TT-14 Stripe + real quota** | Only after the value moments (week view, daycare, visits) exist to pay for | TT-13 |
| 7 | **TT-09 week view · TT-22 texture ladder · TT-21 sick mode · TT-20 big-kid mode** | The "months 9–24" product; today the app is best in months 6–8 | — |
| 8 | **TT-19 SEO food pages · TT-27 multi-child** | Acquisition at scale; household expansion | — |

### C6. What NOT to build (anti-personas and scope traps)

| Don't build | Why | What to do instead |
|---|---|---|
| Free-form medical chat ("is this rash an allergy?") | Liability; COPPA; the engine-first contract is the product's credibility | Keep `can_eat` to engine verdicts; add *sourced* educational cards at moments (B2, B8) |
| Growth charts, sleep tracking, diaper logs | Huckleberry's turf; dilutes the three jobs; adds daily data-entry burden | Capture only what a well visit needs (weight %ile as an optional note) inside TT-07 |
| Recipe UGC, comments, community | Moderation, COPPA, and the comparison culture we are trying to relieve | Private "our week" card; no social surface |
| "Ask a dietitian" / telehealth | Scope trap; regulatory | A "questions for the pediatrician" list in the visit prep |
| Instacart / Walmart cart integration | Partnership + margin complexity before retention is proven | "Copy list" + share (TT-06); revisit after week view exists |
| Native iOS/Android app | The web-first wedge is the strategy; PWA gets 80% of the benefit | TT-01 first; revisit after D30 > 25% |
| Adult meal planning / family recipe vault | Stage 4 "family-meal" covers the real need | "One dinner, baby version" inside the family-meal recipes |
| Spanish locale now | Retention is unproven in English | Keep strings extractable (they already are, per component) |
| Pediatrician dashboard | Pediatricians are *recipients* of exports, not users | TT-07 share link |
| Streak freezes for sale / guilt monetization | Wrong for exhausted moms; erodes trust | Kind streaks (TT-11); charge for convenience (week view, tomorrow every evening, daycare) |
| **Anti-persona: the "foodie" parent** who wants gourmet, restaurant-style baby recipes | Not the wedge; recipe volume is not winnable against Solid Starts' 300+ | Keep 57 recipes excellent and safety-first; win on *reactive planning* |
| **Anti-persona: the clinician / WIC counselor** as a user | Different product | Serve them *through* the mom (visit prep, daycare card) |

---

## C7. Sources

- AAP / Bright Futures well-child schedule (6, 9, 12, 15, 18, 24 mo): [HealthyChildren.org](https://www.healthychildren.org/English/family-life/health-management/Pages/Well-Child-Care-A-Check-Up-for-Success.aspx)
- CDC — when/what/how to introduce solids (~6 mo; not before 4; 3–5 days between new foods; allergens early; vary cereals): [CDC.gov, Apr 2026](https://www.cdc.gov/infant-toddler-nutrition/foods-and-drinks/when-what-and-how-to-introduce-solid-foods.html)
- WHO — complementary feeding around 6 months: [WHO](https://www.who.int/health-topics/complementary-feeding)
- Peanut introduction: [ACAAI](https://acaai.org/resource/introducing-peanuts-early-what-parents-should-know-about-preventing-peanut-allergy/) · [AAP 2025: peanut allergies declined after early introduction](https://www.aap.org/en/news-room/news-releases/pediatrics2/2025/peanut-allergies-declined-following-recommendation-for-early-introduction/)
- FDA Closer to Zero: [lead action levels (Jan 2025)](https://www.fda.gov/regulatory-information/search-fda-guidance-documents/guidance-industry-action-levels-lead-processed-food-intended-babies-and-young-children) · [inorganic arsenic in infant rice cereal](https://www.fda.gov/food/chemical-metals-natural-toxins-pesticides-guidance-documents-regulations/supporting-document-action-level-inorganic-arsenic-rice-cereals-infants)
- Paid leave: 27% of civilian workers; 14% lowest quartile vs 48% top decile; 13 states + DC: [CBS News Pittsburgh (BLS data, 2024)](https://www.cbsnews.com/pittsburgh/news/more-us-parents-than-ever-have-paid-leave-this-mothers-day-but-most-still-dont-2/)
- CACFP infant meal pattern (6–11 months): [USDA Food and Nutrition Administration](https://fns-prod.azureedge.us/cacfp/nutrition-standards/infant-meal-patterns)
- WIC maximum monthly allowances (infant 6–11 mo cereal 8/16 oz, baby food F&V 128 oz, meat 40 oz; child 12–23 mo CVB $26): [USDA WIC](https://fns-prod.azureedge.us/wic/food-packages/maximum-monthly-allowances)
- Daycare daily reports as a norm: [brightwheel](https://mybrightwheel.com/childcare-centers/preschool-daily-report/)
- Mental load / workforce: 62% of moms in 2025 left the workforce or cut hours; 82% of Gen Z moms considered leaving in 2024: [Motherly, State of Motherhood 2018–2025](https://mother.ly/state-of-motherhood/)
- Category pricing: [Solid Starts app](https://solidstarts.com/app/) ($19.99/mo · $59.99/3 mo · $99.99/yr per [01-market-research.md](01-market-research.md)); Huckleberry, Annabel Karmel, Kinedu in [01-market-research.md §2–3](01-market-research.md)

> Product docs referenced: [01-market-research.md](01-market-research.md) · [02-prd.md](02-prd.md) · [03-user-stories.md](03-user-stories.md) · [05-agentic-ux-brief.md](05-agentic-ux-brief.md) · [web/README.md](../../web/README.md)



---

## D. Implementation status (2026-11-25)

Every item TT-01..TT-27 shipped in `d91e304` except where noted. Mount points: Today = PraiseCard → TomorrowCard (Share) → WelcomeBack → HealthMoments → NudgeRail → InstallCard; footer = Ask Pip · Plan the week (/week) · Share today's table · Print. Me = Babies → Time budget → Daycare → Reminders → learned/editors → Backup & restore → Exit survey → Pro (restore purchases) → Pediatrician summary (free) → Privacy.

| ID | Status | Where |
|---|---|---|
| TT-01 | shipped | manifest + sw.js + PwaRegister/InstallCard/ReminderSettings |
| TT-02 | shipped | LogSheet reaction → "Yes, mark {group}" + Undo |
| TT-03 | shipped | app-state applies learnedFromLogs on save; Journal "Pip learned" |
| TT-04 | shipped | SourceBadge links + CDC |
| TT-05 | shipped | lib/track → /api/events (deviceId only, JSONL) |
| TT-06 | shipped | /api/share, /s/[token], ShareButton |
| TT-07 | shipped | visits.ts, VisitPrepCard (free one-pager) |
| TT-08 | shipped | on-device generatePlan fallback (use-planner, week-planner) |
| TT-09 | shipped | /week (Pro), 7-day strip, consolidated shopping, variety across days |
| TT-10 | shipped | DaycareSettings + PackNote on lunch |
| TT-11 | shipped | WelcomeBackCard |
| TT-12 | shipped | exposures.lastServedDate + maintenance nudge (6.5) |
| TT-13 | partial | encrypted backup/restore shipped; accounts/sync still a follow-up |
| TT-14 | partial | Stripe boundary + honest trials + persistent quota; needs live keys + a Stripe CLI smoke test |
| TT-15 | shipped | allergen order override with Undo |
| TT-16 | shipped | observation copy + nudge wording |
| TT-17 | shipped | one-tap log + Undo / Add note |
| TT-18 | shipped | landing lookup, prices, trust row, FAQ JSON-LD |
| TT-19 | shipped | /foods/[id] × 119 (SSG from the real engine) |
| TT-20 | shipped | Stage 4 to 36 mo + graduation card |
| TT-21 | shipped | sick mode (planner filter + card) |
| TT-22 | shipped | texture ladder card + planner preference |
| TT-23 | shipped | batch session + freezer on /week |
| TT-24 | shipped | travel mode = no-cook/≤10 min picks |
| TT-25 | shipped | exit survey (7-day absence, 30-day re-ask gate) |
| TT-26 | shipped | time budget picker → planner filter |
| TT-27 | shipped | siblings switcher (full state per child) |

Deliberately not done: allergen data on public share links (privacy), real push (needs accounts), a Stripe smoke test (needs keys).
