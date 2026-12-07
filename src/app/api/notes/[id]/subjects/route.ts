import { NextRequest, NextResponse } from "next/server";
import {
  ForbiddenError,
  requireAuthenticatedUserId,
  UnauthorizedError,
} from "@/lib/ownership";
import {
  linkNoteToSubject,
  NoteNotFoundError,
  SubjectNotFoundError,
  unlinkNoteFromSubject,
} from "@/lib/notes/service";
import {
  noteIdSchema,
  noteSubjectLinkSchema,
  subjectIdSchema,
} from "@/lib/notes/validation";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function POST(request: NextRequest, context: RouteContext) {
  try {
    const userId = await requireAuthenticatedUserId();
    const { id } = await context.params;
    const parsedId = noteIdSchema.safeParse(id);
    if (!parsedId.success) {
      return NextResponse.json({ error: "Invalid note ID." }, { status: 400 });
    }

    const body: unknown = await request.json().catch(() => null);
    const parsed = noteSubjectLinkSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid subject ID." },
        { status: 400 },
      );
    }

    await linkNoteToSubject(userId, parsedId.data, parsed.data.subjectId);
    return NextResponse.json({ linked: true }, { status: 201 });
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return NextResponse.json({ error: "Authentication required." }, { status: 401 });
    }
    if (error instanceof ForbiddenError) {
      return NextResponse.json({ error: error.message }, { status: 403 });
    }
    if (
      error instanceof NoteNotFoundError ||
      error instanceof SubjectNotFoundError
    ) {
      return NextResponse.json({ error: error.message }, { status: 404 });
    }
    return NextResponse.json(
      { error: "Unable to link subject." },
      { status: 500 },
    );
  }
}

export async function DELETE(request: NextRequest, context: RouteContext) {
  try {
    const userId = await requireAuthenticatedUserId();
    const { id } = await context.params;
    const parsedId = noteIdSchema.safeParse(id);
    const parsedSubId = subjectIdSchema.safeParse(
      request.nextUrl.searchParams.get("subjectId") ?? "",
    );

    if (!parsedId.success || !parsedSubId.success) {
      return NextResponse.json({ error: "Invalid identifier." }, { status: 400 });
    }

    await unlinkNoteFromSubject(userId, parsedId.data, parsedSubId.data);
    return NextResponse.json({ unlinked: true });
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return NextResponse.json({ error: "Authentication required." }, { status: 401 });
    }
    return NextResponse.json(
      { error: "Unable to unlink subject." },
      { status: 500 },
    );
  }
}
