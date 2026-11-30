import { afterEach, describe, expect, it } from "vitest";
import {
  INSIGHT_PRIORITY,
  LEARNING_WINDOW_DAYS,
  LOG_SLOT_ORDER,
  MAX_INSIGHTS,
  buildInsights,
  foodsInRecipe,
  isIronRichLog,
  learnedFromLogs,
  localIsoDate,
  logsOn,
  makeLog,
  pediatricianSummary,
  restsFromLogs,
  slotState,
  slotWindowStatus,
  weekDays,
  weekSummary,
} from "./tracking";
import type {
  AllergenExposure,
  AllergenGroup,
  BabyProfile,
  DayPlan,
  LogSlot,
  MealLog,
  PlanHistoryEntry,
} from "./types";

// ---- Fixtures ----------------------------------------------------------------

/** Local-time Date helper: D(2026, 10, 26, 12) → Thu 26 Nov 2026 at 12:00 local. */
const D = (y: number, monthIndex: number, day: number, h = 12, m = 0) => new Date(y, monthIndex, day, h, m);

/** The week under test: Mon 23 Nov – Sun 29 Nov 2026; "today" is Thursday 26 Nov. */
const THURSDAY = D(2026, 10, 26);
const MON = "2026-11-23";
const TUE = "2026-11-24";
const WED = "2026-11-25";
const THU = "2026-11-26";
const FRI = "2026-11-27";

let seq = 0;
/** Deterministic MealLog fixture; createdAt defaults to a fixed time on the log's date. */
const L = (over: Partial<MealLog> & Pick<MealLog, "date" | "mealSlot">): MealLog => {
  seq += 1;
  return {
    id: "log-" + seq,
    recipeId: null,
    foodIds: [],
    amount: "some",
    reaction: false,
    createdAt: over.date + "T12:00:00.000Z",
    ...over,
  };
};

const profile = (over: Partial<BabyProfile> = {}): BabyProfile => ({
  name: "Milo",
  birthDate: "2026-05-20", // 6 months on Thu 26 Nov 2026
  feedingApproach: "mixed",
  dietStyle: "none",
  allergenAvoid: [],
  dislikedFoodIds: [],
  likedFoodIds: [],
  units: "us",
  ...over,
});

const exposure = (
  group: AllergenGroup,
  status: AllergenExposure["status"],
  firstTriedDate: string,
  extra: Partial<AllergenExposure> = {},
): AllergenExposure => ({ group, status, firstTriedDate, ...extra });

const planFor = (date: string, meals: DayPlan["meals"]): DayPlan => ({
  date,
  meals,
  summary: "test",
  stageId: 1,
});
const pick = (recipeId: string) => ({ recipeId, reason: "test", safetyNotes: [], introducesAllergen: null });
const NO_HISTORY: PlanHistoryEntry[] = [];

/** Four planned-slot meals logged on one day. */
const fullDay = (date: string, amount: MealLog["amount"] = "some"): MealLog[] =>
  (["breakfast", "lunch", "snack", "dinner"] as const).map((mealSlot) => L({ date, mealSlot, amount }));

/** Run `fn` under a different host timezone (Node re-reads TZ on assignment). */
function withTimeZone<T>(tz: string, fn: () => T): T {
  const prev = process.env.TZ;
  process.env.TZ = tz;
  try {
    return fn();
  } finally {
    if (prev === undefined) delete process.env.TZ;
    else process.env.TZ = prev;
  }
}

const ORIGINAL_TZ = process.env.TZ;
afterEach(() => {
  // Safety net in case a withTimeZone run was interrupted.
  if (process.env.TZ !== ORIGINAL_TZ) {
    if (ORIGINAL_TZ === undefined) delete process.env.TZ;
    else process.env.TZ = ORIGINAL_TZ;
  }
});

// ---- weekDays ------------------------------------------------------------------

