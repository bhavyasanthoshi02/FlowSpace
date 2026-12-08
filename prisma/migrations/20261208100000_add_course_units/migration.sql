-- Additive migration: Add CourseUnit (Course -> Units -> Chapters -> Subtopics)

CREATE TABLE IF NOT EXISTS "course_units" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "courseId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "deletedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "course_units_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "course_units_id_userId_key" ON "course_units"("id", "userId");
CREATE INDEX IF NOT EXISTS "course_units_userId_courseId_sortOrder_idx" ON "course_units"("userId", "courseId", "sortOrder");
CREATE INDEX IF NOT EXISTS "course_units_userId_deletedAt_idx" ON "course_units"("userId", "deletedAt");

ALTER TABLE "course_units"
  ADD CONSTRAINT "course_units_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "course_units"
  ADD CONSTRAINT "course_units_courseId_userId_fkey"
  FOREIGN KEY ("courseId", "userId") REFERENCES "courses"("id", "userId") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "course_chapters"
  ADD COLUMN IF NOT EXISTS "unitId" TEXT;

CREATE INDEX IF NOT EXISTS "course_chapters_userId_unitId_sortOrder_idx"
  ON "course_chapters"("userId", "unitId", "sortOrder");

ALTER TABLE "course_chapters"
  ADD CONSTRAINT "course_chapters_unitId_userId_fkey"
  FOREIGN KEY ("unitId", "userId") REFERENCES "course_units"("id", "userId") ON DELETE NO ACTION ON UPDATE CASCADE;
