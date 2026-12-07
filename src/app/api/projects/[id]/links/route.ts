import { NextRequest, NextResponse } from "next/server";
import {
  ForbiddenError,
  requireAuthenticatedUserId,
  UnauthorizedError,
} from "@/lib/ownership";
import {
  linkDocumentationToProject,
  ProjectNotFoundError,
  unlinkDocumentationFromProject,
} from "@/lib/projects/service";
import {
  projectDocLinkSchema,
  projectIdSchema,
  targetUuidSchema,
} from "@/lib/projects/validation";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function POST(request: NextRequest, context: RouteContext) {
  try {
    const userId = await requireAuthenticatedUserId();
    const { id } = await context.params;
    const parsedId = projectIdSchema.safeParse(id);
    if (!parsedId.success) {
      return NextResponse.json({ error: "Invalid project ID." }, { status: 400 });
    }

    const body: unknown = await request.json().catch(() => null);
    const parsed = projectDocLinkSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid link payload." },
        { status: 400 },
      );
    }

    await linkDocumentationToProject(
      userId,
      parsedId.data,
      parsed.data.kind,
      parsed.data.targetId,
    );
    return NextResponse.json({ linked: true }, { status: 201 });
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return NextResponse.json({ error: "Authentication required." }, { status: 401 });
    }
    if (error instanceof ForbiddenError) {
      return NextResponse.json({ error: error.message }, { status: 403 });
    }
    if (error instanceof ProjectNotFoundError) {
      return NextResponse.json({ error: error.message }, { status: 404 });
    }
    if (error instanceof Error) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    return NextResponse.json(
      { error: "Unable to link documentation." },
      { status: 500 },
    );
  }
}

export async function DELETE(request: NextRequest, context: RouteContext) {
  try {
    const userId = await requireAuthenticatedUserId();
    const { id } = await context.params;
    const parsedId = projectIdSchema.safeParse(id);
    const kind = request.nextUrl.searchParams.get("kind");
    const targetId = request.nextUrl.searchParams.get("targetId") ?? "";
    const parsedTarget = targetUuidSchema.safeParse(targetId);

    if (
      !parsedId.success ||
      !parsedTarget.success ||
      (kind !== "NOTE" && kind !== "FILE")
    ) {
      return NextResponse.json({ error: "Invalid parameters." }, { status: 400 });
    }

    await unlinkDocumentationFromProject(
      userId,
      parsedId.data,
      kind,
      parsedTarget.data,
    );
    return NextResponse.json({ unlinked: true });
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return NextResponse.json({ error: "Authentication required." }, { status: 401 });
    }
    return NextResponse.json(
      { error: "Unable to unlink documentation." },
      { status: 500 },
    );
  }
}
