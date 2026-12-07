"use client";

import { useState, type FormEvent } from "react";
import { DatePicker } from "@/components/common/DatePicker";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ExternalLink,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Trash2,
} from "lucide-react";
import type {
  CodingProblemItem,
  CodingProfileItem,
  CodingProgressSummary,
} from "@/lib/coding/service";
import type {
  CodingPlatformValue,
  ProblemDifficultyValue,
  ProblemSortValue,
  ProblemStatusValue,
  ProfilePlatformValue,
} from "@/lib/coding/validation";
import styles from "./CompetitiveCodingWorkspace.module.css";

interface CodingDashboardResponse {
  profiles: {
    LEETCODE: CodingProfileItem | null;
    CODECHEF: CodingProfileItem | null;
  };
  problems: CodingProblemItem[];
  progress: CodingProgressSummary;
}

const PLATFORM_LABELS: Record<CodingPlatformValue, string> = {
  LEETCODE: "LeetCode",
  CODECHEF: "CodeChef",
  OTHER: "Other",
};

const DIFFICULTY_LABELS: Record<ProblemDifficultyValue, string> = {
  EASY: "Easy",
  MEDIUM: "Medium",
  HARD: "Hard",
};

const STATUS_LABELS: Record<ProblemStatusValue, string> = {
  TODO: "Not Started",
  ATTEMPTED: "Attempted",
  SOLVED: "Solved",
};

