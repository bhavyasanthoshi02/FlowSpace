import type { Metadata } from "next";
import { ModulePlaceholder } from "@/components/common/ModulePlaceholder";
import { PageHeader } from "@/components/common/PageHeader";

export const metadata: Metadata = {
  title: "My Tasks",
};

export default function TasksPage() {
  return (
    <>
      <PageHeader
        title="My Tasks"
        description="Organize your daily tasks, priorities, and recurring activities."
      />
      <ModulePlaceholder
        title="My Tasks"
        description="Task management, priority views, and recurring schedules will live here."
        icon="check-square"
      />
    </>
  );
}
