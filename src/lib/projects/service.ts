import { assertUserOwnership } from "@/lib/ownership";
import { prisma } from "@/lib/prisma";
import { decryptSecret, encryptSecret } from "@/lib/google-drive/crypto";
import { parseDueDateInput, toDateKey } from "@/lib/tasks/recurrence";
import {
  fetchAllAuthenticatedRepositories,
  fetchAllPublicRepositories,
  fetchAuthenticatedGitHubProfile,
  fetchPublicGitHubProfile,
  isGitHubOAuthConfigured,
  parseGitHubUsername,
  type FetchLike,
  type GitHubRepoSummary,
} from "./github";
import {
  normalizeTechStack,
  type CreateProjectInput,
  type ListProjectsQuery,
  type ProjectStatusValue,
  type UpdateProjectInput,
} from "./validation";

export class ProjectNotFoundError extends Error {
  constructor(message = "Project not found.") {
    super(message);
    this.name = "ProjectNotFoundError";
  }
}

export interface LinkedNoteRef {
  id: string;
  title: string;
  updatedAt: string;
}

export interface LinkedFileRef {
  id: string;
  displayTitle: string;
  mimeType: string;
  sizeBytes: number;
}

export interface ProjectItem {
  id: string;
  name: string;
  description: string | null;
  personalNotes: string | null;
  status: ProjectStatusValue;
  isPinned: boolean;
  techStack: string[];
  liveUrl: string | null;
  startDate: string | null;
  completionDate: string | null;
  githubRepoId: string | null;
  githubRepoFullName: string | null;
  githubRepoUrl: string | null;
  githubRepoDescription: string | null;
  githubPrimaryLanguage: string | null;
  githubTopics: string[];
  githubStars: number;
  githubForks: number;
  githubDefaultBranch: string | null;
  githubVisibility: string | null;
  githubCreatedAt: string | null;
  githubUpdatedAt: string | null;
  githubUnavailable: boolean;
  linkedNotes: LinkedNoteRef[];
  linkedFiles: LinkedFileRef[];
  createdAt: string;
  updatedAt: string;
}

export interface GitHubStatus {
  oauthConfigured: boolean;
  connected: boolean;
  connectionType: "public" | "oauth" | null;
  username: string | null;
  avatarUrl: string | null;
  profileUrl: string | null;
  bio: string | null;
  publicRepoCount: number;
  lastSyncedAt: string | null;
}

export interface DiscoveredGitHubRepo extends GitHubRepoSummary {
  alreadyImported: boolean;
}

export async function getGitHubStatus(userId: string): Promise<GitHubStatus> {
  const oauthConfigured = isGitHubOAuthConfigured();
  const connection = await prisma.gitHubConnection.findUnique({
    where: { userId },
  });

  if (!connection) {
    return {
      oauthConfigured,
      connected: false,
      connectionType: null,
      username: null,
      avatarUrl: null,
      profileUrl: null,
      bio: null,
      publicRepoCount: 0,
      lastSyncedAt: null,
    };
  }

  return {
    oauthConfigured,
    connected: true,
    connectionType: connection.connectionType === "oauth" ? "oauth" : "public",
    username: connection.githubUsername,
    avatarUrl: connection.avatarUrl,
    profileUrl: connection.profileUrl,
    bio: connection.bio,
    publicRepoCount: connection.publicRepoCount,
    lastSyncedAt: connection.lastSyncedAt
      ? connection.lastSyncedAt.toISOString()
      : null,
  };
}

export async function connectPublicGitHubProfile(
  userId: string,
  profileInput: string,
  fetchFn: FetchLike = fetch,
): Promise<GitHubStatus> {
  const username = parseGitHubUsername(profileInput);
  if (!username) {
    throw new Error(
      "Invalid GitHub username or profile URL. Example: octocat or https://github.com/octocat",
    );
  }

  const profile = await fetchPublicGitHubProfile(username, fetchFn);

  await prisma.gitHubConnection.upsert({
    where: { userId },
    create: {
      userId,
      connectionType: "public",
      githubUsername: profile.username,
      avatarUrl: profile.avatarUrl,
      profileUrl: profile.profileUrl,
      bio: profile.bio,
      publicRepoCount: profile.publicRepoCount,
      encryptedAccessToken: null,
      scope: null,
    },
    update: {
      connectionType: "public",
      githubUsername: profile.username,
      avatarUrl: profile.avatarUrl,
      profileUrl: profile.profileUrl,
      bio: profile.bio,
      publicRepoCount: profile.publicRepoCount,
      encryptedAccessToken: null,
      scope: null,
    },
  });

  return getGitHubStatus(userId);
}

