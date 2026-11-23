import type { ReactNode } from "react";
import { AppShell, DisclaimerFooter } from "@/components/app-shell";
import { PipChat } from "@/components/agent/pip-chat";

export default function AppLayout({ children }: { children: ReactNode }) {
  return (
    <AppShell>
      {children}
      <DisclaimerFooter />
      {/* Pip's chat — opened from the centre tab or any askPip() call. */}
      <PipChat />
    </AppShell>
  );
}
