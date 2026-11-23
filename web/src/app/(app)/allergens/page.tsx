import type { Metadata } from "next";
import { AllergensScreen } from "@/components/journal/allergens/allergens-screen";

export const metadata: Metadata = {
  title: "Allergen map — TinyTable",
  description: "Where your baby stands with the Big 9 allergens: what's next, what's being watched, what's cleared.",
};

export default function AllergensPage() {
  return <AllergensScreen />;
}
