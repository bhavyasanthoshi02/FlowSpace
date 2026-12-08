import type { Metadata } from "next";
import { PageHeader } from "@/components/common/PageHeader";
import { HackathonsWorkspace } from "@/components/hackathons/HackathonsWorkspace";
import { getHackathonsWorkspace } from "@/lib/hackathons/service";
import { requireServerSession } from "@/lib/session";

export const metadata: Metadata = {
  title: "Hackathons & Open Source",
};

export default async function HackathonsPage() {
  const session = await requireServerSession();
  const initialData = await getHackathonsWorkspace(session.user.id);

  return (
    <>
      <PageHeader
        title="Hackathons & Open Source"
        description="Track hackathons, open-source contributions, deadlines, and outcomes — synced automatically to your Calendar."
      />
      <HackathonsWorkspace initialData={initialData} />
    </>
  );
}
