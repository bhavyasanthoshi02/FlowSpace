import type { Metadata } from "next";
import { ModulePlaceholder } from "@/components/common/ModulePlaceholder";
import { PageHeader } from "@/components/common/PageHeader";

export const metadata: Metadata = {
  title: "My Projects",
};

export default function ProjectsPage() {
  return (
    <>
      <PageHeader
        title="My Projects"
        description="Connect GitHub repositories and maintain structured project documentation."
      />
      <ModulePlaceholder
        title="My Projects"
        description="GitHub repository synchronization and project documentation workspaces will live here."
        icon="folder-git-2"
      />
    </>
  );
}
