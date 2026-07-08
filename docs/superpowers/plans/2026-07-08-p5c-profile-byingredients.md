# P5c: 宝宝档案 + 按食材找 + 首次建档 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:subagent-driven-development. Use `frontend-design` skill for UI. Steps use checkbox (`- [ ]`) tracking. **All subagents: opus** (user directive).

**Goal:** Ship the remaining two first-class entry points — baby profile (with first-run onboarding) and by-ingredients — and fix the "new user has no baby → today 404s forever" gap.

**Architecture:** New `GET /api/ingredients` (lightweight picker source) feeds three tag/picker UIs. A `useBaby()` hook + app-shell gate redirect no-baby users to `/profile` (create form); profile edit uses per-section PUTs (baby / allergens / preferences) + a read-only tried list. By-ingredients reuses P5b's `MealCard` + shows the `missing` list; its LLM call is already metered by P5b's `MeteredLLM`. Nav flips 档案/食材 tabs enabled.

**Tech Stack:** Backend Python 3.11 (`/opt/homebrew/Caskroom/miniconda/base/envs/py311/bin/python`) / FastAPI / SQLAlchemy / pytest. Frontend Next 16.2.10 / React 19.2.4 / Tailwind v4.3.2 (CSS-first, NO `tailwind.config.ts`) / shadcn 4.13 `base-nova` / Vitest+RTL.

## Global Constraints

- **All subagents: opus** (user directive — every implementer + reviewer).
- **Responsive (binding):** mobile (`<md`) single-column; desktop (`md+`) centered `max-w-3xl`/`max-w-5xl` + top header; reuse P5a shell (mobile bottom-nav / desktop top-header). Tap targets ≥44px; desktop hover.
- **Use `frontend-design` skill** for all UI components.
- **Stack specifics:** Next 16 App Router, route group `(app)` for protected pages; Tailwind v4 CSS-first (`md:` variants, no config file); shadcn `base-nova` (Base UI, NOT Radix).
- **Existing API (already wired in `frontend/lib/api.ts` from P5a):** `getBaby`, `createBaby({name,birth_date,gender?})`, `updateBaby({name?,birth_date?,gender?})`, `getAllergens`, `putAllergens({confirmed,avoidance})`, `getPreferences`, `putPreferences({liked,disliked})`, `byIngredients(meal, ingredients[])`. **New in this plan:** `getIngredients()`, `getTriedIngredients()`.
- **Backend patterns:** routers under `app/routers/`, registered in `app/main.py`; auth via `Depends(get_current_user_id)`; session via `Depends(get_session)`; `client` + `seed_data` fixtures exist in `tests/conftest.py`.
- **DeepSeek key safety (CRITICAL):** key ONLY in `backend/.env` (gitignored). Never touch `.env`, never put `sk-` anywhere, `git status` must never show `backend/.env`.
- **Commits local only.** DO NOT push/branch remote/tag.
- **`next build` / npm network:** run with `ALL_PROXY` unset. Backend pytest unaffected.

---

## File Structure

**Backend — create:**
- `backend/app/routers/ingredients.py` — `GET /api/ingredients` (lightweight list).
- `backend/tests/routers/test_ingredients_routes.py` — tests.

**Backend — modify:**
- `backend/app/main.py` — register the ingredients router.

**Frontend — create:**
- `frontend/lib/use-baby.ts` — `useBaby()` hook (`GET /api/baby` → `{baby, loading, error, refetch}`).
- `frontend/app/(app)/profile/page.tsx` — profile page (create vs edit state).
- `frontend/components/profile/create-baby-form.tsx` — first-run create form.
- `frontend/components/profile/tag-picker.tsx` — autocomplete + free-text tag input (reused 4×).
- `frontend/app/(app)/by-ingredients/page.tsx` — by-ingredients page.

**Frontend — modify:**
- `frontend/lib/types.ts` — add `Ingredient`, `TriedIngredient`.
- `frontend/lib/api.ts` — add `getIngredients()`, `getTriedIngredients()`.
- `frontend/app/(app)/layout.tsx` — no-baby gate (redirect `/profile`).
- `frontend/app/(app)/page.tsx` — today page: "去建档" CTA on no-baby 404 (double-safety).
- `frontend/components/nav/destinations.tsx` — enable `/profile` + `/by-ingredients`.

