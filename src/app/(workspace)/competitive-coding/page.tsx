import type { Metadata } from "next";
import { PageHeader } from "@/components/common/PageHeader";
import { CompetitiveCodingWorkspace } from "@/components/coding/CompetitiveCodingWorkspace";
import { getCodingDashboard } from "@/lib/coding/service";
import { requireServerSession } from "@/lib/session";

export const metadata: Metadata = {
  title: "Competitive Coding",
};

export default async function CompetitiveCodingPage() {
  const session = await requireServerSession();
  const initialData = await getCodingDashboard(session.user.id, {
    sort: "recent",
  });

  return (
    <>
      <PageHeader
        title="Competitive Coding"
        description="Track your LeetCode and CodeChef profiles, problem-solving progress, and practice notes."
      />
      <CompetitiveCodingWorkspace initialData={initialData} />
    </>
  );
}
