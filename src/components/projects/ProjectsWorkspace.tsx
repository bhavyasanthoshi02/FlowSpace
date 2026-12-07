"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useSearchParams } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  ArrowLeft,
  Download,
  ExternalLink,
  FileText,
  FolderGit2,
  GitBranch,
  GitFork,
  Pin,
  RefreshCw,
  Search,
  Star,
  Trash2,
  X,
} from "lucide-react";
import type {
  DiscoveredGitHubRepo,
  GitHubStatus,
  LinkedFileRef,
  LinkedNoteRef,
  ProjectItem,
} from "@/lib/projects/service";
import type {
  ProjectSortValue,
  ProjectStatusValue,
} from "@/lib/projects/validation";
import styles from "./ProjectsWorkspace.module.css";

interface ProjectsResponse {
  projects: ProjectItem[];
  availableNotes: LinkedNoteRef[];
  availableFiles: LinkedFileRef[];
  allLanguages: string[];
  githubStatus: GitHubStatus;
}

const STATUS_LABELS: Record<ProjectStatusValue, string> = {
  ACTIVE: "Active",
  COMPLETED: "Completed",
  ON_HOLD: "On Hold",
  ARCHIVED: "Archived",
};

function formatDateShort(iso: string | null): string {
  if (!iso) return "";
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(new Date(iso));
}

