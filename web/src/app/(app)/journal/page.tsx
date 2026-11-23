import type { Metadata } from "next";
import { JournalScreen } from "@/components/journal/journal-screen";

export const metadata: Metadata = {
  title: "Journal — TinyTable",
  description: "How eating has been going: the week at a glance, Pip's notes and every meal you logged.",
};

export default function JournalPage() {
  return <JournalScreen />;
}