---

## Task 1: Backend — `GET /api/ingredients`

**Goal:** Lightweight ingredient list endpoint for the three pickers. Backend-only.

**Files:** Create `app/routers/ingredients.py`, `tests/routers/test_ingredients_routes.py`; modify `app/main.py`.

**Interfaces:**
- Produces: `GET /api/ingredients` → `[{id, name, category, allergen_group}, ...]` (auth-required, sorted by category then id).
- Consumes: `app.models.food.Ingredient` (fields: id, name, category, allergen_group `str|None`).

- [ ] **Step 1: Write the failing tests**

Create `backend/tests/routers/test_ingredients_routes.py`:
```python
from app.auth import create_access_token


def _auth():
    return {"Authorization": f"Bearer {create_access_token(1, '13800000000')}"}


def test_list_ingredients_returns_lightweight_fields(client, seed_data):
    resp = client.get("/api/ingredients", headers=_auth())
    assert resp.status_code == 200
    data = resp.json()
    assert len(data) > 0
    assert set(data[0].keys()) == {"id", "name", "category", "allergen_group"}
    cats = [d["category"] for d in data]
    assert cats == sorted(cats)  # ordered by category


def test_list_ingredients_requires_token(client, seed_data):
    resp = client.get("/api/ingredients")
    assert resp.status_code == 401
```

- [ ] **Step 2: Run — expect FAIL (404 no route)**

Run: `cd backend && unset ALL_PROXY all_proxy; /opt/homebrew/Caskroom/miniconda/base/envs/py311/bin/python -m pytest tests/routers/test_ingredients_routes.py -v`
Expected: FAIL (404, route not registered).

- [ ] **Step 3: Implement the router**

Create `backend/app/routers/ingredients.py`:
```python
from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.auth import get_current_user_id
from app.db.session import get_session
from app.models.food import Ingredient

router = APIRouter(prefix="/api/ingredients", tags=["ingredients"])


@router.get("")
def list_ingredients(
    user_id: int = Depends(get_current_user_id),
    session: Session = Depends(get_session),
):
    rows = (
        session.execute(select(Ingredient).order_by(Ingredient.category, Ingredient.id))
        .scalars()
        .all()
    )
    return [
        {
            "id": r.id,
            "name": r.name,
            "category": r.category,
            "allergen_group": r.allergen_group,
        }
        for r in rows
    ]
```

Register in `backend/app/main.py` (add the import alongside the other router imports, and `app.include_router(...)` alongside the others):
```python
from app.routers import ingredients as ingredients_router
# ...
app.include_router(ingredients_router.router)
```

- [ ] **Step 4: Run — expect PASS**

Run: `cd backend && unset ALL_PROXY all_proxy; /opt/homebrew/Caskroom/miniconda/base/envs/py311/bin/python -m pytest tests/routers/test_ingredients_routes.py -v`
Expected: 2 passed.

- [ ] **Step 5: Run full suite — no regressions**

Run: `cd backend && unset ALL_PROXY all_proxy; /opt/homebrew/Caskroom/miniconda/base/envs/py311/bin/python -m pytest`
Expected: all green (213 prior + 2 new = 215).

- [ ] **Step 6: Commit**

```bash
git add backend/app/routers/ingredients.py backend/app/main.py backend/tests/routers/test_ingredients_routes.py
git commit -m "feat(ingredients): GET /api/ingredients lightweight list for pickers"
```

---

## Task 2: Frontend — first-run onboarding (useBaby + gate + create form)

**Goal:** Detect no-baby → redirect `/profile` → create form → `POST /api/baby` → today works.

**Files:** Create `frontend/lib/use-baby.ts`, `frontend/app/(app)/profile/page.tsx` (create-state shell), `frontend/components/profile/create-baby-form.tsx`; modify `frontend/app/(app)/layout.tsx`.

**Interfaces:**
- Produces: `useBaby()` → `{baby: Baby|null, loading: boolean, error: Error|null, refetch: () => void}`; `/profile` route (create state renders `CreateBabyForm`).
- Consumes: `api.getBaby()` (exists; 404 → `baby=null`), `api.createBaby()` (exists).

- [ ] **Step 1: `useBaby()` hook**

