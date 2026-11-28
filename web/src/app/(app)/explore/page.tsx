import type { Metadata } from "next";
import { ExploreScreen } from "@/components/explore/explore-screen";

export const metadata: Metadata = { title: "Foods" };

export default function ExplorePage() {
  return <ExploreScreen />;
}
