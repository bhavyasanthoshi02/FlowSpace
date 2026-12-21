import { NextRequest, NextResponse } from "next/server";
import {
  requireAuthenticatedUserId,
  UnauthorizedError,
} from "@/lib/ownership";
import {
  deleteDailyMoodEntry,
  upsertDailyMoodEntry,
} from "@/lib/my-days/service";
import {
  entryDateSchema,
  upsertDailyMoodBodySchema,
} from "@/lib/my-days/validation";

interface RouteContext {
  params: Promise<{ date: string }>;
}

export async function PUT(request: NextRequest, context: RouteContext) {
  try {
    const userId = await requireAuthenticatedUserId();
    const { date } = await context.params;
    const parsedDate = entryDateSchema.safeParse(date);

    if (!parsedDate.success) {
      return NextResponse.json(
        { error: parsedDate.error.issues[0]?.message ?? "Invalid date." },
        { status: 400 },
      );
    }

    const body: unknown = await request.json().catch(() => null);
    const parsedBody = upsertDailyMoodBodySchema.safeParse(body);

    if (!parsedBody.success) {
      return NextResponse.json(
        { error: parsedBody.error.issues[0]?.message ?? "Invalid entry data." },
        { status: 400 },
      );
    }

    const entry = await upsertDailyMoodEntry(
      userId,
      parsedDate.data,
      parsedBody.data,
    );

    return NextResponse.json({
      entryDate: parsedDate.data,
      entry,
    });
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return NextResponse.json(
        { error: "Authentication required." },
        { status: 401 },
      );
    }
    console.error("[PUT /api/my-days/[date]] Unexpected error:", error);
    return NextResponse.json(
      { error: "Unable to update day entry." },
      { status: 500 },
    );
  }
}

export async function DELETE(_request: NextRequest, context: RouteContext) {
  try {
    const userId = await requireAuthenticatedUserId();
    const { date } = await context.params;
    const parsedDate = entryDateSchema.safeParse(date);

    if (!parsedDate.success) {
      return NextResponse.json(
        { error: parsedDate.error.issues[0]?.message ?? "Invalid date." },
        { status: 400 },
      );
    }

    const deleted = await deleteDailyMoodEntry(userId, parsedDate.data);
    return NextResponse.json({ entryDate: parsedDate.data, deleted });
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return NextResponse.json(
        { error: "Authentication required." },
        { status: 401 },
      );
    }
    console.error("[DELETE /api/my-days/[date]] Unexpected error:", error);
    return NextResponse.json(
      { error: "Unable to clear day entry." },
      { status: 500 },
    );
  }
}
