import { z } from "zod";

export const projectIdSchema = z.string().uuid("Invalid project ID.");
export const targetUuidSchema = z.string().uuid("Invalid identifier.");

export const projectStatusSchema = z.enum([
  "ACTIVE",
  "COMPLETED",
  "ON_HOLD",
  "ARCHIVED",
]);

export const projectSortSchema = z.enum([
  "updated",
  "name",
  "stars",
  "created",
]);

const optionalDateKeySchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Date must be in YYYY-MM-DD format.")
  .optional()
  .nullable();

const optionalHttpUrlSchema = z
  .string()
  .trim()
  .max(2048, "URL is too long.")
  .refine(
    (val) => val === "" || /^https?:\/\/.+/i.test(val),
    "URL must start with http:// or https://",
  )
  .optional()
  .nullable();

export function normalizeTechStack(items: readonly string[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const raw of items) {
    const cleaned = raw.trim().slice(0, 40);
    if (!cleaned) continue;
    const key = cleaned.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      result.push(cleaned);
    }
  }
  return result.slice(0, 20);
}

const projectBaseSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Project name is required.")
    .max(120, "Project name must be 120 characters or fewer."),
  description: z
    .string()
    .trim()
    .max(2000, "Description must be 2000 characters or fewer.")
    .optional()
    .nullable(),
  personalNotes: z
    .string()
    .trim()
    .max(5000, "Personal notes must be 5000 characters or fewer.")
    .optional()
    .nullable(),
  status: projectStatusSchema.default("ACTIVE"),
  isPinned: z.boolean().default(false),
  techStack: z.array(z.string()).max(20).default([]),
  githubRepoFullName: z.string().trim().max(200).optional().nullable(),
  githubRepoUrl: optionalHttpUrlSchema,
  githubRepoDescription: z.string().trim().max(500).optional().nullable(),
  githubPrimaryLanguage: z.string().trim().max(60).optional().nullable(),
  liveUrl: optionalHttpUrlSchema,
  startDate: optionalDateKeySchema,
  completionDate: optionalDateKeySchema,
});

export const createProjectSchema = projectBaseSchema.refine(
  (data) => {
    if (data.startDate && data.completionDate) {
      return data.completionDate >= data.startDate;
    }
    return true;
  },
  {
    message: "Completion date must be on or after start date.",
    path: ["completionDate"],
  },
);

export const updateProjectSchema = projectBaseSchema.partial().refine(
  (data) => {
    if (data.startDate && data.completionDate) {
      return data.completionDate >= data.startDate;
    }
    return true;
  },
  {
    message: "Completion date must be on or after start date.",
    path: ["completionDate"],
  },
);

export const listProjectsQuerySchema = z.object({
  search: z.string().trim().max(120).optional(),
  status: projectStatusSchema.optional(),
  language: z.string().trim().max(60).optional(),
  sort: projectSortSchema.default("updated"),
});

export const projectDocLinkSchema = z.object({
  kind: z.enum(["NOTE", "FILE"]),
  targetId: targetUuidSchema,
});

export const connectPublicGitHubSchema = z.object({
  profileInput: z
    .string()
    .trim()
    .min(1, "Enter a GitHub username or profile URL.")
    .max(200, "Input is too long."),
});

export const importGitHubReposSchema = z.object({
  repoIds: z.array(z.string().min(1)).max(500).optional(),
  importAll: z.boolean().optional(),
});

export type ProjectStatusValue = z.infer<typeof projectStatusSchema>;
export type ProjectSortValue = z.infer<typeof projectSortSchema>;
export type CreateProjectInput = z.infer<typeof createProjectSchema>;
export type UpdateProjectInput = z.infer<typeof updateProjectSchema>;
export type ListProjectsQuery = z.infer<typeof listProjectsQuerySchema>;
