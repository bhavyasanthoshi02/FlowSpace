"use client";

import { useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ChevronRight,
  FileUp,
  Pencil,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import { PageHeader } from "@/components/common/PageHeader";
import { SyllabusImporter } from "./SyllabusImporter";
import type {
  CourseChapterSummary,
  CourseDetailData,
} from "@/lib/courses/service";
import styles from "./Courses.module.css";

export function CourseDetailView({
  initialCourse,
}: {
  initialCourse: CourseDetailData;
}) {
  const queryClient = useQueryClient();
  const courseId = initialCourse.id;

  const [search, setSearch] = useState("");
  const [showAddUnit, setShowAddUnit] = useState(false);
  const [editingUnitId, setEditingUnitId] = useState<string | null>(null);
  const [unitTitle, setUnitTitle] = useState("");
  const [confirmDeleteUnitId, setConfirmDeleteUnitId] = useState<string | null>(
    null,
  );

  const [showAddChapter, setShowAddChapter] = useState(false);
  const [editingChapterId, setEditingChapterId] = useState<string | null>(null);
  const [chapterTitle, setChapterTitle] = useState("");
  const [chapterUnitId, setChapterUnitId] = useState<string>("");
  const [confirmDeleteChapterId, setConfirmDeleteChapterId] = useState<
    string | null
  >(null);

  const [showImport, setShowImport] = useState(false);
  const [importInitialText, setImportInitialText] = useState("");
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const courseQuery = useQuery<CourseDetailData>({
    queryKey: ["course-detail", courseId],
    initialData: initialCourse,
    queryFn: async () => {
      const res = await fetch(`/api/courses/${encodeURIComponent(courseId)}`);
      const data = (await res.json()) as {
        course?: CourseDetailData;
        error?: string;
      };
      if (!res.ok || !data.course) {
        throw new Error(data.error ?? "Unable to load course.");
      }
      return data.course;
    },
  });

  const course = courseQuery.data ?? initialCourse;

  const invalidate = () => {
    void queryClient.invalidateQueries({
      queryKey: ["course-detail", courseId],
    });
    void queryClient.invalidateQueries({ queryKey: ["courses-list"] });
  };

  // Unified search across units, chapters, and subtopics
  const filteredUnits = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return course.units;
    return course.units
      .map((u) => {
        const unitMatches = u.title.toLowerCase().includes(q);
        const matchingChapters = unitMatches
          ? u.chapters
          : u.chapters.filter(
              (ch) =>
                ch.title.toLowerCase().includes(q) ||
                ch.subtopicTitles.some((s) => s.toLowerCase().includes(q)),
            );
        if (!unitMatches && matchingChapters.length === 0) return null;
        return { ...u, chapters: matchingChapters };
      })
      .filter((u): u is NonNullable<typeof u> => u !== null);
  }, [course.units, search]);

  const filteredUnassigned = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return course.unassignedChapters;
    return course.unassignedChapters.filter(
      (ch) =>
        ch.title.toLowerCase().includes(q) ||
        ch.subtopicTitles.some((s) => s.toLowerCase().includes(q)),
    );
  }, [course.unassignedChapters, search]);

  const saveUnitMutation = useMutation({
    mutationFn: async () => {
      const url = editingUnitId
        ? `/api/courses/${encodeURIComponent(courseId)}/units/${encodeURIComponent(editingUnitId)}`
        : `/api/courses/${encodeURIComponent(courseId)}/units`;
      const method = editingUnitId ? "PATCH" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: unitTitle.trim() }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error ?? "Unable to save unit.");
    },
    onSuccess: () => {
      setShowAddUnit(false);
      setEditingUnitId(null);
      setUnitTitle("");
      setFeedback({ type: "success", text: "Unit saved." });
      invalidate();
    },
    onError: (err: Error) => setFeedback({ type: "error", text: err.message }),
  });

  const deleteUnitMutation = useMutation({
    mutationFn: async (unitId: string) => {
      const res = await fetch(
        `/api/courses/${encodeURIComponent(courseId)}/units/${encodeURIComponent(unitId)}`,
        { method: "DELETE" },
      );
      if (!res.ok) throw new Error("Unable to delete unit.");
    },
    onSuccess: () => {
      setConfirmDeleteUnitId(null);
      setFeedback({ type: "success", text: "Unit deleted." });
      invalidate();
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
          title: chapterTitle.trim(),
          unitId: chapterUnitId || null,
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error ?? "Unable to save chapter.");
    },
    onSuccess: () => {
      setShowAddChapter(false);
      setEditingChapterId(null);
      setChapterTitle("");
      setChapterUnitId("");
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

  const importMutation = useMutation({
    mutationFn: async (payload: {
      mode: "MERGE" | "REPLACE";
      units: Array<{
        title: string;
        chapters: Array<{ title: string; subtopics: string[] }>;
      }>;
    }) => {
      const res = await fetch(
        `/api/courses/${encodeURIComponent(courseId)}/import`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        },
      );
      const data = (await res.json()) as {
        summary?: {
          unitsAdded: number;
          chaptersAdded: number;
          subtopicsAdded: number;
          skippedDuplicates: number;
        };
        error?: string;
      };
      if (!res.ok || !data.summary) {
        throw new Error(data.error ?? "Unable to import syllabus.");
      }
      return data.summary;
    },
    onSuccess: (summary) => {
      setShowImport(false);
      setFeedback({
        type: "success",
        text: `Imported ${summary.unitsAdded} units, ${summary.chaptersAdded} chapters, and ${summary.subtopicsAdded} subtopics${summary.skippedDuplicates > 0 ? ` (${summary.skippedDuplicates} duplicates skipped)` : ""}.`,
      });
      invalidate();
    },
    onError: (err: Error) => setFeedback({ type: "error", text: err.message }),
  });

  function renderChapterRow(ch: CourseChapterSummary) {
    return (
      <div key={ch.id} className={styles.listRow}>
        <Link
          href={`/courses/${course.id}/chapters/${ch.id}`}
          className={styles.chapterLink}
        >
          <span className={styles.rowTitle}>{ch.title}</span>
          <div className={styles.actionsRow}>
            <span className={styles.pill}>
              {ch.knownSubtopics} / {ch.totalSubtopics} known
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
        </Link>

        <div className={styles.rowRight}>
          <button
            type="button"
            className={styles.secondaryButton}
            aria-label={`Edit ${ch.title}`}
            onClick={() => {
              setEditingChapterId(ch.id);
              setChapterTitle(ch.title);
              setChapterUnitId(ch.unitId ?? "");
              setShowAddChapter(true);
              setShowAddUnit(false);
              setShowImport(false);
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
                Delete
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
    );
  }

  const allExistingChapterTitles = [
    ...course.units.flatMap((u) => u.chapters.map((c) => c.title)),
    ...course.unassignedChapters.map((c) => c.title),
  ];

  return (
    <section className={styles.workspace} aria-label={course.name}>
      <nav className={styles.breadcrumb} aria-label="Breadcrumb">
        <Link href="/courses" className={styles.breadcrumbLink}>
          Courses
        </Link>
        <ChevronRight size={13} />
        <span>{course.name}</span>
      </nav>

      <PageHeader
        title={course.name}
        description={
          course.description ??
          "Organize units, chapters, and subtopics and track your mastery."
        }
      />

      {/* 3 Dashboard-Style KPI Cards (Chapter-based) */}
      <div className={styles.kpiStrip} aria-label="Course progress metrics">
        <div className={styles.kpiCell}>
          <span className={styles.kpiLabel}>Total Chapters</span>
          <span className={styles.kpiValue}>{course.totalChapters}</span>
          <span className={styles.kpiSub}>Across all units</span>
        </div>
        <div className={styles.kpiCell}>
          <span className={styles.kpiLabel}>Chapters Known</span>
          <span className={styles.kpiValue}>{course.chaptersKnown}</span>
          <span className={styles.kpiSub}>All subtopics Know It+</span>
        </div>
        <div className={styles.kpiCell}>
          <span className={styles.kpiLabel}>Chapters Confident About</span>
          <span className={styles.kpiValue}>{course.chaptersConfident}</span>
          <span className={styles.kpiSub}>All subtopics Confident</span>
        </div>
      </div>

      {/* Toolbar */}
      <div className={styles.toolbar}>
        <input
          type="search"
          className={styles.searchInput}
          placeholder="Search units, chapters, or subtopics..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <div className={styles.actionsRow}>
          <button
            type="button"
            className={styles.secondaryButton}
            onClick={() => {
              setShowImport((v) => !v);
              setShowAddUnit(false);
              setShowAddChapter(false);
            }}
          >
            <FileUp size={15} /> Import Syllabus
          </button>
          <button
            type="button"
            className={styles.secondaryButton}
            onClick={() => {
              setEditingUnitId(null);
              setUnitTitle("");
              setShowAddUnit((v) => !v);
              setShowAddChapter(false);
              setShowImport(false);
            }}
          >
            <Plus size={15} /> Add Unit
          </button>
          <button
            type="button"
            className={styles.primaryButton}
            onClick={() => {
              setEditingChapterId(null);
              setChapterTitle("");
              setChapterUnitId(course.units[0]?.id ?? "");
              setShowAddChapter((v) => !v);
              setShowAddUnit(false);
              setShowImport(false);
            }}
          >
            <Plus size={15} /> Add Chapter
          </button>
        </div>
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

      {/* Add / Edit Unit Panel */}
      {showAddUnit ? (
        <form
          className={styles.panel}
          onSubmit={(e: FormEvent) => {
            e.preventDefault();
            if (!unitTitle.trim()) return;
            saveUnitMutation.mutate();
          }}
        >
          <div className={styles.panelHeader}>
            <h2 className={styles.panelTitle}>
              {editingUnitId ? "Rename Unit" : "Add Unit"}
            </h2>
            <button
              type="button"
              className={styles.secondaryButton}
              onClick={() => setShowAddUnit(false)}
            >
              <X size={14} /> Close
            </button>
          </div>
          <div className={styles.field}>
            <label htmlFor="unit-title" className={styles.label}>
              Unit Name *
            </label>
            <input
              id="unit-title"
              type="text"
              className={styles.input}
              value={unitTitle}
              onChange={(e) => setUnitTitle(e.target.value)}
              placeholder="e.g. Unit 1: Linear Data Structures"
              required
            />
          </div>
          <div className={styles.actionsRow}>
            <button
              type="submit"
              className={styles.primaryButton}
              disabled={saveUnitMutation.isPending}
            >
              {saveUnitMutation.isPending ? "Saving..." : "Save Unit"}
            </button>
          </div>
        </form>
      ) : null}

      {/* Add / Edit Chapter Panel */}
      {showAddChapter ? (
        <form
          className={styles.panel}
          onSubmit={(e: FormEvent) => {
            e.preventDefault();
            if (!chapterTitle.trim()) return;
            saveChapterMutation.mutate();
          }}
        >
          <div className={styles.panelHeader}>
            <h2 className={styles.panelTitle}>
              {editingChapterId ? "Edit Chapter" : "Add Chapter"}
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
            <label htmlFor="chapter-title" className={styles.label}>
              Chapter Name *
            </label>
            <input
              id="chapter-title"
              type="text"
              className={styles.input}
              value={chapterTitle}
              onChange={(e) => setChapterTitle(e.target.value)}
              placeholder="e.g. Arrays"
              required
            />
          </div>
          {course.units.length > 0 ? (
            <div className={styles.field}>
              <label htmlFor="chapter-unit" className={styles.label}>
                Unit
              </label>
              <select
                id="chapter-unit"
                className={styles.statusSelect}
                value={chapterUnitId}
                onChange={(e) => setChapterUnitId(e.target.value)}
              >
                <option value="">General (Unassigned)</option>
                {course.units.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.title}
                  </option>
                ))}
              </select>
            </div>
          ) : null}
          <div className={styles.actionsRow}>
            <button
              type="submit"
              className={styles.primaryButton}
              disabled={saveChapterMutation.isPending}
            >
              {saveChapterMutation.isPending ? "Saving..." : "Save Chapter"}
            </button>
          </div>
        </form>
      ) : null}

      {/* Recovery banner if description contains multi-line syllabus-like text */}
      {course.description &&
      course.description.includes("\n") &&
      course.description.length > 80 &&
      !showImport ? (
        <div className={styles.bannerWarn}>
          <div className={styles.panelHeader}>
            <span>
              This course description contains multi-line text. You can extract
              it into structured Units, Chapters, and Subtopics without changing
              the original description.
            </span>
            <button
              type="button"
              className={styles.primaryButton}
              onClick={() => {
                setImportInitialText(course.description ?? "");
                setShowImport(true);
              }}
            >
              Extract Syllabus
            </button>
          </div>
        </div>
      ) : null}

      {/* 4-Level Raw Text Syllabus Importer */}
      {showImport ? (
        <SyllabusImporter
          existingUnitTitles={course.units.map((u) => u.title)}
          existingChapterTitles={allExistingChapterTitles}
          initialRawText={importInitialText}
          isImporting={importMutation.isPending}
          onConfirmImport={(payload) => importMutation.mutate(payload)}
          onClose={() => {
            setShowImport(false);
            setImportInitialText("");
          }}
        />
      ) : null}

      {/* Units List (clicking a unit opens its dedicated Unit Details page) */}
      {filteredUnits.length === 0 && filteredUnassigned.length === 0 ? (
        <div className={styles.emptyState}>
          {course.units.length === 0 && course.unassignedChapters.length === 0
            ? "No units yet. Add a unit manually or use Import Syllabus to paste your course outline."
            : "No units, chapters, or subtopics match your search."}
        </div>
      ) : (
        <>
          {filteredUnits.length > 0 ? (
            <div className={styles.list}>
              {filteredUnits.map((unit, idx) => {
                const totalSubtopics = unit.chapters.reduce(
                  (s, c) => s + c.totalSubtopics,
                  0,
                );
                const knownSubtopics = unit.chapters.reduce(
                  (s, c) => s + c.knownSubtopics,
                  0,
                );
                const pct =
                  totalSubtopics > 0
                    ? Math.round((knownSubtopics / totalSubtopics) * 100)
                    : null;

                return (
                  <div key={unit.id} className={styles.listRow}>
                    <Link
                      href={`/courses/${course.id}/units/${unit.id}`}
                      className={styles.chapterLink}
                    >
                      <span className={styles.rowTitle}>
                        Unit {idx + 1} — {unit.title}
                      </span>
                      <div className={styles.actionsRow}>
                        <span className={styles.pill}>
                          {unit.chapters.length}{" "}
                          {unit.chapters.length === 1 ? "chapter" : "chapters"}
                        </span>
                        <span className={styles.pill}>
                          {totalSubtopics} subtopics
                        </span>
                        {pct !== null ? (
                          <span className={`${styles.pill} ${styles.pillSage}`}>
                            {pct}% known
                          </span>
                        ) : null}
                      </div>
                    </Link>

                    <div className={styles.rowRight}>
                      <button
                        type="button"
                        className={styles.secondaryButton}
                        aria-label={`Rename ${unit.title}`}
                        onClick={() => {
                          setEditingUnitId(unit.id);
                          setUnitTitle(unit.title);
                          setShowAddUnit(true);
                          setShowAddChapter(false);
                        }}
                      >
                        <Pencil size={13} />
                      </button>
                      {confirmDeleteUnitId === unit.id ? (
                        <>
                          <button
                            type="button"
                            className={styles.dangerButton}
                            disabled={deleteUnitMutation.isPending}
                            onClick={() => deleteUnitMutation.mutate(unit.id)}
                          >
                            Delete ({unit.chapters.length} chapters)
                          </button>
                          <button
                            type="button"
                            className={styles.secondaryButton}
                            onClick={() => setConfirmDeleteUnitId(null)}
                          >
                            Cancel
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          className={styles.secondaryButton}
                          aria-label={`Delete ${unit.title}`}
                          onClick={() => setConfirmDeleteUnitId(unit.id)}
                        >
                          <Trash2 size={13} />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : null}

          {filteredUnassigned.length > 0 ? (
            <div className={styles.panel}>
              <div className={styles.panelHeader}>
                <h2 className={styles.panelTitle}>General Chapters</h2>
              </div>
              <div className={styles.list}>
                {filteredUnassigned.map(renderChapterRow)}
              </div>
            </div>
          ) : null}
        </>
      )}
    </section>
  );
}