export async function saveGitHubOAuthConnection(
  userId: string,
  tokens: { accessToken: string; scope: string },
  fetchFn: FetchLike = fetch,
): Promise<GitHubStatus> {
  const profile = await fetchAuthenticatedGitHubProfile(
    tokens.accessToken,
    fetchFn,
  );
  const encryptedAccessToken = encryptSecret(tokens.accessToken);

  await prisma.gitHubConnection.upsert({
    where: { userId },
    create: {
      userId,
      connectionType: "oauth",
      githubUsername: profile.username,
      avatarUrl: profile.avatarUrl,
      profileUrl: profile.profileUrl,
      bio: profile.bio,
      publicRepoCount: profile.publicRepoCount,
      encryptedAccessToken,
      scope: tokens.scope,
    },
    update: {
      connectionType: "oauth",
      githubUsername: profile.username,
      avatarUrl: profile.avatarUrl,
      profileUrl: profile.profileUrl,
      bio: profile.bio,
      publicRepoCount: profile.publicRepoCount,
      encryptedAccessToken,
      scope: tokens.scope,
    },
  });

  return getGitHubStatus(userId);
}

export async function disconnectGitHub(
  userId: string,
  options?: { deleteProjects?: boolean },
): Promise<{ deletedProjectsCount: number }> {
  return prisma.$transaction(async (tx) => {
    await tx.gitHubConnection.deleteMany({ where: { userId } });

    if (!options?.deleteProjects) {
      return { deletedProjectsCount: 0 };
    }

    const projects = await tx.project.findMany({
      where: { userId, deletedAt: null },
      select: { id: true },
    });
    const projectIds = projects.map((p) => p.id);

    if (projectIds.length > 0) {
      await tx.noteLink.deleteMany({
        where: { userId, targetType: "PROJECT", targetId: { in: projectIds } },
      });
      await tx.fileAttachment.deleteMany({
        where: { userId, targetType: "PROJECT", targetId: { in: projectIds } },
      });
      await tx.project.updateMany({
        where: { id: { in: projectIds }, userId },
        data: { deletedAt: new Date(), isPinned: false },
      });
    }

    return { deletedProjectsCount: projectIds.length };
  });
}

async function fetchReposForConnection(
  connection: {
    connectionType: string;
    githubUsername: string;
    encryptedAccessToken: string | null;
  },
  fetchFn: FetchLike = fetch,
): Promise<GitHubRepoSummary[]> {
  if (connection.connectionType === "oauth" && connection.encryptedAccessToken) {
    const token = decryptSecret(connection.encryptedAccessToken);
    return fetchAllAuthenticatedRepositories(token, fetchFn);
  }
  return fetchAllPublicRepositories(connection.githubUsername, fetchFn);
}

export async function discoverUserGitHubRepos(
  userId: string,
  fetchFn: FetchLike = fetch,
): Promise<DiscoveredGitHubRepo[]> {
  const connection = await prisma.gitHubConnection.findUnique({
    where: { userId },
  });
  if (!connection) {
    throw new Error("Connect a GitHub profile first to discover repositories.");
  }

  const [repos, existingProjects] = await Promise.all([
    fetchReposForConnection(connection, fetchFn),
    prisma.project.findMany({
      where: { userId, deletedAt: null, githubRepoId: { not: null } },
      select: { githubRepoId: true },
    }),
  ]);

  const importedIds = new Set(
    existingProjects.map((p) => p.githubRepoId).filter(Boolean) as string[],
  );

  return repos.map((repo) => ({
    ...repo,
    alreadyImported: importedIds.has(repo.id),
  }));
}

