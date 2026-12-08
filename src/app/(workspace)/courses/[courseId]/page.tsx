import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CourseDetailView } from "@/components/courses/CourseDetailView";
import { CourseNotFoundError, getCourseDetail } from "@/lib/courses/service";
import { courseUuidSchema } from "@/lib/courses/validation";
import { requireServerSession } from "@/lib/session";

export const metadata: Metadata = {
  title: "Course Details",
};

interface CoursePageProps {
  params: Promise<{ courseId: string }>;
}

export default async function CourseDetailPage({ params }: CoursePageProps) {
  const session = await requireServerSession();
  const { courseId } = await params;

  if (!courseUuidSchema.safeParse(courseId).success) {
    notFound();
  }

  let initialCourse;
  try {
    initialCourse = await getCourseDetail(session.user.id, courseId);
  } catch (error) {
    if (error instanceof CourseNotFoundError) {
      notFound();
    }
    throw error;
  }

  return <CourseDetailView initialCourse={initialCourse} />;
}
