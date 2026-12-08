-- Additive migration: Independent Courses & Learning Tracker

CREATE TYPE "CourseSubtopicStatus" AS ENUM ('NOT_STARTED', 'KNOW_IT', 'CONFIDENT');

CREATE TABLE IF NOT EXISTS "courses" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "deletedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "courses_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "course_chapters" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "courseId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "deletedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "course_chapters_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "course_subtopics" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "chapterId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "status" "CourseSubtopicStatus" NOT NULL DEFAULT 'NOT_STARTED',
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "deletedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "course_subtopics_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "courses_id_userId_key" ON "courses"("id", "userId");
CREATE INDEX IF NOT EXISTS "courses_userId_deletedAt_idx" ON "courses"("userId", "deletedAt");

CREATE UNIQUE INDEX IF NOT EXISTS "course_chapters_id_userId_key" ON "course_chapters"("id", "userId");
CREATE INDEX IF NOT EXISTS "course_chapters_userId_courseId_sortOrder_idx" ON "course_chapters"("userId", "courseId", "sortOrder");
CREATE INDEX IF NOT EXISTS "course_chapters_userId_deletedAt_idx" ON "course_chapters"("userId", "deletedAt");

CREATE INDEX IF NOT EXISTS "course_subtopics_userId_chapterId_sortOrder_idx" ON "course_subtopics"("userId", "chapterId", "sortOrder");
CREATE INDEX IF NOT EXISTS "course_subtopics_userId_deletedAt_idx" ON "course_subtopics"("userId", "deletedAt");

ALTER TABLE "courses" ADD CONSTRAINT "courses_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "course_chapters" ADD CONSTRAINT "course_chapters_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "course_chapters" ADD CONSTRAINT "course_chapters_courseId_userId_fkey" FOREIGN KEY ("courseId", "userId") REFERENCES "courses"("id", "userId") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "course_subtopics" ADD CONSTRAINT "course_subtopics_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "course_subtopics" ADD CONSTRAINT "course_subtopics_chapterId_userId_fkey" FOREIGN KEY ("chapterId", "userId") REFERENCES "course_chapters"("id", "userId") ON DELETE CASCADE ON UPDATE CASCADE;
