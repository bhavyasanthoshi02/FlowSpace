import { NextRequest, NextResponse } from "next/server";
import { requireAuthenticatedUserId, UnauthorizedError } from "@/lib/ownership";
import { createCodingProblem } from "@/lib/coding/service";
import { createCodingProblemSchema } from "@/lib/coding/validation";

export async function POST(request: NextRequest) {
  try {
    const userId = await requireAuthenticatedUserId();
    const body: unknown = await request.json().catch(() => null);
    const parsed = createCodingProblemSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid problem payload." },
        { status: 400 },
      );
    }

    const problem = await createCodingProblem(userId, parsed.data);
    return NextResponse.json({ problem }, { status: 201 });
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return NextResponse.json({ error: "Authentication required." }, { status: 401 });
    }
    return NextResponse.json(
      { error: "Unable to create coding problem." },
      { status: 500 },
    );
  }
}
