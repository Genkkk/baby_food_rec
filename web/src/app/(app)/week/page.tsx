/**
 * /week: "Plan the week" (TT-09) with the batch session (TT-23) and the
 * travel-mode switch (TT-24). Pro sees seven days; free sees Monday.
 */

import type { Metadata } from "next";
import { WeekScreen } from "@/components/week/week-screen";

export const metadata: Metadata = { title: "This week" };

export default function WeekPage() {
  return <WeekScreen />;
}
