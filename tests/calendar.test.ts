import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  addDays,
  addMonths,
  buildEventTimestamps,
  getMonthGrid,
  getWeekGrid,
} from "../src/lib/calendar/dates";
import {
  calendarRangeQuerySchema,
  createCalendarEventSchema,
} from "../src/lib/calendar/validation";

describe("Calendar event Zod validation", () => {
  it("accepts valid timed and all-day events", () => {
    const timed = createCalendarEventSchema.safeParse({
      title: "Algorithms Lab",
      date: "2026-12-08",
      allDay: false,
      startTime: "10:00",
      endTime: "11:30",
      location: "Lab 2",
    });
    assert.equal(timed.success, true);

    const allDay = createCalendarEventSchema.safeParse({
      title: "Project Submission Deadline",
      date: "2026-12-15",
      allDay: true,
    });
    assert.equal(allDay.success, true);
  });

  it("rejects missing startTime for timed events and endTime before startTime", () => {
    assert.equal(
      createCalendarEventSchema.safeParse({
        title: "Missing start",
        date: "2026-12-08",
        allDay: false,
      }).success,
      false,
    );

    assert.equal(
      createCalendarEventSchema.safeParse({
        title: "Backwards times",
        date: "2026-12-08",
        allDay: false,
        startTime: "14:00",
        endTime: "13:00",
      }).success,
      false,
    );

    assert.equal(
      calendarRangeQuerySchema.safeParse({
        start: "2026-12-10",
        end: "2026-12-01",
      }).success,
      false,
    );
  });
});

describe("Calendar date navigation and grids", () => {
  it("builds a 42-day month grid and 7-day week grid", () => {
    const month = getMonthGrid("2026-12-07");
    assert.equal(month.days.length, 42);
    assert.equal(month.start <= "2026-12-01", true);
    assert.equal(month.end >= "2026-12-31", true);

    const week = getWeekGrid("2026-12-07");
    assert.equal(week.days.length, 7);
    assert.equal(week.start, "2026-12-06");
    assert.equal(week.end, "2026-12-12");
  });

  it("handles day and month navigation with month-end clamping", () => {
    assert.equal(addDays("2026-12-31", 1), "2027-01-01");
    assert.equal(addMonths("2026-01-31", 1), "2026-02-28");
    assert.equal(addMonths("2026-03-31", -1), "2026-02-28");
  });
});

describe("Calendar event timestamp handling", () => {
  it("stores all-day events at UTC noon to prevent timezone day shifts", () => {
    const { startsAt, endsAt } = buildEventTimestamps({
      date: "2026-12-07",
      allDay: true,
    });
    assert.equal(startsAt.toISOString(), "2026-12-07T12:00:00.000Z");
    assert.equal(endsAt, null);
  });
});
