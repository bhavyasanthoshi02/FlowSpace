"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowRight,
  BookOpen,
  Calendar,
  CheckSquare,
  Code2,
  FileText,
  FolderGit2,
  Library,
} from "lucide-react";
import { useSession } from "@/lib/auth-client";
import { useLocalTime } from "@/hooks/useLocalTime";
import type { DashboardOverviewData } from "@/lib/dashboard/service";
import styles from "./DashboardOverview.module.css";

const QUICK_LINKS = [
  { label: "My Tasks", href: "/tasks", icon: CheckSquare },
  { label: "Calendar", href: "/calendar", icon: Calendar },
  { label: "My Semester", href: "/semester", icon: BookOpen },
  { label: "My Notes", href: "/notes", icon: FileText },
  { label: "Resource Library", href: "/resources", icon: Library },
  { label: "My Projects", href: "/projects", icon: FolderGit2 },
  { label: "Competitive Coding", href: "/coding", icon: Code2 },
] as const;

function formatEventTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
}

function formatRelativeTime(iso: string): string {
  const date = new Date(iso);
  const diffMs = Date.now() - date.getTime();
  const diffMin = Math.max(0, Math.floor(diffMs / 60000));
  if (diffMin < 1) return "Just now";
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDays = Math.floor(diffHr / 24);
  if (diffDays < 7) return `${diffDays}d ago`;
  return date.toLocaleDateString([], { month: "short", day: "numeric" });
}