describe("weekDays", () => {
  it("returns Monday..Sunday of the anchor's week across a month boundary", () => {
    // Wed 1 Apr 2026 → the week starts Mon 30 Mar.
    expect(weekDays(D(2026, 3, 1))).toEqual([
      "2026-03-30",
      "2026-03-31",
      "2026-04-01",
      "2026-04-02",
      "2026-04-03",
      "2026-04-04",
      "2026-04-05",
    ]);
  });

  it("returns Monday..Sunday across a year boundary", () => {
    // Thu 31 Dec 2026 → Mon 28 Dec 2026 … Sun 3 Jan 2027.
    expect(weekDays(D(2026, 11, 31))).toEqual([
      "2026-12-28",
      "2026-12-29",
      "2026-12-30",
      "2026-12-31",
      "2027-01-01",
      "2027-01-02",
      "2027-01-03",
    ]);
  });

  it("treats Monday as the first day and Sunday as the last", () => {
    expect(weekDays(D(2026, 10, 23))[0]).toBe(MON); // Mon 23 Nov starts its own week
    expect(weekDays(D(2026, 10, 23))[6]).toBe("2026-11-29");
    const sunday = weekDays(D(2026, 10, 22)); // Sun 22 Nov closes the previous week
    expect(sunday[0]).toBe("2026-11-16");
    expect(sunday[6]).toBe("2026-11-22");
  });

  it("uses the local calendar date, so early-morning and late-night anchors agree (UTC-safe)", () => {
    // In Asia/Shanghai, 00:15 local on 23 Nov is 16:15Z on the 22nd — a naive
    // toISOString().slice(0, 10) would report the wrong day and the wrong week.
    withTimeZone("Asia/Shanghai", () => {
      expect(localIsoDate(D(2026, 10, 23, 0, 15))).toBe(MON);
      expect(weekDays(D(2026, 10, 23, 0, 15))[0]).toBe(MON);
      expect(weekDays(D(2026, 10, 23, 23, 45))).toEqual(weekDays(D(2026, 10, 23, 0, 15)));
    });
    withTimeZone("America/Los_Angeles", () => {
      // 23:45 local on 23 Nov is 07:45Z on the 24th — the naive slice would skip a day.
      expect(localIsoDate(D(2026, 10, 23, 23, 45))).toBe(MON);
      expect(weekDays(D(2026, 10, 23, 23, 45))[0]).toBe(MON);
    });
  });

  it("gives the same week for the same wall-clock anchor in every timezone", () => {
    const zones = ["UTC", "Asia/Shanghai", "America/New_York", "Pacific/Kiritimati", "Pacific/Pago_Pago"];
    const weeks = zones.map((tz) => withTimeZone(tz, () => weekDays(D(2026, 10, 26, 0, 30)).join(",")));
    expect(new Set(weeks).size).toBe(1);
    expect(weeks[0].startsWith(MON)).toBe(true);
  });

  it("is unaffected by a DST transition inside the week", () => {
    // US DST starts Sun 8 Mar 2026 at 02:00; Europe's starts Sun 29 Mar 2026.
    withTimeZone("America/New_York", () => {
      expect(new Date(2026, 2, 8, 1, 30).getTimezoneOffset()).toBe(300); // precondition: EST before the jump
      expect(new Date(2026, 2, 8, 3, 30).getTimezoneOffset()).toBe(240); // …and EDT after it
      const before = weekDays(new Date(2026, 2, 8, 1, 30));
      const after = weekDays(new Date(2026, 2, 8, 3, 30));
      expect(before).toEqual(["2026-03-02", "2026-03-03", "2026-03-04", "2026-03-05", "2026-03-06", "2026-03-07", "2026-03-08"]);
      expect(after).toEqual(before);
    });
    withTimeZone("Europe/London", () => {
      expect(weekDays(new Date(2026, 2, 29, 1, 0))).toEqual([
        "2026-03-23",
        "2026-03-24",
        "2026-03-25",
        "2026-03-26",
        "2026-03-27",
        "2026-03-28",
        "2026-03-29",
      ]);
    });
  });
});

// ---- logsOn / slot windows ------------------------------------------------------

describe("logsOn", () => {
  it("filters by date and orders by slot then creation time, leaving the input untouched", () => {
    const input = [
      L({ date: TUE, mealSlot: "extra", createdAt: "2026-11-24T18:00:00.000Z", note: "second extra" }),
      L({ date: TUE, mealSlot: "dinner" }),
      L({ date: WED, mealSlot: "breakfast" }),
      L({ date: TUE, mealSlot: "extra", createdAt: "2026-11-24T08:00:00.000Z", note: "first extra" }),
      L({ date: TUE, mealSlot: "breakfast" }),
      L({ date: TUE, mealSlot: "lunch" }),
      L({ date: TUE, mealSlot: "snack" }),
    ];
    const snapshot = input.map((l) => l.id);
    const out = logsOn(input, TUE);
    expect(out.map((l) => l.mealSlot)).toEqual(["breakfast", "lunch", "snack", "dinner", "extra", "extra"]);
    expect(out[4].note).toBe("first extra");
    expect(out.every((l) => l.date === TUE)).toBe(true);
    expect(input.map((l) => l.id)).toEqual(snapshot);
    expect(LOG_SLOT_ORDER).toEqual(["breakfast", "lunch", "snack", "dinner", "extra"]);
  });
});

describe("slotWindowStatus", () => {
  it.each([
    ["breakfast", D(2026, 10, 26, 6, 59), "before"],
    ["breakfast", D(2026, 10, 26, 7, 0), "during"],
    ["breakfast", D(2026, 10, 26, 9, 59), "during"],
    ["breakfast", D(2026, 10, 26, 10, 0), "after"],
    ["lunch", D(2026, 10, 26, 11, 29), "before"],
    ["lunch", D(2026, 10, 26, 11, 30), "during"],
    ["lunch", D(2026, 10, 26, 14, 0), "after"],
    ["snack", D(2026, 10, 26, 16, 0), "during"],
    ["dinner", D(2026, 10, 26, 23, 30), "after"],
    ["dinner", D(2026, 10, 26, 12, 0), "before"],
  ] as const)("%s at %s is %s", (slot, now, expected) => {
    expect(slotWindowStatus(slot, now)).toBe(expected);
  });
});

describe("slotState", () => {
  it("marks the earliest open slot of the morning as next and the rest upcoming", () => {
    const now = D(2026, 10, 26, 6, 0);
    expect(slotState("breakfast", THU, [], now)).toBe("next");
    expect(slotState("lunch", THU, [], now)).toBe("upcoming");
    expect(slotState("snack", THU, [], now)).toBe("upcoming");
    expect(slotState("dinner", THU, [], now)).toBe("upcoming");
  });

  it("keeps the slot whose window is open as next (it is the meal to act on)", () => {
    const now = D(2026, 10, 26, 9, 0);
    expect(slotState("breakfast", THU, [], now)).toBe("next");
    expect(slotState("lunch", THU, [], now)).toBe("upcoming");
  });

  it("moves next along once a window has passed, and marks the passed slot missed", () => {
    const now = D(2026, 10, 26, 10, 30);
    expect(slotState("breakfast", THU, [], now)).toBe("missed");
    expect(slotState("lunch", THU, [], now)).toBe("next");
  });

  it("is logged when a log exists for that slot, and skips to the following slot", () => {
    const now = D(2026, 10, 26, 6, 0);
    const logs = [L({ date: THU, mealSlot: "breakfast", amount: "loved" })];
    expect(slotState("breakfast", THU, logs, now)).toBe("logged");
    expect(slotState("lunch", THU, logs, now)).toBe("next");
    // Still logged once the window is long past.
    expect(slotState("breakfast", THU, logs, D(2026, 10, 26, 21, 0))).toBe("logged");
  });

  it("does not let an ad-hoc extra meal mark a plan slot as logged", () => {
    const now = D(2026, 10, 26, 9, 0);
    expect(slotState("breakfast", THU, [L({ date: THU, mealSlot: "extra" })], now)).toBe("next");
  });

  it("has no next slot once the day's windows are all past", () => {
    const now = D(2026, 10, 26, 20, 0);
    for (const slot of ["breakfast", "lunch", "snack", "dinner"] as const) {
      expect(slotState(slot, THU, [], now)).toBe("missed");
    }
  });

  it("for other dates is logged or missed — except future dates, which are still upcoming", () => {
    const now = D(2026, 10, 26, 6, 0);
    const logs = [L({ date: TUE, mealSlot: "dinner" })];
    expect(slotState("dinner", TUE, logs, now)).toBe("logged");
    expect(slotState("breakfast", TUE, logs, now)).toBe("missed");
    expect(slotState("dinner", FRI, [], now)).toBe("upcoming");
  });
});

