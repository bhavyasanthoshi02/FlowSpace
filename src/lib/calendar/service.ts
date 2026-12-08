import { assertUserOwnership } from "@/lib/ownership";
import { prisma } from "@/lib/prisma";
import { toDateKey } from "@/lib/tasks/recurrence";
import type {
  TaskCategoryValue,
  TaskPriorityValue,
  TaskStatusValue,
} from "@/lib/tasks/validation";
import { addDays, buildEventTimestamps } from "./dates";
import type {
  CreateCalendarEventInput,
  UpdateCalendarEventInput,
} from "./validation";

export class CalendarEventNotFoundError extends Error {
  constructor(message = "Calendar event not found.") {
    super(message);
    this.name = "CalendarEventNotFoundError";
  }
}

export interface CalendarEventItem {
  id: string;
  title: string;
  description: string | null;
  location: string | null;
  allDay: boolean;
  startsAt: string;
  endsAt: string | null;
  reminderAt: string | null;
  dateKey: string;
  sourceType?: string | null;
  sourceId?: string | null;
  sourceEventKind?: string | null;
}

export interface CalendarTaskItem {
  id: string;
  title: string;
  description: string | null;
  status: TaskStatusValue;
  priority: TaskPriorityValue;
  category: TaskCategoryValue;
  dueDate: string;
  recurrenceFrequency: "NONE" | "DAILY" | "WEEKLY" | "MONTHLY";
}

function serializeEvent(event: {
  id: string;
  title: string;
  description: string | null;
  location: string | null;
  allDay: boolean;
  startsAt: Date;
  endsAt: Date | null;
  reminderAt: Date | null;
  sourceType?: string | null;
  sourceId?: string | null;
  sourceEventKind?: string | null;
}): CalendarEventItem {
  return {
    id: event.id,
    title: event.title,
    description: event.description,
    location: event.location,
    allDay: event.allDay,
    startsAt: event.startsAt.toISOString(),
    endsAt: event.endsAt ? event.endsAt.toISOString() : null,
    reminderAt: event.reminderAt ? event.reminderAt.toISOString() : null,
    dateKey: toDateKey(event.startsAt),
    sourceType: event.sourceType ?? null,
    sourceId: event.sourceId ?? null,
    sourceEventKind: event.sourceEventKind ?? null,
  };
}

export async function listCalendarItems(
  userId: string,
  startDateKey: string,
  endDateKey: string,
): Promise<{ events: CalendarEventItem[]; tasks: CalendarTaskItem[] }> {
  // Pad range by 1 day on each side so timed events in any timezone are included
  const rangeStartUtc = new Date(`${addDays(startDateKey, -1)}T00:00:00.000Z`);
  const rangeEndUtc = new Date(`${addDays(endDateKey, 1)}T23:59:59.999Z`);

  const taskStartUtc = new Date(`${startDateKey}T00:00:00.000Z`);
  const taskEndUtc = new Date(`${endDateKey}T23:59:59.999Z`);

  const [events, tasks] = await Promise.all([
    prisma.calendarEvent.findMany({
      where: {
        userId,
        deletedAt: null,
        archivedAt: null,
        startsAt: {
          gte: rangeStartUtc,
          lte: rangeEndUtc,
        },
      },
      orderBy: [{ allDay: "desc" }, { startsAt: "asc" }],
      select: {
        id: true,
        title: true,
        description: true,
        location: true,
        allDay: true,
        startsAt: true,
        endsAt: true,
        reminderAt: true,
      },
    }),
    prisma.task.findMany({
      where: {
        userId,
        deletedAt: null,
        archivedAt: null,
        dueAt: {
          gte: taskStartUtc,
          lte: taskEndUtc,
        },
      },
      orderBy: [{ dueAt: "asc" }, { createdAt: "desc" }],
      select: {
        id: true,
        title: true,
        description: true,
        status: true,
        priority: true,
        category: true,
        dueAt: true,
        recurrenceRule: {
          select: {
            frequency: true,
            isActive: true,
          },
        },
      },
    }),
  ]);

  const serializedTasks: CalendarTaskItem[] = [];
  for (const task of tasks) {
    if (!task.dueAt) continue;
    const status: TaskStatusValue =
      task.status === "IN_PROGRESS" || task.status === "DONE"
        ? task.status
        : "TODO";
    const priority: TaskPriorityValue =
      task.priority === "LOW" || task.priority === "HIGH"
        ? task.priority
        : "MEDIUM";
    const category: TaskCategoryValue =
      task.category === "ACADEMIC" ||
      task.category === "PROJECTS" ||
      task.category === "OTHER"
        ? task.category
        : "PERSONAL";
    const freq = task.recurrenceRule?.isActive
      ? task.recurrenceRule.frequency
      : null;
    const recurrenceFrequency =
      freq === "DAILY" || freq === "WEEKLY" || freq === "MONTHLY"
        ? freq
        : "NONE";

    serializedTasks.push({
      id: task.id,
      title: task.title,
      description: task.description,
      status,
      priority,
      category,
      dueDate: toDateKey(task.dueAt),
      recurrenceFrequency,
    });
  }

  return {
    events: events.map(serializeEvent),
    tasks: serializedTasks,
  };
}

export async function createCalendarEvent(
  userId: string,
  input: CreateCalendarEventInput,
): Promise<CalendarEventItem> {
  const { startsAt, endsAt } = buildEventTimestamps(input);
  const reminderAt = input.reminderAt ? new Date(input.reminderAt) : null;

  const created = await prisma.calendarEvent.create({
    data: {
      userId,
      title: input.title,
      description: input.description || null,
      location: input.location || null,
      allDay: input.allDay,
      startsAt,
      endsAt,
      reminderAt,
    },
    select: {
      id: true,
      title: true,
      description: true,
      location: true,
      allDay: true,
      startsAt: true,
      endsAt: true,
      reminderAt: true,
    },
  });

  return serializeEvent(created);
}

export async function updateCalendarEvent(
  userId: string,
  eventId: string,
  input: UpdateCalendarEventInput,
): Promise<CalendarEventItem> {
  const { startsAt, endsAt } = buildEventTimestamps(input);
  const reminderAt = input.reminderAt ? new Date(input.reminderAt) : null;

  const updated = await prisma.$transaction(async (tx) => {
    const existing = await tx.calendarEvent.findUnique({
      where: { id: eventId },
      select: { id: true, userId: true, deletedAt: true },
    });

    if (!existing || existing.deletedAt) {
      throw new CalendarEventNotFoundError();
    }

    assertUserOwnership(existing.userId, userId);

    return tx.calendarEvent.update({
      where: { id: eventId },
      data: {
        title: input.title,
        description: input.description || null,
        location: input.location || null,
        allDay: input.allDay,
        startsAt,
        endsAt,
        reminderAt,
      },
      select: {
        id: true,
        title: true,
        description: true,
        location: true,
        allDay: true,
        startsAt: true,
        endsAt: true,
        reminderAt: true,
      },
    });
  });

  return serializeEvent(updated);
}

export async function deleteCalendarEvent(
  userId: string,
  eventId: string,
): Promise<void> {
  await prisma.$transaction(async (tx) => {
    const existing = await tx.calendarEvent.findUnique({
      where: { id: eventId },
      select: { id: true, userId: true, deletedAt: true },
    });

    if (!existing || existing.deletedAt) {
      throw new CalendarEventNotFoundError();
    }

    assertUserOwnership(existing.userId, userId);

    await tx.calendarEvent.update({
      where: { id: eventId },
      data: { deletedAt: new Date() },
    });
  });
}
