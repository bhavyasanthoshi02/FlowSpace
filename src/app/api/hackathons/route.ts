import { NextRequest, NextResponse } from "next/server";
import { requireAuthenticatedUserId, UnauthorizedError } from "@/lib/ownership";
import { createHackathon, getHackathonsWorkspace } from "@/lib/hackathons/service";
import { createHackathonSchema } from "@/lib/hackathons/validation";

export async function GET() {
  try {
    const userId = await requireAuthenticatedUserId();
    const data = await getHackathonsWorkspace(userId);
    return NextResponse.json(data);
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return NextResponse.json(
        { error: "Authentication required." },
        { status: 401 },
      );
    }
    console.error("[GET /api/hackathons] Unexpected error:", error);
    return NextResponse.json(
      { error: "Unable to load hackathons and open-source records." },
      { status: 500 },
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const userId = await requireAuthenticatedUserId();
    const body: unknown = await request.json().catch(() => null);
    const parsed = createHackathonSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid hackathon input." },
        { status: 400 },
      );
    }

    const hackathon = await createHackathon(userId, parsed.data);
    return NextResponse.json({ hackathon }, { status: 201 });
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return NextResponse.json(
        { error: "Authentication required." },
        { status: 401 },
      );
    }
    console.error("[POST /api/hackathons] Unexpected error:", error);
    return NextResponse.json(
      { error: "Unable to create hackathon." },
      { status: 500 },
    );
  }
}