export async function importUserGitHubRepos(
  userId: string,
  options: { repoIds?: string[]; importAll?: boolean },
  fetchFn: FetchLike = fetch,
): Promise<{ importedCount: number; updatedCount: number }> {
  const connection = await prisma.gitHubConnection.findUnique({
    where: { userId },
  });
  if (!connection) {
    throw new Error("Connect a GitHub profile first.");
  }

  const allRepos = await fetchReposForConnection(connection, fetchFn);
  const idSet = options.repoIds ? new Set(options.repoIds) : null;
  const selected = options.importAll
    ? allRepos
    : allRepos.filter((r) => idSet?.has(r.id));

  if (selected.length === 0) {
    return { importedCount: 0, updatedCount: 0 };
  }

  let importedCount = 0;
  let updatedCount = 0;

  await prisma.$transaction(async (tx) => {
    for (const repo of selected) {
      const existing = await tx.project.findUnique({
        where: {
          userId_githubRepoId: {
            userId,
            githubRepoId: repo.id,
          },
        },
        select: { id: true, deletedAt: true },
      });

      const techStack = normalizeTechStack([
        ...(repo.primaryLanguage ? [repo.primaryLanguage] : []),
        ...repo.topics,
      ]);

      if (existing) {
        await tx.project.update({
          where: { id: existing.id },
          data: {
            deletedAt: null,
            githubRepoFullName: repo.fullName,
            githubRepoUrl: repo.htmlUrl,
            githubRepoDescription: repo.description,
            githubPrimaryLanguage: repo.primaryLanguage,
            githubTopics: repo.topics,
            githubStars: repo.stars,
            githubForks: repo.forks,
            githubDefaultBranch: repo.defaultBranch,
            githubVisibility: repo.visibility,
            githubCreatedAt: new Date(repo.createdAt),
            githubUpdatedAt: new Date(repo.updatedAt),
            githubUnavailable: false,
          },
        });
        updatedCount += 1;
      } else {
        await tx.project.create({
          data: {
            userId,
            name: repo.name,
            description: repo.description,
            status: "ACTIVE",
            techStack,
            githubRepoId: repo.id,
            githubRepoFullName: repo.fullName,
            githubRepoUrl: repo.htmlUrl,
            githubRepoDescription: repo.description,
            githubPrimaryLanguage: repo.primaryLanguage,
            githubTopics: repo.topics,
            githubStars: repo.stars,
            githubForks: repo.forks,
            githubDefaultBranch: repo.defaultBranch,
            githubVisibility: repo.visibility,
            githubCreatedAt: new Date(repo.createdAt),
            githubUpdatedAt: new Date(repo.updatedAt),
            githubUnavailable: false,
          },
        });
        importedCount += 1;
      }
    }

    await tx.gitHubConnection.update({
      where: { userId },
      data: { lastSyncedAt: new Date() },
    });
  });

  return { importedCount, updatedCount };
}

export async function syncUserGitHub(
  userId: string,
  fetchFn: FetchLike = fetch,
): Promise<{
  syncedCount: number;
  unavailableCount: number;
  newReposAvailable: number;
  lastSyncedAt: string;
}> {
  const connection = await prisma.gitHubConnection.findUnique({
    where: { userId },
  });
  if (!connection) {
    throw new Error("Connect a GitHub profile first.");
  }

  const [profile, repos] = await Promise.all([
    connection.connectionType === "oauth" && connection.encryptedAccessToken
      ? fetchAuthenticatedGitHubProfile(
          decryptSecret(connection.encryptedAccessToken),
          fetchFn,
        )
      : fetchPublicGitHubProfile(connection.githubUsername, fetchFn),
    fetchReposForConnection(connection, fetchFn),
  ]);

  const repoById = new Map(repos.map((r) => [r.id, r]));
  const now = new Date();
  let syncedCount = 0;
  let unavailableCount = 0;
  let importedIdsCount = 0;

  await prisma.$transaction(async (tx) => {
    const importedProjects = await tx.project.findMany({
      where: { userId, deletedAt: null, githubRepoId: { not: null } },
      select: { id: true, githubRepoId: true },
    });

    const importedIdSet = new Set<string>();

    for (const proj of importedProjects) {
      if (!proj.githubRepoId) continue;
      importedIdSet.add(proj.githubRepoId);
      const repo = repoById.get(proj.githubRepoId);

      if (repo) {
        // Update ONLY GitHub-sourced metadata; never overwrite user status or personalNotes
        await tx.project.update({
          where: { id: proj.id },
          data: {
            githubRepoFullName: repo.fullName,
            githubRepoUrl: repo.htmlUrl,
            githubRepoDescription: repo.description,
            githubPrimaryLanguage: repo.primaryLanguage,
            githubTopics: repo.topics,
            githubStars: repo.stars,
            githubForks: repo.forks,
            githubDefaultBranch: repo.defaultBranch,
            githubVisibility: repo.visibility,
            githubCreatedAt: new Date(repo.createdAt),
            githubUpdatedAt: new Date(repo.updatedAt),
            githubUnavailable: false,
          },
        });
        syncedCount += 1;
      } else {
        // Mark unavailable without deleting the imported project or user notes
        await tx.project.update({
          where: { id: proj.id },
          data: { githubUnavailable: true },
        });
        unavailableCount += 1;
      }
    }

    importedIdsCount = importedIdSet.size;

    await tx.gitHubConnection.update({
      where: { userId },
      data: {
        avatarUrl: profile.avatarUrl,
        profileUrl: profile.profileUrl,
        bio: profile.bio,
        publicRepoCount: profile.publicRepoCount,
        lastSyncedAt: now,
      },
    });
  });

  const newReposAvailable = Math.max(0, repos.length - importedIdsCount);

  return {
    syncedCount,
    unavailableCount,
    newReposAvailable,
    lastSyncedAt: now.toISOString(),
  };
}

