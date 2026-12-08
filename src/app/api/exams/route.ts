import { NextRequest, NextResponse } from "next/server";
import {
  ForbiddenError,
  requireAuthenticatedUserId,
  UnauthorizedError,
} from "@/lib/ownership";
import {
  createExam,
  ExamNotFoundError,
  listUserExams,
} from "@/lib/exams/service";
import { createExamSchema } from "@/lib/exams/validation";

export async function GET() {
  try {
    const userId = await requireAuthenticatedUserId();
    const data = await listUserExams(userId);
    return NextResponse.json(data);
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return NextResponse.json(
        { error: "Authentication required." },
        { status: 401 },
      );
    }
    console.error("[GET /api/exams] Unexpected error:", error);
    return NextResponse.json(
      { error: "Unable to load examinations." },
      { status: 500 },
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const userId = await requireAuthenticatedUserId();
    const body: unknown = await request.json().catch(() => null);
    const parsed = createExamSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid exam input." },
        { status: 400 },
      );
    }

    const exam = await createExam(userId, parsed.data);
    return NextResponse.json({ exam }, { status: 201 });
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return NextResponse.json(
        { error: "Authentication required." },
        { status: 401 },
      );
    }
    if (error instanceof ForbiddenError) {
      return NextResponse.json({ error: error.message }, { status: 403 });
    }
    if (error instanceof ExamNotFoundError) {
      return NextResponse.json({ error: error.message }, { status: 404 });
    }
    console.error("[POST /api/exams] Unexpected error:", error);
    return NextResponse.json(
      { error: "Unable to create examination." },
      { status: 500 },
    );
  }
}
