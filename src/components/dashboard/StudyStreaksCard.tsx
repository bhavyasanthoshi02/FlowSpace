"use client";

import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { Check, Flame } from "lucide-react";
import type { StudyStreakSummary } from "@/lib/streaks/service";
import styles from "./DashboardWidgets.module.css";

function getClientTodayKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function StudyStreaksCard() {
  const todayKey = useMemo(() => getClientTodayKey(), []);

  const streakQuery = useQuery<StudyStreakSummary>({
    queryKey: ["study-streaks", todayKey],
    queryFn: async () => {
      const res = await fetch(`/api/streaks?today=${todayKey}`);
      const data = (await res.json()) as StudyStreakSummary & { error?: string };
      if (!res.ok) throw new Error(data.error ?? "Unable to load streaks.");
      return data;
    },
  });

  const data = streakQuery.data;
  const activeThisWeek =
    data?.weeklyDays.filter((d) => d.active).length ?? 0;

  return (
    <section className={styles.section} aria-label="Study streaks">
      <div className={styles.sectionHeader}>
        <h2 className={styles.sectionTitle}>Study Streaks</h2>
        {data ? (
          <span className={styles.examMeta}>
            {activeThisWeek} / 7 days this week
          </span>
        ) : null}
      </div>

      <div className={styles.panel}>
        <div className={styles.streakMetrics}>
          <div className={styles.streakStat}>
            <span className={styles.streakLabel}>Current Streak</span>
            <span className={styles.streakValue}>
              <Flame size={18} color="#F6B58F" aria-hidden="true" />
              {streakQuery.isLoading ? "—" : (data?.currentStreak ?? 0)}
              <span className={styles.streakUnit}>
                {(data?.currentStreak ?? 0) === 1 ? "day" : "days"}
              </span>
            </span>
          </div>
          <div className={styles.streakStat}>
            <span className={styles.streakLabel}>Longest Streak</span>
            <span className={styles.streakValue}>
              {streakQuery.isLoading ? "—" : (data?.longestStreak ?? 0)}
              <span className={styles.streakUnit}>
                {(data?.longestStreak ?? 0) === 1 ? "day" : "days"}
              </span>
            </span>
          </div>
        </div>

        <div className={styles.weekGrid} aria-label="Weekly study activity">
          {(data?.weeklyDays ?? []).map((day) => (
            <div
              key={day.dateKey}
              className={styles.dayCell}
              title={`${day.dateKey}: ${day.count} learning ${day.count === 1 ? "activity" : "activities"}`}
            >
              <span className={styles.dayLabel}>{day.label}</span>
              <span
                className={[
                  styles.dayDot,
                  day.active ? styles.dayDotActive : "",
                  day.isToday ? styles.dayDotToday : "",
                ]
                  .filter(Boolean)
                  .join(" ")}
              >
                {day.active ? <Check size={13} strokeWidth={2.5} /> : "·"}
              </span>
            </div>
          ))}
        </div>

        <p className={styles.consistencyNote}>
          {data?.studiedToday
            ? "You studied today — your streak is active."
            : "Mark a course subtopic as Know It or Confident to count today."}
        </p>
      </div>
    </section>
  );
}
