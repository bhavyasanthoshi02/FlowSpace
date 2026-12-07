import { assertUserOwnership } from "@/lib/ownership";
import { prisma } from "@/lib/prisma";
import {
  buildExcerpt,
  extractPlainText,
  type CreateNoteInput,
  type ListNotesQuery,
  type UpdateNoteInput,
} from "./validation";

export class NoteNotFoundError extends Error {
  constructor(message = "Note not found.") {
    super(message);
    this.name = "NoteNotFoundError";
  }
}

export class SubjectNotFoundError extends Error {
  constructor(message = "Subject not found.") {
    super(message);
    this.name = "SubjectNotFoundError";
  }
}

export interface LinkedSubjectRef {
  id: string;
  name: string;
  code: string | null;
  semesterName: string;
}

export interface NoteItem {
  id: string;
  title: string;
  content: string;
  excerpt: string;
  linkedSubjects: LinkedSubjectRef[];
  createdAt: string;
  updatedAt: string;
}

export async function listUserNotes(
  userId: string,
  query: ListNotesQuery,
): Promise<{
  notes: NoteItem[];
  availableSubjects: LinkedSubjectRef[];
}> {
  const [notes, subjects] = await Promise.all([
    prisma.note.findMany({
      where: {
        userId,
        deletedAt: null,
        archivedAt: null,
      },
      orderBy: { updatedAt: "desc" },
      take: 100,
      select: {
        id: true,
        title: true,
        content: true,
        createdAt: true,
        updatedAt: true,
        links: {
          where: {
            userId,
            targetType: "SUBJECT",
          },
          select: {
            targetId: true,
          },
        },
      },
    }),
    prisma.subject.findMany({
      where: {
        userId,
        deletedAt: null,
        archivedAt: null,
        semester: { deletedAt: null },
      },
      orderBy: [{ semester: { isCurrent: "desc" } }, { name: "asc" }],
      select: {
        id: true,
        name: true,
        code: true,
        semester: {
          select: { name: true },
        },
      },
    }),
  ]);

  const subjectMap = new Map<string, LinkedSubjectRef>();
  const availableSubjects: LinkedSubjectRef[] = subjects.map((s) => {
    const ref: LinkedSubjectRef = {
      id: s.id,
      name: s.name,
      code: s.code,
      semesterName: s.semester.name,
    };
    subjectMap.set(s.id, ref);
    return ref;
  });

  const searchLower = query.search?.toLowerCase() ?? "";

  const serialized: NoteItem[] = [];
  for (const note of notes) {
    const linkedSubjects: LinkedSubjectRef[] = [];
    for (const link of note.links) {
      const ref = subjectMap.get(link.targetId);
      if (ref) {
        linkedSubjects.push(ref);
      }
    }

    if (
      query.subjectId &&
      !linkedSubjects.some((sub) => sub.id === query.subjectId)
    ) {
      continue;
    }

    if (searchLower) {
      const inTitle = note.title.toLowerCase().includes(searchLower);
      const inContent = extractPlainText(note.content)
        .toLowerCase()
        .includes(searchLower);
      if (!inTitle && !inContent) {
        continue;
      }
    }

    serialized.push({
      id: note.id,
      title: note.title,
      content: note.content,
      excerpt: buildExcerpt(note.content),
      linkedSubjects,
      createdAt: note.createdAt.toISOString(),
      updatedAt: note.updatedAt.toISOString(),
    });
  }

  return {
    notes: serialized,
    availableSubjects,
  };
}

export async function createUserNote(
  userId: string,
  input: CreateNoteInput,
): Promise<NoteItem> {
  const title = input.title.trim() || "Untitled note";
  const created = await prisma.note.create({
    data: {
      userId,
      title,
      content: input.content,
    },
  });

  return {
    id: created.id,
    title: created.title,
    content: created.content,
    excerpt: buildExcerpt(created.content),
    linkedSubjects: [],
    createdAt: created.createdAt.toISOString(),
    updatedAt: created.updatedAt.toISOString(),
  };
}

export async function updateUserNote(
  userId: string,
  noteId: string,
  input: UpdateNoteInput,
): Promise<{
  id: string;
  title: string;
  content: string;
  excerpt: string;
  updatedAt: string;
  clientRevision?: number;
}> {
  const updated = await prisma.$transaction(async (tx) => {
    const existing = await tx.note.findUnique({
      where: { id: noteId },
      select: { id: true, userId: true, deletedAt: true },
    });

    if (!existing || existing.deletedAt) {
      throw new NoteNotFoundError();
    }

    assertUserOwnership(existing.userId, userId);

    return tx.note.update({
      where: { id: noteId },
      data: {
        ...(input.title !== undefined ? { title: input.title } : {}),
        ...(input.content !== undefined ? { content: input.content } : {}),
      },
      select: {
        id: true,
        title: true,
        content: true,
        updatedAt: true,
      },
    });
  });

  return {
    id: updated.id,
    title: updated.title,
    content: updated.content,
    excerpt: buildExcerpt(updated.content),
    updatedAt: updated.updatedAt.toISOString(),
    ...(input.clientRevision !== undefined
      ? { clientRevision: input.clientRevision }
      : {}),
  };
}

export async function deleteUserNote(
  userId: string,
  noteId: string,
): Promise<void> {
  await prisma.$transaction(async (tx) => {
    const existing = await tx.note.findUnique({
      where: { id: noteId },
      select: { id: true, userId: true, deletedAt: true },
    });

    if (!existing || existing.deletedAt) {
      throw new NoteNotFoundError();
    }

    assertUserOwnership(existing.userId, userId);

    await tx.noteLink.deleteMany({
      where: { noteId, userId },
    });

    await tx.note.update({
      where: { id: noteId },
      data: { deletedAt: new Date() },
    });
  });
}

export async function linkNoteToSubject(
  userId: string,
  noteId: string,
  subjectId: string,
): Promise<void> {
  await prisma.$transaction(async (tx) => {
    const [note, subject] = await Promise.all([
      tx.note.findUnique({
        where: { id: noteId },
        select: { id: true, userId: true, deletedAt: true },
      }),
      tx.subject.findUnique({
        where: { id: subjectId },
        select: { id: true, userId: true, deletedAt: true },
      }),
    ]);

    if (!note || note.deletedAt) {
      throw new NoteNotFoundError();
    }
    if (!subject || subject.deletedAt) {
      throw new SubjectNotFoundError();
    }

    assertUserOwnership(note.userId, userId);
    assertUserOwnership(subject.userId, userId);

    await tx.noteLink.upsert({
      where: {
        noteId_targetType_targetId: {
          noteId,
          targetType: "SUBJECT",
          targetId: subjectId,
        },
      },
      create: {
        userId,
        noteId,
        targetType: "SUBJECT",
        targetId: subjectId,
      },
      update: {},
    });
  });
}

export async function unlinkNoteFromSubject(
  userId: string,
  noteId: string,
  subjectId: string,
): Promise<void> {
  await prisma.noteLink.deleteMany({
    where: {
      userId,
      noteId,
      targetType: "SUBJECT",
      targetId: subjectId,
    },
  });
}
