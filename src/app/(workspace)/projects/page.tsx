import { Suspense } from "react";
import type { Metadata } from "next";
import { PageHeader } from "@/components/common/PageHeader";
import { ProjectsWorkspace } from "@/components/projects/ProjectsWorkspace";

export const metadata: Metadata = {
  title: "My Projects",
};

export default function ProjectsPage() {
  return (
    <>
      <PageHeader
        title="My Projects"
        description="Manage personal and academic projects, repositories, and linked documentation."
      />
      <Suspense fallback={null}>
        <ProjectsWorkspace />
      </Suspense>
    </>
  );
}
