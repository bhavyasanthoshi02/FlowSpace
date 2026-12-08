import { NextRequest, NextResponse } from "next/server";
import {
  ForbiddenError,
  requireAuthenticatedUserId,
  UnauthorizedError,
} from "@/lib/ownership";
import { CourseNotFoundError, importCourseSyllabus } from "@/lib/courses/service";
import { courseUuidSchema, importSyllabusSchema } from "@/lib/courses/validation";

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
    const parsed = importSyllabusSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid syllabus data." },
        { status: 400 },
      );
    }
    const summary = await importCourseSyllabus(userId, parsedId.data, parsed.data);
    return NextResponse.json({ summary }, { status: 201 });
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
    console.error("[POST /api/courses/[courseId]/import] Unexpected error:", error);
    return NextResponse.json({ error: "Unable to import syllabus." }, { status: 500 });
  }
}
