"use client";

import { useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Pencil, Plus, Trash2, X } from "lucide-react";
import type { CourseSummaryItem } from "@/lib/courses/service";
import styles from "./Courses.module.css";

function formatUpdated(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString([], {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function CoursesOverview({
  initialCourses,
}: {
  initialCourses: CourseSummaryItem[];
}) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const coursesQuery = useQuery<CourseSummaryItem[]>({
    queryKey: ["courses-list"],
    initialData: initialCourses,
    queryFn: async () => {
      const res = await fetch("/api/courses");
      const data = (await res.json()) as {
        courses?: CourseSummaryItem[];
        error?: string;
      };
      if (!res.ok) throw new Error(data.error ?? "Unable to load courses.");
      return data.courses ?? [];
    },
  });

  const courses = useMemo(() => coursesQuery.data ?? [], [coursesQuery.data]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return courses;
    return courses.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        (c.description ?? "").toLowerCase().includes(q),
    );
  }, [courses, search]);

  function resetForm() {
    setEditingId(null);
    setName("");
    setDescription("");
  }

  const saveMutation = useMutation({
    mutationFn: async () => {
      const url = editingId
        ? `/api/courses/${encodeURIComponent(editingId)}`
        : "/api/courses";
      const method = editingId ? "PATCH" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          description: description.trim() || null,
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error ?? "Unable to save course.");
    },
    onSuccess: () => {
      setShowForm(false);
      resetForm();
      setFeedback({
        type: "success",
        text: editingId ? "Course updated." : "Course created.",
      });
      void queryClient.invalidateQueries({ queryKey: ["courses-list"] });
    },
    onError: (err: Error) => setFeedback({ type: "error", text: err.message }),
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/courses/${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("Unable to delete course.");
    },
    onSuccess: () => {
      setConfirmDeleteId(null);
      setFeedback({ type: "success", text: "Course deleted." });
      void queryClient.invalidateQueries({ queryKey: ["courses-list"] });
    },
    onError: (err: Error) => setFeedback({ type: "error", text: err.message }),
  });

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setFeedback(null);
    if (!name.trim()) return;
    saveMutation.mutate();
  }

  return (
    <section className={styles.workspace} aria-label="Courses">
      <div className={styles.toolbar}>
        <input
          type="search"
          className={styles.searchInput}
          placeholder="Search courses..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <button
          type="button"
          className={styles.primaryButton}
          onClick={() => {
            resetForm();
            setShowForm((v) => !v);
          }}
        >
          <Plus size={15} /> Add Course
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

      {showForm ? (
        <form className={styles.panel} onSubmit={handleSubmit}>
          <div className={styles.panelHeader}>
            <h2 className={styles.panelTitle}>
              {editingId ? "Edit Course" : "Create Course"}
            </h2>
            <button
              type="button"
              className={styles.secondaryButton}
              onClick={() => {
                setShowForm(false);
                resetForm();
              }}
            >
              <X size={14} /> Close
            </button>
          </div>

          <div className={styles.field}>
            <label htmlFor="course-name" className={styles.label}>
              Course Name *
            </label>
            <input
              id="course-name"
              type="text"
              className={styles.input}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Data Structures & Algorithms"
              required
            />
          </div>

          <div className={styles.field}>
            <label htmlFor="course-desc" className={styles.label}>
              Description (optional)
            </label>
            <input
              id="course-desc"
              type="text"
              className={styles.input}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Short summary of what you are learning..."
            />
          </div>

          <div className={styles.actionsRow}>
            <button
              type="submit"
              className={styles.primaryButton}
              disabled={saveMutation.isPending}
            >
              {saveMutation.isPending ? "Saving..." : "Save Course"}
            </button>
            <button
              type="button"
              className={styles.secondaryButton}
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

      {filtered.length === 0 ? (
        <div className={styles.emptyState}>
          {courses.length === 0
            ? "No courses yet. Create your first course to start organizing chapters and tracking confidence."
            : "No courses match your search."}
        </div>
      ) : (
        <div className={styles.courseGrid}>
          {filtered.map((course) => {
            const pct =
              course.totalSubtopics > 0
                ? Math.round(
                    (course.knownSubtopics / course.totalSubtopics) * 100,
                  )
                : null;

            return (
              <article
                key={course.id}
                className={styles.courseCard}
                style={{ cursor: "pointer" }}
                onClick={() => router.push(`/courses/${course.id}`)}
              >
                <div className={styles.courseCardTop}>
                  <Link
                    href={`/courses/${course.id}`}
                    className={styles.courseTitleLink}
                    onClick={(e) => e.stopPropagation()}
                  >
                    {course.name}
                  </Link>
                  <div
                    className={styles.actionsRow}
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      type="button"
                      className={styles.secondaryButton}
                      aria-label={`Edit ${course.name}`}
                      onClick={() => {
                        setEditingId(course.id);
                        setName(course.name);
                        setDescription(course.description ?? "");
                        setShowForm(true);
                      }}
                    >
                      <Pencil size={13} />
                    </button>
                    {confirmDeleteId === course.id ? (
                      <>
                        <button
                          type="button"
                          className={styles.dangerButton}
                          disabled={deleteMutation.isPending}
                          onClick={() => deleteMutation.mutate(course.id)}
                        >
                          Delete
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
                        aria-label={`Delete ${course.name}`}
                        onClick={() => setConfirmDeleteId(course.id)}
                      >
                        <Trash2 size={13} />
                      </button>
                    )}
                  </div>
                </div>

                {course.description ? (
                  <p className={styles.courseDesc}>{course.description}</p>
                ) : null}

                <div className={styles.actionsRow}>
                  <span className={styles.pill}>
                    {course.totalUnits}{" "}
                    {course.totalUnits === 1 ? "unit" : "units"}
                  </span>
                  <span className={styles.pill}>
                    {course.totalChapters}{" "}
                    {course.totalChapters === 1 ? "chapter" : "chapters"}
                  </span>
                  <span className={styles.pill}>
                    {course.totalSubtopics} subtopics
                  </span>
                  {pct !== null ? (
                    <span className={`${styles.pill} ${styles.pillSage}`}>
                      {pct}% known
                    </span>
                  ) : null}
                </div>

                <div className={styles.courseFooter}>
                  <span>
                    {course.chaptersConfident} / {course.totalChapters}{" "}
                    confident
                  </span>
                  <span>Updated {formatUpdated(course.updatedAt)}</span>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
