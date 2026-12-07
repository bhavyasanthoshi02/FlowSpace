import { assertUserOwnership } from "@/lib/ownership";
import { prisma } from "@/lib/prisma";
import { parseDueDateInput, toDateKey } from "@/lib/tasks/recurrence";
import {
  fetchCodeChefProfile,
  fetchLeetCodeProfile,
  parsePlatformUsername,
  type FetchLike,
} from "./platforms";
import type {
  CodingPlatformValue,
  CreateCodingProblemInput,
  ListCodingProblemsQuery,
  ProblemDifficultyValue,
  ProblemStatusValue,
  ProfilePlatformValue,
  UpdateCodingProblemInput,
} from "./validation";

export class CodingProblemNotFoundError extends Error {
  constructor(message = "Coding problem not found.") {
    super(message);
    this.name = "CodingProblemNotFoundError";
  }
}

export class InvalidCodingProfileInputError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "InvalidCodingProfileInputError";
  }
}

export interface CodingProfileItem {
  id: string;
  platform: ProfilePlatformValue;
  username: string;
  profileUrl: string;
  avatarUrl: string | null;
  rating: number | null;
  globalRank: number | null;
  problemsSolved: number | null;
  easySolved: number | null;
  mediumSolved: number | null;
  hardSolved: number | null;
  contestsAttended: number | null;
  badges: string[];
  lastSyncedAt: string | null;
}

