import { NextResponse } from "next/server";
import { requireAuthenticatedUserId, UnauthorizedError } from "@/lib/ownership";
import { buildGoogleDriveAuthUrl } from "@/lib/google-drive/client";
import {
  createOAuthState,
  OAUTH_STATE_COOKIE_NAME,
} from "@/lib/google-drive/oauth-state";

export async function GET() {
  try {
    const userId = await requireAuthenticatedUserId();
    const { state, cookieValue, maxAgeSeconds } = createOAuthState(userId);
    const authUrl = buildGoogleDriveAuthUrl(state);

    const response = NextResponse.redirect(authUrl);
    response.cookies.set(OAUTH_STATE_COOKIE_NAME, cookieValue, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/api/integrations/google-drive/callback",
      maxAge: maxAgeSeconds,
    });

    return response;
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return NextResponse.json({ error: "Authentication required." }, { status: 401 });
    }
    return NextResponse.json(
      { error: "Unable to initiate Google Drive connection." },
      { status: 500 },
    );
  }
}
