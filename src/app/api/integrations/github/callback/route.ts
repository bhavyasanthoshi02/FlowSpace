import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "@/lib/session";
import { verifyOAuthState } from "@/lib/google-drive/oauth-state";
import {
  exchangeGitHubCode,
  GITHUB_OAUTH_STATE_COOKIE,
} from "@/lib/projects/github";
import { saveGitHubOAuthConnection } from "@/lib/projects/service";

function buildProjectsRedirect(request: NextRequest, status: string) {
  const url = new URL("/projects", request.url);
  url.searchParams.set("github", status);
  const response = NextResponse.redirect(url);
  response.cookies.set(GITHUB_OAUTH_STATE_COOKIE, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/api/integrations/github/callback",
    maxAge: 0,
  });
  return response;
}

export async function GET(request: NextRequest) {
  const session = await getServerSession();
  if (!session?.user?.id) {
    return NextResponse.redirect(new URL("/sign-in", request.url));
  }

  const { searchParams } = request.nextUrl;
  if (searchParams.get("error")) {
    return buildProjectsRedirect(request, "denied");
  }

  const code = searchParams.get("code");
  const state = searchParams.get("state");
  const cookie = request.cookies.get(GITHUB_OAUTH_STATE_COOKIE)?.value;

  if (!code || !verifyOAuthState(state, cookie, session.user.id)) {
    return buildProjectsRedirect(request, "invalid_state");
  }

  try {
    const tokens = await exchangeGitHubCode(code);
    await saveGitHubOAuthConnection(session.user.id, tokens);
    return buildProjectsRedirect(request, "connected");
  } catch {
    return buildProjectsRedirect(request, "error");
  }
}