export interface CodingProblemItem {
  id: string;
  title: string;
  platform: CodingPlatformValue;
  problemUrl: string | null;
  difficulty: ProblemDifficultyValue;
  status: ProblemStatusValue;
  notes: string | null;
  solvedDate: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CodingProgressSummary {
  trackedTotal: number;
  trackedSolved: number;
  byDifficulty: { EASY: number; MEDIUM: number; HARD: number };
  byPlatform: { LEETCODE: number; CODECHEF: number; OTHER: number };
  monthlyActivity: Array<{ month: string; count: number }>;
}

const DIFFICULTY_RANK: Record<ProblemDifficultyValue, number> = {
  EASY: 1,
  MEDIUM: 2,
  HARD: 3,
};

export async function getCodingDashboard(
  userId: string,
  query: ListCodingProblemsQuery,
): Promise<{
  profiles: {
    LEETCODE: CodingProfileItem | null;
    CODECHEF: CodingProfileItem | null;
  };
  problems: CodingProblemItem[];
  progress: CodingProgressSummary;
}> {
  const [profilesRaw, allProblemsRaw] = await Promise.all([
    prisma.codingProfile.findMany({
      where: { userId },
      select: {
        id: true,
        platform: true,
        username: true,
        profileUrl: true,
        avatarUrl: true,
        rating: true,
        globalRank: true,
        problemsSolved: true,
        easySolved: true,
        mediumSolved: true,
        hardSolved: true,
        contestsAttended: true,
        badges: true,
        lastSyncedAt: true,
      },
    }),
    prisma.codingProblem.findMany({
      where: { userId, deletedAt: null, archivedAt: null },
      orderBy: { updatedAt: "desc" },
      take: 300,
      select: {
        id: true,
        title: true,
        platform: true,
        problemUrl: true,
        difficulty: true,
        status: true,
        notes: true,
        solvedAt: true,
        createdAt: true,
        updatedAt: true,
      },
    }),
  ]);

  const profiles: {
    LEETCODE: CodingProfileItem | null;
    CODECHEF: CodingProfileItem | null;
  } = { LEETCODE: null, CODECHEF: null };

  for (const p of profilesRaw) {
    if (p.platform === "LEETCODE" || p.platform === "CODECHEF") {
      profiles[p.platform] = {
        id: p.id,
        platform: p.platform,
        username: p.username,
        profileUrl: p.profileUrl,
        avatarUrl: p.avatarUrl,
        rating: p.rating,
        globalRank: p.globalRank,
        problemsSolved: p.problemsSolved,
        easySolved: p.easySolved,
        mediumSolved: p.mediumSolved,
        hardSolved: p.hardSolved,
        contestsAttended: p.contestsAttended,
        badges: p.badges,
        lastSyncedAt: p.lastSyncedAt ? p.lastSyncedAt.toISOString() : null,
      };
    }
  }

  const byDifficulty = { EASY: 0, MEDIUM: 0, HARD: 0 };
  const byPlatform = { LEETCODE: 0, CODECHEF: 0, OTHER: 0 };
  const monthCounts = new Map<string, number>();
  let trackedSolved = 0;

  const serialized: CodingProblemItem[] = allProblemsRaw.map((row) => {
    const platform: CodingPlatformValue =
      row.platform === "CODECHEF" || row.platform === "OTHER"
        ? row.platform
        : "LEETCODE";
    const difficulty: ProblemDifficultyValue =
      row.difficulty === "EASY" || row.difficulty === "HARD"
        ? row.difficulty
        : "MEDIUM";
    const status: ProblemStatusValue =
      row.status === "ATTEMPTED" || row.status === "SOLVED"
        ? row.status
        : "TODO";

    if (status === "SOLVED") {
      trackedSolved += 1;
      byDifficulty[difficulty] += 1;
      byPlatform[platform] += 1;
      if (row.solvedAt) {
        const monthKey = toDateKey(row.solvedAt).slice(0, 7);
        monthCounts.set(monthKey, (monthCounts.get(monthKey) ?? 0) + 1);
      }
    }

    return {
      id: row.id,
      title: row.title,
      platform,
      problemUrl: row.problemUrl,
      difficulty,
      status,
      notes: row.notes,
      solvedDate: row.solvedAt ? toDateKey(row.solvedAt) : null,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    };
  });

  const monthlyActivity = Array.from(monthCounts.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .slice(-6)
    .map(([month, count]) => ({ month, count }));

  const searchLower = query.search?.toLowerCase() ?? "";
  const filtered = serialized.filter((item) => {
    if (query.platform && item.platform !== query.platform) return false;
    if (query.difficulty && item.difficulty !== query.difficulty) return false;
    if (query.status && item.status !== query.status) return false;
    if (searchLower) {
      const inTitle = item.title.toLowerCase().includes(searchLower);
      const inNotes = (item.notes ?? "").toLowerCase().includes(searchLower);
      if (!inTitle && !inNotes) return false;
    }
    return true;
  });

  const sorted = [...filtered].sort((a, b) => {
    if (query.sort === "title") {
      return a.title.localeCompare(b.title, undefined, { sensitivity: "base" });
    }
    if (query.sort === "difficulty") {
      return DIFFICULTY_RANK[a.difficulty] - DIFFICULTY_RANK[b.difficulty];
    }
    return b.updatedAt.localeCompare(a.updatedAt);
  });

  return {
    profiles,
    problems: sorted,
    progress: {
      trackedTotal: serialized.length,
      trackedSolved,
      byDifficulty,
      byPlatform,
      monthlyActivity,
    },
  };
}

export async function connectOrSyncCodingProfile(
  userId: string,
  platform: ProfilePlatformValue,
  profileInput: string,
  fetchFn: FetchLike = fetch,
): Promise<CodingProfileItem> {
  const username = parsePlatformUsername(platform, profileInput);
  if (!username) {
    throw new InvalidCodingProfileInputError(
      platform === "LEETCODE"
        ? "Invalid LeetCode username or profile URL."
        : "Invalid CodeChef username or profile URL.",
    );
  }

  const fetched =
    platform === "LEETCODE"
      ? await fetchLeetCodeProfile(username, fetchFn)
      : await fetchCodeChefProfile(username, fetchFn);

  const now = new Date();
  const saved = await prisma.codingProfile.upsert({
    where: {
      userId_platform: { userId, platform },
    },
    create: {
      userId,
      platform,
      username: fetched.username,
      profileUrl: fetched.profileUrl,
      avatarUrl: fetched.avatarUrl,
      rating: fetched.rating,
      globalRank: fetched.globalRank,
      problemsSolved: fetched.problemsSolved,
      easySolved: fetched.easySolved,
      mediumSolved: fetched.mediumSolved,
      hardSolved: fetched.hardSolved,
      contestsAttended: fetched.contestsAttended,
      badges: fetched.badges,
      lastSyncedAt: now,
    },
    update: {
      username: fetched.username,
      profileUrl: fetched.profileUrl,
      avatarUrl: fetched.avatarUrl,
      rating: fetched.rating,
      globalRank: fetched.globalRank,
      problemsSolved: fetched.problemsSolved,
      easySolved: fetched.easySolved,
      mediumSolved: fetched.mediumSolved,
      hardSolved: fetched.hardSolved,
      contestsAttended: fetched.contestsAttended,
      badges: fetched.badges,
      lastSyncedAt: now,
    },
  });

  return {
    id: saved.id,
    platform,
    username: saved.username,
    profileUrl: saved.profileUrl,
    avatarUrl: saved.avatarUrl,
    rating: saved.rating,
    globalRank: saved.globalRank,
    problemsSolved: saved.problemsSolved,
    easySolved: saved.easySolved,
    mediumSolved: saved.mediumSolved,
    hardSolved: saved.hardSolved,
    contestsAttended: saved.contestsAttended,
    badges: saved.badges,
    lastSyncedAt: saved.lastSyncedAt ? saved.lastSyncedAt.toISOString() : null,
  };
}

export async function disconnectCodingProfile(
  userId: string,
  platform: ProfilePlatformValue,
): Promise<void> {
  await prisma.codingProfile.deleteMany({
    where: { userId, platform },
  });
}

export async function createCodingProblem(
  userId: string,
  input: CreateCodingProblemInput,
) {
  const solvedAt =
    input.solvedDate !== undefined
      ? parseDueDateInput(input.solvedDate)
      : input.status === "SOLVED"
        ? new Date()
        : null;

  return prisma.codingProblem.create({
    data: {
      userId,
      title: input.title,
      platform: input.platform,
      problemUrl: input.problemUrl?.trim() || null,
      difficulty: input.difficulty,
      status: input.status,
      notes: input.notes || null,
      solvedAt,
    },
  });
}

export async function updateCodingProblem(
  userId: string,
  problemId: string,
  input: UpdateCodingProblemInput,
) {
  return prisma.$transaction(async (tx) => {
    const existing = await tx.codingProblem.findUnique({
      where: { id: problemId },
      select: { id: true, userId: true, deletedAt: true, solvedAt: true, status: true },
    });
    if (!existing || existing.deletedAt) {
      throw new CodingProblemNotFoundError();
    }
    assertUserOwnership(existing.userId, userId);

    const nextStatus = input.status ?? existing.status;
    let nextSolvedAt: Date | null | undefined;
    if (input.solvedDate !== undefined) {
      nextSolvedAt = parseDueDateInput(input.solvedDate);
    } else if (nextStatus === "SOLVED" && !existing.solvedAt) {
      nextSolvedAt = new Date();
    } else if (nextStatus !== "SOLVED") {
      nextSolvedAt = null;
    }

    return tx.codingProblem.update({
      where: { id: problemId },
      data: {
        ...(input.title !== undefined ? { title: input.title } : {}),
        ...(input.platform !== undefined ? { platform: input.platform } : {}),
        ...(input.problemUrl !== undefined
          ? { problemUrl: input.problemUrl?.trim() || null }
          : {}),
        ...(input.difficulty !== undefined
          ? { difficulty: input.difficulty }
          : {}),
        ...(input.status !== undefined ? { status: input.status } : {}),
        ...(input.notes !== undefined ? { notes: input.notes || null } : {}),
        ...(nextSolvedAt !== undefined ? { solvedAt: nextSolvedAt } : {}),
      },
    });
  });
}

export async function deleteCodingProblem(userId: string, problemId: string) {
  await prisma.$transaction(async (tx) => {
    const existing = await tx.codingProblem.findUnique({
      where: { id: problemId },
      select: { id: true, userId: true, deletedAt: true },
    });
    if (!existing || existing.deletedAt) {
      throw new CodingProblemNotFoundError();
    }
    assertUserOwnership(existing.userId, userId);

    await tx.codingProblem.update({
      where: { id: problemId },
      data: { deletedAt: new Date() },
    });
  });
}
