"use client";

import { useMemo, useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Calendar,
  ExternalLink,
  Pencil,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import { DatePicker } from "@/components/common/DatePicker";
import type {
  HackathonItem,
  HackathonsWorkspaceData,
  OpenSourceItem,
} from "@/lib/hackathons/service";
import type {
  HackathonModeValue,
  HackathonParticipationStatusValue,
  HackathonRegistrationStatusValue,
  HackathonResultValue,
  OpenSourceStatusValue,
  OpenSourceTypeValue,
} from "@/lib/hackathons/validation";
import styles from "./HackathonsWorkspace.module.css";

const MODE_LABELS: Record<HackathonModeValue, string> = {
  ONLINE: "Online",
  OFFLINE: "Offline",
  HYBRID: "Hybrid",
};

const REG_STATUS_LABELS: Record<HackathonRegistrationStatusValue, string> = {
  NOT_STARTED: "Not Started",
  REGISTERED: "Registered",
  CLOSED: "Registration Closed",
};

const PART_STATUS_LABELS: Record<HackathonParticipationStatusValue, string> = {
  UPCOMING: "Upcoming",
  PARTICIPATING: "Participating",
  COMPLETED: "Completed",
  CANCELLED: "Cancelled",
};

const RESULT_LABELS: Record<HackathonResultValue, string> = {
  PARTICIPANT: "Participant",
  SHORTLISTED: "Shortlisted",
  FINALIST: "Finalist",
  WINNER: "Winner",
  OTHER: "Other",
};

const OS_TYPE_LABELS: Record<OpenSourceTypeValue, string> = {
  ISSUE: "Issue",
  PULL_REQUEST: "Pull Request",
  DOCUMENTATION: "Documentation",
  CODE: "Code",
  OTHER: "Other",
};

const OS_STATUS_LABELS: Record<OpenSourceStatusValue, string> = {
  PLANNED: "Planned",
  IN_PROGRESS: "In Progress",
  SUBMITTED: "Submitted",
  UNDER_REVIEW: "Under Review",
  MERGED: "Merged",
  CLOSED: "Closed",
};

function isHttpUrl(val: string | null): boolean {
  return Boolean(val && /^https?:\/\/.+/i.test(val));
}

export function HackathonsWorkspace({
  initialData,
}: {
  initialData?: HackathonsWorkspaceData;
} = {}) {
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState<"hackathons" | "open-source">(
    "hackathons",
  );
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  // Filters
  const [hackSearch, setHackSearch] = useState("");
  const [hackStatusFilter, setHackStatusFilter] = useState("");
  const [hackModeFilter, setHackModeFilter] = useState("");
  const [hackSort, setHackSort] = useState<"date" | "recent" | "name">("date");

  const [osSearch, setOsSearch] = useState("");
  const [osOrgFilter, setOsOrgFilter] = useState("");
  const [osTypeFilter, setOsTypeFilter] = useState("");
  const [osStatusFilter, setOsStatusFilter] = useState("");

  // Hackathon form state
  const [showHackForm, setShowHackForm] = useState(false);
  const [editingHackId, setEditingHackId] = useState<string | null>(null);
  const [confirmDeleteHackId, setConfirmDeleteHackId] = useState<string | null>(
    null,
  );
  const [hName, setHName] = useState("");
  const [hOrganizer, setHOrganizer] = useState("");
  const [hMode, setHMode] = useState<HackathonModeValue>("ONLINE");
  const [hLocation, setHLocation] = useState("");
  const [hStartDate, setHStartDate] = useState("");
  const [hEndDate, setHEndDate] = useState("");
  const [hRegOpens, setHRegOpens] = useState("");
  const [hRegDeadline, setHRegDeadline] = useState("");
  const [hRegStatus, setHRegStatus] =
    useState<HackathonRegistrationStatusValue>("NOT_STARTED");
  const [hPartStatus, setHPartStatus] =
    useState<HackathonParticipationStatusValue>("UPCOMING");
  const [hTeamName, setHTeamName] = useState("");
  const [hTeamMembers, setHTeamMembers] = useState("");
  const [hProjectName, setHProjectName] = useState("");
  const [hProjectDesc, setHProjectDesc] = useState("");
  const [hResult, setHResult] = useState<HackathonResultValue | "">("");
  const [hCertUrl, setHCertUrl] = useState("");
  const [hDesc, setHDesc] = useState("");
  const [hNotes, setHNotes] = useState("");

  // Open Source form state
  const [showOsForm, setShowOsForm] = useState(false);
  const [editingOsId, setEditingOsId] = useState<string | null>(null);
  const [confirmDeleteOsId, setConfirmDeleteOsId] = useState<string | null>(
    null,
  );
  const [oOrg, setOOrg] = useState("");
  const [oProgram, setOProgram] = useState("");
  const [oRepoUrl, setORepoUrl] = useState("");
  const [oOrgUrl, setOOrgUrl] = useState("");
  const [oTitle, setOTitle] = useState("");
  const [oIssueUrl, setOIssueUrl] = useState("");
  const [oType, setOType] = useState<OpenSourceTypeValue>("PULL_REQUEST");
  const [oStatus, setOStatus] = useState<OpenSourceStatusValue>("PLANNED");
  const [oStartDate, setOStartDate] = useState("");
  const [oDeadline, setODeadline] = useState("");
  const [oEndDate, setOEndDate] = useState("");
  const [oMentor, setOMentor] = useState("");
  const [oDesc, setODesc] = useState("");
  const [oNotes, setONotes] = useState("");

  const workspaceQuery = useQuery<HackathonsWorkspaceData>({
    queryKey: ["hackathons-workspace"],
    initialData,
    queryFn: async () => {
      const res = await fetch("/api/hackathons");
      const data = (await res.json()) as HackathonsWorkspaceData & {
        error?: string;
      };
      if (!res.ok) throw new Error(data.error ?? "Unable to load data.");
      return data;
    },
  });

  const hackathons = useMemo(
    () => workspaceQuery.data?.hackathons ?? [],
    [workspaceQuery.data?.hackathons],
  );
  const openSource = useMemo(
    () => workspaceQuery.data?.openSource ?? [],
    [workspaceQuery.data?.openSource],
  );

  const invalidateAll = () => {
    void queryClient.invalidateQueries({ queryKey: ["hackathons-workspace"] });
    void queryClient.invalidateQueries({ queryKey: ["calendar"] });
    void queryClient.invalidateQueries({ queryKey: ["dashboard-overview"] });
  };

  function resetHackForm() {
    setEditingHackId(null);
    setHName("");
    setHOrganizer("");
    setHMode("ONLINE");
    setHLocation("");
    setHStartDate("");
    setHEndDate("");
    setHRegOpens("");
    setHRegDeadline("");
    setHRegStatus("NOT_STARTED");
    setHPartStatus("UPCOMING");
    setHTeamName("");
    setHTeamMembers("");
    setHProjectName("");
    setHProjectDesc("");
    setHResult("");
    setHCertUrl("");
    setHDesc("");
    setHNotes("");
  }

  function openEditHackathon(item: HackathonItem) {
    setEditingHackId(item.id);
    setHName(item.name);
    setHOrganizer(item.organizer ?? "");
    setHMode(item.mode);
    setHLocation(item.locationOrUrl ?? "");
    setHStartDate(item.startDate ?? "");
    setHEndDate(item.endDate ?? "");
    setHRegOpens(item.registrationOpensDate ?? "");
    setHRegDeadline(item.registrationDeadlineDate ?? "");
    setHRegStatus(item.registrationStatus);
    setHPartStatus(item.participationStatus);
    setHTeamName(item.teamName ?? "");
    setHTeamMembers(item.teamMembers ?? "");
    setHProjectName(item.projectName ?? "");
    setHProjectDesc(item.projectDescription ?? "");
    setHResult(item.result ?? "");
    setHCertUrl(item.certificateUrl ?? "");
    setHDesc(item.description ?? "");
    setHNotes(item.notes ?? "");
    setShowHackForm(true);
  }

  function resetOsForm() {
    setEditingOsId(null);
    setOOrg("");
    setOProgram("");
    setORepoUrl("");
    setOOrgUrl("");
    setOTitle("");
    setOIssueUrl("");
    setOType("PULL_REQUEST");
    setOStatus("PLANNED");
    setOStartDate("");
    setODeadline("");
    setOEndDate("");
    setOMentor("");
    setODesc("");
    setONotes("");
  }

  function openEditOs(item: OpenSourceItem) {
    setEditingOsId(item.id);
    setOOrg(item.organizationName);
    setOProgram(item.programName ?? "");
    setORepoUrl(item.repositoryUrl ?? "");
    setOOrgUrl(item.organizationUrl ?? "");
    setOTitle(item.title);
    setOIssueUrl(item.issueOrPrUrl ?? "");
    setOType(item.contributionType);
    setOStatus(item.status);
    setOStartDate(item.startDate ?? "");
    setODeadline(item.submissionDeadlineDate ?? "");
    setOEndDate(item.programEndDate ?? "");
    setOMentor(item.mentorName ?? "");
    setODesc(item.description ?? "");
    setONotes(item.outcomeNotes ?? "");
    setShowOsForm(true);
  }

  const saveHackMutation = useMutation({
    mutationFn: async () => {
      const url = editingHackId
        ? `/api/hackathons/${encodeURIComponent(editingHackId)}`
        : "/api/hackathons";
      const method = editingHackId ? "PATCH" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: hName,
          organizer: hOrganizer || null,
          description: hDesc || null,
          mode: hMode,
          locationOrUrl: hLocation || null,
          startDate: hStartDate || null,
          endDate: hEndDate || null,
          registrationOpensDate: hRegOpens || null,
          registrationDeadlineDate: hRegDeadline || null,
          registrationStatus: hRegStatus,
          participationStatus: hPartStatus,
          teamName: hTeamName || null,
          teamMembers: hTeamMembers || null,
          projectName: hProjectName || null,
          projectDescription: hProjectDesc || null,
          result: hResult || null,
          certificateUrl: hCertUrl || null,
          notes: hNotes || null,
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error ?? "Unable to save hackathon.");
    },
    onSuccess: () => {
      setShowHackForm(false);
      resetHackForm();
      setFeedback({
        type: "success",
        text: "Hackathon saved and Calendar events synced.",
      });
      invalidateAll();
    },
    onError: (err: Error) => setFeedback({ type: "error", text: err.message }),
  });

  const deleteHackMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/hackathons/${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("Unable to delete hackathon.");
    },
    onSuccess: () => {
      setConfirmDeleteHackId(null);
      setFeedback({
        type: "success",
        text: "Hackathon deleted and future Calendar events removed.",
      });
      invalidateAll();
    },
    onError: (err: Error) => setFeedback({ type: "error", text: err.message }),
  });

  const saveOsMutation = useMutation({
    mutationFn: async () => {
      const url = editingOsId
        ? `/api/open-source/${encodeURIComponent(editingOsId)}`
        : "/api/open-source";
      const method = editingOsId ? "PATCH" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          organizationName: oOrg,
          programName: oProgram || null,
          repositoryUrl: oRepoUrl || null,
          organizationUrl: oOrgUrl || null,
          title: oTitle,
          issueOrPrUrl: oIssueUrl || null,
          description: oDesc || null,
          contributionType: oType,
          status: oStatus,
          startDate: oStartDate || null,
          submissionDeadlineDate: oDeadline || null,
          programEndDate: oEndDate || null,
          mentorName: oMentor || null,
          outcomeNotes: oNotes || null,
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error ?? "Unable to save contribution.");
    },
    onSuccess: () => {
      setShowOsForm(false);
      resetOsForm();
      setFeedback({
        type: "success",
        text: "Open-source contribution saved and Calendar events synced.",
      });
      invalidateAll();
    },
    onError: (err: Error) => setFeedback({ type: "error", text: err.message }),
  });

  const deleteOsMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/open-source/${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("Unable to delete contribution.");
    },
    onSuccess: () => {
      setConfirmDeleteOsId(null);
      setFeedback({
        type: "success",
        text: "Contribution deleted and future Calendar events removed.",
      });
      invalidateAll();
    },
    onError: (err: Error) => setFeedback({ type: "error", text: err.message }),
  });

  // Summary metrics
  const upcomingHackathonsCount = hackathons.filter(
    (h) =>
      h.participationStatus === "UPCOMING" ||
      h.participationStatus === "PARTICIPATING",
  ).length;
  const completedHackathonsCount = hackathons.filter(
    (h) => h.participationStatus === "COMPLETED",
  ).length;
  const mergedOsCount = openSource.filter((o) => o.status === "MERGED").length;
  const activeOsCount = openSource.filter(
    (o) =>
      o.status === "PLANNED" ||
      o.status === "IN_PROGRESS" ||
      o.status === "SUBMITTED" ||
      o.status === "UNDER_REVIEW",
  ).length;

  const uniqueOrgs = useMemo(
    () =>
      Array.from(new Set(openSource.map((o) => o.organizationName))).sort(),
    [openSource],
  );

  const filteredHackathons = useMemo(() => {
    const q = hackSearch.trim().toLowerCase();
    return hackathons
      .filter((h) => {
        if (hackStatusFilter && h.participationStatus !== hackStatusFilter)
          return false;
        if (hackModeFilter && h.mode !== hackModeFilter) return false;
        if (q) {
          const hay =
            `${h.name} ${h.organizer ?? ""} ${h.projectName ?? ""} ${h.teamName ?? ""}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (hackSort === "name") return a.name.localeCompare(b.name);
        if (hackSort === "recent") return b.updatedAt.localeCompare(a.updatedAt);
        return (a.startDate ?? "9999").localeCompare(b.startDate ?? "9999");
      });
  }, [hackathons, hackSearch, hackStatusFilter, hackModeFilter, hackSort]);

  const filteredOpenSource = useMemo(() => {
    const q = osSearch.trim().toLowerCase();
    return openSource.filter((o) => {
      if (osOrgFilter && o.organizationName !== osOrgFilter) return false;
      if (osTypeFilter && o.contributionType !== osTypeFilter) return false;
      if (osStatusFilter && o.status !== osStatusFilter) return false;
      if (q) {
        const hay =
          `${o.organizationName} ${o.programName ?? ""} ${o.title} ${o.description ?? ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [openSource, osSearch, osOrgFilter, osTypeFilter, osStatusFilter]);

  function handleHackSubmit(e: FormEvent) {
    e.preventDefault();
    setFeedback(null);
    if (!hName.trim()) return;
    saveHackMutation.mutate();
  }

  function handleOsSubmit(e: FormEvent) {
    e.preventDefault();
    setFeedback(null);
    if (!oOrg.trim() || !oTitle.trim()) return;
    saveOsMutation.mutate();
  }

  return (
    <section className={styles.workspace} aria-label="Hackathons and Open Source">
      {/* Compact KPI Strip */}
      <div className={styles.kpiStrip}>
        <div className={styles.kpiCell}>
          <span className={styles.kpiLabel}>Active Hackathons</span>
          <span className={styles.kpiValue}>{upcomingHackathonsCount}</span>
          <span className={styles.kpiSub}>Upcoming &amp; ongoing</span>
        </div>
        <div className={styles.kpiCell}>
          <span className={styles.kpiLabel}>Completed</span>
          <span className={styles.kpiValue}>{completedHackathonsCount}</span>
          <span className={styles.kpiSub}>Past hackathons</span>
        </div>
        <div className={styles.kpiCell}>
          <span className={styles.kpiLabel}>Active Open Source</span>
          <span className={styles.kpiValue}>{activeOsCount}</span>
          <span className={styles.kpiSub}>In progress &amp; review</span>
        </div>
        <div className={styles.kpiCell}>
          <span className={styles.kpiLabel}>Merged PRs</span>
          <span className={styles.kpiValue}>{mergedOsCount}</span>
          <span className={styles.kpiSub}>Merged contributions</span>
        </div>
      </div>

      {/* Tabs + Primary Add Action */}
      <div className={styles.topBar}>
        <div className={styles.tabs} role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "hackathons"}
            className={[
              styles.tab,
              activeTab === "hackathons" ? styles.tabActive : "",
            ]
              .filter(Boolean)
              .join(" ")}
            onClick={() => setActiveTab("hackathons")}
          >
            Hackathons
            <span className={styles.tabCount}>{hackathons.length}</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "open-source"}
            className={[
              styles.tab,
              activeTab === "open-source" ? styles.tabActive : "",
            ]
              .filter(Boolean)
              .join(" ")}
            onClick={() => setActiveTab("open-source")}
          >
            Open Source
            <span className={styles.tabCount}>{openSource.length}</span>
          </button>
        </div>

        {activeTab === "hackathons" ? (
          <button
            type="button"
            className={styles.primaryButton}
            onClick={() => {
              resetHackForm();
              setShowHackForm((v) => !v);
            }}
          >
            <Plus size={15} /> Add Hackathon
          </button>
        ) : (
          <button
            type="button"
            className={styles.primaryButton}
            onClick={() => {
              resetOsForm();
              setShowOsForm((v) => !v);
            }}
          >
            <Plus size={15} /> Add Contribution
          </button>
        )}
      </div>

      {feedback ? (
        <div
          role={feedback.type === "error" ? "alert" : "status"}
          className={
            feedback.type === "error" ? styles.bannerError : styles.bannerSuccess
          }
        >
          {feedback.text}
        </div>
      ) : null}

      {activeTab === "hackathons" ? (
        <>
          {showHackForm ? (
            <form className={styles.formPanel} onSubmit={handleHackSubmit}>
              <div className={styles.formHeader}>
                <h2 className={styles.formTitle}>
                  {editingHackId ? "Edit Hackathon" : "Add Hackathon"}
                </h2>
                <button
                  type="button"
                  className={styles.secondaryButton}
                  onClick={() => {
                    setShowHackForm(false);
                    resetHackForm();
                  }}
                >
                  <X size={14} /> Close
                </button>
              </div>

              <div className={styles.formGrid}>
                <div className={styles.field}>
                  <label className={styles.label}>Hackathon Name *</label>
                  <input
                    type="text"
                    className={styles.input}
                    value={hName}
                    onChange={(e) => setHName(e.target.value)}
                    placeholder="e.g. Smart India Hackathon"
                    required
                  />
                </div>
                <div className={styles.field}>
                  <label className={styles.label}>Organizer</label>
                  <input
                    type="text"
                    className={styles.input}
                    value={hOrganizer}
                    onChange={(e) => setHOrganizer(e.target.value)}
                    placeholder="e.g. MLH / Devfolio"
                  />
                </div>
                <div className={styles.field}>
                  <label className={styles.label}>Mode</label>
                  <select
                    className={styles.select}
                    value={hMode}
                    onChange={(e) =>
                      setHMode(e.target.value as HackathonModeValue)
                    }
                  >
                    <option value="ONLINE">Online</option>
                    <option value="OFFLINE">Offline</option>
                    <option value="HYBRID">Hybrid</option>
                  </select>
                </div>
                <div className={styles.field}>
                  <label className={styles.label}>Location or Event Link</label>
                  <input
                    type="text"
                    className={styles.input}
                    value={hLocation}
                    onChange={(e) => setHLocation(e.target.value)}
                    placeholder="https://... or venue"
                  />
                </div>
                <div className={styles.field}>
                  <label className={styles.label}>Registration Status</label>
                  <select
                    className={styles.select}
                    value={hRegStatus}
                    onChange={(e) =>
                      setHRegStatus(
                        e.target.value as HackathonRegistrationStatusValue,
                      )
                    }
                  >
                    <option value="NOT_STARTED">Not Started</option>
                    <option value="REGISTERED">Registered</option>
                    <option value="CLOSED">Registration Closed</option>
                  </select>
                </div>
                <div className={styles.field}>
                  <label className={styles.label}>Participation Status</label>
                  <select
                    className={styles.select}
                    value={hPartStatus}
                    onChange={(e) =>
                      setHPartStatus(
                        e.target.value as HackathonParticipationStatusValue,
                      )
                    }
                  >
                    <option value="UPCOMING">Upcoming</option>
                    <option value="PARTICIPATING">Participating</option>
                    <option value="COMPLETED">Completed</option>
                    <option value="CANCELLED">Cancelled</option>
                  </select>
                </div>
                <div className={styles.field}>
                  <label className={styles.label}>Registration Opens</label>
                  <DatePicker
                    value={hRegOpens}
                    onChange={setHRegOpens}
                    placeholder="Select date"
                  />
                </div>
                <div className={styles.field}>
                  <label className={styles.label}>Registration Deadline</label>
                  <DatePicker
                    value={hRegDeadline}
                    onChange={setHRegDeadline}
                    placeholder="Select deadline"
                  />
                </div>
                <div className={styles.field}>
                  <label className={styles.label}>Start Date</label>
                  <DatePicker
                    value={hStartDate}
                    onChange={setHStartDate}
                    placeholder="Start date"
                  />
                </div>
                <div className={styles.field}>
                  <label className={styles.label}>End Date</label>
                  <DatePicker
                    value={hEndDate}
                    onChange={setHEndDate}
                    min={hStartDate || undefined}
                    placeholder="End date"
                  />
                </div>
                <div className={styles.field}>
                  <label className={styles.label}>Team Name</label>
                  <input
                    type="text"
                    className={styles.input}
                    value={hTeamName}
                    onChange={(e) => setHTeamName(e.target.value)}
                    placeholder="Optional"
                  />
                </div>
                <div className={styles.field}>
                  <label className={styles.label}>Team Members</label>
                  <input
                    type="text"
                    className={styles.input}
                    value={hTeamMembers}
                    onChange={(e) => setHTeamMembers(e.target.value)}
                    placeholder="Comma-separated names"
                  />
                </div>
                <div className={styles.field}>
                  <label className={styles.label}>Project Name</label>
                  <input
                    type="text"
                    className={styles.input}
                    value={hProjectName}
                    onChange={(e) => setHProjectName(e.target.value)}
                    placeholder="Optional"
                  />
                </div>
                <div className={styles.field}>
                  <label className={styles.label}>Result</label>
                  <select
                    className={styles.select}
                    value={hResult}
                    onChange={(e) =>
                      setHResult(e.target.value as HackathonResultValue | "")
                    }
                  >
                    <option value="">Not decided yet</option>
                    <option value="PARTICIPANT">Participant</option>
                    <option value="SHORTLISTED">Shortlisted</option>
                    <option value="FINALIST">Finalist</option>
                    <option value="WINNER">Winner</option>
                    <option value="OTHER">Other</option>
                  </select>
                </div>
                <div className={styles.field}>
                  <label className={styles.label}>Certificate / Resource URL</label>
                  <input
                    type="url"
                    className={styles.input}
                    value={hCertUrl}
                    onChange={(e) => setHCertUrl(e.target.value)}
                    placeholder="https://..."
                  />
                </div>
              </div>

              <div className={styles.formGridTwo}>
                <div className={styles.field}>
                  <label className={styles.label}>Description / Project Details</label>
                  <textarea
                    className={styles.textarea}
                    value={hDesc}
                    onChange={(e) => setHDesc(e.target.value)}
                    placeholder="Hackathon theme, tracks, or overview..."
                  />
                </div>
                <div className={styles.field}>
                  <label className={styles.label}>Personal Notes</label>
                  <textarea
                    className={styles.textarea}
                    value={hNotes}
                    onChange={(e) => setHNotes(e.target.value)}
                    placeholder="Submission checklist, ideas, takeaways..."
                  />
                </div>
              </div>

              <div className={styles.actionsRow}>
                <button
                  type="submit"
                  className={styles.primaryButton}
                  disabled={saveHackMutation.isPending}
                >
                  {saveHackMutation.isPending ? "Saving..." : "Save Hackathon"}
                </button>
                <button
                  type="button"
                  className={styles.secondaryButton}
                  onClick={() => {
                    setShowHackForm(false);
                    resetHackForm();
                  }}
                >
                  Cancel
                </button>
              </div>
            </form>
          ) : null}

          {/* Filters */}
          <div className={styles.filtersRow}>
            <input
              type="search"
              className={styles.input}
              placeholder="Search hackathons, organizers, projects..."
              value={hackSearch}
              onChange={(e) => setHackSearch(e.target.value)}
            />
            <select
              className={styles.select}
              value={hackStatusFilter}
              onChange={(e) => setHackStatusFilter(e.target.value)}
            >
              <option value="">All statuses</option>
              <option value="UPCOMING">Upcoming</option>
              <option value="PARTICIPATING">Participating</option>
              <option value="COMPLETED">Completed</option>
              <option value="CANCELLED">Cancelled</option>
            </select>
            <select
              className={styles.select}
              value={hackModeFilter}
              onChange={(e) => setHackModeFilter(e.target.value)}
            >
              <option value="">All modes</option>
              <option value="ONLINE">Online</option>
              <option value="OFFLINE">Offline</option>
              <option value="HYBRID">Hybrid</option>
            </select>
            <select
              className={styles.select}
              value={hackSort}
              onChange={(e) =>
                setHackSort(e.target.value as "date" | "recent" | "name")
              }
            >
              <option value="date">Sort by start date</option>
              <option value="recent">Recently updated</option>
              <option value="name">Name (A–Z)</option>
            </select>
          </div>

          {filteredHackathons.length === 0 ? (
            <div className={styles.emptyState}>
              No hackathons tracked yet. Add one above and its deadlines and
              dates will appear automatically in your Calendar.
            </div>
          ) : (
            <div className={styles.list}>
              {filteredHackathons.map((item) => (
                <article key={item.id} className={styles.itemRow}>
                  <div className={styles.itemTop}>
                    <div className={styles.itemTitleBlock}>
                      <h3 className={styles.itemTitle}>{item.name}</h3>
                      <span className={styles.itemSub}>
                        {item.organizer ? `${item.organizer} · ` : ""}
                        {MODE_LABELS[item.mode]}
                        {item.teamName ? ` · Team ${item.teamName}` : ""}
                      </span>
                    </div>
                    <div className={styles.actionsRow}>
                      <button
                        type="button"
                        className={styles.secondaryButton}
                        onClick={() => openEditHackathon(item)}
                      >
                        <Pencil size={13} /> Edit
                      </button>
                      {confirmDeleteHackId === item.id ? (
                        <>
                          <button
                            type="button"
                            className={styles.dangerButton}
                            disabled={deleteHackMutation.isPending}
                            onClick={() => deleteHackMutation.mutate(item.id)}
                          >
                            Confirm delete
                          </button>
                          <button
                            type="button"
                            className={styles.secondaryButton}
                            onClick={() => setConfirmDeleteHackId(null)}
                          >
                            Cancel
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          className={styles.secondaryButton}
                          onClick={() => setConfirmDeleteHackId(item.id)}
                        >
                          <Trash2 size={13} /> Delete
                        </button>
                      )}
                    </div>
                  </div>

                  <div className={styles.pills}>
                    <span className={`${styles.pill} ${styles.pillApricot}`}>
                      {PART_STATUS_LABELS[item.participationStatus]}
                    </span>
                    <span className={styles.pill}>
                      Reg: {REG_STATUS_LABELS[item.registrationStatus]}
                    </span>
                    {item.result ? (
                      <span className={`${styles.pill} ${styles.pillSage}`}>
                        {RESULT_LABELS[item.result]}
                      </span>
                    ) : null}
                    {item.projectName ? (
                      <span className={styles.pill}>
                        Project: {item.projectName}
                      </span>
                    ) : null}
                  </div>

                  {item.description ? (
                    <p className={styles.itemDesc}>{item.description}</p>
                  ) : null}

                  <div className={styles.metaRow}>
                    {item.registrationDeadlineDate ? (
                      <span>
                        <Calendar size={12} /> Reg deadline:{" "}
                        {item.registrationDeadlineDate}
                      </span>
                    ) : null}
                    {item.startDate ? (
                      <span>
                        Event: {item.startDate}
                        {item.endDate ? ` → ${item.endDate}` : ""}
                      </span>
                    ) : null}
                    {isHttpUrl(item.locationOrUrl) ? (
                      <a
                        href={item.locationOrUrl!}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={styles.extLink}
                      >
                        Event link <ExternalLink size={11} />
                      </a>
                    ) : null}
                    {item.certificateUrl ? (
                      <a
                        href={item.certificateUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={styles.extLink}
                      >
                        Certificate <ExternalLink size={11} />
                      </a>
                    ) : null}
                  </div>
                </article>
              ))}
            </div>
          )}
        </>
      ) : (
        <>
          {showOsForm ? (
            <form className={styles.formPanel} onSubmit={handleOsSubmit}>
              <div className={styles.formHeader}>
                <h2 className={styles.formTitle}>
                  {editingOsId
                    ? "Edit Open-Source Contribution"
                    : "Add Open-Source Contribution"}
                </h2>
                <button
                  type="button"
                  className={styles.secondaryButton}
                  onClick={() => {
                    setShowOsForm(false);
                    resetOsForm();
                  }}
                >
                  <X size={14} /> Close
                </button>
              </div>

              <div className={styles.formGrid}>
                <div className={styles.field}>
                  <label className={styles.label}>Organization / Project *</label>
                  <input
                    type="text"
                    className={styles.input}
                    value={oOrg}
                    onChange={(e) => setOOrg(e.target.value)}
                    placeholder="e.g. Next.js / Apache"
                    required
                  />
                </div>
                <div className={styles.field}>
                  <label className={styles.label}>Program Name</label>
                  <input
                    type="text"
                    className={styles.input}
                    value={oProgram}
                    onChange={(e) => setOProgram(e.target.value)}
                    placeholder="e.g. GSoC / Hacktoberfest"
                  />
                </div>
                <div className={styles.field}>
                  <label className={styles.label}>Contribution Title *</label>
                  <input
                    type="text"
                    className={styles.input}
                    value={oTitle}
                    onChange={(e) => setOTitle(e.target.value)}
                    placeholder="e.g. Fix hydration warning in docs"
                    required
                  />
                </div>
                <div className={styles.field}>
                  <label className={styles.label}>Contribution Type</label>
                  <select
                    className={styles.select}
                    value={oType}
                    onChange={(e) =>
                      setOType(e.target.value as OpenSourceTypeValue)
                    }
                  >
                    <option value="PULL_REQUEST">Pull Request</option>
                    <option value="ISSUE">Issue</option>
                    <option value="DOCUMENTATION">Documentation</option>
                    <option value="CODE">Code</option>
                    <option value="OTHER">Other</option>
                  </select>
                </div>
                <div className={styles.field}>
                  <label className={styles.label}>Status</label>
                  <select
                    className={styles.select}
                    value={oStatus}
                    onChange={(e) =>
                      setOStatus(e.target.value as OpenSourceStatusValue)
                    }
                  >
                    <option value="PLANNED">Planned</option>
                    <option value="IN_PROGRESS">In Progress</option>
                    <option value="SUBMITTED">Submitted</option>
                    <option value="UNDER_REVIEW">Under Review</option>
                    <option value="MERGED">Merged</option>
                    <option value="CLOSED">Closed</option>
                  </select>
                </div>
                <div className={styles.field}>
                  <label className={styles.label}>Mentor / Maintainer</label>
                  <input
                    type="text"
                    className={styles.input}
                    value={oMentor}
                    onChange={(e) => setOMentor(e.target.value)}
                    placeholder="Optional"
                  />
                </div>
                <div className={styles.field}>
                  <label className={styles.label}>Repository URL</label>
                  <input
                    type="url"
                    className={styles.input}
                    value={oRepoUrl}
                    onChange={(e) => setORepoUrl(e.target.value)}
                    placeholder="https://github.com/..."
                  />
                </div>
                <div className={styles.field}>
                  <label className={styles.label}>Issue / PR URL</label>
                  <input
                    type="url"
                    className={styles.input}
                    value={oIssueUrl}
                    onChange={(e) => setOIssueUrl(e.target.value)}
                    placeholder="https://github.com/.../pull/..."
                  />
                </div>
                <div className={styles.field}>
                  <label className={styles.label}>Organization URL</label>
                  <input
                    type="url"
                    className={styles.input}
                    value={oOrgUrl}
                    onChange={(e) => setOOrgUrl(e.target.value)}
                    placeholder="https://..."
                  />
                </div>
                <div className={styles.field}>
                  <label className={styles.label}>Start Date</label>
                  <DatePicker
                    value={oStartDate}
                    onChange={setOStartDate}
                    placeholder="Start date"
                  />
                </div>
                <div className={styles.field}>
                  <label className={styles.label}>Submission Deadline</label>
                  <DatePicker
                    value={oDeadline}
                    onChange={setODeadline}
                    placeholder="Deadline"
                  />
                </div>
                <div className={styles.field}>
                  <label className={styles.label}>Program End Date</label>
                  <DatePicker
                    value={oEndDate}
                    onChange={setOEndDate}
                    min={oStartDate || undefined}
                    placeholder="End date"
                  />
                </div>
              </div>

              <div className={styles.formGridTwo}>
                <div className={styles.field}>
                  <label className={styles.label}>Contribution Description</label>
                  <textarea
                    className={styles.textarea}
                    value={oDesc}
                    onChange={(e) => setODesc(e.target.value)}
                    placeholder="What you are fixing or building..."
                  />
                </div>
                <div className={styles.field}>
                  <label className={styles.label}>Outcome &amp; Notes</label>
                  <textarea
                    className={styles.textarea}
                    value={oNotes}
                    onChange={(e) => setONotes(e.target.value)}
                    placeholder="Review feedback, learnings, outcome..."
                  />
                </div>
              </div>

              <div className={styles.actionsRow}>
                <button
                  type="submit"
                  className={styles.primaryButton}
                  disabled={saveOsMutation.isPending}
                >
                  {saveOsMutation.isPending ? "Saving..." : "Save Contribution"}
                </button>
                <button
                  type="button"
                  className={styles.secondaryButton}
                  onClick={() => {
                    setShowOsForm(false);
                    resetOsForm();
                  }}
                >
                  Cancel
                </button>
              </div>
            </form>
          ) : null}

          {/* Filters */}
          <div className={styles.filtersRow}>
            <input
              type="search"
              className={styles.input}
              placeholder="Search organizations, programs, PRs..."
              value={osSearch}
              onChange={(e) => setOsSearch(e.target.value)}
            />
            <select
              className={styles.select}
              value={osOrgFilter}
              onChange={(e) => setOsOrgFilter(e.target.value)}
            >
              <option value="">All organizations</option>
              {uniqueOrgs.map((org) => (
                <option key={org} value={org}>
                  {org}
                </option>
              ))}
            </select>
            <select
              className={styles.select}
              value={osTypeFilter}
              onChange={(e) => setOsTypeFilter(e.target.value)}
            >
              <option value="">All types</option>
              <option value="PULL_REQUEST">Pull Request</option>
              <option value="ISSUE">Issue</option>
              <option value="DOCUMENTATION">Documentation</option>
              <option value="CODE">Code</option>
              <option value="OTHER">Other</option>
            </select>
            <select
              className={styles.select}
              value={osStatusFilter}
              onChange={(e) => setOsStatusFilter(e.target.value)}
            >
              <option value="">All statuses</option>
              <option value="PLANNED">Planned</option>
              <option value="IN_PROGRESS">In Progress</option>
              <option value="SUBMITTED">Submitted</option>
              <option value="UNDER_REVIEW">Under Review</option>
              <option value="MERGED">Merged</option>
              <option value="CLOSED">Closed</option>
            </select>
          </div>

          {filteredOpenSource.length === 0 ? (
            <div className={styles.emptyState}>
              No open-source contributions tracked yet. Add one above and its
              deadlines and program dates will sync automatically to your
              Calendar.
            </div>
          ) : (
            <div className={styles.list}>
              {filteredOpenSource.map((item) => (
                <article key={item.id} className={styles.itemRow}>
                  <div className={styles.itemTop}>
                    <div className={styles.itemTitleBlock}>
                      <h3 className={styles.itemTitle}>{item.title}</h3>
                      <span className={styles.itemSub}>
                        {item.organizationName}
                        {item.programName ? ` · ${item.programName}` : ""}
                        {item.mentorName ? ` · Mentor: ${item.mentorName}` : ""}
                      </span>
                    </div>
                    <div className={styles.actionsRow}>
                      <button
                        type="button"
                        className={styles.secondaryButton}
                        onClick={() => openEditOs(item)}
                      >
                        <Pencil size={13} /> Edit
                      </button>
                      {confirmDeleteOsId === item.id ? (
                        <>
                          <button
                            type="button"
                            className={styles.dangerButton}
                            disabled={deleteOsMutation.isPending}
                            onClick={() => deleteOsMutation.mutate(item.id)}
                          >
                            Confirm delete
                          </button>
                          <button
                            type="button"
                            className={styles.secondaryButton}
                            onClick={() => setConfirmDeleteOsId(null)}
                          >
                            Cancel
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          className={styles.secondaryButton}
                          onClick={() => setConfirmDeleteOsId(item.id)}
                        >
                          <Trash2 size={13} /> Delete
                        </button>
                      )}
                    </div>
                  </div>

                  <div className={styles.pills}>
                    <span
                      className={`${styles.pill} ${
                        item.status === "MERGED"
                          ? styles.pillSage
                          : styles.pillApricot
                      }`}
                    >
                      {OS_STATUS_LABELS[item.status]}
                    </span>
                    <span className={styles.pill}>
                      {OS_TYPE_LABELS[item.contributionType]}
                    </span>
                  </div>

                  {item.description ? (
                    <p className={styles.itemDesc}>{item.description}</p>
                  ) : null}

                  <div className={styles.metaRow}>
                    {item.submissionDeadlineDate ? (
                      <span>
                        <Calendar size={12} /> Deadline:{" "}
                        {item.submissionDeadlineDate}
                      </span>
                    ) : null}
                    {item.startDate ? (
                      <span>
                        Program: {item.startDate}
                        {item.programEndDate ? ` → ${item.programEndDate}` : ""}
                      </span>
                    ) : null}
                    {item.repositoryUrl ? (
                      <a
                        href={item.repositoryUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={styles.extLink}
                      >
                        Repository <ExternalLink size={11} />
                      </a>
                    ) : null}
                    {item.issueOrPrUrl ? (
                      <a
                        href={item.issueOrPrUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={styles.extLink}
                      >
                        Issue / PR <ExternalLink size={11} />
                      </a>
                    ) : null}
                  </div>
                </article>
              ))}
            </div>
          )}
        </>
      )}
    </section>
  );
}
