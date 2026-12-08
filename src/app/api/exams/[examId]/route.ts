import { NextRequest, NextResponse } from "next/server";
import {
  ForbiddenError,
  requireAuthenticatedUserId,
  UnauthorizedError,
} from "@/lib/ownership";
import {
  deleteExam,
  ExamNotFoundError,
  updateExam,
} from "@/lib/exams/service";
import { examUuidSchema, updateExamSchema } from "@/lib/exams/validation";

interface RouteContext {
  params: Promise<{ examId: string }>;
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  try {
    const userId = await requireAuthenticatedUserId();
    const { examId } = await context.params;
    const parsedId = examUuidSchema.safeParse(examId);
    if (!parsedId.success) {
      return NextResponse.json({ error: "Invalid exam ID." }, { status: 400 });
    }

    const body: unknown = await request.json().catch(() => null);
    const parsed = updateExamSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid exam update." },
        { status: 400 },
      );
    }

    const exam = await updateExam(userId, parsedId.data, parsed.data);
    return NextResponse.json({ exam });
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
    console.error("[PATCH /api/exams/[examId]] Unexpected error:", error);
    return NextResponse.json(
      { error: "Unable to update examination." },
      { status: 500 },
    );
  }
}

export async function DELETE(_request: NextRequest, context: RouteContext) {
  try {
    const userId = await requireAuthenticatedUserId();
    const { examId } = await context.params;
    const parsedId = examUuidSchema.safeParse(examId);
    if (!parsedId.success) {
      return NextResponse.json({ error: "Invalid exam ID." }, { status: 400 });
    }

    await deleteExam(userId, parsedId.data);
    return NextResponse.json({ deleted: true });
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
    console.error("[DELETE /api/exams/[examId]] Unexpected error:", error);
    return NextResponse.json(
      { error: "Unable to delete examination." },
      { status: 500 },
    );
  }
}
