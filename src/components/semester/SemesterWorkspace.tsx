"use client";

import { useState, type FormEvent } from "react";
import { DatePicker } from "@/components/common/DatePicker";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  BookOpen,
  Calendar,
  ChevronDown,
  ChevronUp,
  FileText,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react";
import { formatSemesterDuration } from "@/lib/semester/progress";
import type {
  MaterialRef,
  SemesterItem,
  SubjectItem,
} from "@/lib/semester/service";
import type {
  SemesterStatusValue,
  TopicStatusValue,
} from "@/lib/semester/validation";
import styles from "./SemesterWorkspace.module.css";

interface SemestersResponse {
  semesters: SemesterItem[];
  availableFiles: MaterialRef[];
}

export function SemesterWorkspace() {
  const queryClient = useQueryClient();

  const [selectedSemesterId, setSelectedSemesterId] = useState<string | null>(
    null,
  );
  const [expandedSubjectIds, setExpandedSubjectIds] = useState<
    ReadonlySet<string>
  >(() => new Set());
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  // Semester form state
  const [showSemesterForm, setShowSemesterForm] = useState(false);
  const [editingSemester, setEditingSemester] = useState<SemesterItem | null>(
    null,
  );
  const [semName, setSemName] = useState("");
  const [semYear, setSemYear] = useState("");
  const [semStart, setSemStart] = useState("");
  const [semEnd, setSemEnd] = useState("");
  const [semCurrent, setSemCurrent] = useState(true);
  const [semStatus, setSemStatus] = useState<SemesterStatusValue>("ACTIVE");
  const [confirmDeleteSemId, setConfirmDeleteSemId] = useState<string | null>(
    null,
  );

  // Subject form state
  const [showSubjectForm, setShowSubjectForm] = useState(false);
  const [editingSubject, setEditingSubject] = useState<SubjectItem | null>(
    null,
  );
  const [subName, setSubName] = useState("");
  const [subCode, setSubCode] = useState("");
  const [subDesc, setSubDesc] = useState("");
  const [confirmDeleteSubId, setConfirmDeleteSubId] = useState<string | null>(
    null,
  );

  // Inline unit / topic inputs keyed by parent ID
  const [newUnitTitles, setNewUnitTitles] = useState<Record<string, string>>(
    {},
  );
  const [newTopicTitles, setNewTopicTitles] = useState<Record<string, string>>(
    {},
  );
  const [attachSelection, setAttachSelection] = useState<
    Record<string, string>
  >({});

  const semestersQuery = useQuery<SemestersResponse>({
    queryKey: ["semesters"],
    queryFn: async () => {
      const res = await fetch("/api/semesters");
      const data = (await res.json()) as SemestersResponse & { error?: string };
      if (!res.ok) throw new Error(data.error ?? "Unable to load semesters.");
      return data;
    },
  });

  const semesters = semestersQuery.data?.semesters ?? [];
  const availableFiles = semestersQuery.data?.availableFiles ?? [];
  const activeSemester =
    semesters.find((s) => s.id === selectedSemesterId) ??
    semesters.find((s) => s.isCurrent) ??
    semesters[0] ??
    null;

  const refresh = () =>
    void queryClient.invalidateQueries({ queryKey: ["semesters"] });

  const saveSemesterMutation = useMutation({
    mutationFn: async () => {
      const url = editingSemester
        ? `/api/semesters/${encodeURIComponent(editingSemester.id)}`
        : "/api/semesters";
      const method = editingSemester ? "PATCH" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: semName,
          academicYear: semYear || null,
          startDate: semStart || null,
          endDate: semEnd || null,
          isCurrent: semCurrent,
          status: semStatus,
        }),
      });
      const data = (await res.json()) as {
        semester?: { id: string };
        error?: string;
      };
      if (!res.ok) throw new Error(data.error ?? "Unable to save semester.");
      return data.semester;
    },
    onSuccess: (saved) => {
      setShowSemesterForm(false);
      setEditingSemester(null);
      if (saved?.id) setSelectedSemesterId(saved.id);
      setFeedback({ type: "success", text: "Semester saved." });
      refresh();
    },
    onError: (err: Error) => setFeedback({ type: "error", text: err.message }),
  });

  const deleteSemesterMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/semesters/${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error ?? "Unable to delete semester.");
    },
    onSuccess: () => {
      setConfirmDeleteSemId(null);
      setSelectedSemesterId(null);
      setFeedback({ type: "success", text: "Semester deleted." });
      refresh();
    },
    onError: (err: Error) => setFeedback({ type: "error", text: err.message }),
  });

  const saveSubjectMutation = useMutation({
    mutationFn: async () => {
      if (!activeSemester) throw new Error("Select a semester first.");
      const url = editingSubject
        ? `/api/subjects/${encodeURIComponent(editingSubject.id)}`
        : "/api/subjects";
      const method = editingSubject ? "PATCH" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          editingSubject
            ? {
                name: subName,
                code: subCode || null,
                description: subDesc || null,
              }
            : {
                semesterId: activeSemester.id,
                name: subName,
                code: subCode || null,
                description: subDesc || null,
              },
        ),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error ?? "Unable to save subject.");
    },
    onSuccess: () => {
      setShowSubjectForm(false);
      setEditingSubject(null);
      setFeedback({ type: "success", text: "Subject saved." });
      refresh();
    },
    onError: (err: Error) => setFeedback({ type: "error", text: err.message }),
  });

  const deleteSubjectMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/subjects/${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error ?? "Unable to delete subject.");
    },
    onSuccess: () => {
      setConfirmDeleteSubId(null);
      setFeedback({ type: "success", text: "Subject deleted." });
      refresh();
    },
    onError: (err: Error) => setFeedback({ type: "error", text: err.message }),
  });

  const addUnitMutation = useMutation({
    mutationFn: async (payload: { subjectId: string; title: string }) => {
      const res = await fetch("/api/syllabus/units", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error ?? "Unable to add unit.");
      return payload.subjectId;
    },
    onSuccess: (subjectId) => {
      setNewUnitTitles((prev) => ({ ...prev, [subjectId]: "" }));
      refresh();
    },
    onError: (err: Error) => setFeedback({ type: "error", text: err.message }),
  });

  const deleteUnitMutation = useMutation({
    mutationFn: async (unitId: string) => {
      const res = await fetch(`/api/syllabus/units/${encodeURIComponent(unitId)}`, {
        method: "DELETE",
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error ?? "Unable to delete unit.");
    },
    onSuccess: () => refresh(),
    onError: (err: Error) => setFeedback({ type: "error", text: err.message }),
  });

  const addTopicMutation = useMutation({
    mutationFn: async (payload: { unitId: string; title: string }) => {
      const res = await fetch("/api/syllabus/topics", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...payload, status: "NOT_STARTED" }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error ?? "Unable to add topic.");
      return payload.unitId;
    },
    onSuccess: (unitId) => {
      setNewTopicTitles((prev) => ({ ...prev, [unitId]: "" }));
      refresh();
    },
    onError: (err: Error) => setFeedback({ type: "error", text: err.message }),
  });

  const updateTopicStatusMutation = useMutation({
    mutationFn: async (payload: {
      topicId: string;
      status: TopicStatusValue;
    }) => {
      const res = await fetch(
        `/api/syllabus/topics/${encodeURIComponent(payload.topicId)}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ status: payload.status }),
        },
      );
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error ?? "Unable to update topic.");
    },
    onSuccess: () => refresh(),
    onError: (err: Error) => setFeedback({ type: "error", text: err.message }),
  });

  const deleteTopicMutation = useMutation({
    mutationFn: async (topicId: string) => {
      const res = await fetch(
        `/api/syllabus/topics/${encodeURIComponent(topicId)}`,
        { method: "DELETE" },
      );
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error ?? "Unable to delete topic.");
    },
    onSuccess: () => refresh(),
    onError: (err: Error) => setFeedback({ type: "error", text: err.message }),
  });

  const attachMaterialMutation = useMutation({
    mutationFn: async (payload: { subjectId: string; fileAssetId: string }) => {
      const res = await fetch(
        `/api/subjects/${encodeURIComponent(payload.subjectId)}/materials`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ fileAssetId: payload.fileAssetId }),
        },
      );
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error ?? "Unable to attach material.");
      return payload.subjectId;
    },
    onSuccess: (subjectId) => {
      setAttachSelection((prev) => ({ ...prev, [subjectId]: "" }));
      refresh();
    },
    onError: (err: Error) => setFeedback({ type: "error", text: err.message }),
  });

  const detachMaterialMutation = useMutation({
    mutationFn: async (payload: { subjectId: string; fileAssetId: string }) => {
      const res = await fetch(
        `/api/subjects/${encodeURIComponent(payload.subjectId)}/materials?fileAssetId=${encodeURIComponent(payload.fileAssetId)}`,
        { method: "DELETE" },
      );
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error ?? "Unable to detach material.");
    },
    onSuccess: () => refresh(),
    onError: (err: Error) => setFeedback({ type: "error", text: err.message }),
  });

  function openNewSemesterForm() {
    setEditingSemester(null);
    setSemName("");
    setSemYear("");
    setSemStart("");
    setSemEnd("");
    setSemCurrent(semesters.length === 0);
    setSemStatus("ACTIVE");
    setShowSemesterForm(true);
  }

  function openEditSemesterForm(sem: SemesterItem) {
    setEditingSemester(sem);
    setSemName(sem.name);
    setSemYear(sem.academicYear ?? "");
    setSemStart(sem.startDate ?? "");
    setSemEnd(sem.endDate ?? "");
    setSemCurrent(sem.isCurrent);
    setSemStatus(sem.status);
    setShowSemesterForm(true);
  }

  function openNewSubjectForm() {
    setEditingSubject(null);
    setSubName("");
    setSubCode("");
    setSubDesc("");
    setShowSubjectForm(true);
  }

  function openEditSubjectForm(sub: SubjectItem) {
    setEditingSubject(sub);
    setSubName(sub.name);
    setSubCode(sub.code ?? "");
    setSubDesc(sub.description ?? "");
    setShowSubjectForm(true);
  }

  function toggleSubjectExpand(id: string) {
    setExpandedSubjectIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function handleSemesterSubmit(e: FormEvent) {
    e.preventDefault();
    setFeedback(null);
    saveSemesterMutation.mutate();
  }

  function handleSubjectSubmit(e: FormEvent) {
    e.preventDefault();
    setFeedback(null);
    saveSubjectMutation.mutate();
  }

  return (
    <section className={styles.workspace} aria-label="Semester management">
      <div className={styles.topBar}>
        <div className={styles.semesterTabs} role="tablist" aria-label="Semesters">
          {semesters.map((sem) => (
            <button
              key={sem.id}
              type="button"
              role="tab"
              aria-selected={activeSemester?.id === sem.id}
              className={[
                styles.semesterTab,
                activeSemester?.id === sem.id ? styles.semesterTabActive : "",
              ]
                .filter(Boolean)
                .join(" ")}
              onClick={() => setSelectedSemesterId(sem.id)}
            >
              <span>{sem.name}</span>
              {sem.isCurrent ? <span className={styles.tag}>Current</span> : null}
              {sem.status === "COMPLETED" ? (
                <span className={styles.tag}>Completed</span>
              ) : null}
            </button>
          ))}
        </div>

        <button
          type="button"
          className={styles.primaryButton}
          onClick={openNewSemesterForm}
        >
          <Plus size={16} strokeWidth={2} aria-hidden="true" />
          New semester
        </button>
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

      {showSemesterForm ? (
        <form onSubmit={handleSemesterSubmit} className={styles.formCard}>
          <h2 className={styles.formTitle}>
            {editingSemester ? "Edit semester" : "Create semester"}
          </h2>
          <div className={styles.formGrid}>
            <div className={styles.field}>
              <label htmlFor="sem-name" className={styles.label}>
                Semester name
              </label>
              <input
                id="sem-name"
                type="text"
                className={styles.input}
                placeholder="e.g., Semester 5"
                value={semName}
                onChange={(e) => setSemName(e.target.value)}
                required
              />
            </div>
            <div className={styles.field}>
              <label htmlFor="sem-year" className={styles.label}>
                Academic year
              </label>
              <input
                id="sem-year"
                type="text"
                className={styles.input}
                placeholder="e.g., 2026–2027"
                value={semYear}
                onChange={(e) => setSemYear(e.target.value)}
              />
            </div>
            <div className={styles.field}>
              <label htmlFor="sem-start" className={styles.label}>
                Start date
              </label>
              <DatePicker
                id="sem-start"
                value={semStart}
                onChange={setSemStart}
                placeholder="Start date"
              />
            </div>
            <div className={styles.field}>
              <label htmlFor="sem-end" className={styles.label}>
                End date
              </label>
              <DatePicker
                id="sem-end"
                value={semEnd}
                onChange={setSemEnd}
                min={semStart || undefined}
                placeholder="End date"
              />
            </div>
            <div className={styles.field}>
              <label htmlFor="sem-status" className={styles.label}>
                Status
              </label>
              <select
                id="sem-status"
                className={styles.select}
                value={semStatus}
                onChange={(e) =>
                  setSemStatus(e.target.value as SemesterStatusValue)
                }
              >
                <option value="ACTIVE">Active</option>
                <option value="COMPLETED">Completed</option>
              </select>
            </div>
            <div className={styles.field}>
              <label className={styles.checkboxRow}>
                <input
                  type="checkbox"
                  checked={semCurrent}
                  onChange={(e) => setSemCurrent(e.target.checked)}
                />
                <span>Mark as current semester</span>
              </label>
            </div>
          </div>
          <div className={styles.formActions}>
            <button
              type="button"
              className={styles.secondaryButton}
              onClick={() => setShowSemesterForm(false)}
            >
              Cancel
            </button>
            <button
              type="submit"
              className={styles.primaryButton}
              disabled={saveSemesterMutation.isPending}
            >
              {saveSemesterMutation.isPending ? "Saving..." : "Save semester"}
            </button>
          </div>
        </form>
      ) : null}

      {semestersQuery.isLoading ? (
        <div className={styles.emptyState}>Loading your semesters...</div>
      ) : !activeSemester ? (
        <div className={styles.emptyState}>
          <h3>No semesters yet</h3>
          <p>
            Create your first academic semester to organize subjects, syllabus
            units, topics, and study materials.
          </p>
        </div>
      ) : (
        <>
          <div className={styles.overviewCard}>
            <div className={styles.overviewHeader}>
              <div>
                <h2 className={styles.overviewTitle}>
                  {activeSemester.name}
                  {activeSemester.academicYear
                    ? ` · ${activeSemester.academicYear}`
                    : ""}
                </h2>
                {formatSemesterDuration(
                  activeSemester.startDate,
                  activeSemester.endDate,
                ) ? (
                  <p className={styles.overviewMeta}>
                    {formatSemesterDuration(
                      activeSemester.startDate,
                      activeSemester.endDate,
                    )}
                  </p>
                ) : null}
              </div>

              <div className={styles.topicControls}>
                <Link href="/calendar" className={styles.secondaryButton}>
                  <Calendar size={13} aria-hidden="true" /> Deadlines
                </Link>
                <button
                  type="button"
                  className={styles.secondaryButton}
                  onClick={() => openEditSemesterForm(activeSemester)}
                >
                  <Pencil size={13} aria-hidden="true" /> Edit
                </button>
                {confirmDeleteSemId === activeSemester.id ? (
                  <>
                    <button
                      type="button"
                      className={styles.dangerButton}
                      onClick={() =>
                        deleteSemesterMutation.mutate(activeSemester.id)
                      }
                      disabled={deleteSemesterMutation.isPending}
                    >
                      Confirm delete
                    </button>
                    <button
                      type="button"
                      className={styles.secondaryButton}
                      onClick={() => setConfirmDeleteSemId(null)}
                    >
                      Cancel
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    className={styles.secondaryButton}
                    onClick={() => setConfirmDeleteSemId(activeSemester.id)}
                  >
                    <Trash2 size={13} aria-hidden="true" /> Delete
                  </button>
                )}
              </div>
            </div>

            <div className={styles.progressBlock}>
              <div className={styles.progressHeader}>
                <span>Overall semester progress</span>
                <span>{activeSemester.progress.percentage}%</span>
              </div>
              <div className={styles.progressTrack} aria-hidden="true">
                <div
                  className={styles.progressFill}
                  style={{ width: `${activeSemester.progress.percentage}%` }}
                />
              </div>
              <div className={styles.statsRow}>
                <span>
                  Subjects: <strong>{activeSemester.subjects.length}</strong>
                </span>
                <span>
                  Total topics:{" "}
                  <strong>{activeSemester.progress.totalTopics}</strong>
                </span>
                <span>
                  Completed:{" "}
                  <strong>{activeSemester.progress.completedTopics}</strong>
                </span>
                <span>
                  Remaining:{" "}
                  <strong>{activeSemester.progress.remainingTopics}</strong>
                </span>
              </div>
            </div>
          </div>

          <div className={styles.sectionHeader}>
            <h3 className={styles.sectionTitle}>Subjects & Syllabus</h3>
            <button
              type="button"
              className={styles.primaryButton}
              onClick={openNewSubjectForm}
            >
              <Plus size={15} strokeWidth={2} aria-hidden="true" /> Add subject
            </button>
          </div>

          {showSubjectForm ? (
            <form onSubmit={handleSubjectSubmit} className={styles.formCard}>
              <h3 className={styles.formTitle}>
                {editingSubject ? "Edit subject" : "Add subject"}
              </h3>
              <div className={styles.formGrid}>
                <div className={styles.field}>
                  <label htmlFor="sub-name" className={styles.label}>
                    Subject name
                  </label>
                  <input
                    id="sub-name"
                    type="text"
                    className={styles.input}
                    placeholder="e.g., Operating Systems"
                    value={subName}
                    onChange={(e) => setSubName(e.target.value)}
                    required
                  />
                </div>
                <div className={styles.field}>
                  <label htmlFor="sub-code" className={styles.label}>
                    Subject code (optional)
                  </label>
                  <input
                    id="sub-code"
                    type="text"
                    className={styles.input}
                    placeholder="e.g., CS301"
                    value={subCode}
                    onChange={(e) => setSubCode(e.target.value)}
                  />
                </div>
              </div>
              <div className={styles.field}>
                <label htmlFor="sub-desc" className={styles.label}>
                  Description (optional)
                </label>
                <textarea
                  id="sub-desc"
                  className={styles.textarea}
                  placeholder="Instructor, grading notes, or overview..."
                  value={subDesc}
                  onChange={(e) => setSubDesc(e.target.value)}
                />
              </div>
              <div className={styles.formActions}>
                <button
                  type="button"
                  className={styles.secondaryButton}
                  onClick={() => setShowSubjectForm(false)}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className={styles.primaryButton}
                  disabled={saveSubjectMutation.isPending}
                >
                  {saveSubjectMutation.isPending ? "Saving..." : "Save subject"}
                </button>
              </div>
            </form>
          ) : null}

          {activeSemester.subjects.length === 0 ? (
            <div className={styles.emptyState}>
              <BookOpen size={22} aria-hidden="true" />
              <p>No subjects added to {activeSemester.name} yet.</p>
            </div>
          ) : (
            <div className={styles.subjectList}>
              {activeSemester.subjects.map((subject) => {
                const isExpanded = expandedSubjectIds.has(subject.id);

                return (
                  <article key={subject.id} className={styles.subjectCard}>
                    <div className={styles.subjectHeader}>
                      <div>
                        <div className={styles.subjectTitleRow}>
                          <h4 className={styles.subjectName}>{subject.name}</h4>
                          {subject.code ? (
                            <span className={styles.subjectCode}>
                              {subject.code}
                            </span>
                          ) : null}
                        </div>
                        {subject.description ? (
                          <p className={styles.subjectDesc}>
                            {subject.description}
                          </p>
                        ) : null}
                      </div>

                      <div className={styles.topicControls}>
                        <button
                          type="button"
                          className={styles.secondaryButton}
                          onClick={() => toggleSubjectExpand(subject.id)}
                          aria-expanded={isExpanded}
                        >
                          {isExpanded ? (
                            <>
                              <ChevronUp size={14} /> Hide syllabus
                            </>
                          ) : (
                            <>
                              <ChevronDown size={14} /> Syllabus & materials
                            </>
                          )}
                        </button>
                        <button
                          type="button"
                          className={styles.secondaryButton}
                          onClick={() => openEditSubjectForm(subject)}
                        >
                          <Pencil size={13} /> Edit
                        </button>
                        {confirmDeleteSubId === subject.id ? (
                          <>
                            <button
                              type="button"
                              className={styles.dangerButton}
                              onClick={() =>
                                deleteSubjectMutation.mutate(subject.id)
                              }
                            >
                              Confirm
                            </button>
                            <button
                              type="button"
                              className={styles.secondaryButton}
                              onClick={() => setConfirmDeleteSubId(null)}
                            >
                              Cancel
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            className={styles.secondaryButton}
                            onClick={() => setConfirmDeleteSubId(subject.id)}
                          >
                            <Trash2 size={13} /> Delete
                          </button>
                        )}
                      </div>
                    </div>

                    <div className={styles.progressBlock}>
                      <div className={styles.progressHeader}>
                        <span>
                          {subject.progress.completedTopics} /{" "}
                          {subject.progress.totalTopics} topics completed (
                          {subject.progress.remainingTopics} remaining)
                        </span>
                        <span>{subject.progress.percentage}%</span>
                      </div>
                      <div className={styles.progressTrack} aria-hidden="true">
                        <div
                          className={styles.progressFill}
                          style={{ width: `${subject.progress.percentage}%` }}
                        />
                      </div>
                    </div>

                    {isExpanded ? (
                      <div className={styles.subjectBody}>
                        {subject.units.map((unit) => (
                          <div key={unit.id} className={styles.unitBox}>
                            <div className={styles.unitHeader}>
                              <span className={styles.unitTitle}>
                                {unit.title} ({unit.progress.completedTopics}/
                                {unit.progress.totalTopics})
                              </span>
                              <button
                                type="button"
                                className={styles.secondaryButton}
                                onClick={() => deleteUnitMutation.mutate(unit.id)}
                              >
                                <Trash2 size={12} /> Remove unit
                              </button>
                            </div>

                            <div className={styles.topicList}>
                              {unit.topics.map((topic) => (
                                <div key={topic.id} className={styles.topicRow}>
                                  <span
                                    className={[
                                      styles.topicTitle,
                                      topic.status === "COMPLETED"
                                        ? styles.topicDone
                                        : "",
                                    ]
                                      .filter(Boolean)
                                      .join(" ")}
                                  >
                                    {topic.title}
                                  </span>
                                  <div className={styles.topicControls}>
                                    <select
                                      aria-label={`Status for ${topic.title}`}
                                      className={styles.topicSelect}
                                      value={topic.status}
                                      onChange={(e) =>
                                        updateTopicStatusMutation.mutate({
                                          topicId: topic.id,
                                          status: e.target
                                            .value as TopicStatusValue,
                                        })
                                      }
                                    >
                                      <option value="NOT_STARTED">
                                        Not Started
                                      </option>
                                      <option value="IN_PROGRESS">
                                        In Progress
                                      </option>
                                      <option value="COMPLETED">
                                        Completed
                                      </option>
                                    </select>
                                    <button
                                      type="button"
                                      className={styles.secondaryButton}
                                      aria-label={`Delete ${topic.title}`}
                                      onClick={() =>
                                        deleteTopicMutation.mutate(topic.id)
                                      }
                                    >
                                      <Trash2 size={12} />
                                    </button>
                                  </div>
                                </div>
                              ))}
                            </div>

                            <div className={styles.inlineAddRow}>
                              <input
                                type="text"
                                className={styles.input}
                                placeholder="Add topic to this unit..."
                                value={newTopicTitles[unit.id] ?? ""}
                                onChange={(e) =>
                                  setNewTopicTitles((prev) => ({
                                    ...prev,
                                    [unit.id]: e.target.value,
                                  }))
                                }
                              />
                              <button
                                type="button"
                                className={styles.secondaryButton}
                                onClick={() => {
                                  const title = (
                                    newTopicTitles[unit.id] ?? ""
                                  ).trim();
                                  if (!title) return;
                                  addTopicMutation.mutate({
                                    unitId: unit.id,
                                    title,
                                  });
                                }}
                              >
                                <Plus size={13} /> Add topic
                              </button>
                            </div>
                          </div>
                        ))}

                        <div className={styles.inlineAddRow}>
                          <input
                            type="text"
                            className={styles.input}
                            placeholder="Add syllabus unit (e.g., Unit 1: Process Management)..."
                            value={newUnitTitles[subject.id] ?? ""}
                            onChange={(e) =>
                              setNewUnitTitles((prev) => ({
                                ...prev,
                                [subject.id]: e.target.value,
                              }))
                            }
                          />
                          <button
                            type="button"
                            className={styles.secondaryButton}
                            onClick={() => {
                              const title = (
                                newUnitTitles[subject.id] ?? ""
                              ).trim();
                              if (!title) return;
                              addUnitMutation.mutate({
                                subjectId: subject.id,
                                title,
                              });
                            }}
                          >
                            <Plus size={13} /> Add unit
                          </button>
                        </div>

                        <div className={styles.materialsBox}>
                          <span className={styles.label}>Study materials</span>
                          {subject.materials.map((mat) => (
                            <div key={mat.id} className={styles.materialRow}>
                              <a
                                href={`/api/files/${encodeURIComponent(mat.id)}`}
                                className={styles.materialLink}
                              >
                                <FileText size={14} aria-hidden="true" />
                                {mat.originalName}
                              </a>
                              <button
                                type="button"
                                className={styles.secondaryButton}
                                onClick={() =>
                                  detachMaterialMutation.mutate({
                                    subjectId: subject.id,
                                    fileAssetId: mat.id,
                                  })
                                }
                              >
                                Unlink
                              </button>
                            </div>
                          ))}

                          {availableFiles.length > 0 ? (
                            <div className={styles.inlineAddRow}>
                              <select
                                aria-label={`Attach study material to ${subject.name}`}
                                className={styles.select}
                                value={attachSelection[subject.id] ?? ""}
                                onChange={(e) =>
                                  setAttachSelection((prev) => ({
                                    ...prev,
                                    [subject.id]: e.target.value,
                                  }))
                                }
                              >
                                <option value="">
                                  Link a file from Resource Library...
                                </option>
                                {availableFiles.map((file) => (
                                  <option key={file.id} value={file.id}>
                                    {file.originalName}
                                  </option>
                                ))}
                              </select>
                              <button
                                type="button"
                                className={styles.secondaryButton}
                                onClick={() => {
                                  const fileAssetId =
                                    attachSelection[subject.id];
                                  if (!fileAssetId) return;
                                  attachMaterialMutation.mutate({
                                    subjectId: subject.id,
                                    fileAssetId,
                                  });
                                }}
                              >
                                Link
                              </button>
                            </div>
                          ) : (
                            <span className={styles.overviewMeta}>
                              Upload documents in{" "}
                              <Link href="/resources" className={styles.materialLink}>
                                Resource Library
                              </Link>{" "}
                              to link them to this subject.
                            </span>
                          )}
                        </div>
                      </div>
                    ) : null}
                  </article>
                );
              })}
            </div>
          )}
        </>
      )}
    </section>
  );
}
