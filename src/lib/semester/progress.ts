export interface ProgressSummary {
  totalTopics: number;
  completedTopics: number;
  inProgressTopics: number;
  remainingTopics: number;
  percentage: number;
}

export function calculateProgress(
  topics: ReadonlyArray<{ status: string }>,
): ProgressSummary {
  const totalTopics = topics.length;
  let completedTopics = 0;
  let inProgressTopics = 0;

  for (const topic of topics) {
    if (topic.status === "COMPLETED") {
      completedTopics += 1;
    } else if (topic.status === "IN_PROGRESS") {
      inProgressTopics += 1;
    }
  }

  const remainingTopics = totalTopics - completedTopics;
  const percentage =
    totalTopics === 0 ? 0 : Math.round((completedTopics / totalTopics) * 100);

  return {
    totalTopics,
    completedTopics,
    inProgressTopics,
    remainingTopics,
    percentage,
  };
}

export function formatSemesterDuration(
  startDate: string | null,
  endDate: string | null,
): string | null {
  if (!startDate && !endDate) {
    return null;
  }

  const fmt = (key: string) => {
    const [y, m, d] = key.split("-").map(Number);
    if (!y || !m || !d) return key;
    return new Intl.DateTimeFormat("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    }).format(new Date(y, m - 1, d));
  };

  if (startDate && endDate) {
    const startMs = Date.parse(`${startDate}T00:00:00Z`);
    const endMs = Date.parse(`${endDate}T00:00:00Z`);
    const diffDays = Math.max(
      1,
      Math.round((endMs - startMs) / (1000 * 60 * 60 * 24)) + 1,
    );
    const weeks = Math.max(1, Math.round(diffDays / 7));
    return `${fmt(startDate)} – ${fmt(endDate)} (${weeks} ${weeks === 1 ? "week" : "weeks"})`;
  }

  if (startDate) {
    return `Starts ${fmt(startDate)}`;
  }

  return `Ends ${fmt(endDate as string)}`;
}
