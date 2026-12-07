import type { Metadata } from "next";
import { ModulePlaceholder } from "@/components/common/ModulePlaceholder";
import { PageHeader } from "@/components/common/PageHeader";

export const metadata: Metadata = {
  title: "Quick Capture",
};

export default function QuickCapturePage() {
  return (
    <>
      <PageHeader
        title="Quick Capture"
        description="Jot down ideas, snippets, and references before organizing them."
      />
      <ModulePlaceholder
        title="Quick Capture"
        description="A frictionless inbox for capturing fleeting thoughts, links, and short notes will live here."
        icon="zap"
      />
    </>
  );
}
