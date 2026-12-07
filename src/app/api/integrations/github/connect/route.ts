import { NextResponse } from "next/server";
import { requireAuthenticatedUserId, UnauthorizedError } from "@/lib/ownership";
import { createOAuthState } from "@/lib/google-drive/oauth-state";
import {
  buildGitHubAuthUrl,
  GITHUB_OAUTH_STATE_COOKIE,
  isGitHubOAuthConfigured,
} from "@/lib/projects/github";

export async function GET() {
  try {
    const userId = await requireAuthenticatedUserId();
    if (!isGitHubOAuthConfigured()) {
      return NextResponse.json(
        { error: "GitHub OAuth is not configured on this server." },
        { status: 503 },
      );
    }

    const { state, cookieValue, maxAgeSeconds } = createOAuthState(userId);
    const authUrl = buildGitHubAuthUrl(state);

    const response = NextResponse.redirect(authUrl);
    response.cookies.set(GITHUB_OAUTH_STATE_COOKIE, cookieValue, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/api/integrations/github/callback",
      maxAge: maxAgeSeconds,
    });
    return response;
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return NextResponse.json({ error: "Authentication required." }, { status: 401 });
    }
    return NextResponse.json(
      { error: "Unable to initiate GitHub authorization." },
      { status: 500 },
    );
  }
}
