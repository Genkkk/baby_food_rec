import type { ReactNode } from "react";
import { AppShell } from "@/components/shell/app-shell";
import { PipChat } from "@/components/agent/pip-chat";

export default function AppLayout({ children }: { children: ReactNode }) {
  return (
    <AppShell>
      {children}
      {/* Pip's assistant sheet: opened from "Ask Pip" or any askPip() call. */}
      <PipChat />
    </AppShell>
  );
}
