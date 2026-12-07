"use client";

import { BrandedLoadingScreen } from "@/components/common/BrandedLoadingScreen";

interface RootErrorProps {
  error: Error & { digest?: string };
  reset: () => void;
}

export default function RootError({ reset }: RootErrorProps) {
  return (
    <BrandedLoadingScreen
      error="We couldn't finish loading your workspace. Please try again."
      onRetry={reset}
    />
  );
}
