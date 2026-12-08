import { NextRequest, NextResponse } from "next/server";
import {
  ForbiddenError,
  requireAuthenticatedUserId,
  UnauthorizedError,
} from "@/lib/ownership";
import {
  deleteHackathon,
  RecordNotFoundError,
  updateHackathon,
} from "@/lib/hackathons/service";
import { updateHackathonSchema, uuidSchema } from "@/lib/hackathons/validation";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  try {
    const userId = await requireAuthenticatedUserId();
    const { id } = await context.params;
    const parsedId = uuidSchema.safeParse(id);
    if (!parsedId.success) {
      return NextResponse.json({ error: "Invalid hackathon ID." }, { status: 400 });
    }

    const body: unknown = await request.json().catch(() => null);
    const parsed = updateHackathonSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid hackathon update." },
        { status: 400 },
      );
    }

    const hackathon = await updateHackathon(userId, parsedId.data, parsed.data);
    return NextResponse.json({ hackathon });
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
    console.error("[PATCH /api/hackathons/[id]] Unexpected error:", error);
    return NextResponse.json(
      { error: "Unable to update hackathon." },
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
      return NextResponse.json({ error: "Invalid hackathon ID." }, { status: 400 });
    }

    await deleteHackathon(userId, parsedId.data);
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
    console.error("[DELETE /api/hackathons/[id]] Unexpected error:", error);
    return NextResponse.json(
      { error: "Unable to delete hackathon." },
      { status: 500 },
    );
  }
}
