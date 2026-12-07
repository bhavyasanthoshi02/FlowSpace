import type { Metadata } from "next";
import { ModulePlaceholder } from "@/components/common/ModulePlaceholder";
import { PageHeader } from "@/components/common/PageHeader";

export const metadata: Metadata = {
  title: "Settings",
};

export default function SettingsPage() {
  return (
    <>
      <PageHeader
        title="Settings"
        description="Manage workspace preferences, connected integrations, and account options."
      />
      <ModulePlaceholder
        title="Settings"
        description="Workspace configuration, account management, and integration controls will live here."
        icon="settings"
      />
    </>
  );
}
