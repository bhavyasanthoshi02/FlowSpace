export type SupportedRecurrence = "DAILY" | "WEEKLY" | "MONTHLY";

/**
 * Parses a YYYY-MM-DD date string into a UTC noon Date so date-only due dates
 * never drift across calendar days regardless of user timezone.
 */
export function parseDueDateInput(
  dueDate: string | null | undefined,
): Date | null {
  if (!dueDate) {
    return null;
  }

  const trimmed = dueDate.trim();
  if (!trimmed) {
    return null;
  }

  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    return new Date(`${trimmed}T12:00:00.000Z`);
  }

  const parsed = new Date(trimmed);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

/**
 * Formats a UTC Date as a YYYY-MM-DD date key in UTC (matching parseDueDateInput).
 */
export function toDateKey(date: Date): string {
  return date.toISOString().slice(0, 10);
}

/**
 * Computes the next occurrence due date for a recurring task.
 * Preserves month-end clamping for MONTHLY recurrence (e.g. Jan 31 -> Feb 28/29).
 */
export function computeNextOccurrenceDueAt(
  currentDueAt: Date | null,
  frequency: SupportedRecurrence,
  interval = 1,
  now: Date = new Date(),
): Date {
  const safeInterval = Math.max(1, Math.floor(interval));
  const base = currentDueAt ? new Date(currentDueAt.getTime()) : new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 12, 0, 0),
  );

  if (frequency === "DAILY") {
    base.setUTCDate(base.getUTCDate() + safeInterval);
    return base;
  }

  if (frequency === "WEEKLY") {
    base.setUTCDate(base.getUTCDate() + 7 * safeInterval);
    return base;
  }

  // MONTHLY with month-end clamping
  const targetYear = base.getUTCFullYear();
  const targetMonth = base.getUTCMonth() + safeInterval;
  const originalDay = base.getUTCDate();
  const daysInTargetMonth = new Date(
    Date.UTC(targetYear, targetMonth + 1, 0),
  ).getUTCDate();
  const clampedDay = Math.min(originalDay, daysInTargetMonth);

  return new Date(
    Date.UTC(
      targetYear,
      targetMonth,
      clampedDay,
      base.getUTCHours(),
      base.getUTCMinutes(),
      0,
      0,
    ),
  );
}

/**
 * Classifies a task into Today, Overdue, Upcoming, or Completed using a
 * YYYY-MM-DD localDate string (defaults to current UTC date).
 */
export function classifyTaskBucket(
  task: { status: string; dueAt: Date | null },
  localDateKey: string,
): "completed" | "overdue" | "today" | "upcoming" {
  if (task.status === "DONE") {
    return "completed";
  }

  if (!task.dueAt) {
    return "upcoming";
  }

  const dueKey = toDateKey(task.dueAt);
  if (dueKey < localDateKey) {
    return "overdue";
  }
  if (dueKey === localDateKey) {
    return "today";
  }
  return "upcoming";
}
