import type { Metadata } from "next";
import { ModulePlaceholder } from "@/components/common/ModulePlaceholder";
import { PageHeader } from "@/components/common/PageHeader";

export const metadata: Metadata = {
  title: "My Semester",
};

export default function SemesterPage() {
  return (
    <>
      <PageHeader
        title="My Semester"
        description="Manage academic semesters, subjects, syllabus topics, and study materials."
      />
      <ModulePlaceholder
        title="My Semester"
        description="Semester organization, subject trackers, syllabus outlines, and study materials will live here."
        icon="graduation-cap"
      />
    </>
  );
}
