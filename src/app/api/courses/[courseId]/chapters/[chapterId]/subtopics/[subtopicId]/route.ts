import { NextRequest, NextResponse } from "next/server";
import {
  ForbiddenError,
  requireAuthenticatedUserId,
  UnauthorizedError,
} from "@/lib/ownership";
import {
  CourseNotFoundError,
  deleteSubtopic,
  updateSubtopic,
} from "@/lib/courses/service";
import { courseUuidSchema, updateSubtopicSchema } from "@/lib/courses/validation";

interface RouteContext {
  params: Promise<{ courseId: string; chapterId: string; subtopicId: string }>;
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  try {
    const userId = await requireAuthenticatedUserId();
    const { courseId, chapterId, subtopicId } = await context.params;
    if (
      !courseUuidSchema.safeParse(courseId).success ||
      !courseUuidSchema.safeParse(chapterId).success ||
      !courseUuidSchema.safeParse(subtopicId).success
    ) {
      return NextResponse.json({ error: "Invalid ID." }, { status: 400 });
    }
    const body: unknown = await request.json().catch(() => null);
    const parsed = updateSubtopicSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid subtopic update." },
        { status: 400 },
      );
    }
    const subtopic = await updateSubtopic(
      userId,
      courseId,
      chapterId,
      subtopicId,
      parsed.data,
    );
    return NextResponse.json({ subtopic });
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
    console.error("[PATCH subtopic] Unexpected error:", error);
    return NextResponse.json({ error: "Unable to update subtopic." }, { status: 500 });
  }
}

export async function DELETE(_request: NextRequest, context: RouteContext) {
  try {
    const userId = await requireAuthenticatedUserId();
    const { courseId, chapterId, subtopicId } = await context.params;
    if (
      !courseUuidSchema.safeParse(courseId).success ||
      !courseUuidSchema.safeParse(chapterId).success ||
      !courseUuidSchema.safeParse(subtopicId).success
    ) {
      return NextResponse.json({ error: "Invalid ID." }, { status: 400 });
    }
    await deleteSubtopic(userId, courseId, chapterId, subtopicId);
    return NextResponse.json({ deleted: true });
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
    console.error("[DELETE subtopic] Unexpected error:", error);
    return NextResponse.json({ error: "Unable to delete subtopic." }, { status: 500 });
  }
}
