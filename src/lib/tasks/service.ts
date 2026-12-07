import type { Prisma } from "@prisma/client";
import { assertUserOwnership } from "@/lib/ownership";
import { prisma } from "@/lib/prisma";
import {
  classifyTaskBucket,
  computeNextOccurrenceDueAt,
  parseDueDateInput,
  toDateKey,
  type SupportedRecurrence,
} from "./recurrence";
import type {
  CreateTaskInput,
  ListTasksQuery,
  RecurrenceFrequencyValue,
  TaskCategoryValue,
  TaskPriorityValue,
  TaskStatusValue,
  UpdateTaskInput,
} from "./validation";

export class TaskNotFoundError extends Error {
  constructor(message = "Task not found.") {
    super(message);
    this.name = "TaskNotFoundError";
  }
}

export interface TaskItem {
  id: string;
  title: string;
  description: string | null;
  status: TaskStatusValue;
  priority: TaskPriorityValue;
  category: TaskCategoryValue;
  dueDate: string | null;
  completedAt: string | null;
  createdAt: string;
  updatedAt: string;
  recurrence: {
    id: string;
    frequency: RecurrenceFrequencyValue;
    interval: number;
  } | null;
}

export interface TaskViewCounts {
  all: number;
  today: number;
  upcoming: number;
  overdue: number;
  completed: number;
}

const taskInclude = {
  recurrenceRule: {
    select: {
      id: true,
      frequency: true,
      interval: true,
      isActive: true,
    },
  },
} satisfies Prisma.TaskInclude;

type TaskWithRule = Prisma.TaskGetPayload<{ include: typeof taskInclude }>;

function serializeTask(task: TaskWithRule): TaskItem {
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

  const freq = task.recurrenceRule?.frequency;
  const recurrence =
    task.recurrenceRule &&
    task.recurrenceRule.isActive &&
    (freq === "DAILY" || freq === "WEEKLY" || freq === "MONTHLY")
      ? {
          id: task.recurrenceRule.id,
          frequency: freq,
          interval: task.recurrenceRule.interval,
        }
      : null;

  return {
    id: task.id,
    title: task.title,
    description: task.description,
    status,
    priority,
    category,
    dueDate: task.dueAt ? toDateKey(task.dueAt) : null,
    completedAt: task.completedAt ? task.completedAt.toISOString() : null,
    createdAt: task.createdAt.toISOString(),
    updatedAt: task.updatedAt.toISOString(),
    recurrence,
  };
}

export async function listUserTasks(
  userId: string,
  query: ListTasksQuery,
): Promise<{ tasks: TaskItem[]; counts: TaskViewCounts }> {
  const localDateKey = query.localDate ?? toDateKey(new Date());

  const allUserTasks = await prisma.task.findMany({
    where: {
      userId,
      deletedAt: null,
      archivedAt: null,
    },
    include: taskInclude,
    orderBy: [{ dueAt: "asc" }, { createdAt: "desc" }],
  });

  const counts: TaskViewCounts = {
    all: allUserTasks.length,
    today: 0,
    upcoming: 0,
    overdue: 0,
    completed: 0,
  };

  for (const task of allUserTasks) {
    const bucket = classifyTaskBucket(task, localDateKey);
    counts[bucket] += 1;
  }

  const searchLower = query.search?.toLowerCase() ?? "";

  const filtered = allUserTasks.filter((task) => {
    if (query.view !== "all") {
      const bucket = classifyTaskBucket(task, localDateKey);
      if (bucket !== query.view) {
        return false;
      }
    }

    if (query.status && task.status !== query.status) {
      return false;
    }

    if (query.priority && task.priority !== query.priority) {
      return false;
    }

    if (query.category && task.category !== query.category) {
      return false;
    }

    if (searchLower) {
      const inTitle = task.title.toLowerCase().includes(searchLower);
      const inDesc = (task.description ?? "").toLowerCase().includes(searchLower);
      if (!inTitle && !inDesc) {
        return false;
      }
    }

    return true;
  });

  return {
    tasks: filtered.map(serializeTask),
    counts,
  };
}