export function DashboardOverview() {
  const { greeting, formattedDate, quote, isReady } = useLocalTime();
  const { data: session } = useSession();

  const firstName = session?.user?.name?.trim().split(/\s+/)[0] || null;

  const { data, isLoading, isError, error } = useQuery<DashboardOverviewData>({
    queryKey: ["dashboard-overview"],
    queryFn: async () => {
      const start = new Date();
      start.setHours(0, 0, 0, 0);
      const end = new Date();
      end.setHours(23, 59, 59, 999);

      const params = new URLSearchParams({
        dayStart: start.toISOString(),
        dayEnd: end.toISOString(),
      });
      const res = await fetch(`/api/dashboard?${params.toString()}`);
      const payload = (await res.json()) as DashboardOverviewData & {
        error?: string;
      };
      if (!res.ok) {
        throw new Error(payload.error ?? "Unable to load dashboard.");
      }
      return payload;
    },
  });

  const metrics = data?.metrics;
  const todaySchedule = data?.todaySchedule ?? [];
  const semester = data?.semester ?? null;
  const recentActivity = data?.recentActivity ?? [];

  return (
    <div className={styles.dashboard}>
      {/* A. Welcome section */}
      <section className={styles.welcome} aria-label="Welcome">
        <div className={styles.dateRow}>
          <span className={styles.dateDot} aria-hidden="true" />
          <time>{isReady ? formattedDate : "Loading date..."}</time>
        </div>
        <h1 className={styles.greeting}>
          {firstName ? `${greeting}, ${firstName}` : greeting}
        </h1>
        <p className={styles.quote}>
          &ldquo;{quote.text}&rdquo;{" "}
          <span className={styles.quoteAuthor}>— {quote.author}</span>
        </p>
      </section>

      {isError ? (
        <div role="alert" className={styles.errorBanner}>
          {error instanceof Error ? error.message : "Unable to load dashboard."}
        </div>
      ) : null}

      {/* B. Productivity overview */}
      <section className={styles.kpiStrip} aria-label="Productivity overview">
        <Link href="/tasks" className={styles.kpiCell}>
          <span className={styles.kpiLabel}>Due Today</span>
          <span className={styles.kpiValue}>
            {isLoading ? "—" : (metrics?.tasksDueToday ?? 0)}
          </span>
          <span className={styles.kpiSub}>Active tasks</span>
        </Link>

        <Link href="/tasks" className={styles.kpiCell}>
          <span className={styles.kpiLabel}>Pending Tasks</span>
          <span className={styles.kpiValue}>
            {isLoading ? "—" : (metrics?.pendingTasks ?? 0)}
          </span>
          <span className={styles.kpiSub}>To do & in progress</span>
        </Link>

        <Link href="/calendar" className={styles.kpiCell}>
          <span className={styles.kpiLabel}>Upcoming Events</span>
          <span className={styles.kpiValue}>
            {isLoading ? "—" : (metrics?.upcomingEvents ?? 0)}
          </span>
          <span className={styles.kpiSub}>Scheduled ahead</span>
        </Link>

        <Link href="/semester" className={styles.kpiCell}>
          <span className={styles.kpiLabel}>Semester Progress</span>
          {isLoading ? (
            <span className={styles.kpiValue}>—</span>
          ) : metrics?.semesterProgress !== null &&
            metrics?.semesterProgress !== undefined ? (
            <span className={styles.kpiValue}>{metrics.semesterProgress}%</span>
          ) : (
            <span className={styles.kpiMuted}>
              {semester ? "No topics yet" : "Not set up"}
            </span>
          )}
          <span className={styles.kpiSub}>
            {semester ? semester.name : "Configure in My Semester"}
          </span>
        </Link>
      </section>

      {/* C & D. Today's Schedule + My Semester */}
      <div className={styles.mainGrid}>
        <section className={styles.section} aria-label="Today's schedule">
          <div className={styles.sectionHeader}>
            <h2 className={styles.sectionTitle}>Today&apos;s Schedule</h2>
            <div className={styles.sectionLinks}>
              <Link href="/calendar" className={styles.sectionLink}>
                Calendar <ArrowRight size={12} />
              </Link>
              <Link href="/tasks" className={styles.sectionLink}>
                Tasks <ArrowRight size={12} />
              </Link>
            </div>
          </div>

          <div className={styles.panel}>
            {isLoading ? (
              <p className={styles.emptyText}>Loading today&apos;s schedule...</p>
            ) : todaySchedule.length === 0 ? (
              <p className={styles.emptyText}>
                Nothing scheduled for today. Add an event in Calendar or set a
                due date in My Tasks.
              </p>
            ) : (
              <div className={styles.list}>
                {todaySchedule.map((item) => (
                  <Link
                    key={`${item.kind}-${item.id}`}
                    href={item.href}
                    className={styles.listRow}
                  >
                    <span className={styles.rowLeft}>
                      <span
                        className={
                          item.kind === "EVENT"
                            ? styles.kindDotEvent
                            : styles.kindDotTask
                        }
                        aria-hidden="true"
                      />
                      <span className={styles.rowTitle}>{item.title}</span>
                    </span>
                    <span className={styles.rowMeta}>
                      {item.timeLabel ?? formatEventTime(item.startsAt)}
                    </span>
                  </Link>
                ))}
              </div>
            )}
          </div>
        </section>

        <section className={styles.section} aria-label="My Semester overview">
          <div className={styles.sectionHeader}>
            <h2 className={styles.sectionTitle}>My Semester</h2>
            <Link href="/semester" className={styles.sectionLink}>
              Open Semester <ArrowRight size={12} />
            </Link>
          </div>

          <div className={styles.panel}>
            {isLoading ? (
              <p className={styles.emptyText}>Loading semester overview...</p>
            ) : !semester ? (
              <p className={styles.emptyText}>
                No active semester configured yet. Set up your current semester
                and subjects in My Semester.
              </p>
            ) : (
              <>
                <div className={styles.semesterTop}>
                  <h3 className={styles.semesterName}>{semester.name}</h3>
                  {semester.academicYear ? (
                    <span className={styles.semesterYear}>
                      {semester.academicYear}
                    </span>
                  ) : null}
                </div>

                {semester.progressPercent !== null ? (
                  <div className={styles.progressWrap}>
                    <div className={styles.progressTrack} aria-hidden="true">
                      <div
                        className={styles.progressFill}
                        style={{ width: `${semester.progressPercent}%` }}
                      />
                    </div>
                    <div className={styles.progressLabel}>
                      <span>Syllabus completion</span>
                      <span>
                        {semester.completedTopics} / {semester.totalTopics}{" "}
                        topics ({semester.progressPercent}%)
                      </span>
                    </div>
                  </div>
                ) : (
                  <p className={styles.emptyText}>
                    Add syllabus topics to your subjects to track completion.
                  </p>
                )}

                {semester.subjects.length > 0 ? (
                  <div className={styles.subjectList}>
                    {semester.subjects.slice(0, 5).map((subj) => (
                      <div key={subj.id} className={styles.subjectRow}>
                        <span className={styles.subjectName}>
                          {subj.name}
                          {subj.code ? (
                            <span className={styles.subjectCode}>
                              {subj.code}
                            </span>
                          ) : null}
                        </span>
                        <span className={styles.subjectProgress}>
                          {subj.totalTopics > 0
                            ? `${Math.round((subj.completedTopics / subj.totalTopics) * 100)}%`
                            : "—"}
                        </span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className={styles.emptyText}>No subjects added yet.</p>
                )}
              </>
            )}
          </div>
        </section>
      </div>

      {/* E. Recent Activity */}
      <section className={styles.activitySection} aria-label="Recent activity">
        <h2 className={styles.sectionTitle}>Recent Activity</h2>
        {isLoading ? (
          <p className={styles.emptyText}>Loading recent activity...</p>
        ) : recentActivity.length === 0 ? (
          <p className={styles.emptyText}>
            Your recently updated tasks, notes, projects, and resources will
            appear here.
          </p>
        ) : (
          <div className={styles.activityGrid}>
            {recentActivity.map((item) => (
              <Link
                key={item.id}
                href={item.href}
                className={styles.activityRow}
              >
                <span className={styles.rowTitle}>{item.title}</span>
                <span className={styles.rowMeta}>
                  {item.meta} · {formatRelativeTime(item.updatedAt)}
                </span>
              </Link>
            ))}
          </div>
        )}
      </section>

      {/* F. Quick Navigation */}
      <section className={styles.quickNav} aria-label="Quick navigation">
        <h2 className={styles.sectionTitle}>Quick Navigation</h2>
        <div className={styles.shortcutRow}>
          {QUICK_LINKS.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={styles.shortcutPill}
              >
                <Icon size={14} />
                {item.label}
              </Link>
            );
          })}
        </div>
      </section>
    </div>
  );
}
