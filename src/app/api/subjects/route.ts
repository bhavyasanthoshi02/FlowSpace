import { NextRequest, NextResponse } from "next/server";
import {
  ForbiddenError,
  requireAuthenticatedUserId,
  UnauthorizedError,
} from "@/lib/ownership";
import {
  createSubject,
  SemesterNotFoundError,
} from "@/lib/semester/service";
import { createSubjectSchema } from "@/lib/semester/validation";

export async function POST(request: NextRequest) {
  try {
    const userId = await requireAuthenticatedUserId();
    const body: unknown = await request.json().catch(() => null);
    const parsed = createSubjectSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid subject payload." },
        { status: 400 },
      );
    }

    const subject = await createSubject(userId, parsed.data);
    return NextResponse.json({ subject }, { status: 201 });
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return NextResponse.json({ error: "Authentication required." }, { status: 401 });
    }
    if (error instanceof ForbiddenError) {
      return NextResponse.json({ error: error.message }, { status: 403 });
    }
    if (error instanceof SemesterNotFoundError) {
      return NextResponse.json({ error: error.message }, { status: 404 });
    }
    return NextResponse.json(
      { error: "Unable to create subject." },
      { status: 500 },
    );
  }
}
