import React from "react";
import { AppShell } from "@/components/AppShell";
import { PrivyClientProvider } from "@/components/PrivyClientProvider";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <PrivyClientProvider>
      <AppShell>{children}</AppShell>
    </PrivyClientProvider>
  );
}
