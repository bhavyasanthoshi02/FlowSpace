import { z } from "zod";

const DEFAULT_MAX_UPLOAD_BYTES = 15 * 1024 * 1024; // 15 MB

export function getMaxUploadBytes(): number {
  const raw = process.env.GOOGLE_DRIVE_MAX_UPLOAD_BYTES;
  if (!raw) {
    return DEFAULT_MAX_UPLOAD_BYTES;
  }
  const parsed = Number(raw);
  if (!Number.isFinite(parsed) || parsed <= 0) {
    return DEFAULT_MAX_UPLOAD_BYTES;
  }
  return Math.floor(parsed);
}

export const ALLOWED_MIME_TYPES: Readonly<Record<string, readonly string[]>> = {
  "application/pdf": [".pdf"],
  "text/plain": [".txt"],
  "text/markdown": [".md", ".markdown"],
  "text/csv": [".csv"],
  "application/json": [".json"],
  "image/png": [".png"],
  "image/jpeg": [".jpg", ".jpeg"],
  "image/webp": [".webp"],
  "image/gif": [".gif"],
  "application/msword": [".doc"],
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": [
    ".docx",
  ],
  "application/vnd.ms-excel": [".xls"],
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": [
    ".xlsx",
  ],
  "application/vnd.ms-powerpoint": [".ppt"],
  "application/vnd.openxmlformats-officedocument.presentationml.presentation": [
    ".pptx",
  ],
};

export const PREVIEWABLE_MIME_TYPES = new Set<string>([
  "application/pdf",
  "text/plain",
  "text/markdown",
  "text/csv",
  "application/json",
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/gif",
]);

export const fileIdSchema = z.string().uuid("Invalid file identifier.");

export function sanitizeFilename(rawName: string): string {
  // Strip any directory segments to prevent path traversal
  const base = rawName.split(/[\\/]/).pop() ?? "";
  const cleaned = base
    .replace(/\0/g, "")
    .replace(/[\x00-\x1f\x7f]/g, "")
    .replace(/\.\.+/g, ".")
    .replace(/[<>:"|?*]/g, "_")
    .replace(/\s+/g, " ")
    .trim();

  if (!cleaned || cleaned === "." || cleaned === "..") {
    return "untitled";
  }

  return cleaned.slice(0, 180);
}

export type FileValidationResult =
  | {
      ok: true;
      sanitizedName: string;
      mimeType: string;
    }
  | {
      ok: false;
      error: string;
    };

export function validateUploadFile(file: {
  name: string;
  type: string;
  size: number;
}): FileValidationResult {
  const maxBytes = getMaxUploadBytes();

  if (!Number.isFinite(file.size) || file.size <= 0) {
    return { ok: false, error: "File is empty." };
  }

  if (file.size > maxBytes) {
    const maxMb = Math.round((maxBytes / (1024 * 1024)) * 10) / 10;
    return {
      ok: false,
      error: `File exceeds the maximum allowed size of ${maxMb} MB.`,
    };
  }

  const sanitizedName = sanitizeFilename(file.name);
  const dotIndex = sanitizedName.lastIndexOf(".");
  const ext = dotIndex > 0 ? sanitizedName.slice(dotIndex).toLowerCase() : "";

  const normalizedMime = (file.type || "").split(";")[0]?.trim().toLowerCase() ?? "";
  const allowedExts = ALLOWED_MIME_TYPES[normalizedMime];

  if (!allowedExts) {
    return {
      ok: false,
      error: "Unsupported file type. Upload PDF, Office documents, text/Markdown, CSV, JSON, or images.",
    };
  }

  if (!ext || !allowedExts.includes(ext)) {
    return {
      ok: false,
      error: `File extension "${ext || "(none)"}" does not match the declared file type.`,
    };
  }

  return {
    ok: true,
    sanitizedName,
    mimeType: normalizedMime,
  };
}
