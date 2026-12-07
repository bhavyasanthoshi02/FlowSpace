import { assertUserOwnership } from "@/lib/ownership";
import { prisma } from "@/lib/prisma";
import { getDriveConnectionStatus } from "@/lib/google-drive/service";
import { PREVIEWABLE_MIME_TYPES } from "@/lib/google-drive/validation";
import {
  classifyFileType,
  type FileTypeCategory,
  type ListResourcesQuery,
  type UpdateResourceMetadataInput,
} from "./validation";

export class ResourceNotFoundError extends Error {
  constructor(message = "Resource not found.") {
    super(message);
    this.name = "ResourceNotFoundError";
  }
}

export interface AcademicSubjectOption {
  id: string;
  name: string;
  code: string | null;
  semesterId: string;
  semesterName: string;
}

export interface AcademicSemesterOption {
  id: string;
  name: string;
  academicYear: string | null;
  subjects: AcademicSubjectOption[];
}

export interface ResourceLibraryItem {
  id: string;
  originalName: string;
  title: string | null;
  displayTitle: string;
  description: string | null;
  mimeType: string;
  fileType: FileTypeCategory;
  sizeBytes: number;
  createdAt: string;
  previewable: boolean;
  subject: AcademicSubjectOption | null;
}

export async function listResourceLibrary(
  userId: string,
  query: ListResourcesQuery,
): Promise<{
  connected: boolean;
  googleEmail: string | null;
  resources: ResourceLibraryItem[];
  recentlyAdded: ResourceLibraryItem[];
  semesters: AcademicSemesterOption[];
}> {
  const [driveStatus, assets, attachments, semestersRaw] = await Promise.all([
    getDriveConnectionStatus(userId),
    prisma.fileAsset.findMany({
      where: {
        userId,
        deletedAt: null,
        archivedAt: null,
      },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        originalName: true,
        title: true,
        description: true,
        mimeType: true,
        sizeBytes: true,
        createdAt: true,
      },
    }),
    prisma.fileAttachment.findMany({
      where: {
        userId,
        targetType: "SUBJECT",
      },
      select: {
        fileAssetId: true,
        targetId: true,
      },
    }),
    prisma.semester.findMany({
      where: { userId, deletedAt: null, archivedAt: null },
      orderBy: [{ isCurrent: "desc" }, { createdAt: "desc" }],
      select: {
        id: true,
        name: true,
        academicYear: true,
        subjects: {
          where: { deletedAt: null, archivedAt: null },
          orderBy: { name: "asc" },
          select: {
            id: true,
            name: true,
            code: true,
            semesterId: true,
          },
        },
      },
    }),
  ]);

  const subjectById = new Map<string, AcademicSubjectOption>();
  const semesters: AcademicSemesterOption[] = semestersRaw.map((sem) => {
    const subjects: AcademicSubjectOption[] = sem.subjects.map((sub) => {
      const option: AcademicSubjectOption = {
        id: sub.id,
        name: sub.name,
        code: sub.code,
        semesterId: sem.id,
        semesterName: sem.name,
      };
      subjectById.set(sub.id, option);
      return option;
    });

    return {
      id: sem.id,
      name: sem.name,
      academicYear: sem.academicYear,
      subjects,
    };
  });

  const subjectByFileId = new Map<string, AcademicSubjectOption>();
  for (const att of attachments) {
    const sub = subjectById.get(att.targetId);
    if (sub && !subjectByFileId.has(att.fileAssetId)) {
      subjectByFileId.set(att.fileAssetId, sub);
    }
  }

  const allItems: ResourceLibraryItem[] = assets.map((asset) => {
    const displayTitle = asset.title?.trim() || asset.originalName;
    return {
      id: asset.id,
      originalName: asset.originalName,
      title: asset.title,
      displayTitle,
      description: asset.description,
      mimeType: asset.mimeType,
      fileType: classifyFileType(asset.mimeType),
      sizeBytes: asset.sizeBytes,
      createdAt: asset.createdAt.toISOString(),
      previewable: PREVIEWABLE_MIME_TYPES.has(asset.mimeType),
      subject: subjectByFileId.get(asset.id) ?? null,
    };
  });

  const recentlyAdded = allItems.slice(0, 4);
  const searchLower = query.search?.toLowerCase() ?? "";

  const filtered = allItems.filter((item) => {
    if (query.fileType && item.fileType !== query.fileType) {
      return false;
    }

    if (query.semesterId && item.subject?.semesterId !== query.semesterId) {
      return false;
    }

    if (query.subjectId && item.subject?.id !== query.subjectId) {
      return false;
    }

    if (searchLower) {
      const inName = item.originalName.toLowerCase().includes(searchLower);
      const inTitle = (item.title ?? "").toLowerCase().includes(searchLower);
      const inDesc = (item.description ?? "").toLowerCase().includes(searchLower);
      if (!inName && !inTitle && !inDesc) {
        return false;
      }
    }

    return true;
  });

  const sorted = [...filtered].sort((a, b) => {
    if (query.sort === "oldest") {
      return a.createdAt.localeCompare(b.createdAt);
    }
    if (query.sort === "name") {
      return a.displayTitle.localeCompare(b.displayTitle, undefined, {
        sensitivity: "base",
      });
    }
    if (query.sort === "type") {
      const typeCmp = a.fileType.localeCompare(b.fileType);
      return typeCmp !== 0
        ? typeCmp
        : a.displayTitle.localeCompare(b.displayTitle, undefined, {
            sensitivity: "base",
          });
    }
    return b.createdAt.localeCompare(a.createdAt);
  });

  return {
    connected: driveStatus.connected,
    googleEmail: driveStatus.googleEmail,
    resources: sorted,
    recentlyAdded,
    semesters,
  };
}

export async function updateResourceMetadata(
  userId: string,
  fileAssetId: string,
  input: UpdateResourceMetadataInput,
): Promise<void> {
  await prisma.$transaction(async (tx) => {
    const existing = await tx.fileAsset.findUnique({
      where: { id: fileAssetId },
      select: { id: true, userId: true, deletedAt: true },
    });

    if (!existing || existing.deletedAt) {
      throw new ResourceNotFoundError();
    }

    assertUserOwnership(existing.userId, userId);

    if (input.title !== undefined || input.description !== undefined) {
      await tx.fileAsset.update({
        where: { id: fileAssetId },
        data: {
          ...(input.title !== undefined
            ? { title: input.title?.trim() || null }
            : {}),
          ...(input.description !== undefined
            ? { description: input.description?.trim() || null }
            : {}),
        },
      });
    }

    if (input.subjectId !== undefined) {
      await tx.fileAttachment.deleteMany({
        where: {
          userId,
          fileAssetId,
          targetType: "SUBJECT",
        },
      });

      if (input.subjectId !== null) {
        const subject = await tx.subject.findUnique({
          where: { id: input.subjectId },
          select: { id: true, userId: true, deletedAt: true },
        });
        if (!subject || subject.deletedAt) {
          throw new Error("Selected subject not found.");
        }
        assertUserOwnership(subject.userId, userId);

        await tx.fileAttachment.create({
          data: {
            userId,
            fileAssetId,
            targetType: "SUBJECT",
            targetId: input.subjectId,
          },
        });
      }
    }
  });
}