Create `frontend/lib/use-baby.ts`:
```typescript
import { useCallback, useEffect, useState } from "react";
import type { Baby } from "./types";
import { ApiError, api } from "./api";

export interface UseBaby {
  baby: Baby | null;
  loading: boolean;
  error: Error | null;
  refetch: () => void;
}

export function useBaby(): UseBaby {
  const [baby, setBaby] = useState<Baby | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setBaby(await api.getBaby());
    } catch (e) {
      // 404 "No baby found" → no baby yet (not a hard error); anything else is a real error.
      if (e instanceof ApiError && e.status === 404) {
        setBaby(null);
      } else {
        setError(e as Error);
        setBaby(null);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  return { baby, loading, error, refetch: load };
}
```

- [ ] **Step 2: CreateBabyForm (frontend-design)**

Create `frontend/components/profile/create-baby-form.tsx` — warm, mobile-first form: 宝宝昵称 (name) + 出生日期 (birth_date, date input → compute & show 月龄) + 性别 (gender: 男/女/不填). On submit → `api.createBaby({name, birth_date, gender?})` → success: `router.push("/")`. Validate name non-empty + birth_date valid + age in 6–24mo range (warn if outside, allow). Loading state on submit; error toast on failure. Use `frontend-design` for polish.

- [ ] **Step 3: `/profile` page (create-state shell)**

Create `frontend/app/(app)/profile/page.tsx`: a client component using `useBaby()`:
- `loading` → `<LoadingSpinner/>`.
- `baby === null` → `<CreateBabyForm onCreated={() => router.push("/")}/>` (建档引导 copy: 「先给宝宝建档,才能为你搭配每日辅食」).
- `baby` present → `<ProfileEdit baby={baby}/>` placeholder now (Task 3 fills `ProfileEdit`); for Task 2 render a minimal "档案(即将在下一步完善)" + the basics so the gate is testable. (Task 3 replaces this with the full edit UI.)

- [ ] **Step 4: App-shell no-baby gate**

Modify `frontend/app/(app)/layout.tsx`: after the existing auth guard, add a no-baby gate. Use `useBaby()`:
```tsx
const { baby, loading: babyLoading } = useBaby();
const pathname = usePathname();
// existing: if (!token) redirect('/login')
if (babyLoading) return <LoadingSpinner />;
if (baby === null && pathname !== "/profile") redirect("/profile");
```
Import `usePathname` from `next/navigation`. Keep `/profile` reachable so the create form can render.

- [ ] **Step 5: Today page no-baby CTA (double-safety)**

Modify `frontend/app/(app)/page.tsx` error handling: when the `/today` fetch fails with `ApiError` `status === 404` (no baby), show a 「还没给宝宝建档」state with a button → `/profile` (instead of the generic 加载失败). Other errors keep the existing 加载失败 + 重试.

- [ ] **Step 6: Component tests**

- `useBaby` test: mock `api.getBaby` resolves → `baby` set; rejects with `ApiError(404)` → `baby=null`, `error=null`; rejects with `ApiError(500)` → `error` set.
- Layout gate: hard to unit-test redirect; instead test the profile page renders `<CreateBabyForm>` when `useBaby` returns `baby=null`.
- CreateBabyForm: fill name+date → submit → assert `api.createBaby` called + `router.push("/")`.

- [ ] **Step 7: Verify + commit**

Run: `cd frontend && unset ALL_PROXY all_proxy && npm test && unset ALL_PROXY all_proxy && npm run build` → green + clean.
```bash
git add frontend
git commit -m "feat(frontend): first-run baby onboarding (useBaby gate + create form)"
```

---

## Task 3: Frontend — profile edit (basics + TagPicker + allergens/preferences + tried)

