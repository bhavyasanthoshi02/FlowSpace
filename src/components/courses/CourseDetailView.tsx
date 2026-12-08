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
import type { CourseDetailData } from "@/lib/courses/service";
import styles from "./Courses.module.css";

export function CourseDetailView({
  initialCourse,
}: {
  initialCourse: CourseDetailData;
}) {
  const queryClient = useQueryClient();
  const courseId = initialCourse.id;

  const [search, setSearch] = useState("");
  const [showAddChapter, setShowAddChapter] = useState(false);
  const [editingChapterId, setEditingChapterId] = useState<string | null>(null);
  const [chapterTitle, setChapterTitle] = useState("");
  const [confirmDeleteChapterId, setConfirmDeleteChapterId] = useState<
    string | null
  >(null);

  // Raw Text Syllabus Import state
  const [showImport, setShowImport] = useState(false);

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

  const filteredChapters = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return course.chapters;
    return course.chapters.filter((ch) => ch.title.toLowerCase().includes(q));
  }, [course.chapters, search]);

  const invalidate = () => {
    void queryClient.invalidateQueries({
      queryKey: ["course-detail", courseId],
    });
    void queryClient.invalidateQueries({ queryKey: ["courses-list"] });
  };

  const saveChapterMutation = useMutation({
    mutationFn: async () => {
      const url = editingChapterId
        ? `/api/courses/${encodeURIComponent(courseId)}/chapters/${encodeURIComponent(editingChapterId)}`
        : `/api/courses/${encodeURIComponent(courseId)}/chapters`;
      const method = editingChapterId ? "PATCH" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: chapterTitle.trim() }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error ?? "Unable to save chapter.");
    },
    onSuccess: () => {
      setShowAddChapter(false);
      setEditingChapterId(null);
      setChapterTitle("");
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
    mutationFn: async (
      chapters: Array<{ title: string; subtopics: string[] }>,
    ) => {
      const res = await fetch(
        `/api/courses/${encodeURIComponent(courseId)}/import`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ chapters }),
        },
      );
      const data = (await res.json()) as {
        summary?: {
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
        text: `Imported ${summary.chaptersAdded} new chapters and ${summary.subtopicsAdded} subtopics${summary.skippedDuplicates > 0 ? ` (${summary.skippedDuplicates} duplicates skipped)` : ""}.`,
      });
      invalidate();
    },
    onError: (err: Error) => setFeedback({ type: "error", text: err.message }),
  });

  function handleChapterSubmit(e: FormEvent) {
    e.preventDefault();
    setFeedback(null);
    if (!chapterTitle.trim()) return;
    saveChapterMutation.mutate();
  }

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
          "Track chapter mastery and confidence across this course."
        }
      />

      {/* 3 Dashboard-Style KPI Cards */}
      <div className={styles.kpiStrip} aria-label="Course progress metrics">
        <div className={styles.kpiCell}>
          <span className={styles.kpiLabel}>Total Chapters</span>
          <span className={styles.kpiValue}>{course.totalChapters}</span>
          <span className={styles.kpiSub}>Saved in this course</span>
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
          placeholder="Search chapters..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <div className={styles.actionsRow}>
          <button
            type="button"
            className={styles.secondaryButton}
            onClick={() => {
              setShowImport((v) => !v);
              setShowAddChapter(false);
            }}
          >
            <FileUp size={15} /> Import Syllabus
          </button>
          <button
            type="button"
            className={styles.primaryButton}
            onClick={() => {
              setEditingChapterId(null);
              setChapterTitle("");
              setShowAddChapter((v) => !v);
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

      {/* Add / Edit Chapter Panel */}
      {showAddChapter ? (
        <form className={styles.panel} onSubmit={handleChapterSubmit}>
          <div className={styles.panelHeader}>
            <h2 className={styles.panelTitle}>
              {editingChapterId ? "Rename Chapter" : "Add Chapter"}
            </h2>
            <button
              type="button"
              className={styles.secondaryButton}
              onClick={() => {
                setShowAddChapter(false);
                setEditingChapterId(null);
                setChapterTitle("");
              }}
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

          <div className={styles.actionsRow}>
            <button
              type="submit"
              className={styles.primaryButton}
              disabled={saveChapterMutation.isPending}
            >
              {saveChapterMutation.isPending ? "Saving..." : "Save Chapter"}
            </button>
            <button
              type="button"
              className={styles.secondaryButton}
              onClick={() => {
                setShowAddChapter(false);
                setEditingChapterId(null);
                setChapterTitle("");
              }}
            >
              Cancel
            </button>
          </div>
        </form>
      ) : null}

      {/* Raw Text Syllabus Import Panel */}
      {showImport ? (
        <SyllabusImporter
          existingChapterTitles={course.chapters.map((c) => c.title)}
          isImporting={importMutation.isPending}
          onConfirmImport={(chapters) => importMutation.mutate(chapters)}
          onClose={() => setShowImport(false)}
        />
      ) : null}

      {/* Chapter List */}
      {filteredChapters.length === 0 ? (
        <div className={styles.emptyState}>
          {course.chapters.length === 0
            ? "No chapters yet. Add a chapter manually or use Import Syllabus to paste your course outline."
            : "No chapters match your search."}
        </div>
      ) : (
        <div className={styles.list}>
          {filteredChapters.map((ch) => (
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
                  aria-label={`Rename ${ch.title}`}
                  onClick={() => {
                    setEditingChapterId(ch.id);
                    setChapterTitle(ch.title);
                    setShowAddChapter(true);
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
          ))}
        </div>
      )}
    </section>
  );
}
