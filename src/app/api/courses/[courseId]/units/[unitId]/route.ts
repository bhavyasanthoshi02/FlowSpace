import { NextRequest, NextResponse } from "next/server";
import {
  ForbiddenError,
  requireAuthenticatedUserId,
  UnauthorizedError,
} from "@/lib/ownership";
import {
  CourseNotFoundError,
  deleteUnit,
  getUnitDetail,
  updateUnit,
} from "@/lib/courses/service";
import { courseUuidSchema, updateUnitSchema } from "@/lib/courses/validation";

interface RouteContext {
  params: Promise<{ courseId: string; unitId: string }>;
}

export async function GET(_request: NextRequest, context: RouteContext) {
  try {
    const userId = await requireAuthenticatedUserId();
    const { courseId, unitId } = await context.params;
    if (
      !courseUuidSchema.safeParse(courseId).success ||
      !courseUuidSchema.safeParse(unitId).success
    ) {
      return NextResponse.json({ error: "Invalid ID." }, { status: 400 });
    }
    const unit = await getUnitDetail(userId, courseId, unitId);
    return NextResponse.json({ unit });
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
    console.error("[GET unit] Unexpected error:", error);
    return NextResponse.json({ error: "Unable to load unit." }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  try {
    const userId = await requireAuthenticatedUserId();
    const { courseId, unitId } = await context.params;
    if (
      !courseUuidSchema.safeParse(courseId).success ||
      !courseUuidSchema.safeParse(unitId).success
    ) {
      return NextResponse.json({ error: "Invalid ID." }, { status: 400 });
    }
    const body: unknown = await request.json().catch(() => null);
    const parsed = updateUnitSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid unit update." },
        { status: 400 },
      );
    }
    const unit = await updateUnit(userId, courseId, unitId, parsed.data);
    return NextResponse.json({ unit });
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
    console.error("[PATCH unit] Unexpected error:", error);
    return NextResponse.json({ error: "Unable to update unit." }, { status: 500 });
  }
}

export async function DELETE(_request: NextRequest, context: RouteContext) {
  try {
    const userId = await requireAuthenticatedUserId();
    const { courseId, unitId } = await context.params;
    if (
      !courseUuidSchema.safeParse(courseId).success ||
      !courseUuidSchema.safeParse(unitId).success
    ) {
      return NextResponse.json({ error: "Invalid ID." }, { status: 400 });
    }
    await deleteUnit(userId, courseId, unitId);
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
    console.error("[DELETE unit] Unexpected error:", error);
    return NextResponse.json({ error: "Unable to delete unit." }, { status: 500 });
  }
}
