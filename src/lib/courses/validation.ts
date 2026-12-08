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
    .optional()
    .nullable(),
});

export const updateCourseSchema = createCourseSchema.partial();

export const createUnitSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, "Unit name is required.")
    .max(180, "Unit name must be 180 characters or fewer."),
});

export const updateUnitSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, "Unit name is required.")
    .max(180, "Unit name must be 180 characters or fewer.")
    .optional(),
  sortOrder: z.number().int().min(0).optional(),
});

export const createChapterSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, "Chapter name is required.")
    .max(180, "Chapter name must be 180 characters or fewer."),
  unitId: z.string().uuid("Invalid unit ID.").optional().nullable(),
});

export const updateChapterSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, "Chapter name is required.")
    .max(180, "Chapter name must be 180 characters or fewer.")
    .optional(),
  unitId: z.string().uuid("Invalid unit ID.").optional().nullable(),
  sortOrder: z.number().int().min(0).optional(),
});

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
  sortOrder: z.number().int().min(0).optional(),
});

export const importSyllabusSchema = z.object({
  mode: z.enum(["MERGE", "REPLACE"]).default("MERGE"),
  units: z
    .array(
      z.object({
        title: z.string().trim().min(1, "Unit title cannot be empty.").max(180),
        chapters: z.array(
          z.object({
            title: z
              .string()
              .trim()
              .min(1, "Chapter title cannot be empty.")
              .max(180),
            subtopics: z.array(
              z
                .string()
                .trim()
                .min(1, "Subtopic title cannot be empty.")
                .max(200),
            ),
          }),
        ),
      }),
    )
    .min(1, "Add at least one unit to import."),
});

export type CourseSubtopicStatusValue = z.infer<
  typeof courseSubtopicStatusSchema
>;
export type CreateCourseInput = z.infer<typeof createCourseSchema>;
export type UpdateCourseInput = z.infer<typeof updateCourseSchema>;
export type CreateUnitInput = z.infer<typeof createUnitSchema>;
export type UpdateUnitInput = z.infer<typeof updateUnitSchema>;
export type CreateChapterInput = z.infer<typeof createChapterSchema>;
export type UpdateChapterInput = z.infer<typeof updateChapterSchema>;
export type CreateSubtopicInput = z.infer<typeof createSubtopicSchema>;
export type UpdateSubtopicInput = z.infer<typeof updateSubtopicSchema>;
export type ImportSyllabusInput = z.infer<typeof importSyllabusSchema>;
