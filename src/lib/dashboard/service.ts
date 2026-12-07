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
  kind: "TASK" | "NOTE" | "PROJECT" | "RESOURCE";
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
    tasksDueTodayRows,
    pendingTasksCount,
    upcomingEventsCount,
    todayEventsRows,
    currentSemesterRow,
    recentTasks,
    recentNotes,
    recentProjects,
    recentFiles,
  ] = await Promise.all([
    prisma.task.findMany({
      where: {
        userId,
        deletedAt: null,
        archivedAt: null,
        status: { in: ["TODO", "IN_PROGRESS"] },
        dueAt: { gte: dayStart, lte: dayEnd },
      },
      orderBy: { dueAt: "asc" },
      take: 8,
      select: {
        id: true,
        title: true,
        dueAt: true,
        priority: true,
      },
    }),
    prisma.task.count({
      where: {
        userId,
        deletedAt: null,
        archivedAt: null,
        status: { in: ["TODO", "IN_PROGRESS"] },
      },
    }),
    prisma.calendarEvent.count({
      where: {
        userId,
        deletedAt: null,
        archivedAt: null,
        startsAt: { gte: now },
      },
    }),
    prisma.calendarEvent.findMany({
      where: {
        userId,
        deletedAt: null,
        archivedAt: null,
        startsAt: { gte: dayStart, lte: dayEnd },
      },
      orderBy: { startsAt: "asc" },
      take: 8,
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
    prisma.project.findMany({
      where: { userId, deletedAt: null, archivedAt: null },
      orderBy: { updatedAt: "desc" },
      take: 3,
      select: { id: true, name: true, status: true, updatedAt: true },
    }),
    prisma.fileAsset.findMany({
      where: { userId, deletedAt: null, archivedAt: null },
      orderBy: { updatedAt: "desc" },
      take: 3,
      select: { id: true, title: true, originalName: true, updatedAt: true },
    }),
  ]);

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
    ...recentProjects.map((p) => ({
      id: `project-${p.id}`,
      kind: "PROJECT" as const,
      title: p.name,
      meta: `Project · ${p.status.replace("_", " ").toLowerCase()}`,
      href: "/projects",
      updatedAt: p.updatedAt.toISOString(),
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
