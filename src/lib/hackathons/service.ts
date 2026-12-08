import { assertUserOwnership } from "@/lib/ownership";
import { prisma } from "@/lib/prisma";
import { parseDueDateInput, toDateKey } from "@/lib/tasks/recurrence";
import {
  deleteFutureLinkedCalendarEvents,
  syncHackathonCalendarEvents,
  syncOpenSourceCalendarEvents,
} from "./calendar-sync";
import type {
  CreateHackathonInput,
  CreateOpenSourceInput,
  HackathonModeValue,
  HackathonParticipationStatusValue,
  HackathonRegistrationStatusValue,
  HackathonResultValue,
  OpenSourceStatusValue,
  OpenSourceTypeValue,
  UpdateHackathonInput,
  UpdateOpenSourceInput,
} from "./validation";

export class RecordNotFoundError extends Error {
  constructor(message = "Record not found.") {
    super(message);
    this.name = "RecordNotFoundError";
  }
}

export interface HackathonItem {
  id: string;
  name: string;
  organizer: string | null;
  description: string | null;
  mode: HackathonModeValue;
  locationOrUrl: string | null;
  startDate: string | null;
  endDate: string | null;
  registrationOpensDate: string | null;
  registrationDeadlineDate: string | null;
  registrationStatus: HackathonRegistrationStatusValue;
  participationStatus: HackathonParticipationStatusValue;
  teamName: string | null;
  teamMembers: string | null;
  projectName: string | null;
  projectDescription: string | null;
  result: HackathonResultValue | null;
  certificateUrl: string | null;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface OpenSourceItem {
  id: string;
  organizationName: string;
  programName: string | null;
  repositoryUrl: string | null;
  organizationUrl: string | null;
  title: string;
  issueOrPrUrl: string | null;
  description: string | null;
  contributionType: OpenSourceTypeValue;
  status: OpenSourceStatusValue;
  startDate: string | null;
  submissionDeadlineDate: string | null;
  programEndDate: string | null;
  mentorName: string | null;
  outcomeNotes: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface HackathonsWorkspaceData {
  hackathons: HackathonItem[];
  openSource: OpenSourceItem[];
}

function cleanText(val: string | null | undefined): string | null {
  if (val === undefined || val === null) return null;
  const t = val.trim();
  return t.length > 0 ? t : null;
}

function toOptionalDate(val: string | null | undefined): Date | null {
  if (!val || !val.trim()) return null;
  return parseDueDateInput(val.trim());
}

function serializeHackathon(row: {
  id: string;
  name: string;
  organizer: string | null;
  description: string | null;
  mode: HackathonModeValue;
  locationOrUrl: string | null;
  startsAt: Date | null;
  endsAt: Date | null;
  registrationOpensAt: Date | null;
  registrationDeadline: Date | null;
  registrationStatus: HackathonRegistrationStatusValue;
  participationStatus: HackathonParticipationStatusValue;
  teamName: string | null;
  teamMembers: string | null;
  projectName: string | null;
  projectDescription: string | null;
  result: HackathonResultValue | null;
  certificateUrl: string | null;
  notes: string | null;
  createdAt: Date;
  updatedAt: Date;
}): HackathonItem {
  return {
    id: row.id,
    name: row.name,
    organizer: row.organizer,
    description: row.description,
    mode: row.mode,
    locationOrUrl: row.locationOrUrl,
    startDate: row.startsAt ? toDateKey(row.startsAt) : null,
    endDate: row.endsAt ? toDateKey(row.endsAt) : null,
    registrationOpensDate: row.registrationOpensAt
      ? toDateKey(row.registrationOpensAt)
      : null,
    registrationDeadlineDate: row.registrationDeadline
      ? toDateKey(row.registrationDeadline)
      : null,
    registrationStatus: row.registrationStatus,
    participationStatus: row.participationStatus,
    teamName: row.teamName,
    teamMembers: row.teamMembers,
    projectName: row.projectName,
    projectDescription: row.projectDescription,
    result: row.result,
    certificateUrl: row.certificateUrl,
    notes: row.notes,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

function serializeOpenSource(row: {
  id: string;
  organizationName: string;
  programName: string | null;
  repositoryUrl: string | null;
  organizationUrl: string | null;
  title: string;
  issueOrPrUrl: string | null;
  description: string | null;
  contributionType: OpenSourceTypeValue;
  status: OpenSourceStatusValue;
  startsAt: Date | null;
  submissionDeadline: Date | null;
  programEndsAt: Date | null;
  mentorName: string | null;
  outcomeNotes: string | null;
  createdAt: Date;
  updatedAt: Date;
}): OpenSourceItem {
  return {
    id: row.id,
    organizationName: row.organizationName,
    programName: row.programName,
    repositoryUrl: row.repositoryUrl,
    organizationUrl: row.organizationUrl,
    title: row.title,
    issueOrPrUrl: row.issueOrPrUrl,
    description: row.description,
    contributionType: row.contributionType,
    status: row.status,
    startDate: row.startsAt ? toDateKey(row.startsAt) : null,
    submissionDeadlineDate: row.submissionDeadline
      ? toDateKey(row.submissionDeadline)
      : null,
    programEndDate: row.programEndsAt ? toDateKey(row.programEndsAt) : null,
    mentorName: row.mentorName,
    outcomeNotes: row.outcomeNotes,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export async function getHackathonsWorkspace(
  userId: string,
): Promise<HackathonsWorkspaceData> {
  const [hackathonsRaw, openSourceRaw] = await Promise.all([
    prisma.hackathon.findMany({
      where: { userId, deletedAt: null },
      orderBy: [{ startsAt: "asc" }, { updatedAt: "desc" }],
    }),
    prisma.openSourceContribution.findMany({
      where: { userId, deletedAt: null },
      orderBy: [{ submissionDeadline: "asc" }, { updatedAt: "desc" }],
    }),
  ]);

  return {
    hackathons: hackathonsRaw.map(serializeHackathon),
    openSource: openSourceRaw.map(serializeOpenSource),
  };
}

export async function createHackathon(
  userId: string,
  input: CreateHackathonInput,
): Promise<HackathonItem> {
  const created = await prisma.$transaction(async (tx) => {
    const row = await tx.hackathon.create({
      data: {
        userId,
        name: input.name,
        organizer: cleanText(input.organizer),
        description: cleanText(input.description),
        mode: input.mode,
        locationOrUrl: cleanText(input.locationOrUrl),
        startsAt: toOptionalDate(input.startDate),
        endsAt: toOptionalDate(input.endDate),
        registrationOpensAt: toOptionalDate(input.registrationOpensDate),
        registrationDeadline: toOptionalDate(input.registrationDeadlineDate),
        registrationStatus: input.registrationStatus,
        participationStatus: input.participationStatus,
        teamName: cleanText(input.teamName),
        teamMembers: cleanText(input.teamMembers),
        projectName: cleanText(input.projectName),
        projectDescription: cleanText(input.projectDescription),
        result: input.result ?? null,
        certificateUrl: cleanText(input.certificateUrl),
        notes: cleanText(input.notes),
      },
    });

    await syncHackathonCalendarEvents(tx, userId, row);
    return row;
  });

  return serializeHackathon(created);
}

export async function updateHackathon(
  userId: string,
  id: string,
  input: UpdateHackathonInput,
): Promise<HackathonItem> {
  const updated = await prisma.$transaction(async (tx) => {
    const existing = await tx.hackathon.findUnique({
      where: { id },
      select: { id: true, userId: true, deletedAt: true },
    });
    if (!existing || existing.deletedAt) {
      throw new RecordNotFoundError("Hackathon not found.");
    }
    assertUserOwnership(existing.userId, userId);

    const row = await tx.hackathon.update({
      where: { id },
      data: {
        ...(input.name !== undefined ? { name: input.name } : {}),
        ...(input.organizer !== undefined
          ? { organizer: cleanText(input.organizer) }
          : {}),
        ...(input.description !== undefined
          ? { description: cleanText(input.description) }
          : {}),
        ...(input.mode !== undefined ? { mode: input.mode } : {}),
        ...(input.locationOrUrl !== undefined
          ? { locationOrUrl: cleanText(input.locationOrUrl) }
          : {}),
        ...(input.startDate !== undefined
          ? { startsAt: toOptionalDate(input.startDate) }
          : {}),
        ...(input.endDate !== undefined
          ? { endsAt: toOptionalDate(input.endDate) }
          : {}),
        ...(input.registrationOpensDate !== undefined
          ? { registrationOpensAt: toOptionalDate(input.registrationOpensDate) }
          : {}),
        ...(input.registrationDeadlineDate !== undefined
          ? {
              registrationDeadline: toOptionalDate(
                input.registrationDeadlineDate,
              ),
            }
          : {}),
        ...(input.registrationStatus !== undefined
          ? { registrationStatus: input.registrationStatus }
          : {}),
        ...(input.participationStatus !== undefined
          ? { participationStatus: input.participationStatus }
          : {}),
        ...(input.teamName !== undefined
          ? { teamName: cleanText(input.teamName) }
          : {}),
        ...(input.teamMembers !== undefined
          ? { teamMembers: cleanText(input.teamMembers) }
          : {}),
        ...(input.projectName !== undefined
          ? { projectName: cleanText(input.projectName) }
          : {}),
        ...(input.projectDescription !== undefined
          ? { projectDescription: cleanText(input.projectDescription) }
          : {}),
        ...(input.result !== undefined ? { result: input.result } : {}),
        ...(input.certificateUrl !== undefined
          ? { certificateUrl: cleanText(input.certificateUrl) }
          : {}),
        ...(input.notes !== undefined ? { notes: cleanText(input.notes) } : {}),
      },
    });

    await syncHackathonCalendarEvents(tx, userId, row);
    return row;
  });

  return serializeHackathon(updated);
}

export async function deleteHackathon(userId: string, id: string): Promise<void> {
  await prisma.$transaction(async (tx) => {
    const existing = await tx.hackathon.findUnique({
      where: { id },
      select: { id: true, userId: true, deletedAt: true },
    });
    if (!existing || existing.deletedAt) {
      throw new RecordNotFoundError("Hackathon not found.");
    }
    assertUserOwnership(existing.userId, userId);

    await tx.hackathon.update({
      where: { id },
      data: { deletedAt: new Date() },
    });

    await deleteFutureLinkedCalendarEvents(tx, userId, "HACKATHON", id);
  });
}

export async function createOpenSourceContribution(
  userId: string,
  input: CreateOpenSourceInput,
): Promise<OpenSourceItem> {
  const created = await prisma.$transaction(async (tx) => {
    const row = await tx.openSourceContribution.create({
      data: {
        userId,
        organizationName: input.organizationName,
        programName: cleanText(input.programName),
        repositoryUrl: cleanText(input.repositoryUrl),
        organizationUrl: cleanText(input.organizationUrl),
        title: input.title,
        issueOrPrUrl: cleanText(input.issueOrPrUrl),
        description: cleanText(input.description),
        contributionType: input.contributionType,
        status: input.status,
        startsAt: toOptionalDate(input.startDate),
        submissionDeadline: toOptionalDate(input.submissionDeadlineDate),
        programEndsAt: toOptionalDate(input.programEndDate),
        mentorName: cleanText(input.mentorName),
        outcomeNotes: cleanText(input.outcomeNotes),
      },
    });

    await syncOpenSourceCalendarEvents(tx, userId, row);
    return row;
  });

  return serializeOpenSource(created);
}

export async function updateOpenSourceContribution(
  userId: string,
  id: string,
  input: UpdateOpenSourceInput,
): Promise<OpenSourceItem> {
  const updated = await prisma.$transaction(async (tx) => {
    const existing = await tx.openSourceContribution.findUnique({
      where: { id },
      select: { id: true, userId: true, deletedAt: true },
    });
    if (!existing || existing.deletedAt) {
      throw new RecordNotFoundError("Open-source contribution not found.");
    }
    assertUserOwnership(existing.userId, userId);

    const row = await tx.openSourceContribution.update({
      where: { id },
      data: {
        ...(input.organizationName !== undefined
          ? { organizationName: input.organizationName }
          : {}),
        ...(input.programName !== undefined
          ? { programName: cleanText(input.programName) }
          : {}),
        ...(input.repositoryUrl !== undefined
          ? { repositoryUrl: cleanText(input.repositoryUrl) }
          : {}),
        ...(input.organizationUrl !== undefined
          ? { organizationUrl: cleanText(input.organizationUrl) }
          : {}),
        ...(input.title !== undefined ? { title: input.title } : {}),
        ...(input.issueOrPrUrl !== undefined
          ? { issueOrPrUrl: cleanText(input.issueOrPrUrl) }
          : {}),
        ...(input.description !== undefined
          ? { description: cleanText(input.description) }
          : {}),
        ...(input.contributionType !== undefined
          ? { contributionType: input.contributionType }
          : {}),
        ...(input.status !== undefined ? { status: input.status } : {}),
        ...(input.startDate !== undefined
          ? { startsAt: toOptionalDate(input.startDate) }
          : {}),
        ...(input.submissionDeadlineDate !== undefined
          ? { submissionDeadline: toOptionalDate(input.submissionDeadlineDate) }
          : {}),
        ...(input.programEndDate !== undefined
          ? { programEndsAt: toOptionalDate(input.programEndDate) }
          : {}),
        ...(input.mentorName !== undefined
          ? { mentorName: cleanText(input.mentorName) }
          : {}),
        ...(input.outcomeNotes !== undefined
          ? { outcomeNotes: cleanText(input.outcomeNotes) }
          : {}),
      },
    });

    await syncOpenSourceCalendarEvents(tx, userId, row);
    return row;
  });

  return serializeOpenSource(updated);
}

export async function deleteOpenSourceContribution(
  userId: string,
  id: string,
): Promise<void> {
  await prisma.$transaction(async (tx) => {
    const existing = await tx.openSourceContribution.findUnique({
      where: { id },
      select: { id: true, userId: true, deletedAt: true },
    });
    if (!existing || existing.deletedAt) {
      throw new RecordNotFoundError("Open-source contribution not found.");
    }
    assertUserOwnership(existing.userId, userId);

    await tx.openSourceContribution.update({
      where: { id },
      data: { deletedAt: new Date() },
    });

    await deleteFutureLinkedCalendarEvents(tx, userId, "OPEN_SOURCE", id);
  });
}
