import type { Metadata } from "next";
import { PageHeader } from "@/components/common/PageHeader";
import { TasksWorkspace } from "@/components/tasks/TasksWorkspace";

export const metadata: Metadata = {
  title: "My Tasks",
};

export default function TasksPage() {
  return (
    <>
      <PageHeader
        title="My Tasks"
        description="Organize your daily tasks, priorities, categories, and recurring activities."
      />
      <TasksWorkspace />
    </>
  );
}
