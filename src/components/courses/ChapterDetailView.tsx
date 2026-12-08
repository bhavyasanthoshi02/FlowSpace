"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ChevronRight, Pencil, Plus, Trash2, X } from "lucide-react";
import { PageHeader } from "@/components/common/PageHeader";
import type { ChapterDetailData } from "@/lib/courses/service";
import type { CourseSubtopicStatusValue } from "@/lib/courses/validation";
import styles from "./Courses.module.css";

export function ChapterDetailView({
  initialChapter,
}: {
  initialChapter: ChapterDetailData;
}) {
  const queryClient = useQueryClient();
  const { courseId, id: chapterId } = initialChapter;

  const [newTitle, setNewTitle] = useState("");
  const [editingSubId, setEditingSubId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState("");
  const [confirmDeleteSubId, setConfirmDeleteSubId] = useState<string | null>(
    null,
  );
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const chapterQuery = useQuery<ChapterDetailData>({
    queryKey: ["chapter-detail", courseId, chapterId],
    initialData: initialChapter,
    queryFn: async () => {
      const res = await fetch(
        `/api/courses/${encodeURIComponent(courseId)}/chapters/${encodeURIComponent(chapterId)}`,
      );
      const data = (await res.json()) as {
        chapter?: ChapterDetailData;
        error?: string;
      };
      if (!res.ok || !data.chapter) {
        throw new Error(data.error ?? "Unable to load chapter.");
      }
      return data.chapter;
    },
  });

  const chapter = chapterQuery.data ?? initialChapter;

  const invalidate = () => {
    void queryClient.invalidateQueries({
      queryKey: ["chapter-detail", courseId, chapterId],
    });
    void queryClient.invalidateQueries({
      queryKey: ["course-detail", courseId],
    });
    void queryClient.invalidateQueries({ queryKey: ["courses-list"] });
  };

  const addSubtopicMutation = useMutation({
    mutationFn: async (title: string) => {
      const res = await fetch(
        `/api/courses/${encodeURIComponent(courseId)}/chapters/${encodeURIComponent(chapterId)}/subtopics`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ title }),
        },
      );
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error ?? "Unable to add subtopic.");
    },
    onSuccess: () => {
      setNewTitle("");
      setFeedback(null);
      invalidate();
    },
    onError: (err: Error) => setFeedback({ type: "error", text: err.message }),
  });

  const updateSubtopicMutation = useMutation({
    mutationFn: async (payload: {
      subtopicId: string;
      title?: string;
      status?: CourseSubtopicStatusValue;
    }) => {
      const res = await fetch(
        `/api/courses/${encodeURIComponent(courseId)}/chapters/${encodeURIComponent(chapterId)}/subtopics/${encodeURIComponent(payload.subtopicId)}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            ...(payload.title !== undefined ? { title: payload.title } : {}),
            ...(payload.status !== undefined ? { status: payload.status } : {}),
          }),
        },
      );
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error ?? "Unable to update subtopic.");
    },
    onSuccess: () => {
      setEditingSubId(null);
      setEditingTitle("");
      setFeedback(null);
      invalidate();
    },
    onError: (err: Error) => setFeedback({ type: "error", text: err.message }),
  });

  const deleteSubtopicMutation = useMutation({
    mutationFn: async (subtopicId: string) => {
      const res = await fetch(
        `/api/courses/${encodeURIComponent(courseId)}/chapters/${encodeURIComponent(chapterId)}/subtopics/${encodeURIComponent(subtopicId)}`,
        { method: "DELETE" },
      );
      if (!res.ok) throw new Error("Unable to delete subtopic.");
    },
    onSuccess: () => {
      setConfirmDeleteSubId(null);
      invalidate();
    },
    onError: (err: Error) => setFeedback({ type: "error", text: err.message }),
  });

  function handleAdd(e: FormEvent) {
    e.preventDefault();
    if (!newTitle.trim()) return;
    addSubtopicMutation.mutate(newTitle.trim());
  }

  return (
    <section className={styles.workspace} aria-label={chapter.title}>
      <nav className={styles.breadcrumb} aria-label="Breadcrumb">
        <Link href="/courses" className={styles.breadcrumbLink}>
          Courses
        </Link>
        <ChevronRight size={13} />
        <Link href={`/courses/${courseId}`} className={styles.breadcrumbLink}>
          {chapter.courseName}
        </Link>
        <ChevronRight size={13} />
        <span>{chapter.title}</span>
      </nav>

      <PageHeader
        title={chapter.title}
        description="Update your knowledge and confidence for each subtopic."
      />

      {/* 3 Dashboard-Style KPI Cards */}
      <div className={styles.kpiStrip} aria-label="Chapter progress metrics">
        <div className={styles.kpiCell}>
          <span className={styles.kpiLabel}>Total Subtopics</span>
          <span className={styles.kpiValue}>{chapter.totalSubtopics}</span>
          <span className={styles.kpiSub}>In this chapter</span>
        </div>
        <div className={styles.kpiCell}>
          <span className={styles.kpiLabel}>Known Subtopics</span>
          <span className={styles.kpiValue}>{chapter.knownSubtopics}</span>
          <span className={styles.kpiSub}>Know It or Confident</span>
        </div>
        <div className={styles.kpiCell}>
          <span className={styles.kpiLabel}>Confident Subtopics</span>
          <span className={styles.kpiValue}>{chapter.confidentSubtopics}</span>
          <span className={styles.kpiSub}>Marked Confident</span>
        </div>
      </div>

      {/* Add Subtopic inline form */}
      <form className={styles.toolbar} onSubmit={handleAdd}>
        <input
          type="text"
          className={styles.searchInput}
          placeholder="Add a new subtopic..."
          value={newTitle}
          onChange={(e) => setNewTitle(e.target.value)}
        />
        <button
          type="submit"
          className={styles.primaryButton}
          disabled={!newTitle.trim() || addSubtopicMutation.isPending}
        >
          <Plus size={15} /> Add Subtopic
        </button>
      </form>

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

      {chapter.subtopics.length === 0 ? (
        <div className={styles.emptyState}>
          No subtopics yet. Add one above or import a syllabus from the course
          page.
        </div>
      ) : (
        <div className={styles.list}>
          {chapter.subtopics.map((sub) => (
            <div key={sub.id} className={styles.listRow}>
              {editingSubId === sub.id ? (
                <form
                  className={styles.actionsRow}
                  style={{ flex: 1 }}
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!editingTitle.trim()) return;
                    updateSubtopicMutation.mutate({
                      subtopicId: sub.id,
                      title: editingTitle.trim(),
                    });
                  }}
                >
                  <input
                    type="text"
                    className={styles.input}
                    value={editingTitle}
                    onChange={(e) => setEditingTitle(e.target.value)}
                    required
                  />
                  <button
                    type="submit"
                    className={styles.primaryButton}
                    disabled={updateSubtopicMutation.isPending}
                  >
                    Save
                  </button>
                  <button
                    type="button"
                    className={styles.secondaryButton}
                    onClick={() => {
                      setEditingSubId(null);
                      setEditingTitle("");
                    }}
                  >
                    <X size={13} />
                  </button>
                </form>
              ) : (
                <span className={styles.rowTitle}>{sub.title}</span>
              )}

              <div className={styles.rowRight}>
                <select
                  aria-label={`Status for ${sub.title}`}
                  className={styles.statusSelect}
                  value={sub.status}
                  disabled={updateSubtopicMutation.isPending}
                  onChange={(e) =>
                    updateSubtopicMutation.mutate({
                      subtopicId: sub.id,
                      status: e.target.value as CourseSubtopicStatusValue,
                    })
                  }
                >
                  <option value="NOT_STARTED">Not Started</option>
                  <option value="KNOW_IT">Know It</option>
                  <option value="CONFIDENT">Confident</option>
                </select>

                <button
                  type="button"
                  className={styles.secondaryButton}
                  aria-label={`Edit ${sub.title}`}
                  onClick={() => {
                    setEditingSubId(sub.id);
                    setEditingTitle(sub.title);
                  }}
                >
                  <Pencil size={13} />
                </button>

                {confirmDeleteSubId === sub.id ? (
                  <>
                    <button
                      type="button"
                      className={styles.dangerButton}
                      disabled={deleteSubtopicMutation.isPending}
                      onClick={() => deleteSubtopicMutation.mutate(sub.id)}
                    >
                      Delete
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
                    aria-label={`Delete ${sub.title}`}
                    onClick={() => setConfirmDeleteSubId(sub.id)}
                  >
                    <Trash2 size={13} />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
