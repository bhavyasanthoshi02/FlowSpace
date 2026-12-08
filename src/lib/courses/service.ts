import { assertUserOwnership } from "@/lib/ownership";
import { prisma } from "@/lib/prisma";
import type {
  CourseSubtopicStatusValue,
  CreateChapterInput,
  CreateCourseInput,
  CreateSubtopicInput,
  ImportSyllabusInput,
  UpdateChapterInput,
  UpdateCourseInput,
  UpdateSubtopicInput,
} from "./validation";

export class CourseNotFoundError extends Error {
  constructor(message = "Course not found.") {
    super(message);
    this.name = "CourseNotFoundError";
  }
}

export interface CourseSummaryItem {
  id: string;
  name: string;
  description: string | null;
  totalChapters: number;
  chaptersKnown: number;
  chaptersConfident: number;
  totalSubtopics: number;
  knownSubtopics: number;
  confidentSubtopics: number;
  updatedAt: string;
}

export interface CourseChapterSummary {
  id: string;
  courseId: string;
  title: string;
  sortOrder: number;
  totalSubtopics: number;
  knownSubtopics: number;
  confidentSubtopics: number;
  isKnown: boolean;
  isConfident: boolean;
  updatedAt: string;
}

export interface CourseDetailData {
  id: string;
  name: string;
  description: string | null;
  totalChapters: number;
  chaptersKnown: number;
  chaptersConfident: number;
  chapters: CourseChapterSummary[];
  updatedAt: string;
}

export interface CourseSubtopicItem {
  id: string;
  chapterId: string;
  title: string;
  status: CourseSubtopicStatusValue;
  sortOrder: number;
  updatedAt: string;
}

export interface ChapterDetailData {
  id: string;
  courseId: string;
  courseName: string;
  title: string;
  totalSubtopics: number;
  knownSubtopics: number;
  confidentSubtopics: number;
  subtopics: CourseSubtopicItem[];
}

function computeChapterMetrics(
  subtopics: Array<{ status: CourseSubtopicStatusValue }>,
) {
  const totalSubtopics = subtopics.length;
  let knownSubtopics = 0;
  let confidentSubtopics = 0;

  for (const s of subtopics) {
    if (s.status === "CONFIDENT") {
      confidentSubtopics += 1;
      knownSubtopics += 1;
    } else if (s.status === "KNOW_IT") {
      knownSubtopics += 1;
    }
  }

  // Empty chapters do NOT count as known or confident
  const isKnown = totalSubtopics > 0 && knownSubtopics === totalSubtopics;
  const isConfident =
    totalSubtopics > 0 && confidentSubtopics === totalSubtopics;

  return {
    totalSubtopics,
    knownSubtopics,
    confidentSubtopics,
    isKnown,
    isConfident,
  };
}

export async function listUserCourses(
  userId: string,
): Promise<CourseSummaryItem[]> {
  const rows = await prisma.course.findMany({
    where: { userId, deletedAt: null },
    orderBy: { updatedAt: "desc" },
    select: {
      id: true,
      name: true,
      description: true,
      updatedAt: true,
      chapters: {
        where: { deletedAt: null },
        select: {
          id: true,
          subtopics: {
            where: { deletedAt: null },
            select: { status: true },
          },
        },
      },
    },
  });

  return rows.map((c) => {
    let chaptersKnown = 0;
    let chaptersConfident = 0;
    let totalSubtopics = 0;
    let knownSubtopics = 0;
    let confidentSubtopics = 0;

    for (const ch of c.chapters) {
      const m = computeChapterMetrics(ch.subtopics);
      if (m.isKnown) chaptersKnown += 1;
      if (m.isConfident) chaptersConfident += 1;
      totalSubtopics += m.totalSubtopics;
      knownSubtopics += m.knownSubtopics;
      confidentSubtopics += m.confidentSubtopics;
    }

    return {
      id: c.id,
      name: c.name,
      description: c.description,
      totalChapters: c.chapters.length,
      chaptersKnown,
      chaptersConfident,
      totalSubtopics,
      knownSubtopics,
      confidentSubtopics,
      updatedAt: c.updatedAt.toISOString(),
    };
  });
}

