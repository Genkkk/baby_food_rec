import { existsSync } from "node:fs";
import { join } from "node:path";
import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { FOODS } from "@/data/foods";
import { RECIPES } from "@/data/recipes";
import { FoodArt, hasFoodArt } from "./food-art";
import { MealArt, mealArtIds } from "./meal-art";
import { FOOD_IMAGE, GAPS, foodImageSrc } from "./food-images";

const PUBLIC = join(__dirname, "../../../public");

afterEach(cleanup);

describe("food imagery map", () => {
  it("maps every food in the database to an image that ships in /public/food", () => {
    const missing = FOODS.filter((f) => !hasFoodArt(f.id)).map((f) => f.id);
    expect(missing).toEqual([]);
    for (const f of FOODS) {
      expect(existsSync(join(PUBLIC, foodImageSrc(f.id))), f.id).toBe(true);
    }
  });

  it("keeps the gaps list honest: only mapped ids, and ships the license", () => {
    for (const id of Object.keys(GAPS)) expect(FOOD_IMAGE[id], id).toBeDefined();
    expect(existsSync(join(PUBLIC, "food/LICENSE-fluent-emoji.txt"))).toBe(true);
  });

  it("never pictures mushrooms with the toadstool or fish with raw sushi", () => {
    expect(FOOD_IMAGE.mushroom).not.toBe("1f344");
    for (const id of ["salmon", "cod", "trout"]) expect(FOOD_IMAGE[id]).not.toBe("1f363");
  });
});

describe("FoodArt", () => {
  it("renders a lazy, sized image; decorative unless titled", () => {
    const { container, rerender } = render(<FoodArt id="carrot" size={40} />);
    const img = container.querySelector("img")!;
    expect(img).toHaveAttribute("src", "/food/1f955.webp");
    expect(img).toHaveAttribute("width", "40");
    expect(img).toHaveAttribute("loading", "lazy");
    expect(img).toHaveAttribute("decoding", "async");
    expect(img).toHaveAttribute("alt", "");
    expect(img).toHaveAttribute("aria-hidden", "true");

    rerender(<FoodArt id="carrot" size={40} title="Carrot" />);
    expect(container.querySelector("img")).toHaveAttribute("alt", "Carrot");
  });

  it("falls back to a generic bowl for unknown ids", () => {
    const { container } = render(<FoodArt id="not-a-food" />);
    expect(container.querySelector("img")).toHaveAttribute("src", "/food/1f963.webp");
    expect(hasFoodArt("not-a-food")).toBe(false);
  });
});

describe("MealArt", () => {
  it("composes up to three distinct ingredient pictures, hero first, skipping herbs", () => {
    for (const r of RECIPES) {
      const ids = mealArtIds(r.id);
      expect(ids.length).toBeLessThanOrEqual(3);
      expect(new Set(ids.map((id) => FOOD_IMAGE[id] ?? id)).size).toBe(ids.length);
      if (r.ingredients.length > 0) expect(ids.length, r.id).toBeGreaterThan(0);
    }
    const { container } = render(<MealArt recipeId={RECIPES[0].id} size={80} title="Lunch" />);
    const root = container.firstElementChild!;
    expect(root).toHaveAttribute("role", "img");
    expect(root).toHaveAttribute("aria-label", "Lunch");
    expect(container.querySelectorAll("img").length).toBe(mealArtIds(RECIPES[0].id).length);
  });

  it("pictures the dish its title names, hero first (visual QA fixes)", () => {
    const pick = (name: string) => mealArtIds(RECIPES.find((r) => r.name === name)!.id);
    expect(pick("Autumn lentil soup")[0]).toBe("lentils");
    expect(pick("Beef curry with rice").slice(0, 2)).toEqual(["beef", "white-rice"]);
    const beans = pick("Cheesy beans on toast");
    expect(beans[0]).toMatch(/beans/);
    expect(beans).toContain("bread-whole-wheat");
    expect(beans).toContain("cheese-cheddar");
    expect(pick("Creamy hotpot")[0]).toBe("chicken");
    expect(pick("Pink risotto (beetroot)").slice(0, 2).sort()).toEqual(["beet", "white-rice"]);
  });

  it("never makes the jack-o-lantern or a glass of milk the hero when something else exists", () => {
    for (const r of RECIPES) {
      const ids = mealArtIds(r.id);
      if (ids.length > 1) {
        expect(FOOD_IMAGE[ids[0]], r.name).not.toBe("1f383");
        expect(["milk-cows", "soy-milk"], r.name).not.toContain(ids[0]);
      }
    }
  });

  it("yogurts read as dairy, berries as berries, beetroot has its own picture", () => {
    for (const id of ["yogurt-whole", "greek-yogurt", "soy-yogurt"]) expect(FOOD_IMAGE[id]).toBe("1f95b");
    for (const id of ["mixed-berries", "raspberry"]) expect(FOOD_IMAGE[id]).toBe("1f353");
    expect(FOOD_IMAGE.beet).not.toBe(FOOD_IMAGE["sweet-potato"]);
  });

  it("an unknown recipe still renders a plate-friendly bowl", () => {
    const { container } = render(<MealArt recipeId="nope" />);
    expect(container.querySelector("img")).toHaveAttribute("src", "/food/1f963.webp");
  });
});
