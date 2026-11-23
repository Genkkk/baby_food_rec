import type { Metadata } from "next";
import { PantryScreen } from "@/components/pantry/pantry-screen";

export const metadata: Metadata = { title: "Pantry — TinyTable" };

export default function PantryPage() {
  return <PantryScreen />;
}
