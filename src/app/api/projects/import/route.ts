import { NextRequest, NextResponse } from "next/server";
import { requireAuthenticatedUserId, UnauthorizedError } from "@/lib/ownership";
import { GitHubApiError } from "@/lib/projects/github";
import { importUserGitHubRepos } from "@/lib/projects/service";
import { importGitHubReposSchema } from "@/lib/projects/validation";

export async function POST(request: NextRequest) {
  try {
    const userId = await requireAuthenticatedUserId();
    const body: unknown = await request.json().catch(() => ({}));
    const parsed = importGitHubReposSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid import payload." },
        { status: 400 },
      );
    }

    const result = await importUserGitHubRepos(userId, parsed.data);
    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return NextResponse.json({ error: "Authentication required." }, { status: 401 });
    }
    if (error instanceof GitHubApiError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.isRateLimited ? 429 : error.isAuthRevoked ? 401 : 502 },
      );
    }
    if (error instanceof Error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    return NextResponse.json(
      { error: "Unable to import GitHub repositories." },
      { status: 500 },
    );
  }
}
