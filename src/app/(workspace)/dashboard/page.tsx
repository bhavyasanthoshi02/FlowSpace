import type { Metadata } from "next";
import { DashboardOverview } from "@/components/dashboard/DashboardOverview";
import { getDashboardOverview } from "@/lib/dashboard/service";
import { requireServerSession } from "@/lib/session";

export const metadata: Metadata = {
  title: "Dashboard",
};

export default async function DashboardPage() {
  const session = await requireServerSession();
  const now = new Date();
  const dayStart = new Date(now);
  dayStart.setHours(0, 0, 0, 0);
  const dayEnd = new Date(now);
  dayEnd.setHours(23, 59, 59, 999);

  const initialData = await getDashboardOverview(
    session.user.id,
    dayStart,
    dayEnd,
  );

  return (
    <DashboardOverview
      userName={session.user.name}
      initialData={initialData}
    />
  );
}