export function ProjectsWorkspace() {
  const queryClient = useQueryClient();
  const searchParams = useSearchParams();

  const [profileInput, setProfileInput] = useState("");
  const [showImportPanel, setShowImportPanel] = useState(false);
  const [selectedRepoIds, setSelectedRepoIds] = useState<ReadonlySet<string>>(
    () => new Set(),
  );

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<ProjectStatusValue | "">("");
  const [languageFilter, setLanguageFilter] = useState("");
  const [sort, setSort] = useState<ProjectSortValue>("updated");

  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(
    null,
  );
  const [personalStatus, setPersonalStatus] =
    useState<ProjectStatusValue>("ACTIVE");
  const [personalNotes, setPersonalNotes] = useState("");
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [showDisconnectModal, setShowDisconnectModal] = useState(false);
  const [linkNoteId, setLinkNoteId] = useState("");
  const [linkFileId, setLinkFileId] = useState("");

  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  useEffect(() => {
    const gh = searchParams.get("github");
    if (gh === "connected") {
      setShowImportPanel(true);
      setFeedback({
        type: "success",
        text: "GitHub connected via OAuth. Select repositories below to import.",
      });
    } else if (gh === "denied") {
      setFeedback({ type: "error", text: "GitHub authorization was cancelled." });
    } else if (gh === "invalid_state" || gh === "error") {
      setFeedback({
        type: "error",
        text: "Unable to complete GitHub OAuth. Please try again.",
      });
    }
  }, [searchParams]);

  const projectsQuery = useQuery<ProjectsResponse>({
    queryKey: ["projects", search.trim(), statusFilter, languageFilter, sort],
    queryFn: async () => {
      const params = new URLSearchParams({ sort });
      if (search.trim()) params.set("search", search.trim());
      if (statusFilter) params.set("status", statusFilter);
      if (languageFilter) params.set("language", languageFilter);

      const res = await fetch(`/api/projects?${params.toString()}`);
      const data = (await res.json()) as ProjectsResponse & { error?: string };
      if (!res.ok) throw new Error(data.error ?? "Unable to load projects.");
      return data;
    },
  });

  const githubStatus = projectsQuery.data?.githubStatus ?? {
    oauthConfigured: false,
    connected: false,
    connectionType: null,
    username: null,
    avatarUrl: null,
    profileUrl: null,
    bio: null,
    publicRepoCount: 0,
    lastSyncedAt: null,
  };

  const reposQuery = useQuery<{ repos: DiscoveredGitHubRepo[] }>({
    queryKey: ["github-repos", githubStatus.username],
    enabled: githubStatus.connected && showImportPanel,
    queryFn: async () => {
      const res = await fetch("/api/integrations/github/repos");
      const data = (await res.json()) as {
        repos?: DiscoveredGitHubRepo[];
        error?: string;
      };
      if (!res.ok) {
        throw new Error(data.error ?? "Unable to discover repositories.");
      }
      return { repos: data.repos ?? [] };
    },
  });

  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: ["projects"] });
    void queryClient.invalidateQueries({ queryKey: ["github-repos"] });
  };

  const connectPublicMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch("/api/integrations/github/profile", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ profileInput }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error ?? "Unable to connect profile.");
    },
    onSuccess: () => {
      setProfileInput("");
      setShowImportPanel(true);
      setFeedback({
        type: "success",
        text: "GitHub profile connected. Select repositories below to import.",
      });
      refresh();
    },
    onError: (err: Error) => setFeedback({ type: "error", text: err.message }),
  });

  const importMutation = useMutation({
    mutationFn: async (payload: { repoIds?: string[]; importAll?: boolean }) => {
      const res = await fetch("/api/projects/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as {
        importedCount?: number;
        updatedCount?: number;
        error?: string;
      };
      if (!res.ok) throw new Error(data.error ?? "Unable to import repos.");
      return data;
    },
    onSuccess: (data) => {
      setSelectedRepoIds(new Set());
      setShowImportPanel(false);
      setFeedback({
        type: "success",
        text: `Imported ${data.importedCount ?? 0} new ${data.importedCount === 1 ? "repository" : "repositories"}${data.updatedCount ? ` and refreshed ${data.updatedCount} existing` : ""}.`,
      });
      refresh();
    },
    onError: (err: Error) => setFeedback({ type: "error", text: err.message }),
  });

  const syncMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch("/api/projects/sync", { method: "POST" });
      const data = (await res.json()) as {
        syncedCount?: number;
        unavailableCount?: number;
        newReposAvailable?: number;
        error?: string;
      };
      if (!res.ok) throw new Error(data.error ?? "Sync failed.");
      return data;
    },
    onSuccess: (data) => {
      setFeedback({
        type: "success",
        text: `Synced ${data.syncedCount ?? 0} imported repositories.${data.newReposAvailable ? ` ${data.newReposAvailable} additional repositories available to import.` : ""}${data.unavailableCount ? ` ${data.unavailableCount} marked unavailable on GitHub.` : ""}`,
      });
      refresh();
    },
    onError: (err: Error) => setFeedback({ type: "error", text: err.message }),
  });

  const disconnectMutation = useMutation({
    mutationFn: async (deleteProjects: boolean) => {
      const res = await fetch("/api/integrations/github/disconnect", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ deleteProjects }),
      });
      const data = (await res.json()) as {
        deletedProjectsCount?: number;
        error?: string;
      };
      if (!res.ok) throw new Error(data.error ?? "Unable to disconnect GitHub.");
      return { deleteProjects, deletedProjectsCount: data.deletedProjectsCount ?? 0 };
    },
    onSuccess: (data) => {
      setShowDisconnectModal(false);
      setShowImportPanel(false);
      if (data.deleteProjects) {
        setSelectedProjectId(null);
        setFeedback({
          type: "success",
          text: `GitHub disconnected and removed ${data.deletedProjectsCount} ${data.deletedProjectsCount === 1 ? "project" : "projects"} from Flowspace.`,
        });
      } else {
        setFeedback({
          type: "success",
          text: "GitHub profile disconnected. Your existing Flowspace projects were kept.",
        });
      }
      refresh();
    },
    onError: (err: Error) => setFeedback({ type: "error", text: err.message }),
  });

  const savePersonalMutation = useMutation({
    mutationFn: async (payload: {
      id: string;
      status: ProjectStatusValue;
      personalNotes: string;
    }) => {
      const res = await fetch(`/api/projects/${encodeURIComponent(payload.id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status: payload.status,
          personalNotes: payload.personalNotes,
        }),
      });
      if (!res.ok) throw new Error("Unable to save personal project details.");
    },
    onSuccess: () => {
      setFeedback({
        type: "success",
        text: "Personal status and notes saved.",
      });
      refresh();
    },
    onError: (err: Error) => setFeedback({ type: "error", text: err.message }),
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/projects/${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("Unable to remove project.");
    },
    onSuccess: () => {
      setConfirmDeleteId(null);
      setSelectedProjectId(null);
      setFeedback({
        type: "success",
        text: "Project removed from Flowspace (your GitHub repository was not affected).",
      });
      refresh();
    },
  });

  const linkDocMutation = useMutation({
    mutationFn: async (payload: {
      projectId: string;
      kind: "NOTE" | "FILE";
      targetId: string;
    }) => {
      const res = await fetch(
        `/api/projects/${encodeURIComponent(payload.projectId)}/links`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            kind: payload.kind,
            targetId: payload.targetId,
          }),
        },
      );
      if (!res.ok) throw new Error("Unable to link documentation.");
    },
    onSuccess: () => {
      setLinkNoteId("");
      setLinkFileId("");
      refresh();
    },
  });

  const unlinkDocMutation = useMutation({
    mutationFn: async (payload: {
      projectId: string;
      kind: "NOTE" | "FILE";
      targetId: string;
    }) => {
      const res = await fetch(
        `/api/projects/${encodeURIComponent(payload.projectId)}/links?kind=${payload.kind}&targetId=${encodeURIComponent(payload.targetId)}`,
        { method: "DELETE" },
      );
      if (!res.ok) throw new Error("Unable to remove link.");
    },
    onSuccess: () => refresh(),
  });

  const projects = projectsQuery.data?.projects ?? [];
  const availableNotes = projectsQuery.data?.availableNotes ?? [];
  const availableFiles = projectsQuery.data?.availableFiles ?? [];
  const allLanguages = projectsQuery.data?.allLanguages ?? [];
  const selectedProject =
    projects.find((p) => p.id === selectedProjectId) ?? null;

  useEffect(() => {
    if (selectedProject) {
      setPersonalStatus(selectedProject.status);
      setPersonalNotes(selectedProject.personalNotes ?? "");
    }
  }, [selectedProject]);

  function handleConnectSubmit(e: FormEvent) {
    e.preventDefault();
    if (!profileInput.trim()) return;
    setFeedback(null);
    connectPublicMutation.mutate();
  }

  function toggleRepoSelection(id: string) {
    setSelectedRepoIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  return (
    <section className={styles.workspace} aria-label="My Projects workspace">
      {!githubStatus.connected ? (
        <div className={styles.connectCard}>
          <div className={styles.connectHeader}>
            <div className={styles.iconWrap} aria-hidden="true">
              <FolderGit2 size={22} strokeWidth={1.8} />
            </div>
            <div>
              <h2 className={styles.heading}>Connect your GitHub profile</h2>
              <p className={styles.subtext}>
                Enter your public GitHub username or profile URL to
                automatically discover and import your repositories into
                Flowspace.
              </p>
            </div>
          </div>

          <form onSubmit={handleConnectSubmit} className={styles.connectForm}>
            <input
              type="text"
              className={`${styles.input} ${styles.inputFlex}`}
              placeholder="GitHub username or URL (e.g. octocat or https://github.com/octocat)"
              aria-label="GitHub username or profile URL"
              value={profileInput}
              onChange={(e) => setProfileInput(e.target.value)}
              disabled={connectPublicMutation.isPending}
            />
            <button
              type="submit"
              className={styles.primaryButton}
              disabled={connectPublicMutation.isPending}
            >
              {connectPublicMutation.isPending
                ? "Connecting..."
                : "Connect Profile"}
            </button>
            {githubStatus.oauthConfigured ? (
              <a
                href="/api/integrations/github/connect"
                className={styles.secondaryButton}
              >
                Connect with GitHub OAuth (private repos)
              </a>
            ) : null}
          </form>
        </div>
      ) : (
        <div className={styles.profileCard}>
          <div className={styles.profileRow}>
            <div className={styles.profileInfo}>
              {githubStatus.avatarUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={githubStatus.avatarUrl}
                  alt={`${githubStatus.username} avatar`}
                  className={styles.avatar}
                />
              ) : null}
              <div>
                <div className={styles.inlineRow}>
                  <h2 className={styles.heading}>@{githubStatus.username}</h2>
                  <span className={`${styles.pill} ${styles.pillSage}`}>
                    {githubStatus.connectionType === "oauth"
                      ? "OAuth Connected"
                      : "Public Profile"}
                  </span>
                </div>
                {githubStatus.bio ? (
                  <p className={styles.subtext}>{githubStatus.bio}</p>
                ) : null}
                <div className={styles.profileMeta}>
                  {githubStatus.profileUrl ? (
                    <a
                      href={githubStatus.profileUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={styles.extLink}
                    >
                      View on GitHub <ExternalLink size={11} />
                    </a>
                  ) : null}
                  <span>{githubStatus.publicRepoCount} public repos</span>
                  {githubStatus.lastSyncedAt ? (
                    <span>
                      Last synced {formatDateShort(githubStatus.lastSyncedAt)}
                    </span>
                  ) : null}
                </div>
              </div>
            </div>

            <div className={styles.inlineRow}>
              <button
                type="button"
                className={styles.primaryButton}
                onClick={() => setShowImportPanel((prev) => !prev)}
              >
                <Download size={15} />
                {showImportPanel ? "Close Import" : "Import Repositories"}
              </button>
              <button
                type="button"
                className={styles.secondaryButton}
                disabled={syncMutation.isPending}
                onClick={() => syncMutation.mutate()}
              >
                <RefreshCw size={14} />
                {syncMutation.isPending ? "Syncing..." : "Sync GitHub"}
              </button>
              <button
                type="button"
                className={styles.secondaryButton}
                onClick={() => setShowDisconnectModal(true)}
              >
                Disconnect
              </button>
            </div>
          </div>
        </div>
      )}

      {feedback ? (
        <div
          role={feedback.type === "error" ? "alert" : "status"}
          className={
            feedback.type === "error"
              ? styles.bannerError
              : styles.bannerSuccess
          }
        >
          {feedback.text}
        </div>
      ) : null}

      {githubStatus.connected && showImportPanel ? (
        <div className={styles.importCard}>
          <div className={styles.profileRow}>
            <div>
              <h3 className={styles.projectName}>Discover & Import Repositories</h3>
              <p className={styles.subtext}>
                Select repositories to import into Flowspace. Already-imported
                repositories are deduplicated automatically.
              </p>
            </div>
            <div className={styles.inlineRow}>
              <button
                type="button"
                className={styles.secondaryButton}
                disabled={
                  selectedRepoIds.size === 0 || importMutation.isPending
                }
                onClick={() =>
                  importMutation.mutate({
                    repoIds: Array.from(selectedRepoIds),
                  })
                }
              >
                Import selected ({selectedRepoIds.size})
              </button>
              <button
                type="button"
                className={styles.primaryButton}
                disabled={
                  (reposQuery.data?.repos.length ?? 0) === 0 ||
                  importMutation.isPending
                }
                onClick={() => importMutation.mutate({ importAll: true })}
              >
                {importMutation.isPending ? "Importing..." : "Import all"}
              </button>
            </div>
          </div>

          {reposQuery.isLoading ? (
            <p className={styles.subtext}>Discovering repositories...</p>
          ) : reposQuery.isError ? (
            <div role="alert" className={styles.bannerError}>
              {reposQuery.error instanceof Error
                ? reposQuery.error.message
                : "Unable to fetch repositories."}
            </div>
          ) : (
            <div className={styles.repoList}>
              {(reposQuery.data?.repos ?? []).map((repo) => (
                <div key={repo.id} className={styles.repoRow}>
                  <label className={styles.repoCheckLabel}>
                    <input
                      type="checkbox"
                      checked={selectedRepoIds.has(repo.id)}
                      onChange={() => toggleRepoSelection(repo.id)}
                    />
                    <div>
                      <div className={styles.inlineRow}>
                        <span className={styles.projectName}>{repo.name}</span>
                        {repo.primaryLanguage ? (
                          <span className={styles.pill}>
                            {repo.primaryLanguage}
                          </span>
                        ) : null}
                        {repo.alreadyImported ? (
                          <span className={`${styles.pill} ${styles.pillSage}`}>
                            Imported
                          </span>
                        ) : null}
                      </div>
                      {repo.description ? (
                        <p className={styles.subtext}>{repo.description}</p>
                      ) : null}
                    </div>
                  </label>
                  <div className={styles.statsRow}>
                    <span className={styles.statItem}>
                      <Star size={12} /> {repo.stars}
                    </span>
                    <span className={styles.statItem}>
                      <GitFork size={12} /> {repo.forks}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : null}

      {selectedProject ? (
        <article className={styles.detailCard} aria-label="Project details">
          <div className={styles.projectHeader}>
            <div className={styles.inlineRow}>
              <button
                type="button"
                className={styles.secondaryButton}
                onClick={() => setSelectedProjectId(null)}
              >
                <ArrowLeft size={13} /> Back to projects
              </button>
              <h2 className={styles.heading}>{selectedProject.name}</h2>
              <span className={`${styles.pill} ${styles.pillApricot}`}>
                {STATUS_LABELS[selectedProject.status]}
              </span>
              {selectedProject.githubUnavailable ? (
                <span className={styles.pill}>
                  <AlertTriangle size={11} /> Unavailable on GitHub
                </span>
              ) : null}
            </div>

            {confirmDeleteId === selectedProject.id ? (
              <div className={styles.inlineRow}>
                <button
                  type="button"
                  className={styles.dangerButton}
                  onClick={() => deleteMutation.mutate(selectedProject.id)}
                >
                  Confirm remove
                </button>
                <button
                  type="button"
                  className={styles.secondaryButton}
                  onClick={() => setConfirmDeleteId(null)}
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                type="button"
                className={styles.secondaryButton}
                onClick={() => setConfirmDeleteId(selectedProject.id)}
              >
                <Trash2 size={13} /> Remove from Flowspace
              </button>
            )}
          </div>

          {selectedProject.description ? (
            <p className={styles.projectDesc}>{selectedProject.description}</p>
          ) : null}

          <div className={styles.statsRow}>
            {selectedProject.githubPrimaryLanguage ? (
              <span className={`${styles.pill} ${styles.pillSage}`}>
                {selectedProject.githubPrimaryLanguage}
              </span>
            ) : null}
            <span className={styles.statItem}>
              <Star size={13} /> {selectedProject.githubStars} stars
            </span>
            <span className={styles.statItem}>
              <GitFork size={13} /> {selectedProject.githubForks} forks
            </span>
            {selectedProject.githubDefaultBranch ? (
              <span className={styles.statItem}>
                <GitBranch size={13} /> {selectedProject.githubDefaultBranch}
              </span>
            ) : null}
            {selectedProject.githubUpdatedAt ? (
              <span>
                Updated {formatDateShort(selectedProject.githubUpdatedAt)}
              </span>
            ) : null}
            {selectedProject.githubRepoUrl ? (
              <a
                href={selectedProject.githubRepoUrl}
                target="_blank"
                rel="noopener noreferrer"
                className={styles.extLink}
              >
                Open on GitHub <ExternalLink size={12} />
              </a>
            ) : null}
          </div>

          {selectedProject.githubTopics.length > 0 ? (
            <div className={styles.pills}>
              {selectedProject.githubTopics.map((topic) => (
                <span key={topic} className={styles.pill}>
                  {topic}
                </span>
              ))}
            </div>
          ) : null}

          <div className={styles.linkBox}>
            <span className={styles.label}>
              Personal Status & Notes (preserved during GitHub sync)
            </span>
            <div className={styles.inlineRow}>
              <select
                aria-label="Personal project status"
                className={styles.select}
                value={personalStatus}
                onChange={(e) =>
                  setPersonalStatus(e.target.value as ProjectStatusValue)
                }
              >
                <option value="ACTIVE">Active</option>
                <option value="COMPLETED">Completed</option>
                <option value="ON_HOLD">On Hold</option>
                <option value="ARCHIVED">Archived</option>
              </select>
              <button
                type="button"
                className={styles.primaryButton}
                disabled={savePersonalMutation.isPending}
                onClick={() =>
                  savePersonalMutation.mutate({
                    id: selectedProject.id,
                    status: personalStatus,
                    personalNotes,
                  })
                }
              >
                {savePersonalMutation.isPending ? "Saving..." : "Save personal info"}
              </button>
            </div>
            <textarea
              className={styles.textarea}
              placeholder="Write personal project notes, roadmap items, or reflections..."
              value={personalNotes}
              onChange={(e) => setPersonalNotes(e.target.value)}
            />
          </div>

          <div className={styles.linkBox}>
            <span className={styles.label}>Linked Flowspace Notes & Resources</span>
            <div className={styles.pills}>
              {selectedProject.linkedNotes.map((note) => (
                <span key={note.id} className={`${styles.pill} ${styles.pillSage}`}>
                  <FileText size={11} /> {note.title}
                  <button
                    type="button"
                    aria-label={`Unlink ${note.title}`}
                    onClick={() =>
                      unlinkDocMutation.mutate({
                        projectId: selectedProject.id,
                        kind: "NOTE",
                        targetId: note.id,
                      })
                    }
                  >
                    <X size={11} />
                  </button>
                </span>
              ))}
              {selectedProject.linkedFiles.map((file) => (
                <span key={file.id} className={styles.pill}>
                  <a
                    href={`/api/files/${encodeURIComponent(file.id)}`}
                    className={styles.extLink}
                  >
                    {file.displayTitle}
                  </a>
                  <button
                    type="button"
                    aria-label={`Unlink ${file.displayTitle}`}
                    onClick={() =>
                      unlinkDocMutation.mutate({
                        projectId: selectedProject.id,
                        kind: "FILE",
                        targetId: file.id,
                      })
                    }
                  >
                    <X size={11} />
                  </button>
                </span>
              ))}
            </div>

            <div className={styles.inlineRow}>
              {availableNotes.length > 0 ? (
                <>
                  <select
                    aria-label="Link note"
                    className={styles.select}
                    value={linkNoteId}
                    onChange={(e) => setLinkNoteId(e.target.value)}
                  >
                    <option value="">Link a note...</option>
                    {availableNotes.map((n) => (
                      <option key={n.id} value={n.id}>
                        {n.title}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    className={styles.secondaryButton}
                    disabled={!linkNoteId}
                    onClick={() =>
                      linkDocMutation.mutate({
                        projectId: selectedProject.id,
                        kind: "NOTE",
                        targetId: linkNoteId,
                      })
                    }
                  >
                    Link note
                  </button>
                </>
              ) : null}

              {availableFiles.length > 0 ? (
                <>
                  <select
                    aria-label="Link resource file"
                    className={styles.select}
                    value={linkFileId}
                    onChange={(e) => setLinkFileId(e.target.value)}
                  >
                    <option value="">Link a resource file...</option>
                    {availableFiles.map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.displayTitle}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    className={styles.secondaryButton}
                    disabled={!linkFileId}
                    onClick={() =>
                      linkDocMutation.mutate({
                        projectId: selectedProject.id,
                        kind: "FILE",
                        targetId: linkFileId,
                      })
                    }
                  >
                    Link file
                  </button>
                </>
              ) : null}
            </div>
          </div>
        </article>
      ) : (
        <>
          <div className={styles.filtersRow}>
            <div className={styles.searchWrap}>
              <Search size={15} className={styles.searchIcon} aria-hidden="true" />
              <input
                type="search"
                className={styles.searchInput}
                placeholder="Search imported projects..."
                aria-label="Search projects"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>

            <select
              aria-label="Filter by language"
              className={styles.select}
              value={languageFilter}
              onChange={(e) => setLanguageFilter(e.target.value)}
            >
              <option value="">All languages</option>
              {allLanguages.map((lang) => (
                <option key={lang} value={lang}>
                  {lang}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by status"
              className={styles.select}
              value={statusFilter}
              onChange={(e) =>
                setStatusFilter(e.target.value as ProjectStatusValue | "")
              }
            >
              <option value="">All statuses</option>
              <option value="ACTIVE">Active</option>
              <option value="COMPLETED">Completed</option>
              <option value="ON_HOLD">On Hold</option>
              <option value="ARCHIVED">Archived</option>
            </select>

            <select
              aria-label="Sort projects"
              className={styles.select}
              value={sort}
              onChange={(e) => setSort(e.target.value as ProjectSortValue)}
            >
              <option value="updated">Recently updated</option>
              <option value="name">Name (A–Z)</option>
              <option value="stars">Most stars</option>
            </select>
          </div>

          {projectsQuery.isLoading ? (
            <div className={styles.emptyState}>Loading your projects...</div>
          ) : projects.length === 0 ? (
            <div className={styles.emptyState}>
              {githubStatus.connected
                ? 'No repositories imported yet. Click "Import Repositories" above to bring your GitHub projects into Flowspace.'
                : "Connect your GitHub profile above to automatically import your repositories."}
            </div>
          ) : (
            <div className={styles.projectList}>
              {projects.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  className={styles.projectCard}
                  onClick={() => setSelectedProjectId(p.id)}
                >
                  <div className={styles.projectHeader}>
                    <span className={styles.projectName}>{p.name}</span>
                    <div className={styles.pills}>
                      {p.isPinned ? (
                        <span className={styles.pill}>
                          <Pin size={11} />
                        </span>
                      ) : null}
                      <span className={`${styles.pill} ${styles.pillApricot}`}>
                        {STATUS_LABELS[p.status]}
                      </span>
                    </div>
                  </div>
                  {p.description ? (
                    <p className={styles.projectDesc}>{p.description}</p>
                  ) : null}
                  <div className={styles.statsRow}>
                    {p.githubPrimaryLanguage ? (
                      <span className={`${styles.pill} ${styles.pillSage}`}>
                        {p.githubPrimaryLanguage}
                      </span>
                    ) : null}
                    <span className={styles.statItem}>
                      <Star size={12} /> {p.githubStars}
                    </span>
                    <span className={styles.statItem}>
                      <GitFork size={12} /> {p.githubForks}
                    </span>
                    {p.githubUpdatedAt ? (
                      <span>Updated {formatDateShort(p.githubUpdatedAt)}</span>
                    ) : null}
                  </div>
                </button>
              ))}
            </div>
          )}
        </>
      )}
      {showDisconnectModal ? (
        <div
          className={styles.modalBackdrop}
          role="dialog"
          aria-modal="true"
          aria-labelledby="disconnect-github-title"
          onClick={() => {
            if (!disconnectMutation.isPending) setShowDisconnectModal(false);
          }}
        >
          <div
            className={styles.modalCard}
            onClick={(e) => e.stopPropagation()}
          >
            <h3 id="disconnect-github-title" className={styles.heading}>
              Disconnect GitHub profile?
            </h3>
            <p className={styles.subtext}>
              Choose whether to keep your existing projects in Flowspace or
              delete all of them from your workspace. Your repositories on
              GitHub will never be affected.
            </p>
            <div className={styles.modalActions}>
              <button
                type="button"
                className={styles.primaryButton}
                disabled={disconnectMutation.isPending}
                onClick={() => disconnectMutation.mutate(false)}
              >
                {disconnectMutation.isPending
                  ? "Disconnecting..."
                  : "Disconnect & Keep Projects"}
              </button>
              <button
                type="button"
                className={styles.dangerButton}
                disabled={disconnectMutation.isPending}
                onClick={() => disconnectMutation.mutate(true)}
              >
                {disconnectMutation.isPending
                  ? "Removing..."
                  : "Disconnect & Delete All Projects"}
              </button>
              <button
                type="button"
                className={styles.secondaryButton}
                disabled={disconnectMutation.isPending}
                onClick={() => setShowDisconnectModal(false)}
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </section>
  );
}
