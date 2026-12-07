import { NextRequest, NextResponse } from "next/server";
import { requireAuthenticatedUserId, UnauthorizedError } from "@/lib/ownership";
import { createSemester, listUserSemesters } from "@/lib/semester/service";
import { createSemesterSchema } from "@/lib/semester/validation";

export async function GET() {
  try {
    const userId = await requireAuthenticatedUserId();
    const data = await listUserSemesters(userId);
    return NextResponse.json(data);
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return NextResponse.json({ error: "Authentication required." }, { status: 401 });
    }
    return NextResponse.json(
      { error: "Unable to load semesters." },
      { status: 500 },
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const userId = await requireAuthenticatedUserId();
    const body: unknown = await request.json().catch(() => null);
    const parsed = createSemesterSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid semester payload." },
        { status: 400 },
      );
    }

    const semester = await createSemester(userId, parsed.data);
    return NextResponse.json({ semester }, { status: 201 });
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return NextResponse.json({ error: "Authentication required." }, { status: 401 });
    }
    return NextResponse.json(
      { error: "Unable to create semester." },
      { status: 500 },
    );
  }
}
