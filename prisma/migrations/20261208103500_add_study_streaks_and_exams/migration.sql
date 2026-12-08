-- Additive migration: Study Streaks & Exam Countdown

CREATE TABLE IF NOT EXISTS "study_activity_days" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "activityDate" TEXT NOT NULL,
    "activityCount" INTEGER NOT NULL DEFAULT 1,
    "lastActivityType" TEXT NOT NULL DEFAULT 'STUDY',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "study_activity_days_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "exams" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "courseId" TEXT,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "examDate" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "exams_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "study_activity_days_userId_activityDate_key"
  ON "study_activity_days"("userId", "activityDate");
CREATE INDEX IF NOT EXISTS "study_activity_days_userId_activityDate_idx"
  ON "study_activity_days"("userId", "activityDate");

CREATE INDEX IF NOT EXISTS "exams_userId_deletedAt_idx" ON "exams"("userId", "deletedAt");
CREATE INDEX IF NOT EXISTS "exams_userId_examDate_idx" ON "exams"("userId", "examDate");

ALTER TABLE "study_activity_days"
  ADD CONSTRAINT "study_activity_days_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "exams"
  ADD CONSTRAINT "exams_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "exams"
  ADD CONSTRAINT "exams_courseId_userId_fkey"
  FOREIGN KEY ("courseId", "userId") REFERENCES "courses"("id", "userId") ON DELETE NO ACTION ON UPDATE CASCADE;
