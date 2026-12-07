"use client";

import { useEffect, useRef, useState, type ChangeEvent } from "react";
import Link from "next/link";
import {
  Download,
  Eye,
  FileText,
  HardDrive,
  Trash2,
  Upload,
} from "lucide-react";
import styles from "./ResourceLibraryManager.module.css";

interface ResourceFile {
  id: string;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  createdAt: string;
  previewable: boolean;
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) {
    return `${bytes} B`;
  }
  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(1)} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function formatUploadDate(iso: string): string {
  const date = new Date(iso);
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(date);
}

export function ResourceLibraryManager() {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [connected, setConnected] = useState(false);
  const [files, setFiles] = useState<ResourceFile[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isUploading, setIsUploading] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  useEffect(() => {
    let active = true;

    async function loadLibrary() {
      try {
        const res = await fetch("/api/files");
        if (!res.ok) {
          throw new Error("Unable to load resources.");
        }
        const data = (await res.json()) as {
          connected: boolean;
          files: ResourceFile[];
        };
        if (active) {
          setConnected(data.connected);
          setFiles(data.files);
        }
      } catch {
        if (active) {
          setFeedback({
            type: "error",
            text: "Unable to load your Resource Library right now.",
          });
        }
      } finally {
        if (active) {
          setIsLoading(false);
        }
      }
    }

    void loadLibrary();
    return () => {
      active = false;
    };
  }, []);

  async function handleFileSelect(event: ChangeEvent<HTMLInputElement>) {
    const selected = event.target.files?.[0];
    if (!selected) {
      return;
    }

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
        file?: ResourceFile;
        error?: string;
      };

      if (!res.ok || !payload.file) {
        setFeedback({
          type: "error",
          text: payload.error ?? "Upload failed. Please try again.",
        });
        return;
      }

      const uploaded = payload.file;
      setFiles((prev) => [uploaded, ...prev]);
      setFeedback({
        type: "success",
        text: `Uploaded "${uploaded.originalName}" to your private Flowspace folder.`,
      });
    } catch {
      setFeedback({
        type: "error",
        text: "Upload failed due to a network error.",
      });
    } finally {
      setIsUploading(false);
      if (inputRef.current) {
        inputRef.current.value = "";
      }
    }
  }

  async function handleDelete(file: ResourceFile) {
    setDeletingId(file.id);
    setFeedback(null);
    try {
      const res = await fetch(`/api/files/${encodeURIComponent(file.id)}`, {
        method: "DELETE",
      });
      const payload = (await res.json()) as { error?: string };
      if (!res.ok) {
        setFeedback({
          type: "error",
          text: payload.error ?? "Unable to delete file.",
        });
        return;
      }
      setFiles((prev) => prev.filter((item) => item.id !== file.id));
      setConfirmDeleteId(null);
      setFeedback({
        type: "success",
        text: `Deleted "${file.originalName}".`,
      });
    } catch {
      setFeedback({
        type: "error",
        text: "Unable to delete file due to a network error.",
      });
    } finally {
      setDeletingId(null);
    }
  }

  if (isLoading) {
    return <div className={styles.emptyCard}>Loading your Resource Library...</div>;
  }

  if (!connected) {
    return (
      <section className={styles.emptyCard} aria-label="Google Drive required">
        <div className={styles.iconWrap} aria-hidden="true">
          <HardDrive size={22} strokeWidth={1.75} />
        </div>
        <div className={styles.emptyCopy}>
          <h2 className={styles.emptyTitle}>Connect Google Drive to store documents</h2>
          <p className={styles.emptyDescription}>
            Flowspace stores your uploaded study materials privately in your own
            Google Drive account. Connect Google Drive in Settings to start
            uploading documents.
          </p>
          <Link href="/settings" className={styles.connectLink}>
            Go to Settings
          </Link>
        </div>
      </section>
    );
  }

  return (
    <section className={styles.wrapper} aria-label="Resource Library documents">
      <div className={styles.toolbar}>
        <p className={styles.toolbarMeta}>
          {files.length === 0
            ? "No documents uploaded yet."
            : `${files.length} ${files.length === 1 ? "document" : "documents"} stored privately in Google Drive`}
        </p>

        <label
          className={[
            styles.uploadLabel,
            isUploading ? styles.uploadLabelDisabled : "",
          ]
            .filter(Boolean)
            .join(" ")}
        >
          <Upload size={16} strokeWidth={1.9} aria-hidden="true" />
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

      {files.length === 0 ? (
        <div className={styles.emptyCard}>
          <div className={styles.iconWrap} aria-hidden="true">
            <FileText size={22} strokeWidth={1.75} />
          </div>
          <div className={styles.emptyCopy}>
            <h2 className={styles.emptyTitle}>Your Resource Library is empty</h2>
            <p className={styles.emptyDescription}>
              Upload PDFs, lecture slides, spreadsheets, notes, or images. Files
              remain private inside your personal Flowspace Drive folder.
            </p>
          </div>
        </div>
      ) : (
        <div className={styles.listCard}>
          {files.map((file) => {
            const isConfirming = confirmDeleteId === file.id;
            const isDeleting = deletingId === file.id;

            return (
              <div key={file.id} className={styles.fileRow}>
                <div className={styles.fileInfo}>
                  <FileText
                    size={18}
                    strokeWidth={1.8}
                    className={styles.fileIcon}
                    aria-hidden="true"
                  />
                  <div className={styles.fileText}>
                    <span className={styles.fileName}>{file.originalName}</span>
                    <span className={styles.fileMeta}>
                      {file.mimeType} · {formatFileSize(file.sizeBytes)} ·{" "}
                      {formatUploadDate(file.createdAt)}
                    </span>
                  </div>
                </div>

                <div className={styles.fileActions}>
                  {file.previewable ? (
                    <a
                      href={`/api/files/${encodeURIComponent(file.id)}?mode=preview`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={styles.actionButton}
                    >
                      <Eye size={14} strokeWidth={1.9} aria-hidden="true" />
                      Preview
                    </a>
                  ) : null}

                  <a
                    href={`/api/files/${encodeURIComponent(file.id)}`}
                    className={styles.actionButton}
                  >
                    <Download size={14} strokeWidth={1.9} aria-hidden="true" />
                    Download
                  </a>

                  {isConfirming ? (
                    <>
                      <button
                        type="button"
                        className={styles.deleteConfirmButton}
                        onClick={() => handleDelete(file)}
                        disabled={isDeleting}
                      >
                        {isDeleting ? "Deleting..." : "Confirm"}
                      </button>
                      <button
                        type="button"
                        className={styles.actionButton}
                        onClick={() => setConfirmDeleteId(null)}
                        disabled={isDeleting}
                      >
                        Cancel
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      className={styles.actionButton}
                      onClick={() => setConfirmDeleteId(file.id)}
                      aria-label={`Delete ${file.originalName}`}
                    >
                      <Trash2 size={14} strokeWidth={1.9} aria-hidden="true" />
                      Delete
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
