import type { Metadata } from "next";
import { ModulePlaceholder } from "@/components/common/ModulePlaceholder";
import { PageHeader } from "@/components/common/PageHeader";

export const metadata: Metadata = {
  title: "Calendar",
};

export default function CalendarPage() {
  return (
    <>
      <PageHeader
        title="Calendar"
        description="Plan events, academic deadlines, and personal reminders."
      />
      <ModulePlaceholder
        title="Calendar"
        description="Your unified schedule for events, coursework deadlines, and reminders will live here."
        icon="calendar"
      />
    </>
  );
}
