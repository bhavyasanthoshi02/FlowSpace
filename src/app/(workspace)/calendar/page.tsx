import type { Metadata } from "next";
import { PageHeader } from "@/components/common/PageHeader";
import { CalendarWorkspace } from "@/components/calendar/CalendarWorkspace";

export const metadata: Metadata = {
  title: "Calendar",
};

export default function CalendarPage() {
  return (
    <>
      <PageHeader
        title="Calendar"
        description="Plan events, academic deadlines, and view your scheduled tasks."
      />
      <CalendarWorkspace />
    </>
  );
}
