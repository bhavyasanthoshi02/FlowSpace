import type { Prisma } from "@prisma/client";

export type CalendarSourceType = "HACKATHON" | "OPEN_SOURCE";

interface DesiredCalendarEntry {
  kind: string;
  title: string;
  description: string | null;
  location: string | null;
  startsAt: Date;
}

function startOfTodayUtc(): Date {
  const now = new Date();
  return new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()),
  );
}

async function syncLinkedEvents(
  tx: Prisma.TransactionClient,
  userId: string,
  sourceType: CalendarSourceType,
  sourceId: string,
  entries: DesiredCalendarEntry[],
): Promise<void> {
  const activeKinds = new Set(entries.map((e) => e.kind));

  for (const entry of entries) {
    await tx.calendarEvent.upsert({
      where: {
        userId_sourceType_sourceId_sourceEventKind: {
          userId,
          sourceType,
          sourceId,
          sourceEventKind: entry.kind,
        },
      },
      create: {
        userId,
        title: entry.title,
        description: entry.description,
        location: entry.location,
        startsAt: entry.startsAt,
        allDay: true,
        sourceType,
        sourceId,
        sourceEventKind: entry.kind,
        deletedAt: null,
      },
      update: {
        title: entry.title,
        description: entry.description,
        location: entry.location,
        startsAt: entry.startsAt,
        allDay: true,
        deletedAt: null,
      },
    });
  }

  // Soft-delete ONLY future linked events whose dates were removed (preserve historical events)
  const existing = await tx.calendarEvent.findMany({
    where: {
      userId,
      sourceType,
      sourceId,
      deletedAt: null,
      startsAt: { gte: startOfTodayUtc() },
    },
    select: { id: true, sourceEventKind: true },
  });

  const staleIds = existing
    .filter((row) => !row.sourceEventKind || !activeKinds.has(row.sourceEventKind))
    .map((row) => row.id);

  if (staleIds.length > 0) {
    await tx.calendarEvent.updateMany({
      where: { id: { in: staleIds }, userId },
      data: { deletedAt: new Date() },
    });
  }
}

export async function syncHackathonCalendarEvents(
  tx: Prisma.TransactionClient,
  userId: string,
  hackathon: {
    id: string;
    name: string;
    organizer: string | null;
    locationOrUrl: string | null;
    registrationOpensAt: Date | null;
    registrationDeadline: Date | null;
    startsAt: Date | null;
    endsAt: Date | null;
  },
): Promise<void> {
  const entries: DesiredCalendarEntry[] = [];
  const desc = hackathon.organizer ? `Organizer: ${hackathon.organizer}` : null;

  if (hackathon.registrationOpensAt) {
    entries.push({
      kind: "REGISTRATION_OPENS",
      title: `[Hackathon] Registration Opens: ${hackathon.name}`,
      description: desc,
      location: hackathon.locationOrUrl,
      startsAt: hackathon.registrationOpensAt,
    });
  }
  if (hackathon.registrationDeadline) {
    entries.push({
      kind: "REGISTRATION_DEADLINE",
      title: `[Hackathon] Registration Deadline: ${hackathon.name}`,
      description: desc,
      location: hackathon.locationOrUrl,
      startsAt: hackathon.registrationDeadline,
    });
  }
  if (hackathon.startsAt) {
    entries.push({
      kind: "HACKATHON_START",
      title: `[Hackathon] Starts: ${hackathon.name}`,
      description: desc,
      location: hackathon.locationOrUrl,
      startsAt: hackathon.startsAt,
    });
  }
  if (hackathon.endsAt) {
    entries.push({
      kind: "HACKATHON_END",
      title: `[Hackathon] Ends: ${hackathon.name}`,
      description: desc,
      location: hackathon.locationOrUrl,
      startsAt: hackathon.endsAt,
    });
  }

  await syncLinkedEvents(tx, userId, "HACKATHON", hackathon.id, entries);
}

export async function syncOpenSourceCalendarEvents(
  tx: Prisma.TransactionClient,
  userId: string,
  item: {
    id: string;
    organizationName: string;
    programName: string | null;
    title: string;
    issueOrPrUrl: string | null;
    repositoryUrl: string | null;
    startsAt: Date | null;
    submissionDeadline: Date | null;
    programEndsAt: Date | null;
  },
): Promise<void> {
  const entries: DesiredCalendarEntry[] = [];
  const label = item.programName
    ? `${item.programName} (${item.organizationName})`
    : `${item.title} (${item.organizationName})`;
  const link = item.issueOrPrUrl || item.repositoryUrl;

  if (item.submissionDeadline) {
    entries.push({
      kind: "SUBMISSION_DEADLINE",
      title: `[Open Source] Submission Deadline: ${item.title} (${item.organizationName})`,
      description: item.programName ? `Program: ${item.programName}` : null,
      location: link,
      startsAt: item.submissionDeadline,
    });
  }
  if (item.startsAt) {
    entries.push({
      kind: "PROGRAM_START",
      title: `[Open Source] Starts: ${label}`,
      description: item.title,
      location: link,
      startsAt: item.startsAt,
    });
  }
  if (item.programEndsAt) {
    entries.push({
      kind: "PROGRAM_END",
      title: `[Open Source] Ends: ${label}`,
      description: item.title,
      location: link,
      startsAt: item.programEndsAt,
    });
  }

  await syncLinkedEvents(tx, userId, "OPEN_SOURCE", item.id, entries);
}

export async function deleteFutureLinkedCalendarEvents(
  tx: Prisma.TransactionClient,
  userId: string,
  sourceType: CalendarSourceType,
  sourceId: string,
): Promise<void> {
  await tx.calendarEvent.updateMany({
    where: {
      userId,
      sourceType,
      sourceId,
      deletedAt: null,
      startsAt: { gte: startOfTodayUtc() },
    },
    data: { deletedAt: new Date() },
  });
}
