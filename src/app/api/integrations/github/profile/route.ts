import { NextRequest, NextResponse } from "next/server";
import { requireAuthenticatedUserId, UnauthorizedError } from "@/lib/ownership";
import { GitHubApiError } from "@/lib/projects/github";
import { connectPublicGitHubProfile } from "@/lib/projects/service";
import { connectPublicGitHubSchema } from "@/lib/projects/validation";

export async function POST(request: NextRequest) {
  try {
    const userId = await requireAuthenticatedUserId();
    const body: unknown = await request.json().catch(() => null);
    const parsed = connectPublicGitHubSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid GitHub profile." },
        { status: 400 },
      );
    }

    const githubStatus = await connectPublicGitHubProfile(
      userId,
      parsed.data.profileInput,
    );
    return NextResponse.json({ githubStatus });
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return NextResponse.json({ error: "Authentication required." }, { status: 401 });
    }
    if (error instanceof GitHubApiError) {
      return NextResponse.json(
        { error: error.message },
        {
          status: error.isRateLimited
            ? 429
            : error.isNotFound
              ? 404
              : 502,
        },
      );
    }
    if (error instanceof Error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    return NextResponse.json(
      { error: "Unable to connect GitHub profile." },
      { status: 500 },
    );
  }
}
