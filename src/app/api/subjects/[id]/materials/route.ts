import { NextRequest, NextResponse } from "next/server";
import {
  ForbiddenError,
  requireAuthenticatedUserId,
  UnauthorizedError,
} from "@/lib/ownership";
import {
  attachMaterialToSubject,
  detachMaterialFromSubject,
  SubjectNotFoundError,
} from "@/lib/semester/service";
import { subjectMaterialSchema, uuidSchema } from "@/lib/semester/validation";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function POST(request: NextRequest, context: RouteContext) {
  try {
    const userId = await requireAuthenticatedUserId();
    const { id } = await context.params;
    const parsedId = uuidSchema.safeParse(id);
    if (!parsedId.success) {
      return NextResponse.json({ error: "Invalid subject ID." }, { status: 400 });
    }

    const body: unknown = await request.json().catch(() => null);
    const parsed = subjectMaterialSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid file selection." },
        { status: 400 },
      );
    }

    await attachMaterialToSubject(userId, parsedId.data, parsed.data.fileAssetId);
    return NextResponse.json({ attached: true }, { status: 201 });
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return NextResponse.json({ error: "Authentication required." }, { status: 401 });
    }
    if (error instanceof ForbiddenError) {
      return NextResponse.json({ error: error.message }, { status: 403 });
    }
    if (error instanceof SubjectNotFoundError) {
      return NextResponse.json({ error: error.message }, { status: 404 });
    }
    if (error instanceof Error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    return NextResponse.json(
      { error: "Unable to attach study material." },
      { status: 500 },
    );
  }
}

export async function DELETE(request: NextRequest, context: RouteContext) {
  try {
    const userId = await requireAuthenticatedUserId();
    const { id } = await context.params;
    const parsedId = uuidSchema.safeParse(id);
    const fileAssetId = request.nextUrl.searchParams.get("fileAssetId") ?? "";
    const parsedFileId = uuidSchema.safeParse(fileAssetId);

    if (!parsedId.success || !parsedFileId.success) {
      return NextResponse.json({ error: "Invalid identifier." }, { status: 400 });
    }

    await detachMaterialFromSubject(userId, parsedId.data, parsedFileId.data);
    return NextResponse.json({ detached: true });
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return NextResponse.json({ error: "Authentication required." }, { status: 401 });
    }
    return NextResponse.json(
      { error: "Unable to detach study material." },
      { status: 500 },
    );
  }
}
