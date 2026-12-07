import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  classifyTaskBucket,
  computeNextOccurrenceDueAt,
  parseDueDateInput,
  toDateKey,
} from "../src/lib/tasks/recurrence";
import {
  createTaskSchema,
  listTasksQuerySchema,
  updateTaskSchema,
} from "../src/lib/tasks/validation";

describe("Task Zod validation", () => {
  it("accepts a valid task payload with defaults", () => {
    const parsed = createTaskSchema.safeParse({
      title: "Read Operating Systems chapter 4",
      category: "ACADEMIC",
      priority: "HIGH",
      dueDate: "2026-12-08",
      recurrence: { frequency: "WEEKLY", interval: 1 },
    });

    assert.equal(parsed.success, true);
    if (parsed.success) {
      assert.equal(parsed.data.status, "TODO");
      assert.equal(parsed.data.category, "ACADEMIC");
      assert.equal(parsed.data.recurrence?.frequency, "WEEKLY");
    }
  });

  it("rejects empty title and invalid enum values", () => {
    assert.equal(createTaskSchema.safeParse({ title: "   " }).success, false);
    assert.equal(
      updateTaskSchema.safeParse({ priority: "INVALID" }).success,
      false,
    );
    assert.equal(
      updateTaskSchema.safeParse({ status: "ARCHIVED" }).success,
      false,
    );
    assert.equal(
      listTasksQuerySchema.safeParse({ view: "unknown" }).success,
      false,
    );
  });

  it("accepts all inline status transitions (TODO, IN_PROGRESS, DONE)", () => {
    for (const status of ["TODO", "IN_PROGRESS", "DONE"] as const) {
      const parsed = updateTaskSchema.safeParse({ status });
      assert.equal(parsed.success, true);
      if (parsed.success) {
        assert.equal(parsed.data.status, status);
      }
    }
  });
});

describe("Task due date parsing and view classification", () => {
  it("classifies Today, Overdue, Upcoming, and Completed buckets accurately", () => {
    const todayKey = "2026-12-07";

    assert.equal(
      classifyTaskBucket(
        { status: "TODO", dueAt: parseDueDateInput("2026-12-07") },
        todayKey,
      ),
      "today",
    );
    assert.equal(
      classifyTaskBucket(
        { status: "IN_PROGRESS", dueAt: parseDueDateInput("2026-12-06") },
        todayKey,
      ),
      "overdue",
    );
    assert.equal(
      classifyTaskBucket(
        { status: "TODO", dueAt: parseDueDateInput("2026-12-10") },
        todayKey,
      ),
      "upcoming",
    );
    assert.equal(
      classifyTaskBucket({ status: "TODO", dueAt: null }, todayKey),
      "upcoming",
    );
    assert.equal(
      classifyTaskBucket(
        { status: "DONE", dueAt: parseDueDateInput("2026-12-01") },
        todayKey,
      ),
      "completed",
    );
  });
});

describe("Recurring task next-occurrence computation", () => {
  it("advances daily, weekly, and monthly dates with month-end clamping", () => {
    const base = parseDueDateInput("2026-01-31");

    assert.equal(
      toDateKey(computeNextOccurrenceDueAt(base, "DAILY", 1)),
      "2026-02-01",
    );
    assert.equal(
      toDateKey(computeNextOccurrenceDueAt(base, "WEEKLY", 1)),
      "2026-02-07",
    );
    // Jan 31 + 1 month in non-leap year 2026 -> Feb 28
    assert.equal(
      toDateKey(computeNextOccurrenceDueAt(base, "MONTHLY", 1)),
      "2026-02-28",
    );
  });
});
