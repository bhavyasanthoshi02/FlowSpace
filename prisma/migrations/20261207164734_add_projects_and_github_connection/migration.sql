-- CreateEnum
CREATE TYPE "ProjectStatus" AS ENUM ('ACTIVE', 'COMPLETED', 'ON_HOLD', 'ARCHIVED');

-- AlterTable
ALTER TABLE "projects" ADD COLUMN     "completedAt" TIMESTAMP(3),
ADD COLUMN     "githubCreatedAt" TIMESTAMP(3),
ADD COLUMN     "githubDefaultBranch" TEXT,
ADD COLUMN     "githubForks" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "githubPrimaryLanguage" TEXT,
ADD COLUMN     "githubRepoDescription" TEXT,
ADD COLUMN     "githubRepoId" TEXT,
ADD COLUMN     "githubStars" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "githubTopics" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "githubUnavailable" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "githubUpdatedAt" TIMESTAMP(3),
ADD COLUMN     "githubVisibility" TEXT,
ADD COLUMN     "isPinned" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "liveUrl" TEXT,
ADD COLUMN     "personalNotes" TEXT,
ADD COLUMN     "startsAt" TIMESTAMP(3),
ADD COLUMN     "status" "ProjectStatus" NOT NULL DEFAULT 'ACTIVE',
ADD COLUMN     "techStack" TEXT[] DEFAULT ARRAY[]::TEXT[];

-- CreateTable
CREATE TABLE "github_connections" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "connectionType" TEXT NOT NULL DEFAULT 'public',
    "githubUsername" TEXT NOT NULL,
    "avatarUrl" TEXT,
    "profileUrl" TEXT,
    "bio" TEXT,
    "publicRepoCount" INTEGER NOT NULL DEFAULT 0,
    "encryptedAccessToken" TEXT,
    "scope" TEXT,
    "lastSyncedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "github_connections_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "github_connections_userId_key" ON "github_connections"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "projects_userId_githubRepoId_key" ON "projects"("userId", "githubRepoId");

-- CreateIndex
CREATE INDEX "projects_userId_isPinned_updatedAt_idx" ON "projects"("userId", "isPinned", "updatedAt");

-- AddForeignKey
ALTER TABLE "github_connections" ADD CONSTRAINT "github_connections_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
