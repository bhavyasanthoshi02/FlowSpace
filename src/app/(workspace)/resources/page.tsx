import type { Metadata } from "next";
import { PageHeader } from "@/components/common/PageHeader";
import { ResourceLibraryManager } from "@/components/resources/ResourceLibraryManager";

export const metadata: Metadata = {
  title: "Resource Library",
};

export default function ResourcesPage() {
  return (
    <>
      <PageHeader
        title="Resource Library"
        description="Store learning resources, reference links, and persistent documents."
      />
      <ResourceLibraryManager />
    </>
  );
}
