import { NextRequest, NextResponse } from "next/server";
import {
  ForbiddenError,
  requireAuthenticatedUserId,
  UnauthorizedError,
} from "@/lib/ownership";
import { GoogleDriveApiError } from "@/lib/google-drive/client";
import {
  deleteUserFile,
  downloadUserFile,
  DriveNotConnectedError,
  DriveReconnectRequiredError,
  FileNotFoundError,
} from "@/lib/google-drive/service";
import { fileIdSchema } from "@/lib/google-drive/validation";

interface RouteContext {
  params: Promise<{ id: string }>;
}

function encodeContentDispositionFilename(filename: string): string {
  const safeAscii = filename.replace(/[^\x20-\x7e]/g, "_").replace(/"/g, "'");
  const encoded = encodeURIComponent(filename);
  return `filename="${safeAscii}"; filename*=UTF-8''${encoded}`;
}

export async function GET(request: NextRequest, context: RouteContext) {
  try {
    const userId = await requireAuthenticatedUserId();
    const { id } = await context.params;
    const parsedId = fileIdSchema.safeParse(id);

    if (!parsedId.success) {
      return NextResponse.json({ error: "Invalid file ID." }, { status: 400 });
    }

    const mode = request.nextUrl.searchParams.get("mode");
    const { response, originalName, mimeType, previewable } =
      await downloadUserFile(userId, parsedId.data);

    const dispositionType =
      mode === "preview" && previewable ? "inline" : "attachment";

    return new NextResponse(response.body, {
      status: 200,
      headers: {
        "Content-Type": mimeType,
        "Content-Disposition": `${dispositionType}; ${encodeContentDispositionFilename(originalName)}`,
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "private, no-store",
      },
    });
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return NextResponse.json({ error: "Authentication required." }, { status: 401 });
    }
    if (error instanceof ForbiddenError) {
      return NextResponse.json({ error: error.message }, { status: 403 });
    }
    if (error instanceof FileNotFoundError) {
      return NextResponse.json({ error: error.message }, { status: 404 });
    }
    if (error instanceof DriveNotConnectedError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    if (error instanceof DriveReconnectRequiredError) {
      return NextResponse.json({ error: error.message }, { status: 401 });
    }
    if (error instanceof GoogleDriveApiError) {
      return NextResponse.json({ error: error.message }, { status: 502 });
    }
    return NextResponse.json(
      { error: "Unable to download file." },
      { status: 500 },
    );
  }
}

export async function DELETE(_request: NextRequest, context: RouteContext) {
  try {
    const userId = await requireAuthenticatedUserId();
    const { id } = await context.params;
    const parsedId = fileIdSchema.safeParse(id);

    if (!parsedId.success) {
      return NextResponse.json({ error: "Invalid file ID." }, { status: 400 });
    }

    await deleteUserFile(userId, parsedId.data);
    return NextResponse.json({ deleted: true });
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return NextResponse.json({ error: "Authentication required." }, { status: 401 });
    }
    if (error instanceof ForbiddenError) {
      return NextResponse.json({ error: error.message }, { status: 403 });
    }
    if (error instanceof FileNotFoundError) {
      return NextResponse.json({ error: error.message }, { status: 404 });
    }
    if (error instanceof DriveNotConnectedError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    if (error instanceof DriveReconnectRequiredError) {
      return NextResponse.json({ error: error.message }, { status: 401 });
    }
    if (error instanceof GoogleDriveApiError) {
      return NextResponse.json({ error: error.message }, { status: 502 });
    }
    return NextResponse.json(
      { error: "Unable to delete file." },
      { status: 500 },
    );
  }
}
