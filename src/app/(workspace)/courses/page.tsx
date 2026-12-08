import type { Metadata } from "next";
import { PageHeader } from "@/components/common/PageHeader";
import { CoursesOverview } from "@/components/courses/CoursesOverview";
import { listUserCourses } from "@/lib/courses/service";
import { requireServerSession } from "@/lib/session";

export const metadata: Metadata = {
  title: "Courses",
};

export default async function CoursesPage() {
  const session = await requireServerSession();
  const initialCourses = await listUserCourses(session.user.id);

  return (
    <>
      <PageHeader
        title="Courses"
        description="Organize independent courses, import syllabi from raw text, and track your topic confidence."
      />
      <CoursesOverview initialCourses={initialCourses} />
    </>
  );
}
