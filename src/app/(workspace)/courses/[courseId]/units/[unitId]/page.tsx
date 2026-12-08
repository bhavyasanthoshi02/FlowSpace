import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { UnitDetailView } from "@/components/courses/UnitDetailView";
import { CourseNotFoundError, getUnitDetail } from "@/lib/courses/service";
import { courseUuidSchema } from "@/lib/courses/validation";
import { requireServerSession } from "@/lib/session";

export const metadata: Metadata = {
  title: "Unit Details",
};

interface UnitPageProps {
  params: Promise<{ courseId: string; unitId: string }>;
}

export default async function UnitDetailPage({ params }: UnitPageProps) {
  const session = await requireServerSession();
  const { courseId, unitId } = await params;

  if (
    !courseUuidSchema.safeParse(courseId).success ||
    !courseUuidSchema.safeParse(unitId).success
  ) {
    notFound();
  }

  let initialUnit;
  try {
    initialUnit = await getUnitDetail(session.user.id, courseId, unitId);
  } catch (error) {
    if (error instanceof CourseNotFoundError) {
      notFound();
    }
    throw error;
  }

  return <UnitDetailView initialUnit={initialUnit} />;
}
