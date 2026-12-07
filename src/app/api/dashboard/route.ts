import { NextRequest, NextResponse } from "next/server";
import { requireAuthenticatedUserId, UnauthorizedError } from "@/lib/ownership";
import { getDashboardOverview } from "@/lib/dashboard/service";

function parseDateBound(value: string | null, fallback: Date): Date {
  if (!value) return fallback;
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? fallback : parsed;
}

export async function GET(request: NextRequest) {
  try {
    const userId = await requireAuthenticatedUserId();
    const params = request.nextUrl.searchParams;

    const now = new Date();
    const defaultStart = new Date(now);
    defaultStart.setHours(0, 0, 0, 0);
    const defaultEnd = new Date(now);
    defaultEnd.setHours(23, 59, 59, 999);

    const dayStart = parseDateBound(params.get("dayStart"), defaultStart);
    const dayEnd = parseDateBound(params.get("dayEnd"), defaultEnd);

    const data = await getDashboardOverview(userId, dayStart, dayEnd);
    return NextResponse.json(data);
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return NextResponse.json(
        { error: "Authentication required." },
        { status: 401 },
      );
    }
    console.error("[GET /api/dashboard] Unexpected error:", error);
    return NextResponse.json(
      { error: "Unable to load dashboard overview." },
      { status: 500 },
    );
  }
}
