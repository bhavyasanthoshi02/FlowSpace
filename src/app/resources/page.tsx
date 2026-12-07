import type { Metadata } from "next";
import { ModulePlaceholder } from "@/components/common/ModulePlaceholder";
import { PageHeader } from "@/components/common/PageHeader";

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
      <ModulePlaceholder
        title="Resource Library"
        description="Curated learning materials, reference bookmarks, and persistent document viewing will live here."
        icon="book-open"
      />
    </>
  );
}
