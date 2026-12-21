import { NextRequest, NextResponse } from "next/server";
import {
  requireAuthenticatedUserId,
  UnauthorizedError,
} from "@/lib/ownership";
import {
  listMonthMoodEntries,
  upsertDailyMoodEntry,
} from "@/lib/my-days/service";
import {
  createDailyMoodBodySchema,
  monthQuerySchema,
} from "@/lib/my-days/validation";

function getCurrentUtcMonth(): string {
  const now = new Date();
  const y = now.getUTCFullYear();
  const m = String(now.getUTCMonth() + 1).padStart(2, "0");
  return `${y}-${m}`;
}

export async function GET(request: NextRequest) {
  try {
    const userId = await requireAuthenticatedUserId();
    const rawMonth =
      request.nextUrl.searchParams.get("month") ?? getCurrentUtcMonth();
    const parsedMonth = monthQuerySchema.safeParse(rawMonth);

    if (!parsedMonth.success) {
      return NextResponse.json(
        { error: parsedMonth.error.issues[0]?.message ?? "Invalid month." },
        { status: 400 },
      );
    }

    const entries = await listMonthMoodEntries(userId, parsedMonth.data);
    return NextResponse.json({
      month: parsedMonth.data,
      entries,
    });
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return NextResponse.json(
        { error: "Authentication required." },
        { status: 401 },
      );
    }
    console.error("[GET /api/my-days] Unexpected error:", error);
    return NextResponse.json(
      { error: "Unable to load mood entries." },
      { status: 500 },
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const userId = await requireAuthenticatedUserId();
    const body: unknown = await request.json().catch(() => null);
    const parsed = createDailyMoodBodySchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid day entry." },
        { status: 400 },
      );
    }

    const { entryDate, mood, satisfaction, reflection } = parsed.data;
    const entry = await upsertDailyMoodEntry(userId, entryDate, {
      mood,
      satisfaction,
      reflection,
    });

    return NextResponse.json({ entryDate, entry });
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return NextResponse.json(
        { error: "Authentication required." },
        { status: 401 },
      );
    }
    console.error("[POST /api/my-days] Unexpected error:", error);
    return NextResponse.json(
      { error: "Unable to save day entry." },
      { status: 500 },
    );
  }
}