// ---- foodsInRecipe / iron ---------------------------------------------------------

describe("foodsInRecipe", () => {
  it("returns recipe ingredients plus extras, de-duplicated, recipe order first", () => {
    expect(foodsInRecipe("root-vegetable-mash", ["banana", "sweet-potato"])).toEqual(["sweet-potato", "carrot", "banana"]);
  });
  it("falls back to the extras for ad-hoc meals and unknown recipes", () => {
    expect(foodsInRecipe(null, ["banana", "banana"])).toEqual(["banana"]);
    expect(foodsInRecipe("no-such-recipe", ["egg"])).toEqual(["egg"]);
    expect(foodsInRecipe(null, [])).toEqual([]);
  });
});

describe("isIronRichLog", () => {
  it("follows the planner's rule for recipes and the ironRich flag for ad-hoc foods", () => {
    expect(isIronRichLog(L({ date: THU, mealSlot: "breakfast", recipeId: "blueberry-porridge" }))).toBe(true);
    expect(isIronRichLog(L({ date: THU, mealSlot: "lunch", recipeId: "chicken-and-apple-puree" }))).toBe(true);
    expect(isIronRichLog(L({ date: THU, mealSlot: "dinner", recipeId: "sweet-potato-puree" }))).toBe(false);
    expect(isIronRichLog(L({ date: THU, mealSlot: "extra", foodIds: ["oatmeal-infant"] }))).toBe(true);
    expect(isIronRichLog(L({ date: THU, mealSlot: "extra", foodIds: ["banana"] }))).toBe(false);
  });
});

// ---- weekSummary --------------------------------------------------------------------

