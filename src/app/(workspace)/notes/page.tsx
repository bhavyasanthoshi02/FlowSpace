import type { Metadata } from "next";
import { PageHeader } from "@/components/common/PageHeader";
import { NotesWorkspace } from "@/components/notes/NotesWorkspace";
import { listUserNotes } from "@/lib/notes/service";
import { requireServerSession } from "@/lib/session";

export const metadata: Metadata = {
  title: "My Notes",
};

export default async function NotesPage() {
  const session = await requireServerSession();
  const initialData = await listUserNotes(session.user.id, {});

  return (
    <>
      <PageHeader
        title="My Notes"
        description="Write, organize, and link rich-text notes across your academic workspace."
      />
      <NotesWorkspace initialData={initialData} />
    </>
  );
}
