import { NextResponse } from "next/server";
import { requireAuthenticatedUserId, UnauthorizedError } from "@/lib/ownership";
import { disconnectDrive } from "@/lib/google-drive/service";

export async function POST() {
  try {
    const userId = await requireAuthenticatedUserId();
    await disconnectDrive(userId);
    return NextResponse.json({ disconnected: true });
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return NextResponse.json({ error: "Authentication required." }, { status: 401 });
    }
    return NextResponse.json(
      { error: "Unable to disconnect Google Drive." },
      { status: 500 },
    );
  }
}
