import { prisma } from "@/lib/prisma";
import type {
  MoodLevelValue,
  UpsertDailyMoodInput,
} from "@/lib/my-days/validation";

export interface DailyMoodEntryDTO {
  id: string;
  entryDate: string;
  mood: MoodLevelValue | null;
  satisfaction: number | null;
  reflection: string | null;
  createdAt: string;
  updatedAt: string;
}

function serializeEntry(entry: {
  id: string;
  entryDate: string;
  mood: MoodLevelValue | null;
  satisfaction: number | null;
  reflection: string | null;
  createdAt: Date;
  updatedAt: Date;
}): DailyMoodEntryDTO {
  return {
    id: entry.id,
    entryDate: entry.entryDate,
    mood: entry.mood,
    satisfaction: entry.satisfaction,
    reflection: entry.reflection,
    createdAt: entry.createdAt.toISOString(),
    updatedAt: entry.updatedAt.toISOString(),
  };
}

function normalizeReflection(
  value: string | null | undefined,
): string | null | undefined {
  if (value === undefined) return undefined;
  if (value === null) return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

export async function listMonthMoodEntries(
  userId: string,
  month: string,
): Promise<DailyMoodEntryDTO[]> {
  const startDate = `${month}-01`;
  const endDate = `${month}-31`;

  const rows = await prisma.dailyMoodEntry.findMany({
    where: {
      userId,
      entryDate: {
        gte: startDate,
        lte: endDate,
      },
    },
    orderBy: {
      entryDate: "asc",
    },
  });

  return rows.map((row) =>
    serializeEntry({
      ...row,
      mood: row.mood as MoodLevelValue | null,
    }),
  );
}

export async function upsertDailyMoodEntry(
  userId: string,
  entryDate: string,
  input: UpsertDailyMoodInput,
): Promise<DailyMoodEntryDTO | null> {
  const normalizedReflection = normalizeReflection(input.reflection);

  return prisma.$transaction(async (tx) => {
    const existing = await tx.dailyMoodEntry.findUnique({
      where: {
        userId_entryDate: {
          userId,
          entryDate,
        },
      },
    });

    const nextMood =
      input.mood !== undefined
        ? input.mood
        : ((existing?.mood as MoodLevelValue | null) ?? null);
    const nextSatisfaction =
      input.satisfaction !== undefined
        ? input.satisfaction
        : (existing?.satisfaction ?? null);
    const nextReflection =
      normalizedReflection !== undefined
        ? normalizedReflection
        : (existing?.reflection ?? null);

    // If all fields are empty, keep the database clean by removing the row.
    if (
      nextMood === null &&
      nextSatisfaction === null &&
      nextReflection === null
    ) {
      if (existing) {
        await tx.dailyMoodEntry.delete({
          where: { id: existing.id },
        });
      }
      return null;
    }

    const saved = await tx.dailyMoodEntry.upsert({
      where: {
        userId_entryDate: {
          userId,
          entryDate,
        },
      },
      create: {
        userId,
        entryDate,
        mood: nextMood,
        satisfaction: nextSatisfaction,
        reflection: nextReflection,
      },
      update: {
        mood: nextMood,
        satisfaction: nextSatisfaction,
        reflection: nextReflection,
      },
    });

    return serializeEntry({
      ...saved,
      mood: saved.mood as MoodLevelValue | null,
    });
  });
}

export async function deleteDailyMoodEntry(
  userId: string,
  entryDate: string,
): Promise<boolean> {
  const result = await prisma.dailyMoodEntry.deleteMany({
    where: {
      userId,
      entryDate,
    },
  });
  return result.count > 0;
}
