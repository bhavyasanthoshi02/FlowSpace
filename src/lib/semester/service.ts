import { assertUserOwnership } from "@/lib/ownership";
import { prisma } from "@/lib/prisma";
import { parseDueDateInput, toDateKey } from "@/lib/tasks/recurrence";
import { calculateProgress, type ProgressSummary } from "./progress";
import type {
  CreateSemesterInput,
  CreateSubjectInput,
  CreateTopicInput,
  CreateUnitInput,
  SemesterStatusValue,
  TopicStatusValue,
  UpdateSemesterInput,
  UpdateSubjectInput,
  UpdateTopicInput,
  UpdateUnitInput,
} from "./validation";

export class SemesterNotFoundError extends Error {
  constructor(message = "Semester not found.") {
    super(message);
    this.name = "SemesterNotFoundError";
  }
}

export class SubjectNotFoundError extends Error {
  constructor(message = "Subject not found.") {
    super(message);
    this.name = "SubjectNotFoundError";
  }
}

export class UnitNotFoundError extends Error {
  constructor(message = "Syllabus unit not found.") {
    super(message);
    this.name = "UnitNotFoundError";
  }
}

export class TopicNotFoundError extends Error {
  constructor(message = "Syllabus topic not found.") {
    super(message);
    this.name = "TopicNotFoundError";
  }
}

export interface MaterialRef {
  id: string;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
}

export interface SyllabusTopicItem {
  id: string;
  unitId: string;
  title: string;
  status: TopicStatusValue;
  sortOrder: number;
}

export interface SyllabusUnitItem {
  id: string;
  subjectId: string;
  title: string;
  sortOrder: number;
  topics: SyllabusTopicItem[];
  progress: ProgressSummary;
}

export interface SubjectItem {
  id: string;
  semesterId: string;
  name: string;
  code: string | null;
  description: string | null;
  units: SyllabusUnitItem[];
  materials: MaterialRef[];
  progress: ProgressSummary;
}

export interface SemesterItem {
  id: string;
  name: string;
  academicYear: string | null;
  startDate: string | null;
  endDate: string | null;
  isCurrent: boolean;
  status: SemesterStatusValue;
  subjects: SubjectItem[];
  progress: ProgressSummary;
}

export async function listUserSemesters(userId: string): Promise<{
  semesters: SemesterItem[];
  availableFiles: MaterialRef[];
}> {
  const [semesters, attachments, availableFiles] = await Promise.all([
    prisma.semester.findMany({
      where: { userId, deletedAt: null, archivedAt: null },
      orderBy: [{ isCurrent: "desc" }, { createdAt: "desc" }],
      include: {
        subjects: {
          where: { deletedAt: null, archivedAt: null },
          orderBy: { createdAt: "asc" },
          include: {
            units: {
              where: { deletedAt: null },
              orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
              include: {
                topics: {
                  where: { deletedAt: null },
                  orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
                },
              },
            },
          },
        },
      },
    }),
    prisma.fileAttachment.findMany({
      where: {
        userId,
        targetType: "SUBJECT",
        fileAsset: { deletedAt: null },
      },
      include: {
        fileAsset: {
          select: {
            id: true,
            originalName: true,
            mimeType: true,
            sizeBytes: true,
          },
        },
      },
    }),
    prisma.fileAsset.findMany({
      where: { userId, deletedAt: null, archivedAt: null },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        originalName: true,
        mimeType: true,
        sizeBytes: true,
      },
    }),
  ]);

  const materialsBySubject = new Map<string, MaterialRef[]>();
  for (const att of attachments) {
    const list = materialsBySubject.get(att.targetId) ?? [];
    list.push(att.fileAsset);
    materialsBySubject.set(att.targetId, list);
  }

  const serializedSemesters: SemesterItem[] = semesters.map((sem) => {
    const allSemesterTopics: { status: string }[] = [];

    const serializedSubjects: SubjectItem[] = sem.subjects.map((sub) => {
      const allSubjectTopics: { status: string }[] = [];

      const serializedUnits: SyllabusUnitItem[] = sub.units.map((unit) => {
        const topics: SyllabusTopicItem[] = unit.topics.map((t) => ({
          id: t.id,
          unitId: t.unitId,
          title: t.title,
          status:
            t.status === "IN_PROGRESS" || t.status === "COMPLETED"
              ? t.status
              : "NOT_STARTED",
          sortOrder: t.sortOrder,
        }));

        allSubjectTopics.push(...topics);
        allSemesterTopics.push(...topics);

        return {
          id: unit.id,
          subjectId: unit.subjectId,
          title: unit.title,
          sortOrder: unit.sortOrder,
          topics,
          progress: calculateProgress(topics),
        };
      });

      return {
        id: sub.id,
        semesterId: sub.semesterId,
        name: sub.name,
        code: sub.code,
        description: sub.description,
        units: serializedUnits,
        materials: materialsBySubject.get(sub.id) ?? [],
        progress: calculateProgress(allSubjectTopics),
      };
    });

    return {
      id: sem.id,
      name: sem.name,
      academicYear: sem.academicYear,
      startDate: sem.startsAt ? toDateKey(sem.startsAt) : null,
      endDate: sem.endsAt ? toDateKey(sem.endsAt) : null,
      isCurrent: sem.isCurrent,
      status: sem.status === "COMPLETED" ? "COMPLETED" : "ACTIVE",
      subjects: serializedSubjects,
      progress: calculateProgress(allSemesterTopics),
    };
  });

  return {
    semesters: serializedSemesters,
    availableFiles,
  };
}

