import { z } from "zod";

export const uuidSchema = z.string().uuid("Invalid identifier.");

export const semesterStatusSchema = z.enum(["ACTIVE", "COMPLETED"]);
export const topicStatusSchema = z.enum([
  "NOT_STARTED",
  "IN_PROGRESS",
  "COMPLETED",
]);

const optionalDateKeySchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Date must be in YYYY-MM-DD format.")
  .optional()
  .nullable();

const semesterBaseSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Semester name is required.")
    .max(120, "Semester name must be 120 characters or fewer."),
  academicYear: z
    .string()
    .trim()
    .max(40, "Academic year must be 40 characters or fewer.")
    .optional()
    .nullable(),
  startDate: optionalDateKeySchema,
  endDate: optionalDateKeySchema,
  isCurrent: z.boolean().default(false),
  status: semesterStatusSchema.default("ACTIVE"),
});

export const createSemesterSchema = semesterBaseSchema.refine(
  (data) => {
    if (data.startDate && data.endDate) {
      return data.endDate >= data.startDate;
    }
    return true;
  },
  {
    message: "End date must be on or after start date.",
    path: ["endDate"],
  },
);

export const updateSemesterSchema = semesterBaseSchema
  .partial()
  .refine(
    (data) => {
      if (data.startDate && data.endDate) {
        return data.endDate >= data.startDate;
      }
      return true;
    },
    {
      message: "End date must be on or after start date.",
      path: ["endDate"],
    },
  );

export const createSubjectSchema = z.object({
  semesterId: uuidSchema,
  name: z
    .string()
    .trim()
    .min(1, "Subject name is required.")
    .max(120, "Subject name must be 120 characters or fewer."),
  code: z
    .string()
    .trim()
    .max(30, "Subject code must be 30 characters or fewer.")
    .optional()
    .nullable(),
  description: z
    .string()
    .trim()
    .max(1000, "Description must be 1000 characters or fewer.")
    .optional()
    .nullable(),
});

export const updateSubjectSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Subject name is required.")
    .max(120, "Subject name must be 120 characters or fewer.")
    .optional(),
  code: z
    .string()
    .trim()
    .max(30, "Subject code must be 30 characters or fewer.")
    .optional()
    .nullable(),
  description: z
    .string()
    .trim()
    .max(1000, "Description must be 1000 characters or fewer.")
    .optional()
    .nullable(),
});

export const createUnitSchema = z.object({
  subjectId: uuidSchema,
  title: z
    .string()
    .trim()
    .min(1, "Unit title is required.")
    .max(160, "Unit title must be 160 characters or fewer."),
});

export const updateUnitSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, "Unit title is required.")
    .max(160, "Unit title must be 160 characters or fewer.")
    .optional(),
  sortOrder: z.number().int().min(0).optional(),
});

export const createTopicSchema = z.object({
  unitId: uuidSchema,
  title: z
    .string()
    .trim()
    .min(1, "Topic title is required.")
    .max(200, "Topic title must be 200 characters or fewer."),
  status: topicStatusSchema.default("NOT_STARTED"),
});

export const updateTopicSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, "Topic title is required.")
    .max(200, "Topic title must be 200 characters or fewer.")
    .optional(),
  status: topicStatusSchema.optional(),
  sortOrder: z.number().int().min(0).optional(),
});

export const subjectMaterialSchema = z.object({
  fileAssetId: uuidSchema,
});

export type SemesterStatusValue = z.infer<typeof semesterStatusSchema>;
export type TopicStatusValue = z.infer<typeof topicStatusSchema>;
export type CreateSemesterInput = z.infer<typeof createSemesterSchema>;
export type UpdateSemesterInput = z.infer<typeof updateSemesterSchema>;
export type CreateSubjectInput = z.infer<typeof createSubjectSchema>;
export type UpdateSubjectInput = z.infer<typeof updateSubjectSchema>;
export type CreateUnitInput = z.infer<typeof createUnitSchema>;
export type UpdateUnitInput = z.infer<typeof updateUnitSchema>;
export type CreateTopicInput = z.infer<typeof createTopicSchema>;
export type UpdateTopicInput = z.infer<typeof updateTopicSchema>;
