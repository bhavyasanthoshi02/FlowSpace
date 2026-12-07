import { z } from "zod";

export const resourceIdSchema = z.string().uuid("Invalid resource ID.");
export const optionalUuidSchema = z.string().uuid("Invalid identifier.").optional();

export const fileTypeCategorySchema = z.enum([
  "pdf",
  "image",
  "document",
  "spreadsheet",
  "presentation",
  "text",
  "other",
]);

export const resourceSortSchema = z.enum([
  "newest",
  "oldest",
  "name",
  "type",
]);

export const listResourcesQuerySchema = z.object({
  search: z.string().trim().max(120).optional(),
  fileType: fileTypeCategorySchema.optional(),
  semesterId: optionalUuidSchema,
  subjectId: optionalUuidSchema,
  sort: resourceSortSchema.default("newest"),
});

export const updateResourceMetadataSchema = z.object({
  title: z
    .string()
    .trim()
    .max(180, "Title must be 180 characters or fewer.")
    .optional()
    .nullable(),
  description: z
    .string()
    .trim()
    .max(1000, "Description must be 1000 characters or fewer.")
    .optional()
    .nullable(),
  subjectId: z
    .string()
    .uuid("Invalid subject ID.")
    .optional()
    .nullable(),
});

export type FileTypeCategory = z.infer<typeof fileTypeCategorySchema>;
export type ResourceSortValue = z.infer<typeof resourceSortSchema>;
export type ListResourcesQuery = z.infer<typeof listResourcesQuerySchema>;
export type UpdateResourceMetadataInput = z.infer<
  typeof updateResourceMetadataSchema
>;

export function classifyFileType(mimeType: string): FileTypeCategory {
  const normalized = mimeType.toLowerCase();
  if (normalized === "application/pdf") return "pdf";
  if (normalized.startsWith("image/")) return "image";
  if (
    normalized.includes("wordprocessingml") ||
    normalized === "application/msword"
  ) {
    return "document";
  }
  if (
    normalized.includes("spreadsheetml") ||
    normalized === "application/vnd.ms-excel" ||
    normalized === "text/csv"
  ) {
    return "spreadsheet";
  }
  if (
    normalized.includes("presentationml") ||
    normalized === "application/vnd.ms-powerpoint"
  ) {
    return "presentation";
  }
  if (
    normalized.startsWith("text/") ||
    normalized === "application/json"
  ) {
    return "text";
  }
  return "other";
}
