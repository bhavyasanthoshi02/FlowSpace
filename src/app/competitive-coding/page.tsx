import type { Metadata } from "next";
import { ModulePlaceholder } from "@/components/common/ModulePlaceholder";
import { PageHeader } from "@/components/common/PageHeader";

export const metadata: Metadata = {
  title: "Competitive Coding",
};

export default function CompetitiveCodingPage() {
  return (
    <>
      <PageHeader
        title="Competitive Coding"
        description="Track LeetCode and CodeChef problems, patterns, and practice notes."
      />
      <ModulePlaceholder
        title="Competitive Coding"
        description="Problem logs, topic coverage, and LeetCode/CodeChef tracking will live here."
        icon="code-2"
      />
    </>
  );
}
