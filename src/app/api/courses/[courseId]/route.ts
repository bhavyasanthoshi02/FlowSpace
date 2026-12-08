import { NextRequest, NextResponse } from "next/server";
import {
  ForbiddenError,
  requireAuthenticatedUserId,
  UnauthorizedError,
} from "@/lib/ownership";
import {
  CourseNotFoundError,
  deleteCourse,
  getCourseDetail,
  updateCourse,
} from "@/lib/courses/service";
import { courseUuidSchema, updateCourseSchema } from "@/lib/courses/validation";

interface RouteContext {
  params: Promise<{ courseId: string }>;
}

export async function GET(_request: NextRequest, context: RouteContext) {
  try {
    const userId = await requireAuthenticatedUserId();
    const { courseId } = await context.params;
    const parsedId = courseUuidSchema.safeParse(courseId);
    if (!parsedId.success) {
      return NextResponse.json({ error: "Invalid course ID." }, { status: 400 });
    }
    const course = await getCourseDetail(userId, parsedId.data);
    return NextResponse.json({ course });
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
    console.error("[GET /api/courses/[courseId]] Unexpected error:", error);
    return NextResponse.json({ error: "Unable to load course." }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  try {
    const userId = await requireAuthenticatedUserId();
    const { courseId } = await context.params;
    const parsedId = courseUuidSchema.safeParse(courseId);
    if (!parsedId.success) {
      return NextResponse.json({ error: "Invalid course ID." }, { status: 400 });
    }
    const body: unknown = await request.json().catch(() => null);
    const parsed = updateCourseSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid course update." },
        { status: 400 },
      );
    }
    const course = await updateCourse(userId, parsedId.data, parsed.data);
    return NextResponse.json({ course });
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
    console.error("[PATCH /api/courses/[courseId]] Unexpected error:", error);
    return NextResponse.json({ error: "Unable to update course." }, { status: 500 });
  }
}

export async function DELETE(_request: NextRequest, context: RouteContext) {
  try {
    const userId = await requireAuthenticatedUserId();
    const { courseId } = await context.params;
    const parsedId = courseUuidSchema.safeParse(courseId);
    if (!parsedId.success) {
      return NextResponse.json({ error: "Invalid course ID." }, { status: 400 });
    }
    await deleteCourse(userId, parsedId.data);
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
    console.error("[DELETE /api/courses/[courseId]] Unexpected error:", error);
    return NextResponse.json({ error: "Unable to delete course." }, { status: 500 });
  }
}