export async function getCourseDetail(
  userId: string,
  courseId: string,
): Promise<CourseDetailData> {
  const course = await prisma.course.findUnique({
    where: { id: courseId },
    select: {
      id: true,
      userId: true,
      name: true,
      description: true,
      deletedAt: true,
      updatedAt: true,
      chapters: {
        where: { deletedAt: null },
        orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
        select: {
          id: true,
          courseId: true,
          title: true,
          sortOrder: true,
          updatedAt: true,
          subtopics: {
            where: { deletedAt: null },
            select: { status: true },
          },
        },
      },
    },
  });

  if (!course || course.deletedAt) {
    throw new CourseNotFoundError("Course not found.");
  }
  assertUserOwnership(course.userId, userId);

  let chaptersKnown = 0;
  let chaptersConfident = 0;

  const chapters: CourseChapterSummary[] = course.chapters.map((ch) => {
    const m = computeChapterMetrics(ch.subtopics);
    if (m.isKnown) chaptersKnown += 1;
    if (m.isConfident) chaptersConfident += 1;
    return {
      id: ch.id,
      courseId: ch.courseId,
      title: ch.title,
      sortOrder: ch.sortOrder,
      ...m,
      updatedAt: ch.updatedAt.toISOString(),
    };
  });

  return {
    id: course.id,
    name: course.name,
    description: course.description,
    totalChapters: chapters.length,
    chaptersKnown,
    chaptersConfident,
    chapters,
    updatedAt: course.updatedAt.toISOString(),
  };
}

export async function getChapterDetail(
  userId: string,
  courseId: string,
  chapterId: string,
): Promise<ChapterDetailData> {
  const chapter = await prisma.courseChapter.findUnique({
    where: { id: chapterId },
    select: {
      id: true,
      userId: true,
      courseId: true,
      title: true,
      deletedAt: true,
      course: {
        select: { id: true, name: true, deletedAt: true },
      },
      subtopics: {
        where: { deletedAt: null },
        orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
        select: {
          id: true,
          chapterId: true,
          title: true,
          status: true,
          sortOrder: true,
          updatedAt: true,
        },
      },
    },
  });

  if (
    !chapter ||
    chapter.deletedAt ||
    chapter.course.deletedAt ||
    chapter.courseId !== courseId
  ) {
    throw new CourseNotFoundError("Chapter not found.");
  }
  assertUserOwnership(chapter.userId, userId);

  const m = computeChapterMetrics(chapter.subtopics);

  return {
    id: chapter.id,
    courseId: chapter.courseId,
    courseName: chapter.course.name,
    title: chapter.title,
    totalSubtopics: m.totalSubtopics,
    knownSubtopics: m.knownSubtopics,
    confidentSubtopics: m.confidentSubtopics,
    subtopics: chapter.subtopics.map((s) => ({
      id: s.id,
      chapterId: s.chapterId,
      title: s.title,
      status: s.status,
      sortOrder: s.sortOrder,
      updatedAt: s.updatedAt.toISOString(),
    })),
  };
}

export async function createCourse(userId: string, input: CreateCourseInput) {
  return prisma.course.create({
    data: {
      userId,
      name: input.name,
      description: input.description?.trim() || null,
    },
  });
}

export async function updateCourse(
  userId: string,
  courseId: string,
  input: UpdateCourseInput,
) {
  const existing = await prisma.course.findUnique({
    where: { id: courseId },
    select: { id: true, userId: true, deletedAt: true },
  });
  if (!existing || existing.deletedAt) {
    throw new CourseNotFoundError("Course not found.");
  }
  assertUserOwnership(existing.userId, userId);

  return prisma.course.update({
    where: { id: courseId },
    data: {
      ...(input.name !== undefined ? { name: input.name } : {}),
      ...(input.description !== undefined
        ? { description: input.description?.trim() || null }
        : {}),
    },
  });
}

