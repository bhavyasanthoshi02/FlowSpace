import { Suspense } from "react";
import type { Metadata } from "next";
import { PageHeader } from "@/components/common/PageHeader";
import { SettingsWorkspace } from "@/components/settings/SettingsWorkspace";

export const metadata: Metadata = {
  title: "Settings",
};

export default function SettingsPage() {
  return (
    <>
      <PageHeader
        title="Settings"
        description="Manage your account, workspace preferences, integrations, and security."
      />
      <Suspense fallback={null}>
        <SettingsWorkspace />
      </Suspense>
    </>
  );
}
