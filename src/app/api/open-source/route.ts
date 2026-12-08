import { NextRequest, NextResponse } from "next/server";
import { requireAuthenticatedUserId, UnauthorizedError } from "@/lib/ownership";
import {
  createOpenSourceContribution,
  getHackathonsWorkspace,
} from "@/lib/hackathons/service";
import { createOpenSourceSchema } from "@/lib/hackathons/validation";

export async function GET() {
  try {
    const userId = await requireAuthenticatedUserId();
    const data = await getHackathonsWorkspace(userId);
    return NextResponse.json({ openSource: data.openSource });
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return NextResponse.json(
        { error: "Authentication required." },
        { status: 401 },
      );
    }
    console.error("[GET /api/open-source] Unexpected error:", error);
    return NextResponse.json(
      { error: "Unable to load open-source contributions." },
      { status: 500 },
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const userId = await requireAuthenticatedUserId();
    const body: unknown = await request.json().catch(() => null);
    const parsed = createOpenSourceSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error:
            parsed.error.issues[0]?.message ?? "Invalid open-source input.",
        },
        { status: 400 },
      );
    }

    const contribution = await createOpenSourceContribution(userId, parsed.data);
    return NextResponse.json({ contribution }, { status: 201 });
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return NextResponse.json(
        { error: "Authentication required." },
        { status: 401 },
      );
    }
    console.error("[POST /api/open-source] Unexpected error:", error);
    return NextResponse.json(
      { error: "Unable to create open-source contribution." },
      { status: 500 },
    );
  }
}
