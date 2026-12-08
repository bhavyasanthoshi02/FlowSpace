import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ChapterDetailView } from "@/components/courses/ChapterDetailView";
import { CourseNotFoundError, getChapterDetail } from "@/lib/courses/service";
import { courseUuidSchema } from "@/lib/courses/validation";
import { requireServerSession } from "@/lib/session";

export const metadata: Metadata = {
  title: "Chapter Details",
};

interface ChapterPageProps {
  params: Promise<{ courseId: string; chapterId: string }>;
}

export default async function ChapterDetailPage({ params }: ChapterPageProps) {
  const session = await requireServerSession();
  const { courseId, chapterId } = await params;

  if (
    !courseUuidSchema.safeParse(courseId).success ||
    !courseUuidSchema.safeParse(chapterId).success
  ) {
    notFound();
  }

  let initialChapter;
  try {
    initialChapter = await getChapterDetail(
      session.user.id,
      courseId,
      chapterId,
    );
  } catch (error) {
    if (error instanceof CourseNotFoundError) {
      notFound();
    }
    throw error;
  }

  return <ChapterDetailView initialChapter={initialChapter} />;
}
