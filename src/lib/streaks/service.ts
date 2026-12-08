import { prisma } from "@/lib/prisma";

export interface WeeklyActivityDay {
  dateKey: string;
  label: string;
  active: boolean;
  count: number;
  isToday: boolean;
}

export interface StudyStreakSummary {
  currentStreak: number;
  longestStreak: number;
  studiedToday: boolean;
  totalActiveDays: number;
  weeklyDays: WeeklyActivityDay[];
  recentDays: Array<{
    dateKey: string;
    count: number;
    lastActivityType: string;
  }>;
}

const WEEKDAY_LABELS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const;

export function toLocalDateKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function shiftDateKey(dateKey: string, deltaDays: number): string {
  const [y, m, d] = dateKey.split("-").map(Number);
  const dt = new Date(Date.UTC(y!, m! - 1, d! + deltaDays));
  const ny = dt.getUTCFullYear();
  const nm = String(dt.getUTCMonth() + 1).padStart(2, "0");
  const nd = String(dt.getUTCDate()).padStart(2, "0");
  return `${ny}-${nm}-${nd}`;
}

export function computeStreakMetrics(
  sortedDateKeysDesc: string[],
  todayKey: string,
): {
  currentStreak: number;
  longestStreak: number;
  studiedToday: boolean;
} {
  const uniqueAsc = Array.from(new Set(sortedDateKeysDesc)).sort();
  const dateSet = new Set(uniqueAsc);
  const studiedToday = dateSet.has(todayKey);

  // Longest streak across all history
  let longestStreak = 0;
  let run = 0;
  let prevKey: string | null = null;
  for (const key of uniqueAsc) {
    if (prevKey && shiftDateKey(prevKey, 1) === key) {
      run += 1;
    } else {
      run = 1;
    }
    if (run > longestStreak) longestStreak = run;
    prevKey = key;
  }

  // Current streak: count backwards from today (or yesterday if not yet studied today)
  let currentStreak = 0;
  let cursor = studiedToday ? todayKey : shiftDateKey(todayKey, -1);
  while (dateSet.has(cursor)) {
    currentStreak += 1;
    cursor = shiftDateKey(cursor, -1);
  }

  return { currentStreak, longestStreak, studiedToday };
}

export function buildMondayToSundayWeek(
  todayKey: string,
  countByDate: Map<string, number>,
): WeeklyActivityDay[] {
  const [y, m, d] = todayKey.split("-").map(Number);
  const utc = new Date(Date.UTC(y!, m! - 1, d!));
  const jsDay = utc.getUTCDay(); // 0=Sun .. 6=Sat
  const offsetFromMonday = jsDay === 0 ? -6 : 1 - jsDay;
  const mondayKey = shiftDateKey(todayKey, offsetFromMonday);

  return WEEKDAY_LABELS.map((label, idx) => {
    const dateKey = shiftDateKey(mondayKey, idx);
    const count = countByDate.get(dateKey) ?? 0;
    return {
      dateKey,
      label,
      active: count > 0,
      count,
      isToday: dateKey === todayKey,
    };
  });
}

export async function recordStudyActivity(
  userId: string,
  activityType: string,
  dateKey: string = toLocalDateKey(),
): Promise<void> {
  try {
    await prisma.studyActivityDay.upsert({
      where: {
        userId_activityDate: { userId, activityDate: dateKey },
      },
      create: {
        userId,
        activityDate: dateKey,
        activityCount: 1,
        lastActivityType: activityType,
      },
      update: {
        activityCount: { increment: 1 },
        lastActivityType: activityType,
      },
    });
  } catch (err) {
    // Non-blocking: never break primary learning action if streak log fails
    console.error("[recordStudyActivity] Failed:", err);
  }
}

export async function getStudyStreakSummary(
  userId: string,
  todayKey: string = toLocalDateKey(),
): Promise<StudyStreakSummary> {
  const rows = await prisma.studyActivityDay.findMany({
    where: { userId },
    orderBy: { activityDate: "desc" },
    select: {
      activityDate: true,
      activityCount: true,
      lastActivityType: true,
    },
  });

  const countByDate = new Map(
    rows.map((r) => [r.activityDate, r.activityCount]),
  );
  const { currentStreak, longestStreak, studiedToday } = computeStreakMetrics(
    rows.map((r) => r.activityDate),
    todayKey,
  );

  return {
    currentStreak,
    longestStreak,
    studiedToday,
    totalActiveDays: rows.length,
    weeklyDays: buildMondayToSundayWeek(todayKey, countByDate),
    recentDays: rows.slice(0, 7).map((r) => ({
      dateKey: r.activityDate,
      count: r.activityCount,
      lastActivityType: r.lastActivityType,
    })),
  };
}
