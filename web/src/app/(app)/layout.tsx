import type { ReactNode } from "react";
import { AppShell, DisclaimerFooter } from "@/components/app-shell";

export default function AppLayout({ children }: { children: ReactNode }) {
  return (
    <AppShell>
      {children}
      <DisclaimerFooter />
    </AppShell>
  );
}
