import { z } from "zod";

export const uuidSchema = z.string().uuid("Invalid record ID.");

export const hackathonModeSchema = z.enum(["ONLINE", "OFFLINE", "HYBRID"]);
export const hackathonRegistrationStatusSchema = z.enum([
  "NOT_STARTED",
  "REGISTERED",
  "CLOSED",
]);
export const hackathonParticipationStatusSchema = z.enum([
  "UPCOMING",
  "PARTICIPATING",
  "COMPLETED",
  "CANCELLED",
]);
export const hackathonResultSchema = z.enum([
  "PARTICIPANT",
  "SHORTLISTED",
  "FINALIST",
  "WINNER",
  "OTHER",
]);

export const openSourceTypeSchema = z.enum([
  "ISSUE",
  "PULL_REQUEST",
  "DOCUMENTATION",
  "CODE",
  "OTHER",
]);
export const openSourceStatusSchema = z.enum([
  "PLANNED",
  "IN_PROGRESS",
  "SUBMITTED",
  "UNDER_REVIEW",
  "MERGED",
  "CLOSED",
]);

const optionalText = (max: number) =>
  z.string().trim().max(max).optional().nullable();

const optionalUrl = z
  .string()
  .trim()
  .max(2048, "URL is too long.")
  .refine(
    (val) => val === "" || /^https?:\/\/.+/i.test(val),
    "URL must start with http:// or https://",
  )
  .optional()
  .nullable();

const optionalDateKey = z
  .string()
  .trim()
  .refine(
    (val) => val === "" || /^\d{4}-\d{2}-\d{2}$/.test(val),
    "Date must be in YYYY-MM-DD format.",
  )
  .optional()
  .nullable();

export const createHackathonSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Hackathon name is required.")
    .max(160, "Hackathon name must be 160 characters or fewer."),
  organizer: optionalText(140),
  description: optionalText(2000),
  mode: hackathonModeSchema.default("ONLINE"),
  locationOrUrl: optionalText(2048),
  startDate: optionalDateKey,
  endDate: optionalDateKey,
  registrationOpensDate: optionalDateKey,
  registrationDeadlineDate: optionalDateKey,
  registrationStatus: hackathonRegistrationStatusSchema.default("NOT_STARTED"),
  participationStatus: hackathonParticipationStatusSchema.default("UPCOMING"),
  teamName: optionalText(120),
  teamMembers: optionalText(500),
  projectName: optionalText(160),
  projectDescription: optionalText(2000),
  result: hackathonResultSchema.optional().nullable(),
  certificateUrl: optionalUrl,
  notes: optionalText(3000),
});

export const updateHackathonSchema = createHackathonSchema.partial();

export const createOpenSourceSchema = z.object({
  organizationName: z
    .string()
    .trim()
    .min(1, "Organization or project name is required.")
    .max(140),
  programName: optionalText(140),
  repositoryUrl: optionalUrl,
  organizationUrl: optionalUrl,
  title: z
    .string()
    .trim()
    .min(1, "Contribution title is required.")
    .max(180),
  issueOrPrUrl: optionalUrl,
  description: optionalText(2000),
  contributionType: openSourceTypeSchema.default("PULL_REQUEST"),
  status: openSourceStatusSchema.default("PLANNED"),
  startDate: optionalDateKey,
  submissionDeadlineDate: optionalDateKey,
  programEndDate: optionalDateKey,
  mentorName: optionalText(120),
  outcomeNotes: optionalText(3000),
});

export const updateOpenSourceSchema = createOpenSourceSchema.partial();

export type HackathonModeValue = z.infer<typeof hackathonModeSchema>;
export type HackathonRegistrationStatusValue = z.infer<
  typeof hackathonRegistrationStatusSchema
>;
export type HackathonParticipationStatusValue = z.infer<
  typeof hackathonParticipationStatusSchema
>;
export type HackathonResultValue = z.infer<typeof hackathonResultSchema>;
export type OpenSourceTypeValue = z.infer<typeof openSourceTypeSchema>;
export type OpenSourceStatusValue = z.infer<typeof openSourceStatusSchema>;
export type CreateHackathonInput = z.infer<typeof createHackathonSchema>;
export type UpdateHackathonInput = z.infer<typeof updateHackathonSchema>;
export type CreateOpenSourceInput = z.infer<typeof createOpenSourceSchema>;
export type UpdateOpenSourceInput = z.infer<typeof updateOpenSourceSchema>;
