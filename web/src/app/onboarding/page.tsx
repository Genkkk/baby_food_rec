import type { Metadata } from "next";
import { OnboardingWizard } from "@/components/onboarding/onboarding-wizard";

export const metadata: Metadata = {
  title: "Set the table",
  description:
    "A one-minute setup: your baby's birthday, any food rules, and units. Everything stays on your device.",
  alternates: { canonical: "/onboarding" },
};

export default function OnboardingPage() {
  return <OnboardingWizard />;
}
