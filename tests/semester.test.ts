import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  calculateProgress,
  formatSemesterDuration,
} from "../src/lib/semester/progress";
import {
  createSemesterSchema,
  createTopicSchema,
} from "../src/lib/semester/validation";

describe("Semester & syllabus progress calculation", () => {
  it("handles empty topic lists without division by zero", () => {
    const p = calculateProgress([]);
    assert.deepEqual(p, {
      totalTopics: 0,
      completedTopics: 0,
      inProgressTopics: 0,
      remainingTopics: 0,
      percentage: 0,
    });
  });

  it("computes accurate percentages and remaining counts", () => {
    const p = calculateProgress([
      { status: "COMPLETED" },
      { status: "COMPLETED" },
      { status: "IN_PROGRESS" },
      { status: "NOT_STARTED" },
    ]);
    assert.equal(p.totalTopics, 4);
    assert.equal(p.completedTopics, 2);
    assert.equal(p.inProgressTopics, 1);
    assert.equal(p.remainingTopics, 2);
    assert.equal(p.percentage, 50);
  });

  it("formats semester durations cleanly", () => {
    assert.equal(formatSemesterDuration(null, null), null);
    const label = formatSemesterDuration("2026-08-01", "2026-12-15");
    assert.equal(Boolean(label && label.includes("weeks")), true);
  });
});

describe("Semester & topic Zod validation", () => {
  it("rejects endDate earlier than startDate", () => {
    const bad = createSemesterSchema.safeParse({
      name: "Fall 2026",
      startDate: "2026-12-01",
      endDate: "2026-08-01",
    });
    assert.equal(bad.success, false);
  });

  it("accepts valid semester and topic payloads", () => {
    const okSem = createSemesterSchema.safeParse({
      name: "Semester 5",
      academicYear: "2026-2027",
      startDate: "2026-08-01",
      endDate: "2026-12-15",
      isCurrent: true,
      status: "ACTIVE",
    });
    assert.equal(okSem.success, true);

    const okTopic = createTopicSchema.safeParse({
      unitId: "11111111-1111-4111-8111-111111111111",
      title: "CPU Scheduling",
      status: "IN_PROGRESS",
    });
    assert.equal(okTopic.success, true);
  });
});