export async function deleteCourse(userId: string, courseId: string) {
  const existing = await prisma.course.findUnique({
    where: { id: courseId },
    select: { id: true, userId: true, deletedAt: true },
  });
  if (!existing || existing.deletedAt) {
    throw new CourseNotFoundError("Course not found.");
  }
  assertUserOwnership(existing.userId, userId);

  await prisma.course.update({
    where: { id: courseId },
    data: { deletedAt: new Date() },
  });
}

export async function createChapter(
  userId: string,
  courseId: string,
  input: CreateChapterInput,
) {
  const course = await prisma.course.findUnique({
    where: { id: courseId },
    select: { id: true, userId: true, deletedAt: true },
  });
  if (!course || course.deletedAt) {
    throw new CourseNotFoundError("Course not found.");
  }
  assertUserOwnership(course.userId, userId);

  const count = await prisma.courseChapter.count({
    where: { userId, courseId, deletedAt: null },
  });

  return prisma.courseChapter.create({
    data: {
      userId,
      courseId,
      title: input.title,
      sortOrder: count,
    },
  });
}

export async function updateChapter(
  userId: string,
  courseId: string,
  chapterId: string,
  input: UpdateChapterInput,
) {
  const existing = await prisma.courseChapter.findUnique({
    where: { id: chapterId },
    select: { id: true, userId: true, courseId: true, deletedAt: true },
  });
  if (!existing || existing.deletedAt || existing.courseId !== courseId) {
    throw new CourseNotFoundError("Chapter not found.");
  }
  assertUserOwnership(existing.userId, userId);

  return prisma.courseChapter.update({
    where: { id: chapterId },
    data: {
      ...(input.title !== undefined ? { title: input.title } : {}),
    },
  });
}

export async function deleteChapter(
  userId: string,
  courseId: string,
  chapterId: string,
) {
  const existing = await prisma.courseChapter.findUnique({
    where: { id: chapterId },
    select: { id: true, userId: true, courseId: true, deletedAt: true },
  });
  if (!existing || existing.deletedAt || existing.courseId !== courseId) {
    throw new CourseNotFoundError("Chapter not found.");
  }
  assertUserOwnership(existing.userId, userId);

  await prisma.courseChapter.update({
    where: { id: chapterId },
    data: { deletedAt: new Date() },
  });
}

export async function createSubtopic(
  userId: string,
  courseId: string,
  chapterId: string,
  input: CreateSubtopicInput,
) {
  const chapter = await prisma.courseChapter.findUnique({
    where: { id: chapterId },
    select: { id: true, userId: true, courseId: true, deletedAt: true },
  });
  if (!chapter || chapter.deletedAt || chapter.courseId !== courseId) {
    throw new CourseNotFoundError("Chapter not found.");
  }
  assertUserOwnership(chapter.userId, userId);

  const count = await prisma.courseSubtopic.count({
    where: { userId, chapterId, deletedAt: null },
  });

  return prisma.courseSubtopic.create({
    data: {
      userId,
      chapterId,
      title: input.title,
      status: input.status,
      sortOrder: count,
    },
  });
}

export async function updateSubtopic(
  userId: string,
  courseId: string,
  chapterId: string,
  subtopicId: string,
  input: UpdateSubtopicInput,
) {
  const existing = await prisma.courseSubtopic.findUnique({
    where: { id: subtopicId },
    select: {
      id: true,
      userId: true,
      chapterId: true,
      deletedAt: true,
      chapter: { select: { courseId: true, deletedAt: true } },
    },
  });
  if (
    !existing ||
    existing.deletedAt ||
    existing.chapter.deletedAt ||
    existing.chapterId !== chapterId ||
    existing.chapter.courseId !== courseId
  ) {
    throw new CourseNotFoundError("Subtopic not found.");
  }
  assertUserOwnership(existing.userId, userId);

  return prisma.courseSubtopic.update({
    where: { id: subtopicId },
    data: {
      ...(input.title !== undefined ? { title: input.title } : {}),
      ...(input.status !== undefined ? { status: input.status } : {}),
    },
  });
}

