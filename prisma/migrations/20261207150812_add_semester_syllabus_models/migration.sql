-- CreateEnum
CREATE TYPE "SemesterStatus" AS ENUM ('ACTIVE', 'COMPLETED');

-- CreateEnum
CREATE TYPE "SyllabusTopicStatus" AS ENUM ('NOT_STARTED', 'IN_PROGRESS', 'COMPLETED');

-- AlterTable
ALTER TABLE "semesters" ADD COLUMN     "academicYear" TEXT,
ADD COLUMN     "status" "SemesterStatus" NOT NULL DEFAULT 'ACTIVE';

-- AlterTable
ALTER TABLE "subjects" ADD COLUMN     "description" TEXT;

-- CreateTable
CREATE TABLE "syllabus_units" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "subjectId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "deletedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "syllabus_units_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "syllabus_topics" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "unitId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "status" "SyllabusTopicStatus" NOT NULL DEFAULT 'NOT_STARTED',
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "deletedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "syllabus_topics_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "syllabus_units_userId_subjectId_sortOrder_idx" ON "syllabus_units"("userId", "subjectId", "sortOrder");

-- CreateIndex
CREATE INDEX "syllabus_units_userId_deletedAt_idx" ON "syllabus_units"("userId", "deletedAt");

-- CreateIndex
CREATE UNIQUE INDEX "syllabus_units_id_userId_key" ON "syllabus_units"("id", "userId");

-- CreateIndex
CREATE INDEX "syllabus_topics_userId_unitId_sortOrder_idx" ON "syllabus_topics"("userId", "unitId", "sortOrder");

-- CreateIndex
CREATE INDEX "syllabus_topics_userId_deletedAt_idx" ON "syllabus_topics"("userId", "deletedAt");

-- CreateIndex
CREATE UNIQUE INDEX "subjects_id_userId_key" ON "subjects"("id", "userId");

-- AddForeignKey
ALTER TABLE "syllabus_units" ADD CONSTRAINT "syllabus_units_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "syllabus_units" ADD CONSTRAINT "syllabus_units_subjectId_userId_fkey" FOREIGN KEY ("subjectId", "userId") REFERENCES "subjects"("id", "userId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "syllabus_topics" ADD CONSTRAINT "syllabus_topics_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "syllabus_topics" ADD CONSTRAINT "syllabus_topics_unitId_userId_fkey" FOREIGN KEY ("unitId", "userId") REFERENCES "syllabus_units"("id", "userId") ON DELETE CASCADE ON UPDATE CASCADE;
