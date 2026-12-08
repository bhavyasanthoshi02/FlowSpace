import { assertUserOwnership } from "@/lib/ownership";
import { prisma } from "@/lib/prisma";
import { parseDueDateInput, toDateKey } from "@/lib/tasks/recurrence";
import type { CreateExamInput, UpdateExamInput } from "./validation";

export class ExamNotFoundError extends Error {
  constructor(message = "Examination not found.") {
    super(message);
    this.name = "ExamNotFoundError";
  }
}

export interface ExamItem {
  id: string;
  name: string;
  courseId: string | null;
  courseName: string | null;
  examDate: string;
  description: string | null;
  updatedAt: string;
}

export interface ExamsListResponse {
  exams: ExamItem[];
  courses: Array<{ id: string; name: string }>;
}

export async function listUserExams(userId: string): Promise<ExamsListResponse> {
  const [rows, courses] = await Promise.all([
    prisma.exam.findMany({
      where: { userId, deletedAt: null },
      orderBy: { examDate: "asc" },
      select: {
        id: true,
        name: true,
        courseId: true,
        description: true,
        examDate: true,
        updatedAt: true,
        course: { select: { name: true, deletedAt: true } },
      },
    }),
    prisma.course.findMany({
      where: { userId, deletedAt: null },
      orderBy: { name: "asc" },
      select: { id: true, name: true },
    }),
  ]);

  return {
    exams: rows.map((r) => ({
      id: r.id,
      name: r.name,
      courseId: r.courseId,
      courseName: r.course && !r.course.deletedAt ? r.course.name : null,
      examDate: toDateKey(r.examDate),
      description: r.description,
      updatedAt: r.updatedAt.toISOString(),
    })),
    courses,
  };
}

export async function createExam(userId: string, input: CreateExamInput) {
  if (input.courseId) {
    const course = await prisma.course.findUnique({
      where: { id: input.courseId },
      select: { id: true, userId: true, deletedAt: true },
    });
    if (!course || course.deletedAt) {
      throw new ExamNotFoundError("Selected course not found.");
    }
    assertUserOwnership(course.userId, userId);
  }

  return prisma.exam.create({
    data: {
      userId,
      courseId: input.courseId ?? null,
      name: input.name,
      description: input.description?.trim() || null,
      examDate: parseDueDateInput(input.examDate)!,
    },
  });
}

export async function updateExam(
  userId: string,
  examId: string,
  input: UpdateExamInput,
) {
  const existing = await prisma.exam.findUnique({
    where: { id: examId },
    select: { id: true, userId: true, deletedAt: true },
  });
  if (!existing || existing.deletedAt) {
    throw new ExamNotFoundError();
  }
  assertUserOwnership(existing.userId, userId);

  if (input.courseId) {
    const course = await prisma.course.findUnique({
      where: { id: input.courseId },
      select: { id: true, userId: true, deletedAt: true },
    });
    if (!course || course.deletedAt) {
      throw new ExamNotFoundError("Selected course not found.");
    }
    assertUserOwnership(course.userId, userId);
  }

  return prisma.exam.update({
    where: { id: examId },
    data: {
      ...(input.name !== undefined ? { name: input.name } : {}),
      ...(input.courseId !== undefined ? { courseId: input.courseId } : {}),
      ...(input.description !== undefined
        ? { description: input.description?.trim() || null }
        : {}),
      ...(input.examDate !== undefined
        ? { examDate: parseDueDateInput(input.examDate)! }
        : {}),
    },
  });
}

export async function deleteExam(userId: string, examId: string) {
  const existing = await prisma.exam.findUnique({
    where: { id: examId },
    select: { id: true, userId: true, deletedAt: true },
  });
  if (!existing || existing.deletedAt) {
    throw new ExamNotFoundError();
  }
  assertUserOwnership(existing.userId, userId);

  await prisma.exam.update({
    where: { id: examId },
    data: { deletedAt: new Date() },
  });
}
