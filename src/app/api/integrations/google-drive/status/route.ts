import { NextResponse } from "next/server";
import { requireAuthenticatedUserId, UnauthorizedError } from "@/lib/ownership";
import { getDriveConnectionStatus } from "@/lib/google-drive/service";

export async function GET() {
  try {
    const userId = await requireAuthenticatedUserId();
    const status = await getDriveConnectionStatus(userId);
    return NextResponse.json(status);
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return NextResponse.json({ error: "Authentication required." }, { status: 401 });
    }
    return NextResponse.json(
      { error: "Unable to load Google Drive status." },
      { status: 500 },
    );
  }
}
