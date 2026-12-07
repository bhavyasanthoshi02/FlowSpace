"use client";

import { useMemo, useRef, useState, type ChangeEvent } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Download,
  Eye,
  FileText,
  HardDrive,
  LayoutGrid,
  List,
  Pencil,
  Search,
  Trash2,
  Upload,
} from "lucide-react";
import type {
  AcademicSemesterOption,
  ResourceLibraryItem,
} from "@/lib/resources/service";
import type {
  FileTypeCategory,
  ResourceSortValue,
} from "@/lib/resources/validation";
import styles from "./ResourceLibraryManager.module.css";

interface ResourcesResponse {
  connected: boolean;
  googleEmail: string | null;
  resources: ResourceLibraryItem[];
  recentlyAdded: ResourceLibraryItem[];
  semesters: AcademicSemesterOption[];
}

const FILE_TYPE_LABELS: Record<FileTypeCategory, string> = {
  pdf: "PDF",
  image: "Image",
  document: "Document",
  spreadsheet: "Spreadsheet",
  presentation: "Presentation",
  text: "Text",
  other: "Other",
};

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function formatUploadDate(iso: string): string {
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(new Date(iso));
}

export function ResourceLibraryManager() {
  const queryClient = useQueryClient();
  const inputRef = useRef<HTMLInputElement | null>(null);

  const [viewMode, setViewMode] = useState<"list" | "grid">("list");
  const [search, setSearch] = useState("");
  const [fileType, setFileType] = useState<FileTypeCategory | "">("");
  const [semesterId, setSemesterId] = useState("");
  const [subjectId, setSubjectId] = useState("");
  const [sort, setSort] = useState<ResourceSortValue>("newest");

  const [isUploading, setIsUploading] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editDesc, setEditDesc] = useState("");
  const [editSubjectId, setEditSubjectId] = useState("");
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const resourcesQuery = useQuery<ResourcesResponse>({
    queryKey: [
      "resources",
      search.trim(),
      fileType,
      semesterId,
      subjectId,
      sort,
    ],
    queryFn: async () => {
      const params = new URLSearchParams({ sort });
      if (search.trim()) params.set("search", search.trim());
      if (fileType) params.set("fileType", fileType);
      if (semesterId) params.set("semesterId", semesterId);
      if (subjectId) params.set("subjectId", subjectId);

      const res = await fetch(`/api/resources?${params.toString()}`);
      const data = (await res.json()) as ResourcesResponse & { error?: string };
      if (!res.ok) throw new Error(data.error ?? "Unable to load resources.");
      return data;
    },
  });

  const semesters = useMemo(
    () => resourcesQuery.data?.semesters ?? [],
    [resourcesQuery.data?.semesters],
  );
  const allSubjects = useMemo(
    () => semesters.flatMap((s) => s.subjects),
    [semesters],
  );
  const filteredSubjectOptions = useMemo(() => {
    if (!semesterId) return allSubjects;
    return allSubjects.filter((s) => s.semesterId === semesterId);
  }, [allSubjects, semesterId]);

  const updateMetadataMutation = useMutation({
    mutationFn: async (payload: {
      id: string;
      title: string;
      description: string;
      subjectId: string | null;
    }) => {
      const res = await fetch(`/api/resources/${encodeURIComponent(payload.id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: payload.title.trim() || null,
          description: payload.description.trim() || null,
          subjectId: payload.subjectId,
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error ?? "Unable to update metadata.");
    },
    onSuccess: () => {
      setEditingId(null);
      setFeedback({ type: "success", text: "Resource metadata updated." });
      void queryClient.invalidateQueries({ queryKey: ["resources"] });
      void queryClient.invalidateQueries({ queryKey: ["semesters"] });
    },
    onError: (err: Error) => setFeedback({ type: "error", text: err.message }),
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/files/${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error ?? "Unable to delete file.");
    },
    onSuccess: () => {
      setConfirmDeleteId(null);
      setFeedback({ type: "success", text: "Resource deleted." });
      void queryClient.invalidateQueries({ queryKey: ["resources"] });
      void queryClient.invalidateQueries({ queryKey: ["semesters"] });
    },
    onError: (err: Error) => setFeedback({ type: "error", text: err.message }),
  });

  async function handleFileSelect(event: ChangeEvent<HTMLInputElement>) {
    const selected = event.target.files?.[0];
    if (!selected) return;

    setFeedback(null);
    setIsUploading(true);
    try {
      const formData = new FormData();
      formData.append("file", selected);

      const res = await fetch("/api/files", {
        method: "POST",
        body: formData,
      });
      const payload = (await res.json()) as {
        file?: { originalName: string };
        error?: string;
      };

      if (!res.ok || !payload.file) {
        setFeedback({
          type: "error",
          text: payload.error ?? "Upload failed. Please try again.",
        });
        return;
      }

      setFeedback({
        type: "success",
        text: `Uploaded "${payload.file.originalName}" to your private Flowspace folder.`,
      });
      void queryClient.invalidateQueries({ queryKey: ["resources"] });
    } catch {
      setFeedback({
        type: "error",
        text: "Upload failed due to a network error.",
      });
    } finally {
      setIsUploading(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  if (resourcesQuery.isLoading) {
    return (
      <div className={styles.emptyCard}>Loading your Resource Library...</div>
    );
  }

  if (resourcesQuery.isError) {
    return (
      <div role="alert" className={styles.bannerError}>
        {resourcesQuery.error instanceof Error
          ? resourcesQuery.error.message
          : "Unable to load Resource Library."}
      </div>
    );
  }

  const connected = resourcesQuery.data?.connected ?? false;
  const resources = resourcesQuery.data?.resources ?? [];
  const recentlyAdded = resourcesQuery.data?.recentlyAdded ?? [];
  const hasActiveFilters = Boolean(
    search.trim() || fileType || semesterId || subjectId,
  );

  if (!connected) {
    return (
      <section className={styles.emptyCard} aria-label="Google Drive required">
        <div className={styles.iconWrap} aria-hidden="true">
          <HardDrive size={22} strokeWidth={1.75} />
        </div>
        <div className={styles.emptyCopy}>
          <h2 className={styles.emptyTitle}>
            Connect Google Drive to store documents
          </h2>
          <p className={styles.emptyDescription}>
            Flowspace stores your uploaded study materials privately in your own
            Google Drive account. Connect Google Drive in Settings to start
            uploading and organizing resources.
          </p>
          <Link href="/settings" className={styles.connectLink}>
            Go to Settings
          </Link>
        </div>
      </section>
    );
  }

  function renderResourceItem(item: ResourceLibraryItem) {
    const isEditing = editingId === item.id;
    const isConfirming = confirmDeleteId === item.id;

    return (
      <article
        key={item.id}
        className={viewMode === "grid" ? styles.gridItem : styles.fileRow}
      >
        <div className={styles.fileTop}>
          <div className={styles.fileInfo}>
            <FileText
              size={18}
              strokeWidth={1.8}
              className={styles.fileIcon}
              aria-hidden="true"
            />
            <div className={styles.fileText}>
              <span className={styles.fileName}>{item.displayTitle}</span>
              {item.description ? (
                <span className={styles.fileDesc}>{item.description}</span>
              ) : null}
              <div className={styles.fileMeta}>
                <span className={`${styles.pill} ${styles.pillApricot}`}>
                  {FILE_TYPE_LABELS[item.fileType]}
                </span>
                {item.subject ? (
                  <span className={`${styles.pill} ${styles.pillSage}`}>
                    {item.subject.semesterName} · {item.subject.name}
                  </span>
                ) : null}
                <span>{formatFileSize(item.sizeBytes)}</span>
                <span>· {formatUploadDate(item.createdAt)}</span>
              </div>
            </div>
          </div>

          <div className={styles.fileActions}>
            {item.previewable ? (
              <a
                href={`/api/files/${encodeURIComponent(item.id)}?mode=preview`}
                target="_blank"
                rel="noopener noreferrer"
                className={styles.actionButton}
              >
                <Eye size={13} aria-hidden="true" /> Preview
              </a>
            ) : null}
            <a
              href={`/api/files/${encodeURIComponent(item.id)}`}
              className={styles.actionButton}
            >
              <Download size={13} aria-hidden="true" /> Download
            </a>
            <button
              type="button"
              className={styles.actionButton}
              onClick={() => {
                setEditingId(item.id);
                setEditTitle(item.title ?? "");
                setEditDesc(item.description ?? "");
                setEditSubjectId(item.subject?.id ?? "");
              }}
            >
              <Pencil size={13} aria-hidden="true" /> Edit
            </button>
            {isConfirming ? (
              <>
                <button
                  type="button"
                  className={styles.deleteConfirmButton}
                  disabled={deleteMutation.isPending}
                  onClick={() => deleteMutation.mutate(item.id)}
                >
                  {deleteMutation.isPending ? "Deleting..." : "Confirm"}
                </button>
                <button
                  type="button"
                  className={styles.actionButton}
                  onClick={() => setConfirmDeleteId(null)}
                >
                  Cancel
                </button>
              </>
            ) : (
              <button
                type="button"
                className={styles.actionButton}
                onClick={() => setConfirmDeleteId(item.id)}
              >
                <Trash2 size={13} aria-hidden="true" /> Delete
              </button>
            )}
          </div>
        </div>

        {isEditing ? (
          <div className={styles.editBox}>
            <div className={styles.editGrid}>
              <input
                type="text"
                className={styles.input}
                placeholder={`Title (defaults to ${item.originalName})`}
                aria-label="Resource title"
                value={editTitle}
                onChange={(e) => setEditTitle(e.target.value)}
              />
              <select
                aria-label="Assign to subject"
                className={styles.filterSelect}
                value={editSubjectId}
                onChange={(e) => setEditSubjectId(e.target.value)}
              >
                <option value="">No subject association</option>
                {allSubjects.map((sub) => (
                  <option key={sub.id} value={sub.id}>
                    {sub.semesterName} — {sub.name}
                    {sub.code ? ` (${sub.code})` : ""}
                  </option>
                ))}
              </select>
            </div>
            <textarea
              className={styles.textarea}
              placeholder="Optional description..."
              aria-label="Resource description"
              value={editDesc}
              onChange={(e) => setEditDesc(e.target.value)}
            />
            <div className={styles.fileActions}>
              <button
                type="button"
                className={styles.deleteConfirmButton}
                disabled={updateMetadataMutation.isPending}
                onClick={() =>
                  updateMetadataMutation.mutate({
                    id: item.id,
                    title: editTitle,
                    description: editDesc,
                    subjectId: editSubjectId || null,
                  })
                }
              >
                {updateMetadataMutation.isPending ? "Saving..." : "Save details"}
              </button>
              <button
                type="button"
                className={styles.actionButton}
                onClick={() => setEditingId(null)}
              >
                Cancel
              </button>
            </div>
          </div>
        ) : null}
      </article>
    );
  }

  return (
    <section className={styles.wrapper} aria-label="Resource Library">
      <div className={styles.toolbar}>
        <p className={styles.toolbarMeta}>
          {resources.length === 0
            ? "No matching documents."
            : `${resources.length} ${resources.length === 1 ? "resource" : "resources"} stored privately in Google Drive`}
        </p>

        <div className={styles.toolbarActions}>
          <div className={styles.viewToggle} role="group" aria-label="View mode">
            <button
              type="button"
              className={[
                styles.viewButton,
                viewMode === "list" ? styles.viewButtonActive : "",
              ]
                .filter(Boolean)
                .join(" ")}
              onClick={() => setViewMode("list")}
              aria-label="List view"
            >
              <List size={15} />
            </button>
            <button
              type="button"
              className={[
                styles.viewButton,
                viewMode === "grid" ? styles.viewButtonActive : "",
              ]
                .filter(Boolean)
                .join(" ")}
              onClick={() => setViewMode("grid")}
              aria-label="Grid view"
            >
              <LayoutGrid size={15} />
            </button>
          </div>

          <label
            className={[
              styles.uploadLabel,
              isUploading ? styles.uploadLabelDisabled : "",
            ]
              .filter(Boolean)
              .join(" ")}
          >
            <Upload size={15} strokeWidth={1.9} aria-hidden="true" />
            <span>{isUploading ? "Uploading..." : "Upload document"}</span>
            <input
              ref={inputRef}
              type="file"
              className={styles.fileInput}
              onChange={handleFileSelect}
              disabled={isUploading}
            />
          </label>
        </div>
      </div>

      <div className={styles.filtersRow}>
        <div className={styles.searchWrap}>
          <Search size={15} className={styles.searchIcon} aria-hidden="true" />
          <input
            type="search"
            className={styles.searchInput}
            placeholder="Search filename, title, or description..."
            aria-label="Search resources"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <select
          aria-label="Filter by semester"
          className={styles.filterSelect}
          value={semesterId}
          onChange={(e) => {
            setSemesterId(e.target.value);
            setSubjectId("");
          }}
        >
          <option value="">All semesters</option>
          {semesters.map((sem) => (
            <option key={sem.id} value={sem.id}>
              {sem.name}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter by subject"
          className={styles.filterSelect}
          value={subjectId}
          onChange={(e) => setSubjectId(e.target.value)}
        >
          <option value="">All subjects</option>
          {filteredSubjectOptions.map((sub) => (
            <option key={sub.id} value={sub.id}>
              {sub.name}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter by file type"
          className={styles.filterSelect}
          value={fileType}
          onChange={(e) =>
            setFileType(e.target.value as FileTypeCategory | "")
          }
        >
          <option value="">All file types</option>
          <option value="pdf">PDF</option>
          <option value="document">Document</option>
          <option value="presentation">Presentation</option>
          <option value="spreadsheet">Spreadsheet</option>
          <option value="image">Image</option>
          <option value="text">Text</option>
          <option value="other">Other</option>
        </select>

        <select
          aria-label="Sort resources"
          className={styles.filterSelect}
          value={sort}
          onChange={(e) => setSort(e.target.value as ResourceSortValue)}
        >
          <option value="newest">Recently added</option>
          <option value="oldest">Oldest first</option>
          <option value="name">Name (A–Z)</option>
          <option value="type">File type</option>
        </select>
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

      {!hasActiveFilters && recentlyAdded.length > 0 ? (
        <>
          <span className={styles.sectionLabel}>Recently added</span>
          <div className={styles.recentGrid}>
            {recentlyAdded.map((item) => (
              <div key={item.id} className={styles.recentCard}>
                <span className={styles.recentTitle}>{item.displayTitle}</span>
                <span className={styles.recentMeta}>
                  {FILE_TYPE_LABELS[item.fileType]} ·{" "}
                  {formatFileSize(item.sizeBytes)}
                </span>
                <span className={styles.recentMeta}>
                  {item.subject ? item.subject.name : "Unassigned"}
                </span>
              </div>
            ))}
          </div>
        </>
      ) : null}

      {resources.length === 0 ? (
        <div className={styles.emptyCard}>
          <div className={styles.iconWrap} aria-hidden="true">
            <FileText size={22} strokeWidth={1.75} />
          </div>
          <div className={styles.emptyCopy}>
            <h2 className={styles.emptyTitle}>
              {hasActiveFilters
                ? "No resources match your filters"
                : "Your Resource Library is empty"}
            </h2>
            <p className={styles.emptyDescription}>
              {hasActiveFilters
                ? "Try clearing your search or adjusting semester, subject, or file-type filters."
                : "Upload PDFs, lecture slides, spreadsheets, notes, or images. Files remain private inside your personal Flowspace Drive folder."}
            </p>
          </div>
        </div>
      ) : viewMode === "grid" ? (
        <div className={styles.gridContainer}>
          {resources.map(renderResourceItem)}
        </div>
      ) : (
        <div className={styles.listCard}>
          {resources.map(renderResourceItem)}
        </div>
      )}
    </section>
  );
}
