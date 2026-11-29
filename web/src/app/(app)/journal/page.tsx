import type { Metadata } from "next";
import { JournalScreen } from "@/components/journal/journal-screen";

export const metadata: Metadata = {
  title: "Progress",
  description: "How eating is going: foods tried, the week at a glance, weekly notes and every meal you logged.",
};

export default function JournalPage() {
  return <JournalScreen />;
}
