import type { Metadata } from "next";
import { PageHeader } from "@/components/common/PageHeader";
import { CompetitiveCodingWorkspace } from "@/components/coding/CompetitiveCodingWorkspace";

export const metadata: Metadata = {
  title: "Competitive Coding",
};

export default function CompetitiveCodingPage() {
  return (
    <>
      <PageHeader
        title="Competitive Coding"
        description="Track your LeetCode and CodeChef profiles, problem-solving progress, and practice notes."
      />
      <CompetitiveCodingWorkspace />
    </>
  );
}
