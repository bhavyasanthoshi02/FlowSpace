import type { ReactNode } from "react";
import { AppShell } from "@/components/layout/AppShell";
import { requireServerSession } from "@/lib/session";

interface WorkspaceLayoutProps {
  children: ReactNode;
}

export default async function WorkspaceLayout({
  children,
}: WorkspaceLayoutProps) {
  const session = await requireServerSession();

  return (
    <AppShell
      user={{
        name: session.user.name,
        email: session.user.email,
      }}
    >
      {children}
    </AppShell>
  );
}