export async function listUserProjects(
  userId: string,
  query: ListProjectsQuery,
): Promise<{
  projects: ProjectItem[];
  availableNotes: LinkedNoteRef[];
  availableFiles: LinkedFileRef[];
  allLanguages: string[];
  githubStatus: GitHubStatus;
}> {
  const [
    projectsRaw,
    noteLinks,
    fileAttachments,
    notesRaw,
    filesRaw,
    githubStatus,
  ] = await Promise.all([
    prisma.project.findMany({
      where: { userId, deletedAt: null },
      orderBy: [{ isPinned: "desc" }, { updatedAt: "desc" }],
    }),
    prisma.noteLink.findMany({
      where: { userId, targetType: "PROJECT", note: { deletedAt: null } },
      include: {
        note: { select: { id: true, title: true, updatedAt: true } },
      },
    }),
    prisma.fileAttachment.findMany({
      where: { userId, targetType: "PROJECT", fileAsset: { deletedAt: null } },
      include: {
        fileAsset: {
          select: {
            id: true,
            originalName: true,
            title: true,
            mimeType: true,
            sizeBytes: true,
          },
        },
      },
    }),
    prisma.note.findMany({
      where: { userId, deletedAt: null, archivedAt: null },
      orderBy: { updatedAt: "desc" },
      select: { id: true, title: true, updatedAt: true },
    }),
    prisma.fileAsset.findMany({
      where: { userId, deletedAt: null, archivedAt: null },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        originalName: true,
        title: true,
        mimeType: true,
        sizeBytes: true,
      },
    }),
    getGitHubStatus(userId),
  ]);

  const notesByProject = new Map<string, LinkedNoteRef[]>();
  for (const link of noteLinks) {
    const list = notesByProject.get(link.targetId) ?? [];
    list.push({
      id: link.note.id,
      title: link.note.title,
      updatedAt: link.note.updatedAt.toISOString(),
    });
    notesByProject.set(link.targetId, list);
  }

  const filesByProject = new Map<string, LinkedFileRef[]>();
  for (const att of fileAttachments) {
    const list = filesByProject.get(att.targetId) ?? [];
    list.push({
      id: att.fileAsset.id,
      displayTitle: att.fileAsset.title?.trim() || att.fileAsset.originalName,
      mimeType: att.fileAsset.mimeType,
      sizeBytes: att.fileAsset.sizeBytes,
    });
    filesByProject.set(att.targetId, list);
  }

  const langSet = new Set<string>();
  const allSerialized: ProjectItem[] = projectsRaw.map((p) => {
    if (p.githubPrimaryLanguage) langSet.add(p.githubPrimaryLanguage);
    for (const t of p.techStack) langSet.add(t);

    const status: ProjectStatusValue =
      p.status === "COMPLETED" ||
      p.status === "ON_HOLD" ||
      p.status === "ARCHIVED"
        ? p.status
        : "ACTIVE";

    return {
      id: p.id,
      name: p.name,
      description: p.description ?? p.githubRepoDescription,
      personalNotes: p.personalNotes,
      status,
      isPinned: p.isPinned,
      techStack: p.techStack,
      liveUrl: p.liveUrl,
      startDate: p.startsAt ? toDateKey(p.startsAt) : null,
      completionDate: p.completedAt ? toDateKey(p.completedAt) : null,
      githubRepoId: p.githubRepoId,
      githubRepoFullName: p.githubRepoFullName,
      githubRepoUrl: p.githubRepoUrl,
      githubRepoDescription: p.githubRepoDescription,
      githubPrimaryLanguage: p.githubPrimaryLanguage,
      githubTopics: p.githubTopics,
      githubStars: p.githubStars,
      githubForks: p.githubForks,
      githubDefaultBranch: p.githubDefaultBranch,
      githubVisibility: p.githubVisibility,
      githubCreatedAt: p.githubCreatedAt ? p.githubCreatedAt.toISOString() : null,
      githubUpdatedAt: p.githubUpdatedAt ? p.githubUpdatedAt.toISOString() : null,
      githubUnavailable: p.githubUnavailable,
      linkedNotes: notesByProject.get(p.id) ?? [],
      linkedFiles: filesByProject.get(p.id) ?? [],
      createdAt: p.createdAt.toISOString(),
      updatedAt: p.updatedAt.toISOString(),
    };
  });

  const searchLower = query.search?.toLowerCase() ?? "";
  const langLower = query.language?.toLowerCase() ?? "";

  const filtered = allSerialized.filter((p) => {
    if (query.status && p.status !== query.status) return false;
    if (langLower) {
      const matchPrimary =
        (p.githubPrimaryLanguage ?? "").toLowerCase() === langLower;
      const matchStack = p.techStack.some((t) => t.toLowerCase() === langLower);
      if (!matchPrimary && !matchStack) return false;
    }
    if (searchLower) {
      const inName = p.name.toLowerCase().includes(searchLower);
      const inDesc = (p.description ?? "").toLowerCase().includes(searchLower);
      const inNotes = (p.personalNotes ?? "").toLowerCase().includes(searchLower);
      if (!inName && !inDesc && !inNotes) return false;
    }
    return true;
  });

  const sorted = [...filtered].sort((a, b) => {
    if (a.isPinned !== b.isPinned) return a.isPinned ? -1 : 1;
    if (query.sort === "name") {
      return a.name.localeCompare(b.name, undefined, { sensitivity: "base" });
    }
    if (query.sort === "stars") {
      return b.githubStars - a.githubStars;
    }
    if (query.sort === "created") {
      return b.createdAt.localeCompare(a.createdAt);
    }
    const aTime = a.githubUpdatedAt ?? a.updatedAt;
    const bTime = b.githubUpdatedAt ?? b.updatedAt;
    return bTime.localeCompare(aTime);
  });

  return {
    projects: sorted,
    availableNotes: notesRaw.map((n) => ({
      id: n.id,
      title: n.title,
      updatedAt: n.updatedAt.toISOString(),
    })),
    availableFiles: filesRaw.map((f) => ({
      id: f.id,
      displayTitle: f.title?.trim() || f.originalName,
      mimeType: f.mimeType,
      sizeBytes: f.sizeBytes,
    })),
    allLanguages: Array.from(langSet).sort((a, b) => a.localeCompare(b)),
    githubStatus,
  };
}

