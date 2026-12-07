"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { FileText, Plus, Search, Trash2, X } from "lucide-react";
import type { LinkedSubjectRef, NoteItem } from "@/lib/notes/service";
import styles from "./NotesWorkspace.module.css";

const NoteEditor = dynamic(
  () => import("./NoteEditor").then((mod) => mod.NoteEditor),
  {
    ssr: false,
    loading: () => (
      <div className={styles.emptyState}>Loading editor...</div>
    ),
  },
);

interface NotesResponse {
  notes: NoteItem[];
  availableSubjects: LinkedSubjectRef[];
}

type SaveState = "idle" | "dirty" | "saving" | "saved" | "error";

function formatUpdatedAt(iso: string): string {
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(iso));
}

export function NotesWorkspace({
  initialData,
}: {
  initialData?: NotesResponse;
} = {}) {
  const queryClient = useQueryClient();

  const [search, setSearch] = useState("");
  const [subjectFilter, setSubjectFilter] = useState("");
  const [selectedNoteId, setSelectedNoteId] = useState<string | null>(null);

  const [draftTitle, setDraftTitle] = useState("");
  const [draftContent, setDraftContent] = useState("");
  const [saveState, setSaveState] = useState<SaveState>("idle");
  const [saveErrorText, setSaveErrorText] = useState<string | null>(null);
  const [lastSavedAt, setLastSavedAt] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [linkSubjectId, setLinkSubjectId] = useState("");

  // Revision counter prevents older PATCH responses from overwriting newer edits
  const revisionRef = useRef(0);
  const debounceTimerRef = useRef<number | null>(null);
  const pendingDraftRef = useRef<{
    noteId: string;
    title: string;
    content: string;
    revision: number;
  } | null>(null);

  const isDefaultNotesQuery = !search.trim() && !subjectFilter;

  const notesQuery = useQuery<NotesResponse>({
    queryKey: ["notes", search.trim(), subjectFilter],
    initialData: isDefaultNotesQuery ? initialData : undefined,
    queryFn: async () => {
      const params = new URLSearchParams();
      if (search.trim()) params.set("search", search.trim());
      if (subjectFilter) params.set("subjectId", subjectFilter);
      const res = await fetch(`/api/notes?${params.toString()}`);
      const data = (await res.json()) as NotesResponse & { error?: string };
      if (!res.ok) throw new Error(data.error ?? "Unable to load notes.");
      return data;
    },
  });

  const notes = notesQuery.data?.notes ?? [];
  const availableSubjects = notesQuery.data?.availableSubjects ?? [];
  const activeNote =
    notes.find((n) => n.id === selectedNoteId) ?? notes[0] ?? null;

  // Sync draft when switching active note
  useEffect(() => {
    if (!activeNote) {
      setDraftTitle("");
      setDraftContent("");
      setLastSavedAt(null);
      setSaveState("idle");
      return;
    }
    setSelectedNoteId(activeNote.id);
    setDraftTitle(activeNote.title);
    setDraftContent(activeNote.content);
    setLastSavedAt(activeNote.updatedAt);
    setSaveState("saved");
    setSaveErrorText(null);
    setConfirmDelete(false);
    pendingDraftRef.current = null;
  }, [activeNote?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  // Warn before navigating away with unsaved changes
  useEffect(() => {
    const hasUnsaved =
      saveState === "dirty" || saveState === "saving" || saveState === "error";
    if (!hasUnsaved) return;

    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [saveState]);

  const persistNote = useCallback(
    async (payload: {
      noteId: string;
      title: string;
      content: string;
      revision: number;
    }) => {
      setSaveState("saving");
      setSaveErrorText(null);
      try {
        const res = await fetch(
          `/api/notes/${encodeURIComponent(payload.noteId)}`,
          {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              title: payload.title.trim() || "Untitled note",
              content: payload.content,
              clientRevision: payload.revision,
            }),
          },
        );
        const data = (await res.json()) as {
          note?: { updatedAt: string };
          error?: string;
        };
        if (!res.ok) {
          throw new Error(data.error ?? "Save failed.");
        }

        // Ignore stale completion if a newer edit has already occurred
        if (payload.revision === revisionRef.current) {
          setSaveState("saved");
          if (data.note?.updatedAt) {
            setLastSavedAt(data.note.updatedAt);
          }
          pendingDraftRef.current = null;
          void queryClient.invalidateQueries({ queryKey: ["notes"] });
        }
      } catch (err) {
        if (payload.revision === revisionRef.current) {
          setSaveState("error");
          setSaveErrorText(
            err instanceof Error ? err.message : "Save failed.",
          );
        }
      }
    },
    [queryClient],
  );

  const scheduleAutosave = useCallback(
    (noteId: string, nextTitle: string, nextContent: string) => {
      revisionRef.current += 1;
      const rev = revisionRef.current;
      const draft = {
        noteId,
        title: nextTitle,
        content: nextContent,
        revision: rev,
      };
      pendingDraftRef.current = draft;
      setSaveState("dirty");

      if (debounceTimerRef.current) {
        window.clearTimeout(debounceTimerRef.current);
      }
      debounceTimerRef.current = window.setTimeout(() => {
        void persistNote(draft);
      }, 700);
    },
    [persistNote],
  );

  const flushPendingSave = useCallback(() => {
    if (debounceTimerRef.current) {
      window.clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }
    if (pendingDraftRef.current) {
      void persistNote(pendingDraftRef.current);
    }
  }, [persistNote]);

  const createNoteMutation = useMutation({
    mutationFn: async () => {
      const res = await fetch("/api/notes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: "Untitled note", content: "" }),
      });
      const data = (await res.json()) as { note?: NoteItem; error?: string };
      if (!res.ok || !data.note) {
        throw new Error(data.error ?? "Unable to create note.");
      }
      return data.note;
    },
    onSuccess: (created) => {
      flushPendingSave();
      setSelectedNoteId(created.id);
      void queryClient.invalidateQueries({ queryKey: ["notes"] });
    },
  });

  const deleteNoteMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/notes/${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("Unable to delete note.");
    },
    onSuccess: () => {
      pendingDraftRef.current = null;
      setConfirmDelete(false);
      setSelectedNoteId(null);
      void queryClient.invalidateQueries({ queryKey: ["notes"] });
    },
  });

  const linkSubjectMutation = useMutation({
    mutationFn: async (payload: { noteId: string; subjectId: string }) => {
      const res = await fetch(
        `/api/notes/${encodeURIComponent(payload.noteId)}/subjects`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ subjectId: payload.subjectId }),
        },
      );
      if (!res.ok) throw new Error("Unable to link subject.");
    },
    onSuccess: () => {
      setLinkSubjectId("");
      void queryClient.invalidateQueries({ queryKey: ["notes"] });
    },
  });

  const unlinkSubjectMutation = useMutation({
    mutationFn: async (payload: { noteId: string; subjectId: string }) => {
      const res = await fetch(
        `/api/notes/${encodeURIComponent(payload.noteId)}/subjects?subjectId=${encodeURIComponent(payload.subjectId)}`,
        { method: "DELETE" },
      );
      if (!res.ok) throw new Error("Unable to unlink subject.");
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["notes"] });
    },
  });

  return (
    <section className={styles.layout} aria-label="Notes workspace">
      <aside className={styles.sidebar} aria-label="Notes list">
        <button
          type="button"
          className={styles.newButton}
          onClick={() => createNoteMutation.mutate()}
          disabled={createNoteMutation.isPending}
        >
          <Plus size={16} strokeWidth={2} aria-hidden="true" />
          {createNoteMutation.isPending ? "Creating..." : "New note"}
        </button>

        <div className={styles.searchWrap}>
          <Search size={14} className={styles.searchIcon} aria-hidden="true" />
          <input
            type="search"
            className={styles.searchInput}
            placeholder="Search notes..."
            aria-label="Search notes"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        {availableSubjects.length > 0 ? (
          <select
            aria-label="Filter notes by subject"
            className={styles.filterSelect}
            value={subjectFilter}
            onChange={(e) => setSubjectFilter(e.target.value)}
          >
            <option value="">All subjects</option>
            {availableSubjects.map((sub) => (
              <option key={sub.id} value={sub.id}>
                {sub.name} ({sub.semesterName})
              </option>
            ))}
          </select>
        ) : null}

        <div className={styles.noteList}>
          {notesQuery.isLoading ? (
            <p className={styles.noteCardMeta}>Loading notes...</p>
          ) : notes.length === 0 ? (
            <p className={styles.noteCardMeta}>No notes found.</p>
          ) : (
            notes.map((note) => (
              <button
                key={note.id}
                type="button"
                className={[
                  styles.noteCard,
                  activeNote?.id === note.id ? styles.noteCardActive : "",
                ]
                  .filter(Boolean)
                  .join(" ")}
                onClick={() => {
                  if (activeNote?.id !== note.id) {
                    flushPendingSave();
                    setSelectedNoteId(note.id);
                  }
                }}
              >
                <span className={styles.noteCardTitle}>{note.title}</span>
                <span className={styles.noteCardExcerpt}>{note.excerpt}</span>
                <span className={styles.noteCardMeta}>
                  Updated {formatUpdatedAt(note.updatedAt)}
                </span>
              </button>
            ))
          )}
        </div>
      </aside>

      <div className={styles.editorPane}>
        {!activeNote ? (
          <div className={styles.emptyPane}>
            <FileText size={24} aria-hidden="true" />
            <p>
              Select a note from the list or create a new note to start writing.
            </p>
          </div>
        ) : (
          <>
            <div className={styles.editorHeader}>
              <input
                type="text"
                className={styles.titleInput}
                aria-label="Note title"
                placeholder="Untitled note"
                value={draftTitle}
                onChange={(e) => {
                  const nextTitle = e.target.value;
                  setDraftTitle(nextTitle);
                  scheduleAutosave(activeNote.id, nextTitle, draftContent);
                }}
              />

              {confirmDelete ? (
                <div className={styles.saveBadge}>
                  <button
                    type="button"
                    className={styles.dangerButton}
                    onClick={() => deleteNoteMutation.mutate(activeNote.id)}
                    disabled={deleteNoteMutation.isPending}
                  >
                    Confirm delete
                  </button>
                  <button
                    type="button"
                    className={styles.secondaryButton}
                    onClick={() => setConfirmDelete(false)}
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  className={styles.secondaryButton}
                  onClick={() => setConfirmDelete(true)}
                >
                  <Trash2 size={13} aria-hidden="true" /> Delete
                </button>
              )}
            </div>

            <div className={styles.statusRow}>
              <span
                role="status"
                className={[
                  styles.saveBadge,
                  saveState === "error" ? styles.saveError : "",
                ]
                  .filter(Boolean)
                  .join(" ")}
              >
                {saveState === "saving"
                  ? "Saving..."
                  : saveState === "dirty"
                    ? "Unsaved changes..."
                    : saveState === "error"
                      ? `Save failed: ${saveErrorText ?? "Network error"}`
                      : "Saved"}
                {saveState === "error" && pendingDraftRef.current ? (
                  <button
                    type="button"
                    className={styles.secondaryButton}
                    onClick={() => {
                      if (pendingDraftRef.current) {
                        void persistNote(pendingDraftRef.current);
                      }
                    }}
                  >
                    Retry
                  </button>
                ) : null}
              </span>

              {lastSavedAt ? (
                <span>Last updated {formatUpdatedAt(lastSavedAt)}</span>
              ) : null}
            </div>

            <NoteEditor
              key={activeNote.id}
              initialContent={activeNote.content}
              onChange={(html) => {
                setDraftContent(html);
                scheduleAutosave(activeNote.id, draftTitle, html);
              }}
            />

            <div className={styles.subjectStrip}>
              {activeNote.linkedSubjects.map((sub) => (
                <span key={sub.id} className={styles.subjectPill}>
                  {sub.code ? `${sub.code} · ` : ""}
                  {sub.name}
                  <button
                    type="button"
                    aria-label={`Unlink ${sub.name}`}
                    onClick={() =>
                      unlinkSubjectMutation.mutate({
                        noteId: activeNote.id,
                        subjectId: sub.id,
                      })
                    }
                  >
                    <X size={12} />
                  </button>
                </span>
              ))}

              {availableSubjects.length > 0 ? (
                <>
                  <select
                    aria-label="Link note to subject"
                    className={styles.filterSelect}
                    style={{ width: "auto", minWidth: "180px" }}
                    value={linkSubjectId}
                    onChange={(e) => setLinkSubjectId(e.target.value)}
                  >
                    <option value="">Link to a subject...</option>
                    {availableSubjects
                      .filter(
                        (s) =>
                          !activeNote.linkedSubjects.some((ls) => ls.id === s.id),
                      )
                      .map((sub) => (
                        <option key={sub.id} value={sub.id}>
                          {sub.name} ({sub.semesterName})
                        </option>
                      ))}
                  </select>
                  <button
                    type="button"
                    className={styles.secondaryButton}
                    disabled={!linkSubjectId || linkSubjectMutation.isPending}
                    onClick={() => {
                      if (!linkSubjectId) return;
                      linkSubjectMutation.mutate({
                        noteId: activeNote.id,
                        subjectId: linkSubjectId,
                      });
                    }}
                  >
                    Link
                  </button>
                </>
              ) : null}
            </div>
          </>
        )}
      </div>
    </section>
  );
}
