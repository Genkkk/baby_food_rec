import type { Metadata } from "next";
import { RecipeDetail } from "@/components/recipes/recipe-detail";

export const metadata: Metadata = { title: "Recipe — TinyTable" };

export default function RecipePage() {
  return <RecipeDetail />;
}
