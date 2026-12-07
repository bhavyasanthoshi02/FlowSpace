import { NextRequest, NextResponse } from "next/server";
import { requireAuthenticatedUserId, UnauthorizedError } from "@/lib/ownership";
import { getCodingDashboard } from "@/lib/coding/service";
import { listCodingProblemsQuerySchema } from "@/lib/coding/validation";

export async function GET(request: NextRequest) {
  try {
    const userId = await requireAuthenticatedUserId();
    const params = request.nextUrl.searchParams;

    const parsed = listCodingProblemsQuerySchema.safeParse({
      search: params.get("search") || undefined,
      platform: params.get("platform") || undefined,
      difficulty: params.get("difficulty") || undefined,
      status: params.get("status") || undefined,
      sort: params.get("sort") || undefined,
    });

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid filter parameters." },
        { status: 400 },
      );
    }

    const result = await getCodingDashboard(userId, parsed.data);
    return NextResponse.json(result);
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return NextResponse.json({ error: "Authentication required." }, { status: 401 });
    }
    console.error("[GET /api/coding] Unexpected error:", error);
    return NextResponse.json(
      { error: "Unable to load competitive coding dashboard." },
      { status: 500 },
    );
  }
}