export async function createUserProject(
  userId: string,
  input: CreateProjectInput,
) {
  return prisma.project.create({
    data: {
      userId,
      name: input.name,
      description: input.description || null,
      personalNotes: input.personalNotes || null,
      status: input.status,
      isPinned: input.isPinned,
      techStack: normalizeTechStack(input.techStack),
      liveUrl: input.liveUrl?.trim() || null,
      startsAt: parseDueDateInput(input.startDate),
      completedAt: parseDueDateInput(input.completionDate),
      githubRepoFullName: input.githubRepoFullName?.trim() || null,
      githubRepoUrl: input.githubRepoUrl?.trim() || null,
      githubRepoDescription: input.githubRepoDescription?.trim() || null,
      githubPrimaryLanguage: input.githubPrimaryLanguage?.trim() || null,
    },
  });
}

export async function updateUserProject(
  userId: string,
  projectId: string,
  input: UpdateProjectInput,
) {
  return prisma.$transaction(async (tx) => {
    const existing = await tx.project.findUnique({
      where: { id: projectId },
      select: { id: true, userId: true, deletedAt: true },
    });
    if (!existing || existing.deletedAt) {
      throw new ProjectNotFoundError();
    }
    assertUserOwnership(existing.userId, userId);

    return tx.project.update({
      where: { id: projectId },
      data: {
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.description !== undefined
          ? { description: input.description || null }
          : {}),
        ...(input.personalNotes !== undefined
          ? { personalNotes: input.personalNotes || null }
          : {}),
        ...(input.status !== undefined ? { status: input.status } : {}),
        ...(input.isPinned !== undefined ? { isPinned: input.isPinned } : {}),
        ...(input.techStack !== undefined
          ? { techStack: normalizeTechStack(input.techStack) }
          : {}),
        ...(input.liveUrl !== undefined
          ? { liveUrl: input.liveUrl?.trim() || null }
          : {}),
        ...(input.startDate !== undefined
          ? { startsAt: parseDueDateInput(input.startDate) }
          : {}),
        ...(input.completionDate !== undefined
          ? { completedAt: parseDueDateInput(input.completionDate) }
          : {}),
        ...(input.githubRepoFullName !== undefined
          ? { githubRepoFullName: input.githubRepoFullName?.trim() || null }
          : {}),
        ...(input.githubRepoUrl !== undefined
          ? { githubRepoUrl: input.githubRepoUrl?.trim() || null }
          : {}),
        ...(input.githubRepoDescription !== undefined
          ? {
              githubRepoDescription:
                input.githubRepoDescription?.trim() || null,
            }
          : {}),
        ...(input.githubPrimaryLanguage !== undefined
          ? {
              githubPrimaryLanguage:
                input.githubPrimaryLanguage?.trim() || null,
            }
          : {}),
      },
    });
  });
}

