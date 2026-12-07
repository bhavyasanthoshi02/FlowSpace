import { z } from "zod";

export const taskPrioritySchema = z.enum(["LOW", "MEDIUM", "HIGH"]);
export const taskStatusSchema = z.enum(["TODO", "IN_PROGRESS", "DONE"]);
export const taskCategorySchema = z.enum([
  "PERSONAL",
  "ACADEMIC",
  "PROJECTS",
  "OTHER",
]);
export const recurrenceFrequencySchema = z.enum([
  "NONE",
  "DAILY",
  "WEEKLY",
  "MONTHLY",
]);
export const taskViewSchema = z.enum([
  "today",
  "upcoming",
  "overdue",
  "completed",
  "all",
]);

export const taskIdSchema = z.string().uuid("Invalid task ID.");

const dueDateStringSchema = z
  .string()
  .trim()
  .refine(
    (val) =>
      /^\d{4}-\d{2}-\d{2}$/.test(val) || !Number.isNaN(Date.parse(val)),
    "Invalid due date format.",
  );

export const recurrenceInputSchema = z.object({
  frequency: recurrenceFrequencySchema.default("NONE"),
  interval: z.number().int().min(1).max(30).default(1),
});

export const createTaskSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, "Task title is required.")
    .max(160, "Task title must be 160 characters or fewer."),
  description: z
    .string()
    .trim()
    .max(2000, "Description must be 2000 characters or fewer.")
    .optional()
    .nullable(),
  dueDate: dueDateStringSchema.optional().nullable(),
  priority: taskPrioritySchema.default("MEDIUM"),
  status: taskStatusSchema.default("TODO"),
  category: taskCategorySchema.default("PERSONAL"),
  recurrence: recurrenceInputSchema.optional(),
});

export const updateTaskSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, "Task title is required.")
    .max(160, "Task title must be 160 characters or fewer.")
    .optional(),
  description: z
    .string()
    .trim()
    .max(2000, "Description must be 2000 characters or fewer.")
    .optional()
    .nullable(),
  dueDate: dueDateStringSchema.optional().nullable(),
  priority: taskPrioritySchema.optional(),
  status: taskStatusSchema.optional(),
  category: taskCategorySchema.optional(),
  recurrence: recurrenceInputSchema.optional(),
});

export const listTasksQuerySchema = z.object({
  view: taskViewSchema.default("all"),
  status: taskStatusSchema.optional(),
  priority: taskPrioritySchema.optional(),
  category: taskCategorySchema.optional(),
  search: z.string().trim().max(120).optional(),
  localDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
});

export type TaskPriorityValue = z.infer<typeof taskPrioritySchema>;
export type TaskStatusValue = z.infer<typeof taskStatusSchema>;
export type TaskCategoryValue = z.infer<typeof taskCategorySchema>;
export type RecurrenceFrequencyValue = z.infer<
  typeof recurrenceFrequencySchema
>;
export type TaskViewValue = z.infer<typeof taskViewSchema>;
export type CreateTaskInput = z.infer<typeof createTaskSchema>;
export type UpdateTaskInput = z.infer<typeof updateTaskSchema>;
export type ListTasksQuery = z.infer<typeof listTasksQuerySchema>;
