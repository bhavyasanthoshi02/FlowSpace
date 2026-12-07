import { z } from "zod";

export const codingProblemIdSchema = z.string().uuid("Invalid problem ID.");

export const codingPlatformSchema = z.enum(["LEETCODE", "CODECHEF", "OTHER"]);
export const profilePlatformSchema = z.enum(["LEETCODE", "CODECHEF"]);
export const problemDifficultySchema = z.enum(["EASY", "MEDIUM", "HARD"]);
export const problemStatusSchema = z.enum(["TODO", "ATTEMPTED", "SOLVED"]);
export const problemSortSchema = z.enum(["recent", "title", "difficulty"]);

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

const optionalDateKeySchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Date must be in YYYY-MM-DD format.")
  .optional()
  .nullable();

export const connectCodingProfileSchema = z.object({
  platform: profilePlatformSchema,
  profileInput: z
    .string()
    .trim()
    .min(1, "Enter a username or profile URL.")
    .max(200, "Input is too long."),
});

export const createCodingProblemSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, "Problem title is required.")
    .max(180, "Problem title must be 180 characters or fewer."),
  platform: codingPlatformSchema.default("LEETCODE"),
  problemUrl: optionalHttpUrlSchema,
  difficulty: problemDifficultySchema.default("MEDIUM"),
  status: problemStatusSchema.default("TODO"),
  notes: z
    .string()
    .trim()
    .max(3000, "Notes must be 3000 characters or fewer.")
    .optional()
    .nullable(),
  solvedDate: optionalDateKeySchema,
});

export const updateCodingProblemSchema = createCodingProblemSchema.partial();

export const listCodingProblemsQuerySchema = z.object({
  search: z.string().trim().max(120).optional(),
  platform: codingPlatformSchema.optional(),
  difficulty: problemDifficultySchema.optional(),
  status: problemStatusSchema.optional(),
  sort: problemSortSchema.default("recent"),
});

export type CodingPlatformValue = z.infer<typeof codingPlatformSchema>;
export type ProfilePlatformValue = z.infer<typeof profilePlatformSchema>;
export type ProblemDifficultyValue = z.infer<typeof problemDifficultySchema>;
export type ProblemStatusValue = z.infer<typeof problemStatusSchema>;
export type ProblemSortValue = z.infer<typeof problemSortSchema>;
export type CreateCodingProblemInput = z.infer<typeof createCodingProblemSchema>;
export type UpdateCodingProblemInput = z.infer<typeof updateCodingProblemSchema>;
export type ListCodingProblemsQuery = z.infer<typeof listCodingProblemsQuerySchema>;
