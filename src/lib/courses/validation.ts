import { z } from "zod";

export const courseUuidSchema = z.string().uuid("Invalid ID.");

export const courseSubtopicStatusSchema = z.enum([
  "NOT_STARTED",
  "KNOW_IT",
  "CONFIDENT",
]);

export const createCourseSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Course name is required.")
    .max(160, "Course name must be 160 characters or fewer."),
  description: z
    .string()
    .trim()
    .max(1000, "Description must be 1000 characters or fewer.")
    .optional()
    .nullable(),
});

export const updateCourseSchema = createCourseSchema.partial();

export const createChapterSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, "Chapter name is required.")
    .max(180, "Chapter name must be 180 characters or fewer."),
});

export const updateChapterSchema = createChapterSchema.partial();

export const createSubtopicSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, "Subtopic name is required.")
    .max(200, "Subtopic name must be 200 characters or fewer."),
  status: courseSubtopicStatusSchema.default("NOT_STARTED"),
});

export const updateSubtopicSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, "Subtopic name is required.")
    .max(200, "Subtopic name must be 200 characters or fewer.")
    .optional(),
  status: courseSubtopicStatusSchema.optional(),
});

export const importSyllabusSchema = z.object({
  chapters: z
    .array(
      z.object({
        title: z.string().trim().min(1, "Chapter title cannot be empty.").max(180),
        subtopics: z.array(
          z.string().trim().min(1, "Subtopic title cannot be empty.").max(200),
        ),
      }),
    )
    .min(1, "Add at least one chapter to import."),
});

export type CourseSubtopicStatusValue = z.infer<
  typeof courseSubtopicStatusSchema
>;
export type CreateCourseInput = z.infer<typeof createCourseSchema>;
export type UpdateCourseInput = z.infer<typeof updateCourseSchema>;
export type CreateChapterInput = z.infer<typeof createChapterSchema>;
export type UpdateChapterInput = z.infer<typeof updateChapterSchema>;
export type CreateSubtopicInput = z.infer<typeof createSubtopicSchema>;
export type UpdateSubtopicInput = z.infer<typeof updateSubtopicSchema>;
export type ImportSyllabusInput = z.infer<typeof importSyllabusSchema>;
