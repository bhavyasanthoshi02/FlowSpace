import { NextResponse } from "next/server";
import { requireAuthenticatedUserId, UnauthorizedError } from "@/lib/ownership";
import { GitHubApiError } from "@/lib/projects/github";
import { syncUserGitHub } from "@/lib/projects/service";

export async function POST() {
  try {
    const userId = await requireAuthenticatedUserId();
    const result = await syncUserGitHub(userId);
    return NextResponse.json(result);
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
      { error: "Unable to synchronize GitHub repositories." },
      { status: 500 },
    );
  }
}
