import type { Metadata } from "next";
import { OnboardingWizard } from "@/components/onboarding/onboarding-wizard";

export const metadata: Metadata = {
  title: "Set the table",
  description:
    "Three quick questions with Pip: baby's birthday, any food rules, and units. Consent happens on-device.",
};

export default function OnboardingPage() {
  return <OnboardingWizard />;
}
