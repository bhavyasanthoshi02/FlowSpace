import { z } from "zod";

export const MOOD_LEVELS = ["GREAT", "HAPPY", "OKAY", "SAD"] as const;
export type MoodLevelValue = (typeof MOOD_LEVELS)[number];

export const moodLevelSchema = z.enum(MOOD_LEVELS);

const MONTH_PATTERN = /^\d{4}-(0[1-9]|1[0-2])$/;
const DATE_PATTERN = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;

export function isValidCalendarDate(dateStr: string): boolean {
  if (!DATE_PATTERN.test(dateStr)) {
    return false;
  }
  const [yearStr, monthStr, dayStr] = dateStr.split("-");
  const year = Number(yearStr);
  const month = Number(monthStr);
  const day = Number(dayStr);
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

export const monthQuerySchema = z
  .string()
  .regex(MONTH_PATTERN, "Month must be in YYYY-MM format.");

export const entryDateSchema = z
  .string()
  .refine(isValidCalendarDate, "Date must be a valid YYYY-MM-DD calendar date.");

export const upsertDailyMoodBodySchema = z.object({
  mood: moodLevelSchema.nullable().optional(),
  satisfaction: z
    .number()
    .int("Work satisfaction must be a whole number.")
    .min(1, "Work satisfaction must be between 1 and 5.")
    .max(5, "Work satisfaction must be between 1 and 5.")
    .nullable()
    .optional(),
  reflection: z
    .string()
    .max(2000, "Reflection must be 2000 characters or fewer.")
    .nullable()
    .optional(),
});

export const createDailyMoodBodySchema = upsertDailyMoodBodySchema.extend({
  entryDate: entryDateSchema,
});

export type UpsertDailyMoodInput = z.infer<typeof upsertDailyMoodBodySchema>;
export type CreateDailyMoodInput = z.infer<typeof createDailyMoodBodySchema>;
