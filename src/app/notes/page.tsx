import type { Metadata } from "next";
import { ModulePlaceholder } from "@/components/common/ModulePlaceholder";
import { PageHeader } from "@/components/common/PageHeader";

export const metadata: Metadata = {
  title: "My Notes",
};

export default function NotesPage() {
  return (
    <>
      <PageHeader
        title="My Notes"
        description="Write, structure, and revisit rich-text personal and study notes."
      />
      <ModulePlaceholder
        title="My Notes"
        description="A calm rich-text notebook for lectures, concepts, and structured personal writing will live here."
        icon="file-text"
      />
    </>
  );
}
