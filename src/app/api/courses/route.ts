import { NextRequest, NextResponse } from "next/server";
import { requireAuthenticatedUserId, UnauthorizedError } from "@/lib/ownership";
import { createCourse, listUserCourses } from "@/lib/courses/service";
import { createCourseSchema } from "@/lib/courses/validation";

export async function GET() {
  try {
    const userId = await requireAuthenticatedUserId();
    const courses = await listUserCourses(userId);
    return NextResponse.json({ courses });
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return NextResponse.json({ error: "Authentication required." }, { status: 401 });
    }
    console.error("[GET /api/courses] Unexpected error:", error);
    return NextResponse.json({ error: "Unable to load courses." }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const userId = await requireAuthenticatedUserId();
    const body: unknown = await request.json().catch(() => null);
    const parsed = createCourseSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid course input." },
        { status: 400 },
      );
    }
    const course = await createCourse(userId, parsed.data);
    return NextResponse.json({ course }, { status: 201 });
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return NextResponse.json({ error: "Authentication required." }, { status: 401 });
    }
    console.error("[POST /api/courses] Unexpected error:", error);
    return NextResponse.json({ error: "Unable to create course." }, { status: 500 });
  }
}
