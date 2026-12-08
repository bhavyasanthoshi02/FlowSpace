import { NextRequest, NextResponse } from "next/server";
import {
  ForbiddenError,
  requireAuthenticatedUserId,
  UnauthorizedError,
} from "@/lib/ownership";
import { CourseNotFoundError, createSubtopic } from "@/lib/courses/service";
import { courseUuidSchema, createSubtopicSchema } from "@/lib/courses/validation";

interface RouteContext {
  params: Promise<{ courseId: string; chapterId: string }>;
}

export async function POST(request: NextRequest, context: RouteContext) {
  try {
    const userId = await requireAuthenticatedUserId();
    const { courseId, chapterId } = await context.params;
    if (
      !courseUuidSchema.safeParse(courseId).success ||
      !courseUuidSchema.safeParse(chapterId).success
    ) {
      return NextResponse.json({ error: "Invalid ID." }, { status: 400 });
    }
    const body: unknown = await request.json().catch(() => null);
    const parsed = createSubtopicSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid subtopic input." },
        { status: 400 },
      );
    }
    const subtopic = await createSubtopic(userId, courseId, chapterId, parsed.data);
    return NextResponse.json({ subtopic }, { status: 201 });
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
    console.error("[POST subtopic] Unexpected error:", error);
    return NextResponse.json({ error: "Unable to add subtopic." }, { status: 500 });
  }
}
