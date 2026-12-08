import { prisma } from "@/lib/prisma";

export interface DashboardMetrics {
  tasksDueToday: number;
  pendingTasks: number;
  upcomingEvents: number;
  semesterProgress: number | null;
}

export interface DashboardScheduleItem {
  id: string;
  kind: "EVENT" | "TASK";
  title: string;
  timeLabel: string | null;
  startsAt: string;
  allDay: boolean;
  priority?: string;
  href: string;
}

export interface DashboardSubjectSummary {
  id: string;
  name: string;
  code: string | null;
  completedTopics: number;
  totalTopics: number;
}

export interface DashboardSemesterSummary {
  id: string;
  name: string;
  academicYear: string | null;
  completedTopics: number;
  totalTopics: number;
  progressPercent: number | null;
  subjects: DashboardSubjectSummary[];
}

export interface DashboardActivityItem {
  id: string;
  kind: "TASK" | "NOTE" | "HACKATHON" | "OPEN_SOURCE" | "RESOURCE";
  title: string;
  meta: string;
  href: string;
  updatedAt: string;
}

export interface DashboardOverviewData {
  metrics: DashboardMetrics;
  todaySchedule: DashboardScheduleItem[];
  semester: DashboardSemesterSummary | null;
  recentActivity: DashboardActivityItem[];
}

