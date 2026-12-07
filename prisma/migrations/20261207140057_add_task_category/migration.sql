-- CreateEnum
CREATE TYPE "TaskCategory" AS ENUM ('PERSONAL', 'ACADEMIC', 'PROJECTS', 'OTHER');

-- AlterTable
ALTER TABLE "tasks" ADD COLUMN     "category" "TaskCategory" NOT NULL DEFAULT 'PERSONAL';

-- CreateIndex
CREATE INDEX "tasks_userId_category_deletedAt_idx" ON "tasks"("userId", "category", "deletedAt");
