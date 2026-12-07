import { NextRequest, NextResponse } from "next/server";
import { requireAuthenticatedUserId, UnauthorizedError } from "@/lib/ownership";
import { PlatformApiError } from "@/lib/coding/platforms";
import {
  connectOrSyncCodingProfile,
  disconnectCodingProfile,
  InvalidCodingProfileInputError,
} from "@/lib/coding/service";
import {
  connectCodingProfileSchema,
  profilePlatformSchema,
} from "@/lib/coding/validation";

export async function POST(request: NextRequest) {
  try {
    const userId = await requireAuthenticatedUserId();
    const body: unknown = await request.json().catch(() => null);
    const parsed = connectCodingProfileSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid profile input." },
        { status: 400 },
      );
    }

    const profile = await connectOrSyncCodingProfile(
      userId,
      parsed.data.platform,
      parsed.data.profileInput,
    );
    return NextResponse.json({ profile });
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return NextResponse.json({ error: "Authentication required." }, { status: 401 });
    }
    if (error instanceof PlatformApiError) {
      return NextResponse.json(
        { error: error.message },
        {
          status: error.isNotFound ? 404 : error.isRateLimited ? 429 : 502,
        },
      );
    }
    if (error instanceof InvalidCodingProfileInputError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    console.error("[POST /api/coding/profiles] Unexpected error:", error);
    return NextResponse.json(
      { error: "Unable to connect coding profile." },
      { status: 500 },
    );
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const userId = await requireAuthenticatedUserId();
    const platformParam = request.nextUrl.searchParams.get("platform") ?? "";
    const parsed = profilePlatformSchema.safeParse(platformParam);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid platform." }, { status: 400 });
    }

    await disconnectCodingProfile(userId, parsed.data);
    return NextResponse.json({ disconnected: true });
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return NextResponse.json({ error: "Authentication required." }, { status: 401 });
    }
    return NextResponse.json(
      { error: "Unable to disconnect profile." },
      { status: 500 },
    );
  }
}