export async function createSemester(
  userId: string,
  input: CreateSemesterInput,
) {
  return prisma.$transaction(async (tx) => {
    if (input.isCurrent) {
      await tx.semester.updateMany({
        where: { userId, isCurrent: true, deletedAt: null },
        data: { isCurrent: false },
      });
    }

    return tx.semester.create({
      data: {
        userId,
        name: input.name,
        academicYear: input.academicYear || null,
        startsAt: parseDueDateInput(input.startDate),
        endsAt: parseDueDateInput(input.endDate),
        isCurrent: input.isCurrent,
        status: input.status,
      },
    });
  });
}

export async function updateSemester(
  userId: string,
  semesterId: string,
  input: UpdateSemesterInput,
) {
  return prisma.$transaction(async (tx) => {
    const existing = await tx.semester.findUnique({
      where: { id: semesterId },
      select: { id: true, userId: true, deletedAt: true },
    });
    if (!existing || existing.deletedAt) {
      throw new SemesterNotFoundError();
    }
    assertUserOwnership(existing.userId, userId);

    if (input.isCurrent === true) {
      await tx.semester.updateMany({
        where: { userId, isCurrent: true, deletedAt: null, id: { not: semesterId } },
        data: { isCurrent: false },
      });
    }

    return tx.semester.update({
      where: { id: semesterId },
      data: {
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.academicYear !== undefined
          ? { academicYear: input.academicYear || null }
          : {}),
        ...(input.startDate !== undefined
          ? { startsAt: parseDueDateInput(input.startDate) }
          : {}),
        ...(input.endDate !== undefined
          ? { endsAt: parseDueDateInput(input.endDate) }
          : {}),
        ...(input.isCurrent !== undefined ? { isCurrent: input.isCurrent } : {}),
        ...(input.status !== undefined ? { status: input.status } : {}),
      },
    });
  });
}

export async function deleteSemester(userId: string, semesterId: string) {
  await prisma.$transaction(async (tx) => {
    const existing = await tx.semester.findUnique({
      where: { id: semesterId },
      select: { id: true, userId: true, deletedAt: true },
    });
    if (!existing || existing.deletedAt) {
      throw new SemesterNotFoundError();
    }
    assertUserOwnership(existing.userId, userId);

    const now = new Date();
    const subjects = await tx.subject.findMany({
      where: { semesterId, userId, deletedAt: null },
      select: { id: true },
    });
    const subjectIds = subjects.map((s) => s.id);

    if (subjectIds.length > 0) {
      const units = await tx.syllabusUnit.findMany({
        where: { subjectId: { in: subjectIds }, userId, deletedAt: null },
        select: { id: true },
      });
      const unitIds = units.map((u) => u.id);

      if (unitIds.length > 0) {
        await tx.syllabusTopic.updateMany({
          where: { unitId: { in: unitIds }, userId, deletedAt: null },
          data: { deletedAt: now },
        });
        await tx.syllabusUnit.updateMany({
          where: { id: { in: unitIds }, userId },
          data: { deletedAt: now },
        });
      }

      await tx.subject.updateMany({
        where: { id: { in: subjectIds }, userId },
        data: { deletedAt: now },
      });
    }

    await tx.semester.update({
      where: { id: semesterId },
      data: { deletedAt: now, isCurrent: false },
    });
  });
}