export async function deleteSubtopic(
  userId: string,
  courseId: string,
  chapterId: string,
  subtopicId: string,
) {
  const existing = await prisma.courseSubtopic.findUnique({
    where: { id: subtopicId },
    select: {
      id: true,
      userId: true,
      chapterId: true,
      deletedAt: true,
      chapter: { select: { courseId: true } },
    },
  });
  if (
    !existing ||
    existing.deletedAt ||
    existing.chapterId !== chapterId ||
    existing.chapter.courseId !== courseId
  ) {
    throw new CourseNotFoundError("Subtopic not found.");
  }
  assertUserOwnership(existing.userId, userId);

  await prisma.courseSubtopic.update({
    where: { id: subtopicId },
    data: { deletedAt: new Date() },
  });
}

/**
 * Duplicate-safe bulk syllabus import:
 * - Merges into existing chapters with matching titles (case-insensitive)
 * - Skips subtopics that already exist in that chapter (preserving existing status!)
 */
export async function importCourseSyllabus(
  userId: string,
  courseId: string,
  input: ImportSyllabusInput,
): Promise<{ chaptersAdded: number; subtopicsAdded: number; skippedDuplicates: number }> {
  return prisma.$transaction(async (tx) => {
    const course = await tx.course.findUnique({
      where: { id: courseId },
      select: { id: true, userId: true, deletedAt: true },
    });
    if (!course || course.deletedAt) {
      throw new CourseNotFoundError("Course not found.");
    }
    assertUserOwnership(course.userId, userId);

    const existingChapters = await tx.courseChapter.findMany({
      where: { userId, courseId, deletedAt: null },
      include: {
        subtopics: {
          where: { deletedAt: null },
          select: { title: true },
        },
      },
    });

    const chapterByTitle = new Map(
      existingChapters.map((c) => [
        c.title.trim().toLowerCase(),
        {
          id: c.id,
          subtopicSet: new Set(
            c.subtopics.map((s) => s.title.trim().toLowerCase()),
          ),
          subtopicCount: c.subtopics.length,
        },
      ]),
    );

    let nextChapterOrder = existingChapters.length;
    let chaptersAdded = 0;
    let subtopicsAdded = 0;
    let skippedDuplicates = 0;

    for (const ch of input.chapters) {
      const chKey = ch.title.trim().toLowerCase();
      let target = chapterByTitle.get(chKey);

      if (!target) {
        const created = await tx.courseChapter.create({
          data: {
            userId,
            courseId,
            title: ch.title.trim(),
            sortOrder: nextChapterOrder++,
          },
        });
        target = {
          id: created.id,
          subtopicSet: new Set<string>(),
          subtopicCount: 0,
        };
        chapterByTitle.set(chKey, target);
        chaptersAdded += 1;
      }

      const toCreate: Array<{
        userId: string;
        chapterId: string;
        title: string;
        sortOrder: number;
      }> = [];

      for (const rawSub of ch.subtopics) {
        const subTitle = rawSub.trim();
        const subKey = subTitle.toLowerCase();
        if (!subTitle) continue;
        if (target.subtopicSet.has(subKey)) {
          skippedDuplicates += 1;
          continue;
        }
        target.subtopicSet.add(subKey);
        toCreate.push({
          userId,
          chapterId: target.id,
          title: subTitle,
          sortOrder: target.subtopicCount++,
        });
      }

      if (toCreate.length > 0) {
        await tx.courseSubtopic.createMany({ data: toCreate });
        subtopicsAdded += toCreate.length;
      }
    }

    return { chaptersAdded, subtopicsAdded, skippedDuplicates };
  });
}
