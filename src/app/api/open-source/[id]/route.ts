import { NextRequest, NextResponse } from "next/server";
import {
  ForbiddenError,
  requireAuthenticatedUserId,
  UnauthorizedError,
} from "@/lib/ownership";
import {
  deleteOpenSourceContribution,
  RecordNotFoundError,
  updateOpenSourceContribution,
} from "@/lib/hackathons/service";
import {
  updateOpenSourceSchema,
  uuidSchema,
} from "@/lib/hackathons/validation";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  try {
    const userId = await requireAuthenticatedUserId();
    const { id } = await context.params;
    const parsedId = uuidSchema.safeParse(id);
    if (!parsedId.success) {
      return NextResponse.json(
        { error: "Invalid contribution ID." },
        { status: 400 },
      );
    }

    const body: unknown = await request.json().catch(() => null);
    const parsed = updateOpenSourceSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error:
            parsed.error.issues[0]?.message ?? "Invalid contribution update.",
        },
        { status: 400 },
      );
    }

    const contribution = await updateOpenSourceContribution(
      userId,
      parsedId.data,
      parsed.data,
    );
    return NextResponse.json({ contribution });
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return NextResponse.json({ error: "Authentication required." }, { status: 401 });
    }
    if (error instanceof ForbiddenError) {
      return NextResponse.json({ error: error.message }, { status: 403 });
    }
    if (error instanceof RecordNotFoundError) {
      return NextResponse.json({ error: error.message }, { status: 404 });
    }
    console.error("[PATCH /api/open-source/[id]] Unexpected error:", error);
    return NextResponse.json(
      { error: "Unable to update contribution." },
      { status: 500 },
    );
  }
}

export async function DELETE(_request: NextRequest, context: RouteContext) {
  try {
    const userId = await requireAuthenticatedUserId();
    const { id } = await context.params;
    const parsedId = uuidSchema.safeParse(id);
    if (!parsedId.success) {
      return NextResponse.json(
        { error: "Invalid contribution ID." },
        { status: 400 },
      );
    }

    await deleteOpenSourceContribution(userId, parsedId.data);
    return NextResponse.json({ deleted: true });
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return NextResponse.json({ error: "Authentication required." }, { status: 401 });
    }
    if (error instanceof ForbiddenError) {
      return NextResponse.json({ error: error.message }, { status: 403 });
    }
    if (error instanceof RecordNotFoundError) {
      return NextResponse.json({ error: error.message }, { status: 404 });
    }
    console.error("[DELETE /api/open-source/[id]] Unexpected error:", error);
    return NextResponse.json(
      { error: "Unable to delete contribution." },
      { status: 500 },
    );
  }
}
