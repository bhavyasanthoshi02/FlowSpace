import type { Metadata } from "next";
import { PageHeader } from "@/components/common/PageHeader";
import { NotesWorkspace } from "@/components/notes/NotesWorkspace";

export const metadata: Metadata = {
  title: "My Notes",
};

export default function NotesPage() {
  return (
    <>
      <PageHeader
        title="My Notes"
        description="Write, organize, and link rich-text notes across your academic workspace."
      />
      <NotesWorkspace />
    </>
  );
}
