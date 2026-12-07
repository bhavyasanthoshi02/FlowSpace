import { NextRequest, NextResponse } from "next/server";
import { requireAuthenticatedUserId, UnauthorizedError } from "@/lib/ownership";
import { createUserNote, listUserNotes } from "@/lib/notes/service";
import {
  createNoteSchema,
  listNotesQuerySchema,
} from "@/lib/notes/validation";

export async function GET(request: NextRequest) {
  try {
    const userId = await requireAuthenticatedUserId();
    const params = request.nextUrl.searchParams;

    const parsed = listNotesQuerySchema.safeParse({
      search: params.get("search") || undefined,
      subjectId: params.get("subjectId") || undefined,
    });

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid query parameters." },
        { status: 400 },
      );
    }

    const result = await listUserNotes(userId, parsed.data);
    return NextResponse.json(result);
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return NextResponse.json({ error: "Authentication required." }, { status: 401 });
    }
    return NextResponse.json(
      { error: "Unable to load notes." },
      { status: 500 },
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const userId = await requireAuthenticatedUserId();
    const body: unknown = await request.json().catch(() => ({}));

    const parsed = createNoteSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid note payload." },
        { status: 400 },
      );
    }

    const note = await createUserNote(userId, parsed.data);
    return NextResponse.json({ note }, { status: 201 });
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return NextResponse.json({ error: "Authentication required." }, { status: 401 });
    }
    return NextResponse.json(
      { error: "Unable to create note." },
      { status: 500 },
    );
  }
}
