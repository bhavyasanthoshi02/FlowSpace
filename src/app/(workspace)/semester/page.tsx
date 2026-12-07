import type { Metadata } from "next";
import { PageHeader } from "@/components/common/PageHeader";
import { SemesterWorkspace } from "@/components/semester/SemesterWorkspace";

export const metadata: Metadata = {
  title: "My Semester",
};

export default function SemesterPage() {
  return (
    <>
      <PageHeader
        title="My Semester"
        description="Manage academic semesters, subjects, structured syllabus units, progress, and study materials."
      />
      <SemesterWorkspace />
    </>
  );
}