export async function createSubject(
  userId: string,
  input: CreateSubjectInput,
) {
  return prisma.$transaction(async (tx) => {
    const semester = await tx.semester.findUnique({
      where: { id: input.semesterId },
      select: { id: true, userId: true, deletedAt: true },
    });
    if (!semester || semester.deletedAt) {
      throw new SemesterNotFoundError();
    }
    assertUserOwnership(semester.userId, userId);

    return tx.subject.create({
      data: {
        userId,
        semesterId: input.semesterId,
        name: input.name,
        code: input.code || null,
        description: input.description || null,
      },
    });
  });
}

export async function updateSubject(
  userId: string,
  subjectId: string,
  input: UpdateSubjectInput,
) {
  return prisma.$transaction(async (tx) => {
    const existing = await tx.subject.findUnique({
      where: { id: subjectId },
      select: { id: true, userId: true, deletedAt: true },
    });
    if (!existing || existing.deletedAt) {
      throw new SubjectNotFoundError();
    }
    assertUserOwnership(existing.userId, userId);

    return tx.subject.update({
      where: { id: subjectId },
      data: {
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.code !== undefined ? { code: input.code || null } : {}),
        ...(input.description !== undefined
          ? { description: input.description || null }
          : {}),
      },
    });
  });
}

export async function deleteSubject(userId: string, subjectId: string) {
  await prisma.$transaction(async (tx) => {
    const existing = await tx.subject.findUnique({
      where: { id: subjectId },
      select: { id: true, userId: true, deletedAt: true },
    });
    if (!existing || existing.deletedAt) {
      throw new SubjectNotFoundError();
    }
    assertUserOwnership(existing.userId, userId);

    const now = new Date();
    const units = await tx.syllabusUnit.findMany({
      where: { subjectId, userId, deletedAt: null },
      select: { id: true },
    });
    const unitIds = units.map((u) => u.id);

    if (unitIds.length > 0) {
      await tx.syllabusTopic.updateMany({
        where: { unitId: { in: unitIds }, userId, deletedAt: null },
        data: { deletedAt: now },
      });
      await tx.syllabusUnit.updateMany({
        where: { id: { in: unitIds }, userId },
        data: { deletedAt: now },
      });
    }

    await tx.subject.update({
      where: { id: subjectId },
      data: { deletedAt: now },
    });
  });
}

export async function createSyllabusUnit(
  userId: string,
  input: CreateUnitInput,
) {
  return prisma.$transaction(async (tx) => {
    const subject = await tx.subject.findUnique({
      where: { id: input.subjectId },
      select: { id: true, userId: true, deletedAt: true },
    });
    if (!subject || subject.deletedAt) {
      throw new SubjectNotFoundError();
    }
    assertUserOwnership(subject.userId, userId);

    const lastUnit = await tx.syllabusUnit.findFirst({
      where: { subjectId: input.subjectId, userId, deletedAt: null },
      orderBy: { sortOrder: "desc" },
      select: { sortOrder: true },
    });

    return tx.syllabusUnit.create({
      data: {
        userId,
        subjectId: input.subjectId,
        title: input.title,
        sortOrder: (lastUnit?.sortOrder ?? -1) + 1,
      },
    });
  });
}

export async function updateSyllabusUnit(
  userId: string,
  unitId: string,
  input: UpdateUnitInput,
) {
  return prisma.$transaction(async (tx) => {
    const existing = await tx.syllabusUnit.findUnique({
      where: { id: unitId },
      select: { id: true, userId: true, deletedAt: true },
    });
    if (!existing || existing.deletedAt) {
      throw new UnitNotFoundError();
    }
    assertUserOwnership(existing.userId, userId);

    return tx.syllabusUnit.update({
      where: { id: unitId },
      data: {
        ...(input.title !== undefined ? { title: input.title } : {}),
        ...(input.sortOrder !== undefined ? { sortOrder: input.sortOrder } : {}),
      },
    });
  });
}

