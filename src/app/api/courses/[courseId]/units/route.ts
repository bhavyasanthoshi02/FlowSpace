import { NextRequest, NextResponse } from "next/server";
import {
  ForbiddenError,
  requireAuthenticatedUserId,
  UnauthorizedError,
} from "@/lib/ownership";
import { CourseNotFoundError, createUnit } from "@/lib/courses/service";
import { courseUuidSchema, createUnitSchema } from "@/lib/courses/validation";

interface RouteContext {
  params: Promise<{ courseId: string }>;
}

export async function POST(request: NextRequest, context: RouteContext) {
  try {
    const userId = await requireAuthenticatedUserId();
    const { courseId } = await context.params;
    const parsedId = courseUuidSchema.safeParse(courseId);
    if (!parsedId.success) {
      return NextResponse.json({ error: "Invalid course ID." }, { status: 400 });
    }
    const body: unknown = await request.json().catch(() => null);
    const parsed = createUnitSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid unit input." },
        { status: 400 },
      );
    }
    const unit = await createUnit(userId, parsedId.data, parsed.data);
    return NextResponse.json({ unit }, { status: 201 });
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return NextResponse.json({ error: "Authentication required." }, { status: 401 });
    }
    if (error instanceof ForbiddenError) {
      return NextResponse.json({ error: error.message }, { status: 403 });
    }
    if (error instanceof CourseNotFoundError) {
      return NextResponse.json({ error: error.message }, { status: 404 });
    }
    console.error("[POST /api/courses/[courseId]/units] Unexpected error:", error);
    return NextResponse.json({ error: "Unable to add unit." }, { status: 500 });
  }
}
