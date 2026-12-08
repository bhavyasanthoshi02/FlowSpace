import { NextRequest, NextResponse } from "next/server";
import {
  ForbiddenError,
  requireAuthenticatedUserId,
  UnauthorizedError,
} from "@/lib/ownership";
import {
  CourseNotFoundError,
  deleteChapter,
  getChapterDetail,
  updateChapter,
} from "@/lib/courses/service";
import { courseUuidSchema, updateChapterSchema } from "@/lib/courses/validation";

interface RouteContext {
  params: Promise<{ courseId: string; chapterId: string }>;
}

export async function GET(_request: NextRequest, context: RouteContext) {
  try {
    const userId = await requireAuthenticatedUserId();
    const { courseId, chapterId } = await context.params;
    if (
      !courseUuidSchema.safeParse(courseId).success ||
      !courseUuidSchema.safeParse(chapterId).success
    ) {
      return NextResponse.json({ error: "Invalid ID." }, { status: 400 });
    }
    const chapter = await getChapterDetail(userId, courseId, chapterId);
    return NextResponse.json({ chapter });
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
    console.error("[GET chapter] Unexpected error:", error);
    return NextResponse.json({ error: "Unable to load chapter." }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest, context: RouteContext) {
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
    const parsed = updateChapterSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid chapter update." },
        { status: 400 },
      );
    }
    const chapter = await updateChapter(userId, courseId, chapterId, parsed.data);
    return NextResponse.json({ chapter });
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
    console.error("[PATCH chapter] Unexpected error:", error);
    return NextResponse.json({ error: "Unable to update chapter." }, { status: 500 });
  }
}

export async function DELETE(_request: NextRequest, context: RouteContext) {
  try {
    const userId = await requireAuthenticatedUserId();
    const { courseId, chapterId } = await context.params;
    if (
      !courseUuidSchema.safeParse(courseId).success ||
      !courseUuidSchema.safeParse(chapterId).success
    ) {
      return NextResponse.json({ error: "Invalid ID." }, { status: 400 });
    }
    await deleteChapter(userId, courseId, chapterId);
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
    console.error("[DELETE chapter] Unexpected error:", error);
    return NextResponse.json({ error: "Unable to delete chapter." }, { status: 500 });
  }
}