describe("weekSummary", () => {
  const plan = planFor(THU, {
    breakfast: pick("smashed-avocado-and-banana"),
    lunch: pick("sweet-potato-puree"),
    snack: pick("mango-pear-and-spinach-puree"),
    dinner: pick("chicken-and-apple-puree"),
  });
  const exposures: AllergenExposure[] = [
    exposure("peanut", "cleared", "2026-11-15", { resolvedAt: "2026-11-16" }), // last week: neither list
    exposure("soy", "reacted", MON, { resolvedAt: THU }), // tried this week (and reacted)
    exposure("egg", "cleared", TUE, { resolvedAt: WED }), // tried AND cleared this week
    exposure("sesame", "observing", THU),
  ];
  const logs = [
    // Sun 22 Nov — outside the week, must not be counted.
    L({ date: "2026-11-22", mealSlot: "dinner", recipeId: "blueberry-porridge", amount: "loved" }),
    // Mon — fully logged (4 planned slots inferred from the logs), two iron-rich recipes.
    L({ date: MON, mealSlot: "breakfast", recipeId: "blueberry-porridge", amount: "loved" }),
    L({ date: MON, mealSlot: "lunch", recipeId: "chicken-and-apple-puree", amount: "some" }),
    L({ date: MON, mealSlot: "snack", recipeId: "smashed-avocado-and-banana", amount: "loved" }),
    L({ date: MON, mealSlot: "dinner", recipeId: "sweet-potato-puree", amount: "none" }),
    // Tue — fully logged, one iron-rich recipe.
    L({ date: TUE, mealSlot: "breakfast", recipeId: "blueberry-porridge", amount: "loved" }),
    L({ date: TUE, mealSlot: "lunch", recipeId: "sweet-potato-puree", amount: "loved" }),
    L({ date: TUE, mealSlot: "snack", recipeId: "smashed-avocado-and-banana", amount: "loved" }),
    L({ date: TUE, mealSlot: "dinner", recipeId: "mango-pear-and-spinach-puree", amount: "loved" }),
    // Wed — only an ad-hoc banana: nothing planned, so the day is not complete, and no iron.
    L({ date: WED, mealSlot: "extra", foodIds: ["banana"], amount: "some" }),
    // Thu (today) — one of four planned slots logged; iron comes from an ad-hoc egg only.
    L({ date: THU, mealSlot: "breakfast", recipeId: "smashed-avocado-and-banana", amount: "loved" }),
    L({ date: THU, mealSlot: "extra", foodIds: ["egg"], amount: "some" }),
  ];

  it("builds the seven day cells with today highlighted and per-day completeness", () => {
    const s = weekSummary(logs, plan, exposures, THURSDAY);
    expect(s.days.map((d) => d.date)).toEqual([MON, TUE, WED, THU, FRI, "2026-11-28", "2026-11-29"]);
    expect(s.days.map((d) => d.weekdayShort)).toEqual(["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]);
    expect(s.days.map((d) => d.isToday)).toEqual([false, false, false, true, false, false, false]);

    const [mon, , wed, thu] = s.days;
    expect(mon.plannedCount).toBe(4);
    expect(mon.allPlannedLogged).toBe(true);
    expect(Object.keys(mon.logs)).toEqual(["breakfast", "lunch", "snack", "dinner"]);

    expect(wed.plannedCount).toBe(0); // only an extra meal → nothing was planned
    expect(wed.allPlannedLogged).toBe(false);
    expect(wed.logs.extra?.foodIds).toEqual(["banana"]);

    expect(thu.plannedCount).toBe(4); // from today's plan
    expect(thu.allPlannedLogged).toBe(false); // 1 of 4 logged
    expect(thu.logs.breakfast?.amount).toBe("loved");
    expect(s.days[4].plannedCount).toBe(0); // future day
  });

  it("counts meals, faces, loved rate and iron days for the week only", () => {
    const s = weekSummary(logs, plan, exposures, THURSDAY);
    expect(s.mealsLogged).toBe(11);
    expect(s.lovedCount).toBe(7);
    expect(s.someCount).toBe(3);
    expect(s.noneCount).toBe(1);
    expect(s.lovedRate).toBeCloseTo(7 / 11, 10);
    expect(s.ironDays).toBe(3); // Mon, Tue (recipes) and Thu (ad-hoc egg) — Wed's banana doesn't count
  });

  it("lists allergens first tried this week and those cleared this week", () => {
    const s = weekSummary(logs, plan, exposures, THURSDAY);
    expect(s.newAllergensThisWeek).toEqual([
      { group: "soy", date: MON },
      { group: "egg", date: TUE },
      { group: "sesame", date: THU },
    ]);
    expect(s.clearedThisWeek).toEqual([{ group: "egg", date: WED }]);
  });

  it("stops the streak at the first finished day that was not fully logged", () => {
    // Thu is unfinished (never breaks), Wed planned nothing → the chain ends. Mon/Tue never count.
    expect(weekSummary(logs, plan, exposures, THURSDAY).streak).toBe(0);
  });

  it("keeps the newest log for a slot that was logged twice", () => {
    const twice = [
      L({ date: MON, mealSlot: "lunch", amount: "none", createdAt: "2026-11-23T11:00:00.000Z" }),
      L({ date: MON, mealSlot: "lunch", amount: "loved", createdAt: "2026-11-23T15:00:00.000Z" }),
    ];
    const s = weekSummary(twice, null, [], THURSDAY);
    expect(s.days[0].logs.lunch?.amount).toBe("loved");
    expect(s.mealsLogged).toBe(2); // both are real logs
  });

  it("reports zeros for an empty week", () => {
    const s = weekSummary([], null, [], THURSDAY);
    expect(s).toMatchObject({ mealsLogged: 0, lovedCount: 0, someCount: 0, noneCount: 0, lovedRate: 0, ironDays: 0, streak: 0 });
    expect(s.newAllergensThisWeek).toEqual([]);
    expect(s.clearedThisWeek).toEqual([]);
    expect(s.days.every((d) => d.plannedCount === 0 && !d.allPlannedLogged)).toBe(true);
  });
});

describe("streak", () => {
  const base = [...fullDay(MON), ...fullDay(TUE), ...fullDay(WED)];
  const fourPlan = planFor(THU, {
    breakfast: pick("blueberry-porridge"),
    lunch: pick("chicken-and-apple-puree"),
    snack: pick("smashed-avocado-and-banana"),
    dinner: pick("sweet-potato-puree"),
  });

  it("counts consecutive complete days ending yesterday when today has no logs yet", () => {
    expect(weekSummary(base, null, [], THURSDAY).streak).toBe(3);
  });

  it("includes today once every planned slot is logged", () => {
    expect(weekSummary([...base, ...fullDay(THU)], fourPlan, [], THURSDAY).streak).toBe(4);
  });

  it("does not break the chain on an unfinished today", () => {
    expect(weekSummary([...base, L({ date: THU, mealSlot: "breakfast" })], fourPlan, [], THURSDAY).streak).toBe(3);
  });

  it("ignores a plan with empty slots — only non-empty slots count as planned", () => {
    const twoSlots = planFor(THU, { breakfast: pick("blueberry-porridge"), lunch: pick("chicken-and-apple-puree"), snack: null, dinner: null });
    const thu = [L({ date: THU, mealSlot: "breakfast" }), L({ date: THU, mealSlot: "lunch" })];
    expect(weekSummary([...base, ...thu], twoSlots, [], THURSDAY).streak).toBe(4);
  });

  it("breaks on a finished day that only had an ad-hoc meal (the gap ends the chain)", () => {
    const wedExtraOnly = [...fullDay(MON), ...fullDay(TUE), L({ date: WED, mealSlot: "extra" })];
    expect(weekSummary(wedExtraOnly, null, [], THURSDAY).streak).toBe(0);
  });

  it("continues across the week boundary", () => {
    const tenDays: MealLog[] = [];
    for (let d = 16; d <= 25; d++) tenDays.push(...fullDay("2026-11-" + d));
    expect(weekSummary(tenDays, null, [], THURSDAY).streak).toBe(10);
  });

  it("is zero with no logs", () => {
    expect(weekSummary([], fourPlan, [], THURSDAY).streak).toBe(0);
  });

  it("holds a past day to its plan when one is still stored for it", () => {
    // The plan in state is still Wednesday's (two slots) and only one was logged.
    const stalePlan = planFor(WED, { breakfast: pick("blueberry-porridge"), dinner: pick("sweet-potato-puree") });
    const logs = [...fullDay(MON), ...fullDay(TUE), L({ date: WED, mealSlot: "breakfast" }), ...fullDay(THU)];
    expect(weekSummary(logs, stalePlan, [], THURSDAY).streak).toBe(1); // Thu only; Wed's dinner was never logged
  });
});

// ---- buildInsights ------------------------------------------------------------------

describe("buildInsights", () => {
  const baseLogs = (): MealLog[] => [
    // Mon–Wed fully logged (one planned meal each is enough without a plan).
    L({ date: MON, mealSlot: "breakfast", recipeId: "smashed-avocado-and-banana" }),
    L({ date: TUE, mealSlot: "breakfast", recipeId: "smashed-avocado-and-banana" }),
    L({ date: WED, mealSlot: "breakfast", recipeId: "smashed-avocado-and-banana" }),
    // Iron-rich ad-hoc egg on Mon–Thu → 4 iron days.
    L({ date: MON, mealSlot: "extra", foodIds: ["egg"] }),
    L({ date: TUE, mealSlot: "extra", foodIds: ["egg"] }),
    L({ date: WED, mealSlot: "extra", foodIds: ["egg"] }),
    L({ date: THU, mealSlot: "extra", foodIds: ["beef"] }),
  ];
  const sweetPotatoLoved = (date: string): MealLog[] => [L({ date, mealSlot: "extra", foodIds: ["sweet-potato"], amount: "loved" })];
  const broccoliRefused = (date: string): MealLog[] => [L({ date, mealSlot: "extra", foodIds: ["broccoli"], amount: "none" })];

  it("names a food loved twice in 14 days a keeper, with the exact 3-for-3 phrasing", () => {
    const logs = [...sweetPotatoLoved("2026-11-20"), ...sweetPotatoLoved(TUE), ...sweetPotatoLoved(WED)];
    const notes = buildInsights(logs, [], NO_HISTORY, THURSDAY);
    const loved = notes.find((n) => n.kind === "loved");
    expect(loved).toMatchObject({ title: "Sweet potato is a keeper", body: "Sweet potato is 3 for 3, a keeper.", foodIds: ["sweet-potato"], tone: "mint" });
    expect(notes).toHaveLength(1); // one meal a day on 3 days → no streak (needs ≥2), nothing else
  });

  it("says a food was loved N of M times when it was not a clean sweep, and names the runners-up", () => {
    const logs = [
      ...sweetPotatoLoved("2026-11-20"),
      ...sweetPotatoLoved(TUE),
      L({ date: WED, mealSlot: "extra", foodIds: ["sweet-potato"], amount: "some" }),
      L({ date: TUE, mealSlot: "lunch", foodIds: ["banana"], amount: "loved" }),
      L({ date: WED, mealSlot: "lunch", foodIds: ["banana"], amount: "loved" }),
    ];
    const loved = buildInsights(logs, [], NO_HISTORY, THURSDAY).find((n) => n.kind === "loved");
    expect(loved?.body).toBe("Sweet potato was loved 2 of 3 times, a keeper. Banana too.");
    expect(loved?.foodIds).toEqual(["sweet-potato", "banana"]);
  });

  it("rests a food refused twice in 14 days", () => {
    const logs = [...broccoliRefused("2026-11-21"), ...broccoliRefused(THU)];
    const [note] = buildInsights(logs, [], NO_HISTORY, THURSDAY);
    expect(note).toMatchObject({
      kind: "rest",
      title: "Broccoli gets a rest",
      body: "Broccoli was refused twice. Giving it a rest for a bit, then it comes back in a new combo.",
      foodIds: ["broccoli"],
      tone: "peach",
    });
    const thrice = buildInsights([...logs, ...broccoliRefused(WED)], [], NO_HISTORY, THURSDAY)[0];
    expect(thrice.body).toContain("Broccoli was refused 3 times");
  });

  it("ignores meals flagged as reactions and foods the learning loop skips", () => {
    const logs = [
      L({ date: TUE, mealSlot: "lunch", recipeId: "sweet-potato-puree", amount: "loved" }),
      L({ date: WED, mealSlot: "lunch", recipeId: "sweet-potato-puree", amount: "loved" }),
      L({ date: TUE, mealSlot: "dinner", foodIds: ["banana"], amount: "loved", reaction: true }),
      L({ date: WED, mealSlot: "dinner", foodIds: ["banana"], amount: "loved", reaction: true }),
    ];
    const loved = buildInsights(logs, [], NO_HISTORY, THURSDAY).find((n) => n.kind === "loved");
    expect(loved?.foodIds).toEqual(["sweet-potato"]); // no "olive oil", no "banana"
  });

  it("says nothing about a food loved and refused equally often", () => {
    const tied = [
      L({ date: TUE, mealSlot: "extra", foodIds: ["broccoli"], amount: "loved" }),
      L({ date: WED, mealSlot: "extra", foodIds: ["broccoli"], amount: "loved" }),
      L({ date: MON, mealSlot: "extra", foodIds: ["broccoli"], amount: "none" }),
      L({ date: THU, mealSlot: "extra", foodIds: ["broccoli"], amount: "none" }),
    ];
    expect(buildInsights(tied, [], NO_HISTORY, THURSDAY)).toEqual([]);
  });

  it("only looks at the last 14 days", () => {
    // Window = [today − 13, today] = 13 Nov … 26 Nov.
    const inWindow = [...sweetPotatoLoved("2026-11-13"), ...sweetPotatoLoved("2026-11-14")];
    expect(buildInsights(inWindow, [], NO_HISTORY, THURSDAY).some((n) => n.kind === "loved")).toBe(true);
    const oneTooOld = [...sweetPotatoLoved("2026-11-12"), ...sweetPotatoLoved("2026-11-13")];
    expect(buildInsights(oneTooOld, [], NO_HISTORY, THURSDAY).some((n) => n.kind === "loved")).toBe(false);
    const bothOld = [...sweetPotatoLoved("2026-11-11"), ...sweetPotatoLoved("2026-11-12")];
    expect(buildInsights(bothOld, [], NO_HISTORY, THURSDAY).some((n) => n.kind === "loved")).toBe(false);
    expect(LEARNING_WINDOW_DAYS).toBe(14);
  });

  it("celebrates an allergen cleared this week, naming the weekday", () => {
    const exposures = [exposure("egg", "cleared", TUE, { resolvedAt: WED })];
    const [note] = buildInsights([], exposures, NO_HISTORY, THURSDAY);
    expect(note).toMatchObject({ kind: "cleared", title: "Egg cleared", body: "Egg cleared Wednesday. Keeping it in rotation 2–3× a week.", group: "egg", tone: "mint" });
  });

  it("does not mention allergens cleared in a previous week", () => {
    const exposures = [exposure("peanut", "cleared", "2026-11-15", { resolvedAt: "2026-11-16" })];
    expect(buildInsights([], exposures, NO_HISTORY, THURSDAY)).toEqual([]);
  });

  it("asks how a first taste went once its observation window has elapsed", () => {
    const exposures = [exposure("peanut", "observing", TUE)];
    const [note] = buildInsights([], exposures, NO_HISTORY, THURSDAY);
    expect(note).toMatchObject({ kind: "first_taste", title: "How did peanut go?", group: "peanut", tone: "lilac" });
    expect(note.body).toBe("First peanut taste was Tuesday. Mark how it went so it can be cleared or flagged.");
  });

  it("just watches a first taste still inside its window", () => {
    const exposures = [exposure("sesame", "observing", THU)];
    const [note] = buildInsights([], exposures, NO_HISTORY, THURSDAY);
    expect(note.title).toBe("Watching sesame");
    expect(note.body).toBe("First sesame taste was Thursday. Watch closely and keep serving it 2–3× a week once it goes well.");
  });

  it("cheers a streak of two or more days and iron coverage of four or more days", () => {
    // Mon–Wed fully logged; today (Thu) has nothing yet, so the chain ends yesterday at 3.
    const streak = buildInsights([...fullDay(MON), ...fullDay(TUE), ...fullDay(WED)], [], NO_HISTORY, THURSDAY).find((n) => n.kind === "streak");
    expect(streak).toMatchObject({ title: "3-day streak", body: "3 days in a row fully logged, nice.", tone: "butter" });
    expect(buildInsights([...fullDay(MON), ...fullDay(TUE)], [], NO_HISTORY, THURSDAY)).toEqual([]); // Wed gap → no streak
    const iron = buildInsights(
      ["2026-11-23", "2026-11-24", "2026-11-25", "2026-11-26"].map((date) => L({ date, mealSlot: "breakfast", recipeId: "blueberry-porridge" })),
      [],
      NO_HISTORY,
      THURSDAY,
    );
    expect(iron.map((n) => n.kind)).toEqual(["streak", "iron"]);
    expect(iron[1]).toMatchObject({ kind: "iron", title: "Iron on track", body: "Iron-rich meals on 4 of 7 days.", tone: "sky" });
    // Three iron days is quiet, not a note.
    expect(buildInsights(["2026-11-23", "2026-11-24", "2026-11-25"].map((date) => L({ date, mealSlot: "breakfast", recipeId: "blueberry-porridge" })), [], NO_HISTORY, THURSDAY).map((n) => n.kind)).toEqual(["streak"]);
  });

  it("returns at most four notes in priority order when everything applies at once", () => {
    const logs = [
      ...baseLogs(),
      ...sweetPotatoLoved(TUE),
      ...sweetPotatoLoved(WED),
      ...broccoliRefused("2026-11-21"),
      ...broccoliRefused(THU),
    ];
    const exposures = [exposure("egg", "cleared", TUE, { resolvedAt: WED }), exposure("sesame", "observing", THU)];
    const notes = buildInsights(logs, exposures, NO_HISTORY, THURSDAY);
    expect(notes.map((n) => n.kind)).toEqual(["cleared", "rest", "loved", "first_taste"]);
    expect(notes).toHaveLength(MAX_INSIGHTS);
    expect(INSIGHT_PRIORITY).toEqual(["cleared", "rest", "loved", "first_taste", "streak", "iron"]);
  });

  it("drops to the lower-priority notes when the top ones do not apply", () => {
    const notes = buildInsights(baseLogs(), [exposure("sesame", "observing", THU)], NO_HISTORY, THURSDAY);
    expect(notes.map((n) => n.kind)).toEqual(["first_taste", "streak", "iron"]);
    expect(notes[1].body).toBe("3 days in a row fully logged, nice.");
  });

  it("uses the plan to judge today for the streak, like weekSummary does", () => {
    const fourPlan = planFor(THU, { breakfast: pick("a"), lunch: pick("b"), snack: pick("c"), dinner: pick("d") });
    const logs = [...fullDay(MON), ...fullDay(TUE), ...fullDay(WED), L({ date: THU, mealSlot: "breakfast" })];
    // Without the plan today looks complete (one planned meal, logged); with it, 1 of 4.
    expect(buildInsights(logs, [], NO_HISTORY, THURSDAY).find((n) => n.kind === "streak")?.body).toBe("4 days in a row fully logged, nice.");
    expect(buildInsights(logs, [], NO_HISTORY, THURSDAY, fourPlan).find((n) => n.kind === "streak")?.body).toBe("3 days in a row fully logged, nice.");
  });

  it("is quiet when there is nothing to say", () => {
    expect(buildInsights([], [], NO_HISTORY, THURSDAY)).toEqual([]);
  });
});

// ---- learnedFromLogs ----------------------------------------------------------------

describe("learnedFromLogs", () => {
  const loves = (foodId: string, dates: string[]) =>
    dates.map((date) => L({ date, mealSlot: "extra", foodIds: [foodId], amount: "loved" }));
  const refusals = (foodId: string, dates: string[]) =>
    dates.map((date) => L({ date, mealSlot: "extra", foodIds: [foodId], amount: "none" }));

  it("learns nothing from a single love", () => {
    const out = learnedFromLogs(loves("banana", [TUE]), profile(), THURSDAY);
    expect(out.changes).toEqual([]);
    expect(out.likedFoodIds).toEqual([]);
  });

  it("likes a food loved twice in 14 days", () => {
    const out = learnedFromLogs(loves("banana", [TUE, WED]), profile(), THURSDAY);
    expect(out.changes).toEqual([{ foodId: "banana", kind: "like", count: 2 }]);
    expect(out.likedFoodIds).toEqual(["banana"]);
    expect(out.dislikedFoodIds).toEqual([]);
  });

  it("dislikes a food refused twice in 14 days", () => {
    const out = learnedFromLogs(refusals("broccoli", [TUE, WED]), profile(), THURSDAY);
    expect(out.changes).toEqual([{ foodId: "broccoli", kind: "dislike", count: 2 }]);
    expect(out.dislikedFoodIds).toEqual(["broccoli"]);
  });

  it("unions with the existing profile lists and reports only new changes", () => {
    const p = profile({ likedFoodIds: ["avocado"], dislikedFoodIds: ["peas"] });
    const out = learnedFromLogs([...loves("avocado", [TUE, WED]), ...loves("banana", [TUE, WED]), ...refusals("peas", [TUE])], p, THURSDAY);
    expect(out.changes).toEqual([{ foodId: "banana", kind: "like", count: 2 }]);
    expect(out.likedFoodIds).toEqual(["avocado", "banana"]);
    expect(out.dislikedFoodIds).toEqual(["peas"]);
  });

  it("never flips an existing preference", () => {
    const p = profile({ likedFoodIds: ["banana"], dislikedFoodIds: ["broccoli"] });
    const out = learnedFromLogs([...refusals("banana", [TUE, WED]), ...loves("broccoli", [TUE, WED])], p, THURSDAY);
    expect(out.changes).toEqual([]);
    expect(out.likedFoodIds).toEqual(["banana"]);
    expect(out.dislikedFoodIds).toEqual(["broccoli"]);
  });

  it("learns nothing from a tie", () => {
    const out = learnedFromLogs([...loves("banana", [TUE, WED]), ...refusals("banana", [MON, THU])], profile(), THURSDAY);
    expect(out.changes).toEqual([]);
  });

  it("counts foods from recipes but skips fats, oils and herbs/spices", () => {
    const out = learnedFromLogs(
      [L({ date: TUE, mealSlot: "dinner", recipeId: "sweet-potato-puree", amount: "loved" }), L({ date: WED, mealSlot: "dinner", recipeId: "sweet-potato-puree", amount: "loved" })],
      profile(),
      THURSDAY,
    );
    expect(out.changes).toEqual([{ foodId: "sweet-potato", kind: "like", count: 2 }]);
  });

  it("still learns avocado, even though the database files it under fats", () => {
    const out = learnedFromLogs(
      [TUE, WED].map((date) => L({ date, mealSlot: "snack", foodIds: ["avocado"], amount: "loved" })),
      profile(),
      THURSDAY,
    );
    expect(out.changes).toEqual([{ foodId: "avocado", kind: "like", count: 2 }]);
  });

  it("ignores reaction meals and logs older than 14 days", () => {
    const reacted = [TUE, WED].map((date) => L({ date, mealSlot: "extra", foodIds: ["banana"], amount: "loved", reaction: true }));
    expect(learnedFromLogs(reacted, profile(), THURSDAY).changes).toEqual([]);
    expect(learnedFromLogs(loves("banana", ["2026-11-12", "2026-11-13"]), profile(), THURSDAY).changes).toEqual([]);
    expect(learnedFromLogs(loves("banana", ["2026-11-13", "2026-11-14"]), profile(), THURSDAY).changes).toEqual([{ foodId: "banana", kind: "like", count: 2 }]);
  });

  it("orders changes by evidence then food id", () => {
    const out = learnedFromLogs([...loves("banana", [MON, TUE, WED]), ...loves("avocado", [TUE, WED]), ...refusals("broccoli", [TUE, WED, THU])], profile(), THURSDAY);
    expect(out.changes).toEqual([
      { foodId: "banana", kind: "like", count: 3 },
      { foodId: "broccoli", kind: "dislike", count: 3 },
      { foodId: "avocado", kind: "like", count: 2 },
    ]);
  });
});

// ---- restsFromLogs ----------------------------------------------------------------

describe("restsFromLogs", () => {
  it("returns each refused recipe once, most recent first, within the last 10 days", () => {
    const logs = [
      L({ date: "2026-11-17", mealSlot: "dinner", recipeId: "sweet-potato-puree", amount: "none" }),
      L({ date: WED, mealSlot: "dinner", recipeId: "sweet-potato-puree", amount: "none" }),
      L({ date: "2026-11-16", mealSlot: "lunch", recipeId: "chicken-and-apple-puree", amount: "none" }), // 10 days ago → out
      L({ date: TUE, mealSlot: "lunch", recipeId: "smashed-avocado-and-banana", amount: "some" }),
      L({ date: THU, mealSlot: "dinner", recipeId: "mango-pear-and-spinach-puree", amount: "none" }),
      L({ date: THU, mealSlot: "snack", recipeId: "blueberry-porridge", amount: "none", reaction: true }), // a reaction is not a refusal
      L({ date: THU, mealSlot: "extra", foodIds: ["banana"], amount: "none" }), // ad-hoc: no recipe to rest
    ];
    expect(restsFromLogs(logs, THURSDAY)).toEqual(["mango-pear-and-spinach-puree", "sweet-potato-puree"]);
  });

  it("includes a refusal exactly 9 days back and excludes one exactly 10 days back", () => {
    const nine = [L({ date: "2026-11-17", mealSlot: "lunch", recipeId: "sweet-potato-puree", amount: "none" })];
    const ten = [L({ date: "2026-11-16", mealSlot: "lunch", recipeId: "sweet-potato-puree", amount: "none" })];
    expect(restsFromLogs(nine, THURSDAY)).toEqual(["sweet-potato-puree"]);
    expect(restsFromLogs(ten, THURSDAY)).toEqual([]);
    expect(restsFromLogs([], THURSDAY)).toEqual([]);
  });
});

// ---- pediatricianSummary ---------------------------------------------------------

describe("pediatricianSummary", () => {
  const exposures: AllergenExposure[] = [
    exposure("egg", "cleared", TUE, { resolvedAt: WED, note: "no signs" }),
    exposure("soy", "reacted", "2026-11-20", { resolvedAt: THU, note: "hives on cheeks" }),
    exposure("peanut", "cleared", "2026-11-15"),
  ];
  const logs = [
    ...fullDay(MON, "loved"),
    ...fullDay(TUE, "loved"),
    L({ date: WED, mealSlot: "lunch", foodIds: ["tofu"], amount: "none", reaction: true, reactionNote: "hives" }),
    L({ date: "2026-11-12", mealSlot: "dinner", foodIds: ["egg"], amount: "loved", reaction: true, createdAt: "2026-11-12T18:00:00.000Z" }), // outside 14d, still a reaction
    L({ date: "2026-11-02", mealSlot: "lunch", recipeId: "sweet-potato-puree", amount: "some" }), // outside 14d
  ];

  it("summarises the baby, avoid list, exposures and recent reactions", () => {
    const s = pediatricianSummary(profile({ allergenAvoid: ["milk"] }), exposures, logs, NO_HISTORY, THURSDAY);
    expect(s.baby).toEqual({ name: "Milo", ageMonths: 6, stage: "First Tastes" });
    expect(s.avoided).toEqual(["milk", "soy"]); // profile allergies + every reacted group, Big-9 order
    expect(s.exposures).toEqual([
      { group: "egg", status: "cleared", firstTriedDate: TUE, resolvedAt: WED, note: "no signs" },
      { group: "peanut", status: "cleared", firstTriedDate: "2026-11-15" },
      { group: "soy", status: "reacted", firstTriedDate: "2026-11-20", resolvedAt: THU, note: "hives on cheeks" },
    ]);
    expect(s.recentReactions.map((l) => l.date)).toEqual([WED, "2026-11-12"]);
    expect(s.mealsLogged14d).toBe(9); // 8 + Wed; the 12 Nov and 2 Nov meals are outside the window
    expect(s.lovedRate14d).toBeCloseTo(8 / 9, 10);
  });

  it("has nothing to avoid or report for a fresh profile", () => {
    const s = pediatricianSummary(profile(), [], [], NO_HISTORY, THURSDAY);
    expect(s.avoided).toEqual([]);
    expect(s.exposures).toEqual([]);
    expect(s.recentReactions).toEqual([]);
    expect(s).toMatchObject({ mealsLogged14d: 0, lovedRate14d: 0 });
  });

  it("handles a baby who has not started solids", () => {
    const s = pediatricianSummary(profile({ name: "Ada", birthDate: "2026-09-01" }), [], [], NO_HISTORY, THURSDAY);
    expect(s.baby).toEqual({ name: "Ada", ageMonths: 2, stage: "Not started yet" });
  });
});

// ---- makeLog -----------------------------------------------------------------------

describe("makeLog", () => {
  it("stamps an id and the creation time, and copies the food list", () => {
    const foodIds = ["banana"];
    const log = makeLog({ date: THU, mealSlot: "lunch", recipeId: null, foodIds, amount: "loved", reaction: false }, D(2026, 10, 26, 9, 30));
    expect(log.id).not.toHaveLength(0);
    expect(log.createdAt).toBe(D(2026, 10, 26, 9, 30).toISOString());
    expect(log).toMatchObject({ date: THU, mealSlot: "lunch", amount: "loved", reaction: false });
    expect(log.foodIds).not.toBe(foodIds);
  });

  it("falls back to a unique id when crypto.randomUUID is unavailable (insecure origins)", () => {
    const cryptoObj = globalThis.crypto as Crypto;
    const slot = cryptoObj as { randomUUID?: () => string };
    const hadOwn = Object.prototype.hasOwnProperty.call(cryptoObj, "randomUUID");
    const original = cryptoObj.randomUUID;
    Object.defineProperty(cryptoObj, "randomUUID", { value: undefined, configurable: true, writable: true });
    try {
      const a = makeLog({ date: THU, mealSlot: "extra", recipeId: null, foodIds: [], amount: "some", reaction: false });
      const b = makeLog({ date: THU, mealSlot: "extra", recipeId: null, foodIds: [], amount: "some", reaction: false });
      expect(a.id).toMatch(/^log-/);
      expect(a.id).not.toBe(b.id);
    } finally {
      if (hadOwn) Object.defineProperty(cryptoObj, "randomUUID", { value: original, configurable: true, writable: true });
      else delete slot.randomUUID;
    }
    expect(typeof globalThis.crypto.randomUUID).toBe("function");
  });
});
