import { NextRequest, NextResponse } from "next/server";
import { requireAuthenticatedUserId, UnauthorizedError } from "@/lib/ownership";
import {
  createCalendarEvent,
  listCalendarItems,
} from "@/lib/calendar/service";
import {
  calendarRangeQuerySchema,
  createCalendarEventSchema,
} from "@/lib/calendar/validation";

export async function GET(request: NextRequest) {
  try {
    const userId = await requireAuthenticatedUserId();
    const params = request.nextUrl.searchParams;

    const parsed = calendarRangeQuerySchema.safeParse({
      start: params.get("start") ?? "",
      end: params.get("end") ?? "",
    });

    if (!parsed.success) {
      return NextResponse.json(
        {
          error:
            parsed.error.issues[0]?.message ?? "Invalid calendar date range.",
        },
        { status: 400 },
      );
    }

    const result = await listCalendarItems(
      userId,
      parsed.data.start,
      parsed.data.end,
    );
    return NextResponse.json(result);
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return NextResponse.json({ error: "Authentication required." }, { status: 401 });
    }
    return NextResponse.json(
      { error: "Unable to load calendar items." },
      { status: 500 },
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const userId = await requireAuthenticatedUserId();
    const body: unknown = await request.json().catch(() => null);

    const parsed = createCalendarEventSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid event payload." },
        { status: 400 },
      );
    }

    const event = await createCalendarEvent(userId, parsed.data);
    return NextResponse.json({ event }, { status: 201 });
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return NextResponse.json({ error: "Authentication required." }, { status: 401 });
    }
    return NextResponse.json(
      { error: "Unable to create calendar event." },
      { status: 500 },
    );
  }
}
