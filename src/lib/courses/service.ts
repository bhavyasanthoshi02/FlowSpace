import { randomUUID } from "crypto";
import { assertUserOwnership } from "@/lib/ownership";
import { prisma } from "@/lib/prisma";
import { recordStudyActivity } from "@/lib/streaks/service";
import type {
  CourseSubtopicStatusValue,
  CreateChapterInput,
  CreateCourseInput,
  CreateSubtopicInput,
  CreateUnitInput,
  ImportSyllabusInput,
  UpdateChapterInput,
  UpdateCourseInput,
  UpdateSubtopicInput,
  UpdateUnitInput,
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
  totalUnits: number;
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
  unitId: string | null;
  title: string;
  sortOrder: number;
  totalSubtopics: number;
  knownSubtopics: number;
  confidentSubtopics: number;
  isKnown: boolean;
  isConfident: boolean;
  subtopicTitles: string[];
  updatedAt: string;
}

export interface CourseUnitSummary {
  id: string;
  courseId: string;
  title: string;
  sortOrder: number;
  chapters: CourseChapterSummary[];
}

export interface CourseDetailData {
  id: string;
  name: string;
  description: string | null;
  totalChapters: number;
  chaptersKnown: number;
  chaptersConfident: number;
  units: CourseUnitSummary[];
  unassignedChapters: CourseChapterSummary[];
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

export interface UnitChapterDetail extends CourseChapterSummary {
  subtopics: CourseSubtopicItem[];
}

export interface UnitDetailData {
  id: string;
  courseId: string;
  courseName: string;
  title: string;
  sortOrder: number;
  chapters: UnitChapterDetail[];
}

export interface ChapterDetailData {
  id: string;
  courseId: string;
  courseName: string;
  unitTitle: string | null;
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
      units: {
        where: { deletedAt: null },
        select: { id: true },
      },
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
      totalUnits: c.units.length,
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
      units: {
        where: { deletedAt: null },
        orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
        select: {
          id: true,
          courseId: true,
          title: true,
          sortOrder: true,
        },
      },
      chapters: {
        where: { deletedAt: null },
        orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
        select: {
          id: true,
          courseId: true,
          unitId: true,
          title: true,
          sortOrder: true,
          updatedAt: true,
          subtopics: {
            where: { deletedAt: null },
            select: { title: true, status: true },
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

  const chaptersByUnit = new Map<string, CourseChapterSummary[]>();
  const unassignedChapters: CourseChapterSummary[] = [];

  for (const ch of course.chapters) {
    const m = computeChapterMetrics(ch.subtopics);
    if (m.isKnown) chaptersKnown += 1;
    if (m.isConfident) chaptersConfident += 1;

    const summary: CourseChapterSummary = {
      id: ch.id,
      courseId: ch.courseId,
      unitId: ch.unitId,
      title: ch.title,
      sortOrder: ch.sortOrder,
      ...m,
      subtopicTitles: ch.subtopics.map((s) => s.title),
      updatedAt: ch.updatedAt.toISOString(),
    };

    if (ch.unitId) {
      const list = chaptersByUnit.get(ch.unitId) ?? [];
      list.push(summary);
      chaptersByUnit.set(ch.unitId, list);
    } else {
      unassignedChapters.push(summary);
    }
  }

  const units: CourseUnitSummary[] = course.units.map((u) => ({
    id: u.id,
    courseId: u.courseId,
    title: u.title,
    sortOrder: u.sortOrder,
    chapters: chaptersByUnit.get(u.id) ?? [],
  }));

  return {
    id: course.id,
    name: course.name,
    description: course.description,
    totalChapters: course.chapters.length,
    chaptersKnown,
    chaptersConfident,
    units,
    unassignedChapters,
    updatedAt: course.updatedAt.toISOString(),
  };
}

export async function getUnitDetail(
  userId: string,
  courseId: string,
  unitId: string,
): Promise<UnitDetailData> {
  const unit = await prisma.courseUnit.findUnique({
    where: { id: unitId },
    select: {
      id: true,
      userId: true,
      courseId: true,
      title: true,
      sortOrder: true,
      deletedAt: true,
      course: {
        select: { id: true, name: true, deletedAt: true },
      },
      chapters: {
        where: { deletedAt: null },
        orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
        select: {
          id: true,
          courseId: true,
          unitId: true,
          title: true,
          sortOrder: true,
          updatedAt: true,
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
      },
    },
  });

  if (
    !unit ||
    unit.deletedAt ||
    unit.course.deletedAt ||
    unit.courseId !== courseId
  ) {
    throw new CourseNotFoundError("Unit not found.");
  }
  assertUserOwnership(unit.userId, userId);

  const chapters: UnitChapterDetail[] = unit.chapters.map((ch) => {
    const m = computeChapterMetrics(ch.subtopics);
    return {
      id: ch.id,
      courseId: ch.courseId,
      unitId: ch.unitId,
      title: ch.title,
      sortOrder: ch.sortOrder,
      ...m,
      subtopicTitles: ch.subtopics.map((s) => s.title),
      updatedAt: ch.updatedAt.toISOString(),
      subtopics: ch.subtopics.map((s) => ({
        id: s.id,
        chapterId: s.chapterId,
        title: s.title,
        status: s.status,
        sortOrder: s.sortOrder,
        updatedAt: s.updatedAt.toISOString(),
      })),
    };
  });

  return {
    id: unit.id,
    courseId: unit.courseId,
    courseName: unit.course.name,
    title: unit.title,
    sortOrder: unit.sortOrder,
    chapters,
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
      unit: {
        select: { title: true, deletedAt: true },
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
    unitTitle:
      chapter.unit && !chapter.unit.deletedAt ? chapter.unit.title : null,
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

export async function createUnit(
  userId: string,
  courseId: string,
  input: CreateUnitInput,
) {
  const course = await prisma.course.findUnique({
    where: { id: courseId },
    select: { id: true, userId: true, deletedAt: true },
  });
  if (!course || course.deletedAt) {
    throw new CourseNotFoundError("Course not found.");
  }
  assertUserOwnership(course.userId, userId);

  const count = await prisma.courseUnit.count({
    where: { userId, courseId, deletedAt: null },
  });

  return prisma.courseUnit.create({
    data: {
      userId,
      courseId,
      title: input.title,
      sortOrder: count,
    },
  });
}

export async function updateUnit(
  userId: string,
  courseId: string,
  unitId: string,
  input: UpdateUnitInput,
) {
  const existing = await prisma.courseUnit.findUnique({
    where: { id: unitId },
    select: { id: true, userId: true, courseId: true, deletedAt: true },
  });
  if (!existing || existing.deletedAt || existing.courseId !== courseId) {
    throw new CourseNotFoundError("Unit not found.");
  }
  assertUserOwnership(existing.userId, userId);

  return prisma.courseUnit.update({
    where: { id: unitId },
    data: {
      ...(input.title !== undefined ? { title: input.title } : {}),
      ...(input.sortOrder !== undefined ? { sortOrder: input.sortOrder } : {}),
    },
  });
}

export async function deleteUnit(
  userId: string,
  courseId: string,
  unitId: string,
) {
  await prisma.$transaction(async (tx) => {
    const existing = await tx.courseUnit.findUnique({
      where: { id: unitId },
      select: { id: true, userId: true, courseId: true, deletedAt: true },
    });
    if (!existing || existing.deletedAt || existing.courseId !== courseId) {
      throw new CourseNotFoundError("Unit not found.");
    }
    assertUserOwnership(existing.userId, userId);

    const now = new Date();
    await tx.courseChapter.updateMany({
      where: { userId, unitId, deletedAt: null },
      data: { deletedAt: now },
    });
    await tx.courseUnit.update({
      where: { id: unitId },
      data: { deletedAt: now },
    });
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
      unitId: input.unitId ?? null,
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
      ...(input.unitId !== undefined ? { unitId: input.unitId } : {}),
      ...(input.sortOrder !== undefined ? { sortOrder: input.sortOrder } : {}),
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

  const updated = await prisma.courseSubtopic.update({
    where: { id: subtopicId },
    data: {
      ...(input.title !== undefined ? { title: input.title } : {}),
      ...(input.status !== undefined ? { status: input.status } : {}),
      ...(input.sortOrder !== undefined ? { sortOrder: input.sortOrder } : {}),
    },
  });

  if (input.status === "KNOW_IT" || input.status === "CONFIDENT") {
    await recordStudyActivity(userId, "COURSE_SUBTOPIC");
  }

  return updated;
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
 * Duplicate-safe 4-level bulk syllabus import (Course -> Units -> Chapters -> Subtopics).
 * Preserves all existing learning statuses and progress.
 */
export async function importCourseSyllabus(
  userId: string,
  courseId: string,
  input: ImportSyllabusInput,
): Promise<{
  unitsAdded: number;
  chaptersAdded: number;
  subtopicsAdded: number;
  skippedDuplicates: number;
}> {
  return prisma.$transaction(
    async (tx) => {
      const course = await tx.course.findUnique({
        where: { id: courseId },
        select: { id: true, userId: true, deletedAt: true },
      });
      if (!course || course.deletedAt) {
        throw new CourseNotFoundError("Course not found.");
      }
      assertUserOwnership(course.userId, userId);

      if (input.mode === "REPLACE") {
        const now = new Date();
        await tx.courseSubtopic.updateMany({
          where: { userId, chapter: { courseId }, deletedAt: null },
          data: { deletedAt: now },
        });
        await tx.courseChapter.updateMany({
          where: { userId, courseId, deletedAt: null },
          data: { deletedAt: now },
        });
        await tx.courseUnit.updateMany({
          where: { userId, courseId, deletedAt: null },
          data: { deletedAt: now },
        });
      }

      const [existingUnits, existingChapters] = await Promise.all([
        tx.courseUnit.findMany({
          where: { userId, courseId, deletedAt: null },
          select: { id: true, title: true },
        }),
        tx.courseChapter.findMany({
          where: { userId, courseId, deletedAt: null },
          include: {
            subtopics: {
              where: { deletedAt: null },
              select: { title: true },
            },
          },
        }),
      ]);

      const unitByTitle = new Map(
        existingUnits.map((u) => [u.title.trim().toLowerCase(), u.id]),
      );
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

      let nextUnitOrder = existingUnits.length;
      let nextChapterOrder = existingChapters.length;
      let skippedDuplicates = 0;

      const unitsToCreate: Array<{
        id: string;
        userId: string;
        courseId: string;
        title: string;
        sortOrder: number;
      }> = [];
      const chaptersToCreate: Array<{
        id: string;
        userId: string;
        courseId: string;
        unitId: string;
        title: string;
        sortOrder: number;
      }> = [];
      const subtopicsToCreate: Array<{
        userId: string;
        chapterId: string;
        title: string;
        sortOrder: number;
      }> = [];

      for (const unit of input.units) {
        const uTitle = unit.title.trim();
        const uKey = uTitle.toLowerCase();
        let unitId = unitByTitle.get(uKey);
        if (!unitId) {
          unitId = randomUUID();
          unitByTitle.set(uKey, unitId);
          unitsToCreate.push({
            id: unitId,
            userId,
            courseId,
            title: uTitle,
            sortOrder: nextUnitOrder++,
          });
        }

        for (const ch of unit.chapters) {
          const cTitle = ch.title.trim();
          const chKey = cTitle.toLowerCase();
          let target = chapterByTitle.get(chKey);

          if (!target) {
            const chapterId = randomUUID();
            target = {
              id: chapterId,
              subtopicSet: new Set<string>(),
              subtopicCount: 0,
            };
            chapterByTitle.set(chKey, target);
            chaptersToCreate.push({
              id: chapterId,
              userId,
              courseId,
              unitId,
              title: cTitle,
              sortOrder: nextChapterOrder++,
            });
          }

          for (const rawSub of ch.subtopics) {
            const subTitle = rawSub.trim();
            const subKey = subTitle.toLowerCase();
            if (!subTitle) continue;
            if (target.subtopicSet.has(subKey)) {
              skippedDuplicates += 1;
              continue;
            }
            target.subtopicSet.add(subKey);
            subtopicsToCreate.push({
              userId,
              chapterId: target.id,
              title: subTitle,
              sortOrder: target.subtopicCount++,
            });
          }
        }
      }

      if (unitsToCreate.length > 0) {
        await tx.courseUnit.createMany({ data: unitsToCreate });
      }
      if (chaptersToCreate.length > 0) {
        await tx.courseChapter.createMany({ data: chaptersToCreate });
      }
      if (subtopicsToCreate.length > 0) {
        await tx.courseSubtopic.createMany({ data: subtopicsToCreate });
      }

      return {
        unitsAdded: unitsToCreate.length,
        chaptersAdded: chaptersToCreate.length,
        subtopicsAdded: subtopicsToCreate.length,
        skippedDuplicates,
      };
    },
    { timeout: 20000 },
  );
}
