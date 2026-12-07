import { NextRequest, NextResponse } from "next/server";
import { requireAuthenticatedUserId, UnauthorizedError } from "@/lib/ownership";
import { GoogleDriveApiError } from "@/lib/google-drive/client";
import {
  DriveNotConnectedError,
  DriveReconnectRequiredError,
  getDriveConnectionStatus,
  listUserFiles,
  uploadUserFile,
} from "@/lib/google-drive/service";

export async function GET() {
  try {
    const userId = await requireAuthenticatedUserId();
    const [connection, files] = await Promise.all([
      getDriveConnectionStatus(userId),
      listUserFiles(userId),
    ]);

    return NextResponse.json({
      connected: connection.connected,
      googleEmail: connection.googleEmail,
      files,
    });
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return NextResponse.json({ error: "Authentication required." }, { status: 401 });
    }
    return NextResponse.json(
      { error: "Unable to load files." },
      { status: 500 },
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const userId = await requireAuthenticatedUserId();
    const formData = await request.formData();
    const entry = formData.get("file");

    if (!(entry instanceof File)) {
      return NextResponse.json(
        { error: "Please attach a file to upload." },
        { status: 400 },
      );
    }

    const buffer = Buffer.from(await entry.arrayBuffer());
    const file = await uploadUserFile(userId, {
      name: entry.name,
      mimeType: entry.type,
      size: entry.size,
      data: buffer,
    });

    return NextResponse.json({ file }, { status: 201 });
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return NextResponse.json({ error: "Authentication required." }, { status: 401 });
    }
    if (error instanceof DriveNotConnectedError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    if (error instanceof DriveReconnectRequiredError) {
      return NextResponse.json({ error: error.message }, { status: 401 });
    }
    if (error instanceof GoogleDriveApiError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.isQuotaExceeded ? 429 : 502 },
      );
    }
    if (error instanceof Error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    return NextResponse.json(
      { error: "Unable to upload file." },
      { status: 500 },
    );
  }
}