export async function deleteSyllabusUnit(userId: string, unitId: string) {
  await prisma.$transaction(async (tx) => {
    const existing = await tx.syllabusUnit.findUnique({
      where: { id: unitId },
      select: { id: true, userId: true, deletedAt: true },
    });
    if (!existing || existing.deletedAt) {
      throw new UnitNotFoundError();
    }
    assertUserOwnership(existing.userId, userId);

    const now = new Date();
    await tx.syllabusTopic.updateMany({
      where: { unitId, userId, deletedAt: null },
      data: { deletedAt: now },
    });
    await tx.syllabusUnit.update({
      where: { id: unitId },
      data: { deletedAt: now },
    });
  });
}

export async function createSyllabusTopic(
  userId: string,
  input: CreateTopicInput,
) {
  return prisma.$transaction(async (tx) => {
    const unit = await tx.syllabusUnit.findUnique({
      where: { id: input.unitId },
      select: { id: true, userId: true, deletedAt: true },
    });
    if (!unit || unit.deletedAt) {
      throw new UnitNotFoundError();
    }
    assertUserOwnership(unit.userId, userId);

    const lastTopic = await tx.syllabusTopic.findFirst({
      where: { unitId: input.unitId, userId, deletedAt: null },
      orderBy: { sortOrder: "desc" },
      select: { sortOrder: true },
    });

    return tx.syllabusTopic.create({
      data: {
        userId,
        unitId: input.unitId,
        title: input.title,
        status: input.status,
        sortOrder: (lastTopic?.sortOrder ?? -1) + 1,
      },
    });
  });
}

export async function updateSyllabusTopic(
  userId: string,
  topicId: string,
  input: UpdateTopicInput,
) {
  return prisma.$transaction(async (tx) => {
    const existing = await tx.syllabusTopic.findUnique({
      where: { id: topicId },
      select: { id: true, userId: true, deletedAt: true },
    });
    if (!existing || existing.deletedAt) {
      throw new TopicNotFoundError();
    }
    assertUserOwnership(existing.userId, userId);

    return tx.syllabusTopic.update({
      where: { id: topicId },
      data: {
        ...(input.title !== undefined ? { title: input.title } : {}),
        ...(input.status !== undefined ? { status: input.status } : {}),
        ...(input.sortOrder !== undefined ? { sortOrder: input.sortOrder } : {}),
      },
    });
  });
}

export async function deleteSyllabusTopic(userId: string, topicId: string) {
  await prisma.$transaction(async (tx) => {
    const existing = await tx.syllabusTopic.findUnique({
      where: { id: topicId },
      select: { id: true, userId: true, deletedAt: true },
    });
    if (!existing || existing.deletedAt) {
      throw new TopicNotFoundError();
    }
    assertUserOwnership(existing.userId, userId);

    await tx.syllabusTopic.update({
      where: { id: topicId },
      data: { deletedAt: new Date() },
    });
  });
}

export async function attachMaterialToSubject(
  userId: string,
  subjectId: string,
  fileAssetId: string,
) {
  await prisma.$transaction(async (tx) => {
    const [subject, asset] = await Promise.all([
      tx.subject.findUnique({
        where: { id: subjectId },
        select: { id: true, userId: true, deletedAt: true },
      }),
      tx.fileAsset.findUnique({
        where: { id: fileAssetId },
        select: { id: true, userId: true, deletedAt: true },
      }),
    ]);

    if (!subject || subject.deletedAt) {
      throw new SubjectNotFoundError();
    }
    if (!asset || asset.deletedAt) {
      throw new Error("Study material file not found.");
    }

    assertUserOwnership(subject.userId, userId);
    assertUserOwnership(asset.userId, userId);

    await tx.fileAttachment.upsert({
      where: {
        fileAssetId_targetType_targetId: {
          fileAssetId,
          targetType: "SUBJECT",
          targetId: subjectId,
        },
      },
      create: {
        userId,
        fileAssetId,
        targetType: "SUBJECT",
        targetId: subjectId,
      },
      update: {},
    });
  });
}

export async function detachMaterialFromSubject(
  userId: string,
  subjectId: string,
  fileAssetId: string,
) {
  await prisma.fileAttachment.deleteMany({
    where: {
      userId,
      fileAssetId,
      targetType: "SUBJECT",
      targetId: subjectId,
    },
  });
}
