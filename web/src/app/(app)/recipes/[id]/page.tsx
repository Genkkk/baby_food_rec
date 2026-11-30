import type { Metadata } from "next";
import { RecipeDetail } from "@/components/recipes/recipe-detail";
import { RECIPES } from "@/data/recipes";

interface RecipePageProps {
  params: Promise<{ id: string }>;
}

export async function generateMetadata({ params }: RecipePageProps): Promise<Metadata> {
  const { id } = await params;
  const recipe = RECIPES.find((r) => r.id === id);
  return { title: recipe ? recipe.name : "Recipe" };
}

export default function RecipePage() {
  return <RecipeDetail />;
}