export function CompetitiveCodingWorkspace({
  initialData,
}: {
  initialData?: CodingDashboardResponse;
} = {}) {
  const queryClient = useQueryClient();

  const [activeTab, setActiveTab] = useState<"overview" | "tracker">(
    "overview",
  );
  const [lcInput, setLcInput] = useState("");
  const [ccInput, setCcInput] = useState("");

  const [search, setSearch] = useState("");
  const [platformFilter, setPlatformFilter] = useState<
    CodingPlatformValue | ""
  >("");
  const [difficultyFilter, setDifficultyFilter] = useState<
    ProblemDifficultyValue | ""
  >("");
  const [statusFilter, setStatusFilter] = useState<ProblemStatusValue | "">("");
  const [sort, setSort] = useState<ProblemSortValue>("recent");

  const [showProblemForm, setShowProblemForm] = useState(false);
  const [editingProblem, setEditingProblem] =
    useState<CodingProblemItem | null>(null);
  const [title, setTitle] = useState("");
  const [platform, setPlatform] = useState<CodingPlatformValue>("LEETCODE");
  const [problemUrl, setProblemUrl] = useState("");
  const [difficulty, setDifficulty] =
    useState<ProblemDifficultyValue>("MEDIUM");
  const [status, setStatus] = useState<ProblemStatusValue>("TODO");
  const [solvedDate, setSolvedDate] = useState("");
  const [notes, setNotes] = useState("");
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const isDefaultQuery =
    !search.trim() &&
    !platformFilter &&
    !difficultyFilter &&
    !statusFilter &&
    sort === "recent";

  const dashboardQuery = useQuery<CodingDashboardResponse>({
    queryKey: [
      "coding-dashboard",
      search.trim(),
      platformFilter,
      difficultyFilter,
      statusFilter,
      sort,
    ],
    initialData: isDefaultQuery ? initialData : undefined,
    queryFn: async () => {
      const params = new URLSearchParams({ sort });
      if (search.trim()) params.set("search", search.trim());
      if (platformFilter) params.set("platform", platformFilter);
      if (difficultyFilter) params.set("difficulty", difficultyFilter);
      if (statusFilter) params.set("status", statusFilter);

      const res = await fetch(`/api/coding?${params.toString()}`);
      const data = (await res.json()) as CodingDashboardResponse & {
        error?: string;
      };
      if (!res.ok) throw new Error(data.error ?? "Unable to load coding data.");
      return data;
    },
  });

  const refresh = () =>
    void queryClient.invalidateQueries({ queryKey: ["coding-dashboard"] });

  const connectProfileMutation = useMutation({
    mutationFn: async (payload: {
      platform: ProfilePlatformValue;
      profileInput: string;
    }) => {
      const res = await fetch("/api/coding/profiles", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error ?? "Unable to connect profile.");
      return payload.platform;
    },
    onSuccess: (plat) => {
      if (plat === "LEETCODE") setLcInput("");
      else setCcInput("");
      setFeedback({
        type: "success",
        text: `${PLATFORM_LABELS[plat]} profile synced.`,
      });
      refresh();
    },
    onError: (err: Error) => setFeedback({ type: "error", text: err.message }),
  });

  const disconnectProfileMutation = useMutation({
    mutationFn: async (plat: ProfilePlatformValue) => {
      const res = await fetch(`/api/coding/profiles?platform=${plat}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("Unable to disconnect profile.");
      return plat;
    },
    onSuccess: (plat) => {
      setFeedback({
        type: "success",
        text: `${PLATFORM_LABELS[plat]} profile disconnected.`,
      });
      refresh();
    },
  });

  const saveProblemMutation = useMutation({
    mutationFn: async () => {
      const url = editingProblem
        ? `/api/coding/problems/${encodeURIComponent(editingProblem.id)}`
        : "/api/coding/problems";
      const method = editingProblem ? "PATCH" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          platform,
          problemUrl: problemUrl.trim() || null,
          difficulty,
          status,
          notes: notes.trim() || null,
          solvedDate: solvedDate || null,
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error ?? "Unable to save problem.");
    },
    onSuccess: () => {
      setShowProblemForm(false);
      setEditingProblem(null);
      setFeedback({ type: "success", text: "Problem saved." });
      refresh();
    },
    onError: (err: Error) => setFeedback({ type: "error", text: err.message }),
  });

  const updateStatusMutation = useMutation({
    mutationFn: async (payload: { id: string; status: ProblemStatusValue }) => {
      const res = await fetch(
        `/api/coding/problems/${encodeURIComponent(payload.id)}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ status: payload.status }),
        },
      );
      if (!res.ok) throw new Error("Unable to update problem status.");
    },
    onSuccess: () => refresh(),
    onError: (err: Error) => setFeedback({ type: "error", text: err.message }),
  });

  const deleteProblemMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/coding/problems/${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("Unable to delete problem.");
    },
    onSuccess: () => {
      setConfirmDeleteId(null);
      setFeedback({ type: "success", text: "Problem deleted." });
      refresh();
    },
  });

  function openNewProblemForm() {
    setEditingProblem(null);
    setTitle("");
    setPlatform("LEETCODE");
    setProblemUrl("");
    setDifficulty("MEDIUM");
    setStatus("TODO");
    setSolvedDate("");
    setNotes("");
    setShowProblemForm(true);
  }

  function openEditProblemForm(item: CodingProblemItem) {
    setEditingProblem(item);
    setTitle(item.title);
    setPlatform(item.platform);
    setProblemUrl(item.problemUrl ?? "");
    setDifficulty(item.difficulty);
    setStatus(item.status);
    setSolvedDate(item.solvedDate ?? "");
    setNotes(item.notes ?? "");
    setShowProblemForm(true);
  }

  function handleProblemSubmit(e: FormEvent) {
    e.preventDefault();
    setFeedback(null);
    saveProblemMutation.mutate();
  }

  const lcProfile = dashboardQuery.data?.profiles.LEETCODE ?? null;
  const ccProfile = dashboardQuery.data?.profiles.CODECHEF ?? null;
  const problems = dashboardQuery.data?.problems ?? [];
  const progress = dashboardQuery.data?.progress ?? {
    trackedTotal: 0,
    trackedSolved: 0,
    byDifficulty: { EASY: 0, MEDIUM: 0, HARD: 0 },
    byPlatform: { LEETCODE: 0, CODECHEF: 0, OTHER: 0 },
    monthlyActivity: [],
  };

  return (
    <section className={styles.workspace} aria-label="Competitive coding">
      <div className={styles.topBar}>
        <div className={styles.tabs} role="tablist" aria-label="Coding views">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "overview"}
            className={[
              styles.tab,
              activeTab === "overview" ? styles.tabActive : "",
            ]
              .filter(Boolean)
              .join(" ")}
            onClick={() => setActiveTab("overview")}
          >
            Overview
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "tracker"}
            className={[
              styles.tab,
              activeTab === "tracker" ? styles.tabActive : "",
            ]
              .filter(Boolean)
              .join(" ")}
            onClick={() => setActiveTab("tracker")}
          >
            Problem Tracker
            <span className={styles.tabCount}>{progress.trackedTotal}</span>
          </button>
        </div>
      </div>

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

      {activeTab === "overview" ? (
        <>
          {/* Compact 3-Metric Overview Strip */}
          <div className={styles.kpiStrip} aria-label="Key metrics">
            <div className={styles.kpiCell}>
              <span className={styles.kpiLabel}>LeetCode Solved</span>
              {lcProfile?.problemsSolved !== null &&
              lcProfile?.problemsSolved !== undefined ? (
                <span className={styles.kpiValue}>
                  {lcProfile.problemsSolved.toLocaleString()}
                </span>
              ) : (
                <span className={styles.kpiUnavailable}>
                  {lcProfile ? "Unavailable" : "Not connected"}
                </span>
              )}
              <span className={styles.kpiSub}>
                {lcProfile?.rating
                  ? `Contest rating ${lcProfile.rating.toLocaleString()}`
                  : "Public LeetCode profile"}
              </span>
            </div>

            <div className={styles.kpiCell}>
              <span className={styles.kpiLabel}>CodeChef Rating</span>
              {ccProfile?.rating !== null && ccProfile?.rating !== undefined ? (
                <span className={styles.kpiValue}>
                  {ccProfile.rating.toLocaleString()}
                </span>
              ) : (
                <span className={styles.kpiUnavailable}>
                  {ccProfile ? "Unavailable via API" : "Not connected"}
                </span>
              )}
              <span className={styles.kpiSub}>
                {progress.byPlatform.CODECHEF} tracked solved in Flowspace
              </span>
            </div>

            <div className={styles.kpiCell}>
              <span className={styles.kpiLabel}>Flowspace Problem Tracker</span>
              <span className={styles.kpiValue}>
                {progress.trackedSolved}
              </span>
              <span className={styles.kpiSub}>
                of {progress.trackedTotal} tracked problems solved
              </span>
            </div>
          </div>

          {/* Dedicated Platform Panels */}
          <div className={styles.section}>
            <h2 className={styles.sectionHeading}>Connected Platforms</h2>
            <div className={styles.platformsGrid}>
              {/* LeetCode */}
              <div className={styles.platformPanel}>
                <div className={styles.panelHeader}>
                  <div className={styles.panelIdentity}>
                    {lcProfile?.avatarUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={lcProfile.avatarUrl}
                        alt={`${lcProfile.username} avatar`}
                        className={styles.avatar}
                      />
                    ) : null}
                    <div>
                      <h3 className={styles.panelTitle}>LeetCode</h3>
                      {lcProfile ? (
                        <a
                          href={lcProfile.profileUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className={styles.extLink}
                        >
                          @{lcProfile.username} <ExternalLink size={11} />
                        </a>
                      ) : (
                        <span className={styles.noteText}>Not connected</span>
                      )}
                    </div>
                  </div>
                  {lcProfile ? (
                    <div className={styles.inlineRow}>
                      <button
                        type="button"
                        className={styles.secondaryButton}
                        disabled={connectProfileMutation.isPending}
                        onClick={() =>
                          connectProfileMutation.mutate({
                            platform: "LEETCODE",
                            profileInput: lcProfile.username,
                          })
                        }
                      >
                        <RefreshCw size={12} /> Sync
                      </button>
                      <button
                        type="button"
                        className={styles.secondaryButton}
                        onClick={() => disconnectProfileMutation.mutate("LEETCODE")}
                      >
                        Disconnect
                      </button>
                    </div>
                  ) : null}
                </div>

                {lcProfile ? (
                  <div className={styles.metricList}>
                    <div className={styles.metricItem}>
                      <span className={styles.metricLabel}>Problems Solved</span>
                      {lcProfile.problemsSolved !== null ? (
                        <span className={styles.metricValue}>
                          {lcProfile.problemsSolved.toLocaleString()}
                        </span>
                      ) : (
                        <span className={styles.metricMuted}>Unavailable</span>
                      )}
                    </div>
                    <div className={styles.metricItem}>
                      <span className={styles.metricLabel}>Contest Rating</span>
                      {lcProfile.rating !== null ? (
                        <span className={styles.metricValue}>
                          {lcProfile.rating.toLocaleString()}
                        </span>
                      ) : (
                        <span className={styles.metricMuted}>Unavailable</span>
                      )}
                    </div>
                    <div className={styles.metricItem}>
                      <span className={styles.metricLabel}>Global Rank</span>
                      {lcProfile.globalRank !== null ? (
                        <span className={styles.metricValue}>
                          #{lcProfile.globalRank.toLocaleString()}
                        </span>
                      ) : (
                        <span className={styles.metricMuted}>Unavailable</span>
                      )}
                    </div>
                    <div className={styles.metricItem}>
                      <span className={styles.metricLabel}>Contests Attended</span>
                      {lcProfile.contestsAttended !== null ? (
                        <span className={styles.metricValue}>
                          {lcProfile.contestsAttended}
                        </span>
                      ) : (
                        <span className={styles.metricMuted}>Unavailable</span>
                      )}
                    </div>
                  </div>
                ) : (
                  <form
                    className={styles.inlineRow}
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (!lcInput.trim()) return;
                      connectProfileMutation.mutate({
                        platform: "LEETCODE",
                        profileInput: lcInput,
                      });
                    }}
                  >
                    <input
                      type="text"
                      className={`${styles.input} ${styles.inputFlex}`}
                      placeholder="Username or leetcode.com/u/..."
                      aria-label="LeetCode username or profile URL"
                      value={lcInput}
                      onChange={(e) => setLcInput(e.target.value)}
                    />
                    <button
                      type="submit"
                      className={styles.primaryButton}
                      disabled={connectProfileMutation.isPending}
                    >
                      Connect
                    </button>
                  </form>
                )}
              </div>

              {/* CodeChef */}
              <div className={styles.platformPanel}>
                <div className={styles.panelHeader}>
                  <div>
                    <h3 className={styles.panelTitle}>CodeChef</h3>
                    {ccProfile ? (
                      <a
                        href={ccProfile.profileUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={styles.extLink}
                      >
                        @{ccProfile.username} <ExternalLink size={11} />
                      </a>
                    ) : (
                      <span className={styles.noteText}>Not connected</span>
                    )}
                  </div>
                  {ccProfile ? (
                    <div className={styles.inlineRow}>
                      <button
                        type="button"
                        className={styles.secondaryButton}
                        disabled={connectProfileMutation.isPending}
                        onClick={() =>
                          connectProfileMutation.mutate({
                            platform: "CODECHEF",
                            profileInput: ccProfile.username,
                          })
                        }
                      >
                        <RefreshCw size={12} /> Sync
                      </button>
                      <button
                        type="button"
                        className={styles.secondaryButton}
                        onClick={() => disconnectProfileMutation.mutate("CODECHEF")}
                      >
                        Disconnect
                      </button>
                    </div>
                  ) : null}
                </div>

                {ccProfile ? (
                  <div className={styles.metricList}>
                    <div className={styles.metricItem}>
                      <span className={styles.metricLabel}>Problems Solved</span>
                      {ccProfile.problemsSolved !== null ? (
                        <span className={styles.metricValue}>
                          {ccProfile.problemsSolved.toLocaleString()}
                        </span>
                      ) : (
                        <span className={styles.metricMuted}>Unavailable</span>
                      )}
                    </div>
                    <div className={styles.metricItem}>
                      <span className={styles.metricLabel}>Platform Rating</span>
                      {ccProfile.rating !== null ? (
                        <span className={styles.metricValue}>
                          {ccProfile.rating.toLocaleString()}
                          {ccProfile.badges[0] ? ` (${ccProfile.badges[0]})` : ""}
                        </span>
                      ) : (
                        <span className={styles.metricMuted}>Unavailable</span>
                      )}
                    </div>
                    <div className={styles.metricItem}>
                      <span className={styles.metricLabel}>Global Rank</span>
                      {ccProfile.globalRank !== null ? (
                        <span className={styles.metricValue}>
                          #{ccProfile.globalRank.toLocaleString()}
                        </span>
                      ) : (
                        <span className={styles.metricMuted}>Unavailable</span>
                      )}
                    </div>
                    <div className={styles.metricItem}>
                      <span className={styles.metricLabel}>Contests Attended</span>
                      {ccProfile.contestsAttended !== null ? (
                        <span className={styles.metricValue}>
                          {ccProfile.contestsAttended}
                        </span>
                      ) : (
                        <span className={styles.metricMuted}>Unavailable</span>
                      )}
                    </div>
                  </div>
                ) : (
                  <form
                    className={styles.inlineRow}
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (!ccInput.trim()) return;
                      connectProfileMutation.mutate({
                        platform: "CODECHEF",
                        profileInput: ccInput,
                      });
                    }}
                  >
                    <input
                      type="text"
                      className={`${styles.input} ${styles.inputFlex}`}
                      placeholder="Username or codechef.com/users/..."
                      aria-label="CodeChef username or profile URL"
                      value={ccInput}
                      onChange={(e) => setCcInput(e.target.value)}
                    />
                    <button
                      type="submit"
                      className={styles.primaryButton}
                      disabled={connectProfileMutation.isPending}
                    >
                      Connect
                    </button>
                  </form>
                )}
              </div>
            </div>
          </div>
        </>
      ) : (
        /* Problem Tracker Tab */
        <div className={styles.section}>
          <div className={styles.trackerHeader}>
            <h2 className={styles.sectionHeading}>
              Personal Problem Tracker ({progress.trackedSolved} solved)
            </h2>
            <button
              type="button"
              className={styles.primaryButton}
              onClick={openNewProblemForm}
            >
              <Plus size={15} /> Add problem
            </button>
          </div>

          {showProblemForm ? (
            <form onSubmit={handleProblemSubmit} className={styles.formCard}>
              <h3 className={styles.panelTitle}>
                {editingProblem ? "Edit problem" : "Add tracked problem"}
              </h3>
              <div className={styles.formGrid}>
                <input
                  type="text"
                  className={styles.input}
                  placeholder="Problem title (e.g. Two Sum)"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  required
                />
                <select
                  aria-label="Platform"
                  className={styles.select}
                  value={platform}
                  onChange={(e) =>
                    setPlatform(e.target.value as CodingPlatformValue)
                  }
                >
                  <option value="LEETCODE">LeetCode</option>
                  <option value="CODECHEF">CodeChef</option>
                  <option value="OTHER">Other</option>
                </select>
                <select
                  aria-label="Difficulty"
                  className={styles.select}
                  value={difficulty}
                  onChange={(e) =>
                    setDifficulty(e.target.value as ProblemDifficultyValue)
                  }
                >
                  <option value="EASY">Easy</option>
                  <option value="MEDIUM">Medium</option>
                  <option value="HARD">Hard</option>
                </select>
                <select
                  aria-label="Status"
                  className={styles.select}
                  value={status}
                  onChange={(e) =>
                    setStatus(e.target.value as ProblemStatusValue)
                  }
                >
                  <option value="TODO">Not Started</option>
                  <option value="ATTEMPTED">Attempted</option>
                  <option value="SOLVED">Solved</option>
                </select>
                <input
                  type="url"
                  className={styles.input}
                  placeholder="Problem URL (https://...)"
                  value={problemUrl}
                  onChange={(e) => setProblemUrl(e.target.value)}
                />
                <DatePicker
                  value={solvedDate}
                  onChange={setSolvedDate}
                  ariaLabel="Completion date"
                  placeholder="Completion date"
                />
              </div>
              <textarea
                className={styles.textarea}
                placeholder="Personal notes, approach, time/space complexity..."
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
              <div className={styles.inlineRow}>
                <button
                  type="submit"
                  className={styles.primaryButton}
                  disabled={saveProblemMutation.isPending}
                >
                  {saveProblemMutation.isPending ? "Saving..." : "Save problem"}
                </button>
                <button
                  type="button"
                  className={styles.secondaryButton}
                  onClick={() => setShowProblemForm(false)}
                >
                  Cancel
                </button>
              </div>
            </form>
          ) : null}

          <div className={styles.filtersRow}>
            <div className={styles.searchWrap}>
              <Search
                size={15}
                className={styles.searchIcon}
                aria-hidden="true"
              />
              <input
                type="search"
                className={styles.searchInput}
                placeholder="Search problems or notes..."
                aria-label="Search problems"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <select
              aria-label="Filter by platform"
              className={styles.select}
              value={platformFilter}
              onChange={(e) =>
                setPlatformFilter(e.target.value as CodingPlatformValue | "")
              }
            >
              <option value="">All platforms</option>
              <option value="LEETCODE">LeetCode</option>
              <option value="CODECHEF">CodeChef</option>
              <option value="OTHER">Other</option>
            </select>
            <select
              aria-label="Filter by difficulty"
              className={styles.select}
              value={difficultyFilter}
              onChange={(e) =>
                setDifficultyFilter(
                  e.target.value as ProblemDifficultyValue | "",
                )
              }
            >
              <option value="">All difficulties</option>
              <option value="EASY">Easy</option>
              <option value="MEDIUM">Medium</option>
              <option value="HARD">Hard</option>
            </select>
            <select
              aria-label="Filter by status"
              className={styles.select}
              value={statusFilter}
              onChange={(e) =>
                setStatusFilter(e.target.value as ProblemStatusValue | "")
              }
            >
              <option value="">All statuses</option>
              <option value="TODO">Not Started</option>
              <option value="ATTEMPTED">Attempted</option>
              <option value="SOLVED">Solved</option>
            </select>
            <select
              aria-label="Sort problems"
              className={styles.select}
              value={sort}
              onChange={(e) => setSort(e.target.value as ProblemSortValue)}
            >
              <option value="recent">Recently updated</option>
              <option value="title">Title (A–Z)</option>
              <option value="difficulty">Difficulty</option>
            </select>
          </div>

          {dashboardQuery.isLoading ? (
            <div className={styles.emptyState}>Loading problems...</div>
          ) : problems.length === 0 ? (
            <div className={styles.emptyState}>
              No tracked problems yet. Click &ldquo;Add problem&rdquo; to log
              your practice problems and notes.
            </div>
          ) : (
            <div className={styles.listSurface}>
              {problems.map((item) => (
                <article key={item.id} className={styles.problemRow}>
                  <div>
                    <div className={styles.inlineRow}>
                      <span className={styles.activityTitle}>{item.title}</span>
                      {item.problemUrl ? (
                        <a
                          href={item.problemUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className={styles.extLink}
                        >
                          Open <ExternalLink size={11} />
                        </a>
                      ) : null}
                    </div>
                    {item.notes ? (
                      <p className={styles.noteText}>{item.notes}</p>
                    ) : null}
                    <div className={styles.pills}>
                      <span className={`${styles.pill} ${styles.pillSage}`}>
                        {PLATFORM_LABELS[item.platform]}
                      </span>
                      <span className={`${styles.pill} ${styles.pillApricot}`}>
                        {DIFFICULTY_LABELS[item.difficulty]}
                      </span>
                      {item.solvedDate ? (
                        <span className={styles.pill}>
                          Solved {item.solvedDate}
                        </span>
                      ) : null}
                    </div>
                  </div>

                  <div className={styles.inlineRow}>
                    <select
                      aria-label={`Status for ${item.title}`}
                      className={styles.select}
                      value={item.status}
                      onChange={(e) =>
                        updateStatusMutation.mutate({
                          id: item.id,
                          status: e.target.value as ProblemStatusValue,
                        })
                      }
                    >
                      <option value="TODO">{STATUS_LABELS.TODO}</option>
                      <option value="ATTEMPTED">
                        {STATUS_LABELS.ATTEMPTED}
                      </option>
                      <option value="SOLVED">{STATUS_LABELS.SOLVED}</option>
                    </select>
                    <button
                      type="button"
                      className={styles.secondaryButton}
                      onClick={() => openEditProblemForm(item)}
                    >
                      <Pencil size={12} /> Edit
                    </button>
                    {confirmDeleteId === item.id ? (
                      <>
                        <button
                          type="button"
                          className={styles.dangerButton}
                          onClick={() => deleteProblemMutation.mutate(item.id)}
                        >
                          Confirm
                        </button>
                        <button
                          type="button"
                          className={styles.secondaryButton}
                          onClick={() => setConfirmDeleteId(null)}
                        >
                          Cancel
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        className={styles.secondaryButton}
                        onClick={() => setConfirmDeleteId(item.id)}
                      >
                        <Trash2 size={12} /> Delete
                      </button>
                    )}
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
