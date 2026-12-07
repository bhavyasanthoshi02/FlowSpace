import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "@/lib/session";
import { exchangeAuthCodeForTokens } from "@/lib/google-drive/client";
import {
  OAUTH_STATE_COOKIE_NAME,
  verifyOAuthState,
} from "@/lib/google-drive/oauth-state";
import { saveDriveConnection } from "@/lib/google-drive/service";

function buildSettingsRedirect(request: NextRequest, status: string): NextResponse {
  const url = new URL("/settings", request.url);
  url.searchParams.set("drive", status);
  const response = NextResponse.redirect(url);
  response.cookies.set(OAUTH_STATE_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/api/integrations/google-drive/callback",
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
  const oauthError = searchParams.get("error");
  if (oauthError) {
    return buildSettingsRedirect(request, "denied");
  }

  const code = searchParams.get("code");
  const state = searchParams.get("state");
  const stateCookie = request.cookies.get(OAUTH_STATE_COOKIE_NAME)?.value;

  const isValidState = verifyOAuthState(state, stateCookie, session.user.id);
  if (!code || !isValidState) {
    return buildSettingsRedirect(request, "invalid_state");
  }

  try {
    const tokens = await exchangeAuthCodeForTokens(code);
    await saveDriveConnection(session.user.id, tokens);
    return buildSettingsRedirect(request, "connected");
  } catch {
    return buildSettingsRedirect(request, "error");
  }
}