export async function createUserTask(
  userId: string,
  input: CreateTaskInput,
): Promise<TaskItem> {
  const dueAt = parseDueDateInput(input.dueDate);
  const completedAt = input.status === "DONE" ? new Date() : null;
  const recurrenceFreq = input.recurrence?.frequency ?? "NONE";
  const recurrenceInterval = input.recurrence?.interval ?? 1;

  const created = await prisma.$transaction(async (tx) => {
    let recurrenceRuleId: string | null = null;

    if (recurrenceFreq !== "NONE") {
      const rule = await tx.taskRecurrenceRule.create({
        data: {
          userId,
          frequency: recurrenceFreq,
          interval: recurrenceInterval,
          isActive: true,
        },
      });
      recurrenceRuleId = rule.id;
    }

    return tx.task.create({
      data: {
        userId,
        recurrenceRuleId,
        title: input.title,
        description: input.description || null,
        status: input.status,
        priority: input.priority,
        category: input.category,
        dueAt,
        completedAt,
      },
      include: taskInclude,
    });
  });

  return serializeTask(created);
}

export async function updateUserTask(
  userId: string,
  taskId: string,
  input: UpdateTaskInput,
): Promise<{ task: TaskItem; nextOccurrence: TaskItem | null }> {
  const result = await prisma.$transaction(async (tx) => {
    const existing = await tx.task.findUnique({
      where: { id: taskId },
      include: taskInclude,
    });

    if (!existing || existing.deletedAt) {
      throw new TaskNotFoundError();
    }

    assertUserOwnership(existing.userId, userId);

    let nextRecurrenceRuleId = existing.recurrenceRuleId;

    if (input.recurrence) {
      if (input.recurrence.frequency === "NONE") {
        if (existing.recurrenceRuleId) {
          await tx.taskRecurrenceRule.update({
            where: { id: existing.recurrenceRuleId },
            data: { isActive: false },
          });
        }
        nextRecurrenceRuleId = null;
      } else if (existing.recurrenceRuleId) {
        await tx.taskRecurrenceRule.update({
          where: { id: existing.recurrenceRuleId },
          data: {
            frequency: input.recurrence.frequency,
            interval: input.recurrence.interval,
            isActive: true,
          },
        });
      } else {
        const rule = await tx.taskRecurrenceRule.create({
          data: {
            userId,
            frequency: input.recurrence.frequency,
            interval: input.recurrence.interval,
            isActive: true,
          },
        });
        nextRecurrenceRuleId = rule.id;
      }
    }

    const nextStatus = input.status ?? existing.status;
    const isNewlyCompleted =
      existing.status !== "DONE" && nextStatus === "DONE";
    const completedAt =
      nextStatus === "DONE"
        ? existing.completedAt ?? new Date()
        : null;

    const updated = await tx.task.update({
      where: { id: taskId },
      data: {
        ...(input.title !== undefined ? { title: input.title } : {}),
        ...(input.description !== undefined
          ? { description: input.description || null }
          : {}),
        ...(input.dueDate !== undefined
          ? { dueAt: parseDueDateInput(input.dueDate) }
          : {}),
        ...(input.priority !== undefined ? { priority: input.priority } : {}),
        ...(input.status !== undefined ? { status: input.status } : {}),
        ...(input.category !== undefined ? { category: input.category } : {}),
        recurrenceRuleId: nextRecurrenceRuleId,
        completedAt,
      },
      include: taskInclude,
    });

    // Spawn the next occurrence when a recurring task is completed
    let nextOccurrence: TaskWithRule | null = null;
    const activeRule = updated.recurrenceRule;
    if (
      isNewlyCompleted &&
      activeRule &&
      activeRule.isActive &&
      (activeRule.frequency === "DAILY" ||
        activeRule.frequency === "WEEKLY" ||
        activeRule.frequency === "MONTHLY")
    ) {
      const nextDueAt = computeNextOccurrenceDueAt(
        updated.dueAt,
        activeRule.frequency as SupportedRecurrence,
        activeRule.interval,
      );

      nextOccurrence = await tx.task.create({
        data: {
          userId,
          recurrenceRuleId: activeRule.id,
          title: updated.title,
          description: updated.description,
          status: "TODO",
          priority: updated.priority,
          category: updated.category,
          dueAt: nextDueAt,
        },
        include: taskInclude,
      });
    }

    return { updated, nextOccurrence };
  });

  return {
    task: serializeTask(result.updated),
    nextOccurrence: result.nextOccurrence
      ? serializeTask(result.nextOccurrence)
      : null,
  };
}

export async function deleteUserTask(
  userId: string,
  taskId: string,
): Promise<void> {
  await prisma.$transaction(async (tx) => {
    const existing = await tx.task.findUnique({
      where: { id: taskId },
      select: { id: true, userId: true, deletedAt: true },
    });

    if (!existing || existing.deletedAt) {
      throw new TaskNotFoundError();
    }

    assertUserOwnership(existing.userId, userId);

    await tx.task.update({
      where: { id: taskId },
      data: { deletedAt: new Date() },
    });
  });
}
