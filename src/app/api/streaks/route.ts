import { NextRequest, NextResponse } from "next/server";
import { requireAuthenticatedUserId, UnauthorizedError } from "@/lib/ownership";
import { getStudyStreakSummary, toLocalDateKey } from "@/lib/streaks/service";

export async function GET(request: NextRequest) {
  try {
    const userId = await requireAuthenticatedUserId();
    const dateParam = request.nextUrl.searchParams.get("today");
    const todayKey =
      dateParam && /^\d{4}-\d{2}-\d{2}$/.test(dateParam)
        ? dateParam
        : toLocalDateKey();

    const summary = await getStudyStreakSummary(userId, todayKey);
    return NextResponse.json(summary);
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return NextResponse.json(
        { error: "Authentication required." },
        { status: 401 },
      );
    }
    console.error("[GET /api/streaks] Unexpected error:", error);
    return NextResponse.json(
      { error: "Unable to load study streaks." },
      { status: 500 },
    );
  }
}
