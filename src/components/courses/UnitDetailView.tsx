"use client";

import { useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ChevronDown,
  ChevronRight,
  Pencil,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import { PageHeader } from "@/components/common/PageHeader";
import type { UnitDetailData } from "@/lib/courses/service";
import type { CourseSubtopicStatusValue } from "@/lib/courses/validation";
import styles from "./Courses.module.css";

export function UnitDetailView({
  initialUnit,
}: {
  initialUnit: UnitDetailData;
}) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { courseId, id: unitId } = initialUnit;

  const [search, setSearch] = useState("");
  const [expandedChapterId, setExpandedChapterId] = useState<string | null>(
    initialUnit.chapters[0]?.id ?? null,
  );

  // Unit edit/delete
  const [editingUnit, setEditingUnit] = useState(false);
  const [unitTitleInput, setUnitTitleInput] = useState(initialUnit.title);
  const [confirmDeleteUnit, setConfirmDeleteUnit] = useState(false);

  // Chapter add/edit/delete
  const [showAddChapter, setShowAddChapter] = useState(false);
  const [editingChapterId, setEditingChapterId] = useState<string | null>(null);
  const [chapterTitleInput, setChapterTitleInput] = useState("");
  const [confirmDeleteChapterId, setConfirmDeleteChapterId] = useState<
    string | null
  >(null);

  // Subtopic add/edit/delete
  const [newSubtopicByChapter, setNewSubtopicByChapter] = useState<
    Record<string, string>
  >({});
  const [editingSubId, setEditingSubId] = useState<string | null>(null);
  const [editingSubTitle, setEditingSubTitle] = useState("");
  const [confirmDeleteSubId, setConfirmDeleteSubId] = useState<string | null>(
    null,
  );

  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const unitQuery = useQuery<UnitDetailData>({
    queryKey: ["unit-detail", courseId, unitId],
    initialData: initialUnit,
    queryFn: async () => {
      const res = await fetch(
        `/api/courses/${encodeURIComponent(courseId)}/units/${encodeURIComponent(unitId)}`,
      );
      const data = (await res.json()) as {
        unit?: UnitDetailData;
        error?: string;
      };
      if (!res.ok || !data.unit) {
        throw new Error(data.error ?? "Unable to load unit.");
      }
      return data.unit;
    },
  });

  const unit = unitQuery.data ?? initialUnit;

  const invalidate = () => {
    void queryClient.invalidateQueries({
      queryKey: ["unit-detail", courseId, unitId],
    });
    void queryClient.invalidateQueries({
      queryKey: ["course-detail", courseId],
    });
    void queryClient.invalidateQueries({ queryKey: ["courses-list"] });
  };

  const filteredChapters = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return unit.chapters;
    return unit.chapters.filter(
      (ch) =>
        ch.title.toLowerCase().includes(q) ||
        ch.subtopics.some((s) => s.title.toLowerCase().includes(q)),
    );
  }, [unit.chapters, search]);

  const updateUnitMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch(
        `/api/courses/${encodeURIComponent(courseId)}/units/${encodeURIComponent(unitId)}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ title: unitTitleInput.trim() }),
        },
      );
      if (!res.ok) throw new Error("Unable to rename unit.");
    },
    onSuccess: () => {
      setEditingUnit(false);
      setFeedback({ type: "success", text: "Unit renamed." });
      invalidate();
    },
    onError: (err: Error) => setFeedback({ type: "error", text: err.message }),
  });

  const deleteUnitMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch(
        `/api/courses/${encodeURIComponent(courseId)}/units/${encodeURIComponent(unitId)}`,
        { method: "DELETE" },
      );
      if (!res.ok) throw new Error("Unable to delete unit.");
    },
    onSuccess: () => {
      invalidate();
      router.push(`/courses/${courseId}`);
    },
    onError: (err: Error) => setFeedback({ type: "error", text: err.message }),
  });

  const saveChapterMutation = useMutation({
    mutationFn: async () => {
      const url = editingChapterId
        ? `/api/courses/${encodeURIComponent(courseId)}/chapters/${encodeURIComponent(editingChapterId)}`
        : `/api/courses/${encodeURIComponent(courseId)}/chapters`;
      const method = editingChapterId ? "PATCH" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: chapterTitleInput.trim(),
          unitId,
        }),
      });
      if (!res.ok) throw new Error("Unable to save chapter.");
    },
    onSuccess: () => {
      setShowAddChapter(false);
      setEditingChapterId(null);
      setChapterTitleInput("");
      setFeedback({ type: "success", text: "Chapter saved." });
      invalidate();
    },
    onError: (err: Error) => setFeedback({ type: "error", text: err.message }),
  });

  const deleteChapterMutation = useMutation({
    mutationFn: async (chapterId: string) => {
      const res = await fetch(
        `/api/courses/${encodeURIComponent(courseId)}/chapters/${encodeURIComponent(chapterId)}`,
        { method: "DELETE" },
      );
      if (!res.ok) throw new Error("Unable to delete chapter.");
    },
    onSuccess: () => {
      setConfirmDeleteChapterId(null);
      setFeedback({ type: "success", text: "Chapter deleted." });
      invalidate();
    },
    onError: (err: Error) => setFeedback({ type: "error", text: err.message }),
  });

  const addSubtopicMutation = useMutation({
    mutationFn: async (payload: { chapterId: string; title: string }) => {
      const res = await fetch(
        `/api/courses/${encodeURIComponent(courseId)}/chapters/${encodeURIComponent(payload.chapterId)}/subtopics`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ title: payload.title }),
        },
      );
      if (!res.ok) throw new Error("Unable to add subtopic.");
      return payload.chapterId;
    },
    onSuccess: (chapterId) => {
      setNewSubtopicByChapter((prev) => ({ ...prev, [chapterId]: "" }));
      setFeedback(null);
      invalidate();
    },
    onError: (err: Error) => setFeedback({ type: "error", text: err.message }),
  });

  const updateSubtopicMutation = useMutation({
    mutationFn: async (payload: {
      chapterId: string;
      subtopicId: string;
      title?: string;
      status?: CourseSubtopicStatusValue;
    }) => {
      const res = await fetch(
        `/api/courses/${encodeURIComponent(courseId)}/chapters/${encodeURIComponent(payload.chapterId)}/subtopics/${encodeURIComponent(payload.subtopicId)}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            ...(payload.title !== undefined ? { title: payload.title } : {}),
            ...(payload.status !== undefined ? { status: payload.status } : {}),
          }),
        },
      );
      if (!res.ok) throw new Error("Unable to update subtopic.");
    },
    onSuccess: () => {
      setEditingSubId(null);
      setEditingSubTitle("");
      setFeedback(null);
      invalidate();
    },
    onError: (err: Error) => setFeedback({ type: "error", text: err.message }),
  });

  const deleteSubtopicMutation = useMutation({
    mutationFn: async (payload: { chapterId: string; subtopicId: string }) => {
      const res = await fetch(
        `/api/courses/${encodeURIComponent(courseId)}/chapters/${encodeURIComponent(payload.chapterId)}/subtopics/${encodeURIComponent(payload.subtopicId)}`,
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

  return (
    <section className={styles.workspace} aria-label={unit.title}>
      <nav className={styles.breadcrumb} aria-label="Breadcrumb">
        <Link href="/courses" className={styles.breadcrumbLink}>
          Courses
        </Link>
        <ChevronRight size={13} />
        <Link href={`/courses/${courseId}`} className={styles.breadcrumbLink}>
          {unit.courseName}
        </Link>
        <ChevronRight size={13} />
        <span>{unit.title}</span>
      </nav>

      <div className={styles.toolbar}>
        <PageHeader
          title={unit.title}
          description="Click any chapter to expand its subtopics and update your learning confidence."
        />
        <div className={styles.actionsRow}>
          <button
            type="button"
            className={styles.secondaryButton}
            onClick={() => {
              setUnitTitleInput(unit.title);
              setEditingUnit((v) => !v);
            }}
          >
            <Pencil size={13} /> Edit Unit
          </button>
          {confirmDeleteUnit ? (
            <>
              <button
                type="button"
                className={styles.dangerButton}
                disabled={deleteUnitMutation.isPending}
                onClick={() => deleteUnitMutation.mutate()}
              >
                Confirm Delete ({unit.chapters.length} chapters)
              </button>
              <button
                type="button"
                className={styles.secondaryButton}
                onClick={() => setConfirmDeleteUnit(false)}
              >
                Cancel
              </button>
            </>
          ) : (
            <button
              type="button"
              className={styles.secondaryButton}
              onClick={() => setConfirmDeleteUnit(true)}
            >
              <Trash2 size={13} /> Delete Unit
            </button>
          )}
        </div>
      </div>

      {editingUnit ? (
        <form
          className={styles.panel}
          onSubmit={(e: FormEvent) => {
            e.preventDefault();
            if (!unitTitleInput.trim()) return;
            updateUnitMutation.mutate();
          }}
        >
          <div className={styles.field}>
            <label htmlFor="edit-unit-title" className={styles.label}>
              Unit Title *
            </label>
            <input
              id="edit-unit-title"
              type="text"
              className={styles.input}
              value={unitTitleInput}
              onChange={(e) => setUnitTitleInput(e.target.value)}
              required
            />
          </div>
          <div className={styles.actionsRow}>
            <button
              type="submit"
              className={styles.primaryButton}
              disabled={updateUnitMutation.isPending}
            >
              Save Unit
            </button>
            <button
              type="button"
              className={styles.secondaryButton}
              onClick={() => setEditingUnit(false)}
            >
              Cancel
            </button>
          </div>
        </form>
      ) : null}

      <div className={styles.toolbar}>
        <input
          type="search"
          className={styles.searchInput}
          placeholder="Search chapters or subtopics in this unit..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <button
          type="button"
          className={styles.primaryButton}
          onClick={() => {
            setEditingChapterId(null);
            setChapterTitleInput("");
            setShowAddChapter((v) => !v);
          }}
        >
          <Plus size={15} /> Add Chapter
        </button>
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

      {showAddChapter ? (
        <form
          className={styles.panel}
          onSubmit={(e: FormEvent) => {
            e.preventDefault();
            if (!chapterTitleInput.trim()) return;
            saveChapterMutation.mutate();
          }}
        >
          <div className={styles.panelHeader}>
            <h2 className={styles.panelTitle}>
              {editingChapterId ? "Rename Chapter" : "Add Chapter"}
            </h2>
            <button
              type="button"
              className={styles.secondaryButton}
              onClick={() => setShowAddChapter(false)}
            >
              <X size={14} /> Close
            </button>
          </div>
          <div className={styles.field}>
            <label htmlFor="unit-chapter-title" className={styles.label}>
              Chapter Name *
            </label>
            <input
              id="unit-chapter-title"
              type="text"
              className={styles.input}
              value={chapterTitleInput}
              onChange={(e) => setChapterTitleInput(e.target.value)}
              placeholder="e.g. Introduction to DSA"
              required
            />
          </div>
          <div className={styles.actionsRow}>
            <button
              type="submit"
              className={styles.primaryButton}
              disabled={saveChapterMutation.isPending}
            >
              Save Chapter
            </button>
          </div>
        </form>
      ) : null}

      {filteredChapters.length === 0 ? (
        <div className={styles.emptyState}>
          {unit.chapters.length === 0
            ? "No chapters in this unit yet. Add a chapter above."
            : "No chapters or subtopics match your search."}
        </div>
      ) : (
        <div className={styles.list}>
          {filteredChapters.map((ch, idx) => {
            const isExpanded = expandedChapterId === ch.id;
            const pct =
              ch.totalSubtopics > 0
                ? Math.round((ch.knownSubtopics / ch.totalSubtopics) * 100)
                : 0;
            const newSubVal = newSubtopicByChapter[ch.id] ?? "";

            return (
              <div key={ch.id} className={styles.previewChapter} style={{ borderRadius: 0, border: "none", borderBottom: "1px solid var(--color-border-subtle)", background: "var(--color-bg-surface)" }}>
                {/* Accordion Chapter Header */}
                <div className={styles.listRow} style={{ padding: "6px 4px", borderBottom: "none" }}>
                  <button
                    type="button"
                    className={styles.chapterLink}
                    aria-expanded={isExpanded}
                    onClick={() =>
                      setExpandedChapterId(isExpanded ? null : ch.id)
                    }
                    style={{ textAlign: "left" }}
                  >
                    <span className={styles.actionsRow}>
                      {isExpanded ? (
                        <ChevronDown size={16} />
                      ) : (
                        <ChevronRight size={16} />
                      )}
                      <span className={styles.rowTitle}>
                        Chapter {idx + 1} — {ch.title}
                      </span>
                    </span>
                    <div className={styles.actionsRow}>
                      <span className={styles.pill}>
                        {ch.knownSubtopics} / {ch.totalSubtopics} known ({pct}%)
                      </span>
                      <span className={styles.pill}>
                        {ch.confidentSubtopics} confident
                      </span>
                      {ch.isConfident ? (
                        <span className={`${styles.pill} ${styles.pillSage}`}>
                          Confident
                        </span>
                      ) : ch.isKnown ? (
                        <span className={`${styles.pill} ${styles.pillApricot}`}>
                          Known
                        </span>
                      ) : null}
                    </div>
                  </button>

                  <div className={styles.rowRight}>
                    <button
                      type="button"
                      className={styles.secondaryButton}
                      aria-label={`Rename ${ch.title}`}
                      onClick={() => {
                        setEditingChapterId(ch.id);
                        setChapterTitleInput(ch.title);
                        setShowAddChapter(true);
                      }}
                    >
                      <Pencil size={13} />
                    </button>
                    {confirmDeleteChapterId === ch.id ? (
                      <>
                        <button
                          type="button"
                          className={styles.dangerButton}
                          disabled={deleteChapterMutation.isPending}
                          onClick={() => deleteChapterMutation.mutate(ch.id)}
                        >
                          Delete ({ch.totalSubtopics} subtopics)
                        </button>
                        <button
                          type="button"
                          className={styles.secondaryButton}
                          onClick={() => setConfirmDeleteChapterId(null)}
                        >
                          Cancel
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        className={styles.secondaryButton}
                        aria-label={`Delete ${ch.title}`}
                        onClick={() => setConfirmDeleteChapterId(ch.id)}
                      >
                        <Trash2 size={13} />
                      </button>
                    )}
                  </div>
                </div>

                {/* Expanded Subtopics */}
                {isExpanded ? (
                  <div style={{ paddingLeft: 24, display: "flex", flexDirection: "column", gap: 10 }}>
                    <form
                      className={styles.actionsRow}
                      onSubmit={(e: FormEvent) => {
                        e.preventDefault();
                        if (!newSubVal.trim()) return;
                        addSubtopicMutation.mutate({
                          chapterId: ch.id,
                          title: newSubVal.trim(),
                        });
                      }}
                    >
                      <input
                        type="text"
                        className={styles.input}
                        style={{ flex: 1, minWidth: 180 }}
                        placeholder="Add subtopic to this chapter..."
                        value={newSubVal}
                        onChange={(e) =>
                          setNewSubtopicByChapter((prev) => ({
                            ...prev,
                            [ch.id]: e.target.value,
                          }))
                        }
                      />
                      <button
                        type="submit"
                        className={styles.primaryButton}
                        disabled={!newSubVal.trim() || addSubtopicMutation.isPending}
                      >
                        <Plus size={14} /> Add Subtopic
                      </button>
                    </form>

                    {ch.subtopics.length === 0 ? (
                      <div className={styles.emptyState}>
                        No subtopics in this chapter yet.
                      </div>
                    ) : (
                      <div className={styles.list}>
                        {ch.subtopics.map((sub) => (
                          <div key={sub.id} className={styles.listRow}>
                            {editingSubId === sub.id ? (
                              <form
                                className={styles.actionsRow}
                                style={{ flex: 1 }}
                                onSubmit={(e: FormEvent) => {
                                  e.preventDefault();
                                  if (!editingSubTitle.trim()) return;
                                  updateSubtopicMutation.mutate({
                                    chapterId: ch.id,
                                    subtopicId: sub.id,
                                    title: editingSubTitle.trim(),
                                  });
                                }}
                              >
                                <input
                                  type="text"
                                  className={styles.input}
                                  value={editingSubTitle}
                                  onChange={(e) =>
                                    setEditingSubTitle(e.target.value)
                                  }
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
                                  onClick={() => setEditingSubId(null)}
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
                                    chapterId: ch.id,
                                    subtopicId: sub.id,
                                    status: e.target
                                      .value as CourseSubtopicStatusValue,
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
                                  setEditingSubTitle(sub.title);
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
                                    onClick={() =>
                                      deleteSubtopicMutation.mutate({
                                        chapterId: ch.id,
                                        subtopicId: sub.id,
                                      })
                                    }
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
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
