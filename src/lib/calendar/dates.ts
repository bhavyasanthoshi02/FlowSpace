export function formatDateKey(
  year: number,
  monthIndex: number,
  day: number,
): string {
  const y = String(year).padStart(4, "0");
  const m = String(monthIndex + 1).padStart(2, "0");
  const d = String(day).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function parseDateKey(dateKey: string): {
  year: number;
  monthIndex: number;
  day: number;
} {
  const [y, m, d] = dateKey.split("-").map(Number);
  return {
    year: y ?? 1970,
    monthIndex: (m ?? 1) - 1,
    day: d ?? 1,
  };
}

export function addDays(dateKey: string, delta: number): string {
  const { year, monthIndex, day } = parseDateKey(dateKey);
  const date = new Date(Date.UTC(year, monthIndex, day + delta));
  return formatDateKey(
    date.getUTCFullYear(),
    date.getUTCMonth(),
    date.getUTCDate(),
  );
}

export function addMonths(dateKey: string, delta: number): string {
  const { year, monthIndex, day } = parseDateKey(dateKey);
  const targetMonthDate = new Date(Date.UTC(year, monthIndex + delta, 1));
  const daysInMonth = new Date(
    Date.UTC(
      targetMonthDate.getUTCFullYear(),
      targetMonthDate.getUTCMonth() + 1,
      0,
    ),
  ).getUTCDate();
  const clampedDay = Math.min(day, daysInMonth);
  return formatDateKey(
    targetMonthDate.getUTCFullYear(),
    targetMonthDate.getUTCMonth(),
    clampedDay,
  );
}

export function getMonthGrid(anchorDateKey: string): {
  start: string;
  end: string;
  days: { dateKey: string; inCurrentMonth: boolean }[];
} {
  const { year, monthIndex } = parseDateKey(anchorDateKey);
  const firstOfMonth = new Date(Date.UTC(year, monthIndex, 1));
  const startWeekday = firstOfMonth.getUTCDay(); // 0 = Sunday
  const gridStartDate = new Date(
    Date.UTC(year, monthIndex, 1 - startWeekday),
  );

  const days: { dateKey: string; inCurrentMonth: boolean }[] = [];
  for (let i = 0; i < 42; i += 1) {
    const d = new Date(
      Date.UTC(
        gridStartDate.getUTCFullYear(),
        gridStartDate.getUTCMonth(),
        gridStartDate.getUTCDate() + i,
      ),
    );
    days.push({
      dateKey: formatDateKey(
        d.getUTCFullYear(),
        d.getUTCMonth(),
        d.getUTCDate(),
      ),
      inCurrentMonth: d.getUTCMonth() === monthIndex,
    });
  }

  return {
    start: days[0]?.dateKey ?? anchorDateKey,
    end: days[days.length - 1]?.dateKey ?? anchorDateKey,
    days,
  };
}

export function getWeekGrid(anchorDateKey: string): {
  start: string;
  end: string;
  days: string[];
} {
  const { year, monthIndex, day } = parseDateKey(anchorDateKey);
  const anchor = new Date(Date.UTC(year, monthIndex, day));
  const weekday = anchor.getUTCDay();
  const weekStart = addDays(anchorDateKey, -weekday);

  const days: string[] = [];
  for (let i = 0; i < 7; i += 1) {
    days.push(addDays(weekStart, i));
  }

  return {
    start: days[0] ?? anchorDateKey,
    end: days[6] ?? anchorDateKey,
    days,
  };
}

export function getDayRange(anchorDateKey: string): {
  start: string;
  end: string;
  days: string[];
} {
  return {
    start: anchorDateKey,
    end: anchorDateKey,
    days: [anchorDateKey],
  };
}

export function buildEventTimestamps(input: {
  date: string;
  allDay: boolean;
  startTime?: string | null;
  endTime?: string | null;
  startsAtIso?: string | null;
  endsAtIso?: string | null;
}): { startsAt: Date; endsAt: Date | null } {
  if (input.allDay) {
    return {
      startsAt: new Date(`${input.date}T12:00:00.000Z`),
      endsAt: null,
    };
  }

  const startsAt = input.startsAtIso
    ? new Date(input.startsAtIso)
    : new Date(`${input.date}T${input.startTime ?? "09:00"}:00.000Z`);

  const endsAt = input.endsAtIso
    ? new Date(input.endsAtIso)
    : input.endTime
      ? new Date(`${input.date}T${input.endTime}:00.000Z`)
      : null;

  return { startsAt, endsAt };
}
