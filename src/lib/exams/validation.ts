import { z } from "zod";

export const examUuidSchema = z.string().uuid("Invalid exam ID.");

export const createExamSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Exam name is required.")
    .max(160, "Exam name must be 160 characters or fewer."),
  courseId: z.string().uuid("Invalid course ID.").optional().nullable(),
  examDate: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Exam date must be in YYYY-MM-DD format."),
  description: z
    .string()
    .trim()
    .max(1000, "Description must be 1000 characters or fewer.")
    .optional()
    .nullable(),
});

export const updateExamSchema = createExamSchema.partial();

export type CreateExamInput = z.infer<typeof createExamSchema>;
export type UpdateExamInput = z.infer<typeof updateExamSchema>;