export async function getDashboardOverview(
  userId: string,
  dayStart: Date,
  dayEnd: Date,
): Promise<DashboardOverviewData> {
  const now = new Date();

  const [
    activeTasksRows,
    upcomingEventsRows,
    currentSemesterRow,
    recentTasks,
    recentNotes,
    recentHackathons,
    recentOpenSource,
    recentFiles,
  ] = await Promise.all([
    // Single query for all active tasks (used for both pendingTasks count and tasksDueToday)
    prisma.task.findMany({
      where: {
        userId,
        deletedAt: null,
        archivedAt: null,
        status: { in: ["TODO", "IN_PROGRESS"] },
      },
      orderBy: { dueAt: "asc" },
      select: {
        id: true,
        title: true,
        dueAt: true,
        priority: true,
      },
    }),
    // Single query for events from start of today onward (used for both todayEvents and upcomingEvents count)
    prisma.calendarEvent.findMany({
      where: {
        userId,
        deletedAt: null,
        archivedAt: null,
        startsAt: { gte: dayStart },
      },
      orderBy: { startsAt: "asc" },
      select: {
        id: true,
        title: true,
        startsAt: true,
        allDay: true,
      },
    }),
    prisma.semester.findFirst({
      where: {
        userId,
        deletedAt: null,
        archivedAt: null,
      },
      orderBy: [{ isCurrent: "desc" }, { createdAt: "desc" }],
      select: {
        id: true,
        name: true,
        academicYear: true,
        subjects: {
          where: { deletedAt: null, archivedAt: null },
          orderBy: { createdAt: "asc" },
          select: {
            id: true,
            name: true,
            code: true,
            units: {
              where: { deletedAt: null },
              select: {
                topics: {
                  where: { deletedAt: null },
                  select: { status: true },
                },
              },
            },
          },
        },
      },
    }),
    prisma.task.findMany({
      where: { userId, deletedAt: null, archivedAt: null },
      orderBy: { updatedAt: "desc" },
      take: 3,
      select: { id: true, title: true, status: true, updatedAt: true },
    }),
    prisma.note.findMany({
      where: { userId, deletedAt: null, archivedAt: null },
      orderBy: { updatedAt: "desc" },
      take: 3,
      select: { id: true, title: true, updatedAt: true },
    }),
    prisma.hackathon.findMany({
      where: { userId, deletedAt: null },
      orderBy: { updatedAt: "desc" },
      take: 3,
      select: {
        id: true,
        name: true,
        participationStatus: true,
        updatedAt: true,
      },
    }),
    prisma.openSourceContribution.findMany({
      where: { userId, deletedAt: null },
      orderBy: { updatedAt: "desc" },
      take: 3,
      select: {
        id: true,
        title: true,
        organizationName: true,
        status: true,
        updatedAt: true,
      },
    }),
    prisma.fileAsset.findMany({
      where: { userId, deletedAt: null, archivedAt: null },
      orderBy: { updatedAt: "desc" },
      take: 3,
      select: { id: true, title: true, originalName: true, updatedAt: true },
    }),
  ]);

  const pendingTasksCount = activeTasksRows.length;
  const tasksDueTodayRows = activeTasksRows
    .filter(
      (t) =>
        t.dueAt !== null && t.dueAt >= dayStart && t.dueAt <= dayEnd,
    )
    .slice(0, 8);

  const upcomingEventsCount = upcomingEventsRows.filter(
    (ev) => ev.startsAt >= now,
  ).length;
  const todayEventsRows = upcomingEventsRows
    .filter((ev) => ev.startsAt <= dayEnd)
    .slice(0, 8);

  let semester: DashboardSemesterSummary | null = null;
  if (currentSemesterRow) {
    let totalTopics = 0;
    let completedTopics = 0;

    const subjects: DashboardSubjectSummary[] = currentSemesterRow.subjects.map(
      (subj) => {
        let subjTotal = 0;
        let subjCompleted = 0;
        for (const unit of subj.units) {
          for (const topic of unit.topics) {
            subjTotal += 1;
            if (topic.status === "COMPLETED") {
              subjCompleted += 1;
            }
          }
        }
        totalTopics += subjTotal;
        completedTopics += subjCompleted;
        return {
          id: subj.id,
          name: subj.name,
          code: subj.code,
          completedTopics: subjCompleted,
          totalTopics: subjTotal,
        };
      },
    );

    semester = {
      id: currentSemesterRow.id,
      name: currentSemesterRow.name,
      academicYear: currentSemesterRow.academicYear,
      completedTopics,
      totalTopics,
      progressPercent:
        totalTopics > 0 ? Math.round((completedTopics / totalTopics) * 100) : null,
      subjects,
    };
  }

  const todaySchedule: DashboardScheduleItem[] = [
    ...todayEventsRows.map((ev) => ({
      id: ev.id,
      kind: "EVENT" as const,
      title: ev.title,
      timeLabel: ev.allDay ? "All day" : null,
      startsAt: ev.startsAt.toISOString(),
      allDay: ev.allDay,
      href: "/calendar",
    })),
    ...tasksDueTodayRows
      .filter((t) => t.dueAt !== null)
      .map((t) => ({
        id: t.id,
        kind: "TASK" as const,
        title: t.title,
        timeLabel: "Due today",
        startsAt: t.dueAt!.toISOString(),
        allDay: false,
        priority: t.priority,
        href: "/tasks",
      })),
  ].sort((a, b) => a.startsAt.localeCompare(b.startsAt));

  const recentActivity: DashboardActivityItem[] = [
    ...recentTasks.map((t) => ({
      id: `task-${t.id}`,
      kind: "TASK" as const,
      title: t.title,
      meta: `Task · ${t.status.replace("_", " ").toLowerCase()}`,
      href: "/tasks",
      updatedAt: t.updatedAt.toISOString(),
    })),
    ...recentNotes.map((n) => ({
      id: `note-${n.id}`,
      kind: "NOTE" as const,
      title: n.title || "Untitled note",
      meta: "Note",
      href: "/notes",
      updatedAt: n.updatedAt.toISOString(),
    })),
    ...recentHackathons.map((h) => ({
      id: `hackathon-${h.id}`,
      kind: "HACKATHON" as const,
      title: h.name,
      meta: `Hackathon · ${h.participationStatus.replace("_", " ").toLowerCase()}`,
      href: "/hackathons",
      updatedAt: h.updatedAt.toISOString(),
    })),
    ...recentOpenSource.map((o) => ({
      id: `opensource-${o.id}`,
      kind: "OPEN_SOURCE" as const,
      title: `${o.title} (${o.organizationName})`,
      meta: `Open Source · ${o.status.replace("_", " ").toLowerCase()}`,
      href: "/hackathons?tab=open-source",
      updatedAt: o.updatedAt.toISOString(),
    })),
    ...recentFiles.map((f) => ({
      id: `resource-${f.id}`,
      kind: "RESOURCE" as const,
      title: f.title || f.originalName,
      meta: "Resource",
      href: "/resources",
      updatedAt: f.updatedAt.toISOString(),
    })),
  ]
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    .slice(0, 6);

  return {
    metrics: {
      tasksDueToday: tasksDueTodayRows.length,
      pendingTasks: pendingTasksCount,
      upcomingEvents: upcomingEventsCount,
      semesterProgress: semester?.progressPercent ?? null,
    },
    todaySchedule,
    semester,
    recentActivity,
  };
}
