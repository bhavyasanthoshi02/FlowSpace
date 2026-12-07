import { z } from "zod";

export const noteIdSchema = z.string().uuid("Invalid note ID.");
export const subjectIdSchema = z.string().uuid("Invalid subject ID.");

export const createNoteSchema = z.object({
  title: z
    .string()
    .trim()
    .max(200, "Note title must be 200 characters or fewer.")
    .default("Untitled note"),
  content: z
    .string()
    .max(200_000, "Note content exceeds maximum allowed length.")
    .default(""),
});

export const updateNoteSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, "Note title cannot be empty.")
    .max(200, "Note title must be 200 characters or fewer.")
    .optional(),
  content: z
    .string()
    .max(200_000, "Note content exceeds maximum allowed length.")
    .optional(),
  clientRevision: z.number().int().min(0).optional(),
});

export const listNotesQuerySchema = z.object({
  search: z.string().trim().max(120).optional(),
  subjectId: subjectIdSchema.optional(),
});

export const noteSubjectLinkSchema = z.object({
  subjectId: subjectIdSchema,
});

/**
 * Strips HTML tags to produce plain text for search matching and list excerpts.
 */
export function extractPlainText(html: string): string {
  return html
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/\s+/g, " ")
    .trim();
}

export function buildExcerpt(html: string, maxLength = 110): string {
  const plain = extractPlainText(html);
  if (!plain) return "Empty note";
  if (plain.length <= maxLength) return plain;
  return `${plain.slice(0, maxLength - 1).trimEnd()}…`;
}

export type CreateNoteInput = z.infer<typeof createNoteSchema>;
export type UpdateNoteInput = z.infer<typeof updateNoteSchema>;
export type ListNotesQuery = z.infer<typeof listNotesQuerySchema>;
