-- Additive migration: Hackathons & Open Source + CalendarEvent source linkage

-- CreateEnum
CREATE TYPE "HackathonMode" AS ENUM ('ONLINE', 'OFFLINE', 'HYBRID');

-- CreateEnum
CREATE TYPE "HackathonRegistrationStatus" AS ENUM ('NOT_STARTED', 'REGISTERED', 'CLOSED');

-- CreateEnum
CREATE TYPE "HackathonParticipationStatus" AS ENUM ('UPCOMING', 'PARTICIPATING', 'COMPLETED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "HackathonResult" AS ENUM ('PARTICIPANT', 'SHORTLISTED', 'FINALIST', 'WINNER', 'OTHER');

-- CreateEnum
CREATE TYPE "OpenSourceContributionType" AS ENUM ('ISSUE', 'PULL_REQUEST', 'DOCUMENTATION', 'CODE', 'OTHER');

-- CreateEnum
CREATE TYPE "OpenSourceContributionStatus" AS ENUM ('PLANNED', 'IN_PROGRESS', 'SUBMITTED', 'UNDER_REVIEW', 'MERGED', 'CLOSED');

-- AlterTable calendar_events (additive columns for linked hackathon/open-source events)
ALTER TABLE "calendar_events"
  ADD COLUMN IF NOT EXISTS "sourceType" TEXT,
  ADD COLUMN IF NOT EXISTS "sourceId" TEXT,
  ADD COLUMN IF NOT EXISTS "sourceEventKind" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "calendar_events_userId_sourceType_sourceId_sourceEventKind_key"
  ON "calendar_events"("userId", "sourceType", "sourceId", "sourceEventKind");

-- CreateTable hackathons
CREATE TABLE IF NOT EXISTS "hackathons" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "organizer" TEXT,
    "description" TEXT,
    "mode" "HackathonMode" NOT NULL DEFAULT 'ONLINE',
    "locationOrUrl" TEXT,
    "startsAt" TIMESTAMP(3),
    "endsAt" TIMESTAMP(3),
    "registrationOpensAt" TIMESTAMP(3),
    "registrationDeadline" TIMESTAMP(3),
    "registrationStatus" "HackathonRegistrationStatus" NOT NULL DEFAULT 'NOT_STARTED',
    "participationStatus" "HackathonParticipationStatus" NOT NULL DEFAULT 'UPCOMING',
    "teamName" TEXT,
    "teamMembers" TEXT,
    "projectName" TEXT,
    "projectDescription" TEXT,
    "result" "HackathonResult",
    "certificateUrl" TEXT,
    "notes" TEXT,
    "deletedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "hackathons_pkey" PRIMARY KEY ("id")
);

-- CreateTable open_source_contributions
CREATE TABLE IF NOT EXISTS "open_source_contributions" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "organizationName" TEXT NOT NULL,
    "programName" TEXT,
    "repositoryUrl" TEXT,
    "organizationUrl" TEXT,
    "title" TEXT NOT NULL,
    "issueOrPrUrl" TEXT,
    "description" TEXT,
    "contributionType" "OpenSourceContributionType" NOT NULL DEFAULT 'PULL_REQUEST',
    "status" "OpenSourceContributionStatus" NOT NULL DEFAULT 'PLANNED',
    "startsAt" TIMESTAMP(3),
    "submissionDeadline" TIMESTAMP(3),
    "programEndsAt" TIMESTAMP(3),
    "mentorName" TEXT,
    "outcomeNotes" TEXT,
    "deletedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "open_source_contributions_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX IF NOT EXISTS "hackathons_userId_deletedAt_idx" ON "hackathons"("userId", "deletedAt");
CREATE INDEX IF NOT EXISTS "hackathons_userId_participationStatus_idx" ON "hackathons"("userId", "participationStatus");
CREATE INDEX IF NOT EXISTS "open_source_contributions_userId_deletedAt_idx" ON "open_source_contributions"("userId", "deletedAt");
CREATE INDEX IF NOT EXISTS "open_source_contributions_userId_status_idx" ON "open_source_contributions"("userId", "status");

-- AddForeignKey
ALTER TABLE "hackathons" ADD CONSTRAINT "hackathons_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "open_source_contributions" ADD CONSTRAINT "open_source_contributions_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
