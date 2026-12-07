import type { Metadata } from "next";
import { DashboardOverview } from "@/components/dashboard/DashboardOverview";
import { GitHubProjectsSection } from "@/components/dashboard/GitHubProjectsSection";

export const metadata: Metadata = {
  title: "Dashboard",
};

export default function DashboardPage() {
  return (
    <>
      <DashboardOverview />
      <GitHubProjectsSection />
    </>
  );
}