**Goal:** Full profile edit UI (replaces Task 2's placeholder).

**Files:** Create `frontend/components/profile/tag-picker.tsx`, `frontend/components/profile/profile-edit.tsx`; modify `frontend/app/(app)/profile/page.tsx` (render `<ProfileEdit>`); `frontend/lib/types.ts` (`TriedIngredient`); `frontend/lib/api.ts` (`getTriedIngredients`).

**Interfaces:**
- Produces: `TagPicker<{value: string[], onChange, placeholder?}>`; `ProfileEdit<{baby, onUpdated?}>`; `TriedIngredient` type.
- Consumes: `api.updateBaby`, `api.getAllergens/putAllergens`, `api.getPreferences/putPreferences`, `api.getTriedIngredients`, `api.getIngredients` (Task 1).

- [ ] **Step 1: Types + api**

`frontend/lib/types.ts` add:
```typescript
export interface Ingredient {
  id: number;
  name: string;
  category: string;
  allergen_group: string | null;
}

export interface TriedIngredient {
  ingredient_id: number;
  first_tried_date: string;
  status: "observing_3d" | "cleared" | "had_reaction";
}
```
`frontend/lib/api.ts` add to `api`:
```typescript
  getIngredients: () => apiFetch<Ingredient[]>("/api/ingredients"),
  getTriedIngredients: () => apiFetch<TriedIngredient[]>("/api/baby/tried-ingredients"),
```
(Import `Ingredient`, `TriedIngredient` in the type import block.)

- [ ] **Step 2: TagPicker (frontend-design)**

Create `frontend/components/profile/tag-picker.tsx`: props `{ value: string[]; onChange: (v: string[]) => void; suggestions: string[]; placeholder?: string }`. Behavior: an input with autocomplete dropdown sourced from `suggestions` (the ingredient names from `getIngredients()`); typing filters; Enter/comma confirms (free-text allowed — adds even if not in suggestions); already-selected names excluded from suggestions; selected items shown as removable chips. Mobile-first, ≥44px chip tap targets. Reused 4× (confirmed/avoidance/liked/disliked).

- [ ] **Step 3: ProfileEdit (frontend-design)**

Create `frontend/components/profile/profile-edit.tsx` — four sections, each independently saved:
- **基础信息**: name / birth_date (show 月龄) / gender → 「保存」→ `api.updateBaby(...)`.
- **过敏**: confirmed (`TagPicker`) + avoidance (`TagPicker`) → load via `api.getAllergens()`, 「保存」→ `api.putAllergens({confirmed, avoidance})`.
- **偏好**: liked + disliked (`TagPicker` each) → `api.getPreferences()` / `api.putPreferences({liked, disliked})`.
- **已尝试食材**(只读): `api.getTriedIngredients()` → list (name via ingredient lookup or just id+date+status; status 映射 observing_3d→观察中 / cleared→已适应 / had_reaction→有反应). No edit.

Each section: its own loading/saving state; success toast「已保存」; failure toast「保存失败,重试」+ keep local draft. `TagPicker` suggestions = ingredient names from `api.getIngredients()` (fetch once in ProfileEdit, pass down).

- [ ] **Step 4: Wire ProfileEdit into the profile page**

`frontend/app/(app)/profile/page.tsx`: replace the Task-2 placeholder — when `baby` present, render `<ProfileEdit baby={baby} onUpdated={refetch}/>` (refetch from `useBaby`).

- [ ] **Step 5: Component tests**

- TagPicker: type + Enter adds; chip remove works; suggestion filter; free-text add (not in suggestions).
- ProfileEdit: mock `api.getAllergens` → renders tags; add a tag + 保存 → `api.putAllergens` called with new list; reject → toast + draft kept.
- Tried section: mock `api.getTriedIngredients` → renders status-mapped list (read-only).

- [ ] **Step 6: Verify + commit**

Run: `cd frontend && unset ALL_PROXY all_proxy && npm test && unset ALL_PROXY all_proxy && npm run build` → green + clean.
```bash
git add frontend
git commit -m "feat(frontend): profile edit (basics + allergen/preference tag pickers + tried)"
```

---

## Task 4: Frontend — by-ingredients page

**Goal:** Pick ingredients + meal → matching recipe (MealCard) + missing list.

**Files:** Create `frontend/app/(app)/by-ingredients/page.tsx`; reuse `MealCard`.

**Interfaces:**
- Produces: `/by-ingredients` route.
- Consumes: `api.getIngredients()`, `api.byIngredients(meal, ingredients[])`; `MealCard` (from P5b); `MealPick`/`ByIngredientsResponse` types.

- [ ] **Step 1: by-ingredients page (frontend-design)**

Create `frontend/app/(app)/by-ingredients/page.tsx` — client component:
- Load `api.getIngredients()` → render ingredient chips grouped by `category` + a search box; tapping toggles selected; allow free-text add (custom ingredient).
- Meal selector: 早/午/晚/加餐 (breakfast/lunch/dinner/snack) single-select.
- 「找食谱」button — disabled until ≥1 ingredient + 1 meal selected.
- On submit → `api.byIngredients(meal, selectedNames)`:
  - loading spinner in the result area.
  - success → render the matched meal via `MealCard` (from `response.meals[meal]`) + AI explanation (`llm_explanation`); if `missing.length` → 「还差:`A、B`」 callout.
  - matched meal null / no candidate → 「没找到,试试加更多食材或换个餐次」.
  - error → 「查找失败,重试」.
- Mobile-first (chips wrap, result below); desktop `max-w-5xl`.

- [ ] **Step 2: Component tests**

- Select 2 ingredients + lunch → 找食谱 → mock `api.byIngredients` resolves with a meal + missing → assert MealCard name + 「还差」list.
- Empty match (meals[meal] null) → assert 「没找到」empty state.
- Reject → assert 「查找失败」.
- Button disabled until both ingredient + meal chosen.

- [ ] **Step 3: Verify + commit**

Run: `cd frontend && unset ALL_PROXY all_proxy && npm test && unset ALL_PROXY all_proxy && npm run build` → green + clean.
```bash
git add frontend
git commit -m "feat(frontend): by-ingredients page (picker + match + missing)"
```

---

## Task 5: Frontend — nav wiring (enable 档案/食材 tabs)

**Goal:** Flip the two placeholder tabs to real links.

**Files:** `frontend/components/nav/destinations.tsx`.

- [ ] **Step 1: Enable the two destinations**

In `frontend/components/nav/destinations.tsx`, set `enabled: true` for the `/profile` (档案) and `/by-ingredients` (食材) entries (was `false`). The nav components already render enabled destinations as real links — no other change. Confirm `href` values are `/profile` and `/by-ingredients` (matching the routes created in Tasks 2 & 4).

- [ ] **Step 2: Verify + commit**

Run: `cd frontend && unset ALL_PROXY all_proxy && npm run build` → clean (no need for new tests; nav-enable is covered by P5a's existing nav tests, but confirm build passes with both tabs enabled).
```bash
git add frontend/components/nav/destinations.tsx
git commit -m "feat(frontend): enable profile + by-ingredients nav tabs"
```

---

## Task 6: Final whole-branch review + live E2E + finish

**Goal:** Whole-branch review; live end-to-end (incl. onboarding + profile edit taking effect + by-ingredients); finish the branch.

- [ ] **Step 1: Final whole-branch review** — dispatch final reviewer (opus) over `<base>..HEAD`. Address Critical/Important; triage Minors. Carry over relevant P5b Minors if they intersect.

- [ ] **Step 2: Live E2E** — start backend + frontend (seed loaded). 
  - **Onboarding**: clear the test user's baby (or use a fresh phone) → login → redirected to `/profile` create → fill name/birth/gender → today page shows real DeepSeek recs.
  - **Profile edit**: add an avoidance ingredient (e.g. 牛肉) → save → verify next-day/swap recs exclude it (or confirm via the recommend pipeline).
  - **By-ingredients**: pick ingredients + meal → 真实 DeepSeek match → MealCard + 「还差」list → a `credit_ledger` row written (scenario=by_ingredients).
  - Responsive: mobile bottom-nav (3 active tabs) + desktop top-header.

- [ ] **Step 3: Finish branch** — `superpowers:finishing-a-development-branch` (default local merge to main). Confirm no `sk-` in any commit.

---

## Definition of Done (P5c)

- Backend: `GET /api/ingredients` + tests; `pytest` green (215+); existing suite unbroken.
- Frontend: first-run onboarding gate (no-baby → `/profile` create → today works); profile edit (basics/allergens/preferences + tried read-only); by-ingredients (match + missing); nav 档案/食材 enabled; responsive both breakpoints; `npm run build` clean; Vitest green.
- Live E2E: onboarding + profile-edit-takes-effect + by-ingredients real match all pass; `credit_ledger` row for by-ingredients.
- DeepSeek key stays only in `backend/.env` (gitignored); no key in any commit.
