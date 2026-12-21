import type { Metadata } from "next";
import { MyDaysWorkspace } from "@/components/my-days/MyDaysWorkspace";

export const metadata: Metadata = {
  title: "My Days",
};

function getInitialUtcMonth(): string {
  const now = new Date();
  return `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, "0")}`;
}

export default function MyDaysPage() {
  return <MyDaysWorkspace initialMonth={getInitialUtcMonth()} />;
}
