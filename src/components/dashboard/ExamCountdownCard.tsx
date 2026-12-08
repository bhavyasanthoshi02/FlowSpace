"use client";

import { useMemo, useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { DatePicker } from "@/components/common/DatePicker";
import type { ExamItem, ExamsListResponse } from "@/lib/exams/service";
import styles from "./DashboardWidgets.module.css";

function getLocalTodayKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function diffDays(targetKey: string, todayKey: string): number {
  const [ty, tm, td] = targetKey.split("-").map(Number);
  const [ny, nm, nd] = todayKey.split("-").map(Number);
  const tUtc = Date.UTC(ty!, tm! - 1, td!);
  const nUtc = Date.UTC(ny!, nm! - 1, nd!);
  return Math.round((tUtc - nUtc) / (24 * 60 * 60 * 1000));
}

function formatExamDate(key: string): string {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y!, m! - 1, d!).toLocaleDateString([], {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function ExamCountdownCard() {
  const queryClient = useQueryClient();
  const todayKey = useMemo(() => getLocalTodayKey(), []);

  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [courseId, setCourseId] = useState("");
  const [examDate, setExamDate] = useState("");
  const [description, setDescription] = useState("");
  const [formError, setFormError] = useState<string | null>(null);

  const examsQuery = useQuery<ExamsListResponse>({
    queryKey: ["user-exams"],
    queryFn: async () => {
      const res = await fetch("/api/exams");
      const data = (await res.json()) as ExamsListResponse & { error?: string };
      if (!res.ok) throw new Error(data.error ?? "Unable to load exams.");
      return data;
    },
  });

  const exams = useMemo(() => examsQuery.data?.exams ?? [], [examsQuery.data]);
  const courses = examsQuery.data?.courses ?? [];

  const { upcoming, past } = useMemo(() => {
    const up: ExamItem[] = [];
    const pa: ExamItem[] = [];
    for (const ex of exams) {
      if (diffDays(ex.examDate, todayKey) >= 0) up.push(ex);
      else pa.push(ex);
    }
    return { upcoming: up, past: pa.reverse() };
  }, [exams, todayKey]);

  function resetForm() {
    setEditingId(null);
    setName("");
    setCourseId("");
    setExamDate("");
    setDescription("");
    setFormError(null);
  }

  const saveMutation = useMutation({
    mutationFn: async () => {
      const url = editingId
        ? `/api/exams/${encodeURIComponent(editingId)}`
        : "/api/exams";
      const method = editingId ? "PATCH" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          courseId: courseId || null,
          examDate,
          description: description.trim() || null,
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error ?? "Unable to save exam.");
    },
    onSuccess: () => {
      setShowForm(false);
      resetForm();
      void queryClient.invalidateQueries({ queryKey: ["user-exams"] });
    },
    onError: (err: Error) => setFormError(err.message),
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/exams/${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("Unable to delete exam.");
    },
    onSuccess: () => {
      setConfirmDeleteId(null);
      void queryClient.invalidateQueries({ queryKey: ["user-exams"] });
    },
  });

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setFormError(null);
    if (!name.trim()) {
      setFormError("Exam name is required.");
      return;
    }
    if (!examDate) {
      setFormError("Exam date is required.");
      return;
    }
    saveMutation.mutate();
  }

  function renderCountdown(dateKey: string) {
    const days = diffDays(dateKey, todayKey);
    if (days < 0) {
      return <span className={styles.countdownPast}>Past</span>;
    }
    if (days === 0) {
      return <span className={styles.countdownSoon}>Today</span>;
    }
    if (days === 1) {
      return <span className={styles.countdownSoon}>Tomorrow</span>;
    }
    return (
      <span
        className={days <= 7 ? styles.countdownSoon : styles.countdownBadge}
      >
        {days} days left
      </span>
    );
  }

  const displayedExams = [...upcoming, ...past].slice(0, 6);

  return (
    <section className={styles.section} aria-label="Upcoming examinations">
      <div className={styles.sectionHeader}>
        <h2 className={styles.sectionTitle}>Upcoming Examinations</h2>
        <button
          type="button"
          className={styles.primaryBtn}
          onClick={() => {
            resetForm();
            setShowForm((v) => !v);
          }}
        >
          <Plus size={13} /> Add Exam
        </button>
      </div>

      <div className={styles.panel}>
        {showForm ? (
          <form className={styles.form} onSubmit={handleSubmit}>
            <input
              type="text"
              className={styles.input}
              placeholder="Exam name (e.g. DSA Midterm) *"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
            <select
              className={styles.select}
              aria-label="Associated course"
              value={courseId}
              onChange={(e) => setCourseId(e.target.value)}
            >
              <option value="">No associated course</option>
              {courses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            <DatePicker
              value={examDate}
              onChange={setExamDate}
              placeholder="Select exam date *"
              required
            />
            <input
              type="text"
              className={styles.input}
              placeholder="Optional notes or syllabus scope"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
            {formError ? <p className={styles.errorText}>{formError}</p> : null}
            <div className={styles.formActions}>
              <button
                type="submit"
                className={styles.primaryBtn}
                disabled={saveMutation.isPending}
              >
                {saveMutation.isPending ? "Saving..." : "Save Exam"}
              </button>
              <button
                type="button"
                className={styles.secondaryBtn}
                onClick={() => {
                  setShowForm(false);
                  resetForm();
                }}
              >
                Cancel
              </button>
            </div>
          </form>
        ) : null}

        {examsQuery.isLoading ? (
          <p className={styles.emptyText}>Loading examinations...</p>
        ) : displayedExams.length === 0 ? (
          <p className={styles.emptyText}>
            No examinations scheduled yet. Click &ldquo;Add Exam&rdquo; to track
            your upcoming exam dates.
          </p>
        ) : (
          <div className={styles.examList}>
            {displayedExams.map((ex) => (
              <div key={ex.id} className={styles.examRow}>
                <div className={styles.examInfo}>
                  <span className={styles.examName}>{ex.name}</span>
                  <span className={styles.examMeta}>
                    {ex.courseName ? `${ex.courseName} · ` : ""}
                    {formatExamDate(ex.examDate)}
                  </span>
                </div>

                <div className={styles.examRight}>
                  {renderCountdown(ex.examDate)}
                  <button
                    type="button"
                    className={styles.iconBtn}
                    aria-label={`Edit ${ex.name}`}
                    onClick={() => {
                      setEditingId(ex.id);
                      setName(ex.name);
                      setCourseId(ex.courseId ?? "");
                      setExamDate(ex.examDate);
                      setDescription(ex.description ?? "");
                      setShowForm(true);
                    }}
                  >
                    <Pencil size={12} />
                  </button>
                  {confirmDeleteId === ex.id ? (
                    <button
                      type="button"
                      className={styles.dangerBtn}
                      disabled={deleteMutation.isPending}
                      onClick={() => deleteMutation.mutate(ex.id)}
                    >
                      Confirm
                    </button>
                  ) : (
                    <button
                      type="button"
                      className={styles.iconBtn}
                      aria-label={`Delete ${ex.name}`}
                      onClick={() => setConfirmDeleteId(ex.id)}
                    >
                      <Trash2 size={12} />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
