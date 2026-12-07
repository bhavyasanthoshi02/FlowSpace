import { Suspense } from "react";
import type { Metadata } from "next";
import { PageHeader } from "@/components/common/PageHeader";
import { GoogleDriveSettings } from "@/components/settings/GoogleDriveSettings";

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
      <Suspense fallback={null}>
        <GoogleDriveSettings />
      </Suspense>
    </>
  );
}