export async function deleteUserProject(userId: string, projectId: string) {
  await prisma.$transaction(async (tx) => {
    const existing = await tx.project.findUnique({
      where: { id: projectId },
      select: { id: true, userId: true, deletedAt: true },
    });
    if (!existing || existing.deletedAt) {
      throw new ProjectNotFoundError();
    }
    assertUserOwnership(existing.userId, userId);

    await tx.noteLink.deleteMany({
      where: { userId, targetType: "PROJECT", targetId: projectId },
    });
    await tx.fileAttachment.deleteMany({
      where: { userId, targetType: "PROJECT", targetId: projectId },
    });
    await tx.project.update({
      where: { id: projectId },
      data: { deletedAt: new Date(), isPinned: false },
    });
  });
}

export async function linkDocumentationToProject(
  userId: string,
  projectId: string,
  kind: "NOTE" | "FILE",
  targetId: string,
) {
  await prisma.$transaction(async (tx) => {
    const project = await tx.project.findUnique({
      where: { id: projectId },
      select: { id: true, userId: true, deletedAt: true },
    });
    if (!project || project.deletedAt) {
      throw new ProjectNotFoundError();
    }
    assertUserOwnership(project.userId, userId);

    if (kind === "NOTE") {
      const note = await tx.note.findUnique({
        where: { id: targetId },
        select: { id: true, userId: true, deletedAt: true },
      });
      if (!note || note.deletedAt) throw new Error("Note not found.");
      assertUserOwnership(note.userId, userId);

      await tx.noteLink.upsert({
        where: {
          noteId_targetType_targetId: {
            noteId: targetId,
            targetType: "PROJECT",
            targetId: projectId,
          },
        },
        create: {
          userId,
          noteId: targetId,
          targetType: "PROJECT",
          targetId: projectId,
        },
        update: {},
      });
    } else {
      const file = await tx.fileAsset.findUnique({
        where: { id: targetId },
        select: { id: true, userId: true, deletedAt: true },
      });
      if (!file || file.deletedAt) throw new Error("Resource file not found.");
      assertUserOwnership(file.userId, userId);

      await tx.fileAttachment.upsert({
        where: {
          fileAssetId_targetType_targetId: {
            fileAssetId: targetId,
            targetType: "PROJECT",
            targetId: projectId,
          },
        },
        create: {
          userId,
          fileAssetId: targetId,
          targetType: "PROJECT",
          targetId: projectId,
        },
        update: {},
      });
    }
  });
}

export async function unlinkDocumentationFromProject(
  userId: string,
  projectId: string,
  kind: "NOTE" | "FILE",
  targetId: string,
) {
  if (kind === "NOTE") {
    await prisma.noteLink.deleteMany({
      where: {
        userId,
        noteId: targetId,
        targetType: "PROJECT",
        targetId: projectId,
      },
    });
  } else {
    await prisma.fileAttachment.deleteMany({
      where: {
        userId,
        fileAssetId: targetId,
        targetType: "PROJECT",
        targetId: projectId,
      },
    });
  }
}
