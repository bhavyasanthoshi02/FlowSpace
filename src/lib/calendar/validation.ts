import { z } from "zod";

export const calendarEventIdSchema = z.string().uuid("Invalid event ID.");

export const dateKeySchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Date must be in YYYY-MM-DD format.");

export const timeStringSchema = z
  .string()
  .regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Time must be in HH:MM format.");

const optionalIsoStringSchema = z
  .string()
  .trim()
  .refine((val) => !Number.isNaN(Date.parse(val)), "Invalid timestamp format.")
  .optional()
  .nullable();

const baseEventSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, "Event title is required.")
    .max(160, "Event title must be 160 characters or fewer."),
  description: z
    .string()
    .trim()
    .max(2000, "Description must be 2000 characters or fewer.")
    .optional()
    .nullable(),
  location: z
    .string()
    .trim()
    .max(200, "Location must be 200 characters or fewer.")
    .optional()
    .nullable(),
  date: dateKeySchema,
  allDay: z.boolean().default(false),
  startTime: timeStringSchema.optional().nullable(),
  endTime: timeStringSchema.optional().nullable(),
  startsAtIso: optionalIsoStringSchema,
  endsAtIso: optionalIsoStringSchema,
  reminderAt: optionalIsoStringSchema,
});

function validateEventTimes(
  data: z.infer<typeof baseEventSchema>,
  ctx: z.RefinementCtx,
) {
  if (!data.allDay) {
    if (!data.startTime && !data.startsAtIso) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Start time is required for non-all-day events.",
        path: ["startTime"],
      });
    }
    if (data.startTime && data.endTime && data.endTime <= data.startTime) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "End time must be after start time.",
        path: ["endTime"],
      });
    }
    if (data.startsAtIso && data.endsAtIso) {
      if (Date.parse(data.endsAtIso) <= Date.parse(data.startsAtIso)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "End time must be after start time.",
          path: ["endTime"],
        });
      }
    }
  }
}

export const createCalendarEventSchema =
  baseEventSchema.superRefine(validateEventTimes);

export const updateCalendarEventSchema =
  baseEventSchema.superRefine(validateEventTimes);

export const calendarRangeQuerySchema = z
  .object({
    start: dateKeySchema,
    end: dateKeySchema,
  })
  .refine((data) => data.start <= data.end, {
    message: "Start date must be on or before end date.",
    path: ["end"],
  });

export type CreateCalendarEventInput = z.infer<
  typeof createCalendarEventSchema
>;
export type UpdateCalendarEventInput = z.infer<
  typeof updateCalendarEventSchema
>;
export type CalendarRangeQuery = z.infer<typeof calendarRangeQuerySchema>;
