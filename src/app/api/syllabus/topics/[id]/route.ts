import { NextRequest, NextResponse } from "next/server";
import {
  ForbiddenError,
  requireAuthenticatedUserId,
  UnauthorizedError,
} from "@/lib/ownership";
import {
  deleteSyllabusTopic,
  TopicNotFoundError,
  updateSyllabusTopic,
} from "@/lib/semester/service";
import { updateTopicSchema, uuidSchema } from "@/lib/semester/validation";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  try {
    const userId = await requireAuthenticatedUserId();
    const { id } = await context.params;
    const parsedId = uuidSchema.safeParse(id);
    if (!parsedId.success) {
      return NextResponse.json({ error: "Invalid topic ID." }, { status: 400 });
    }

    const body: unknown = await request.json().catch(() => null);
    const parsed = updateTopicSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid topic update." },
        { status: 400 },
      );
    }

    const topic = await updateSyllabusTopic(userId, parsedId.data, parsed.data);
    return NextResponse.json({ topic });
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return NextResponse.json({ error: "Authentication required." }, { status: 401 });
    }
    if (error instanceof ForbiddenError) {
      return NextResponse.json({ error: error.message }, { status: 403 });
    }
    if (error instanceof TopicNotFoundError) {
      return NextResponse.json({ error: error.message }, { status: 404 });
    }
    return NextResponse.json(
      { error: "Unable to update syllabus topic." },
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
      return NextResponse.json({ error: "Invalid topic ID." }, { status: 400 });
    }

    await deleteSyllabusTopic(userId, parsedId.data);
    return NextResponse.json({ deleted: true });
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return NextResponse.json({ error: "Authentication required." }, { status: 401 });
    }
    if (error instanceof ForbiddenError) {
      return NextResponse.json({ error: error.message }, { status: 403 });
    }
    if (error instanceof TopicNotFoundError) {
      return NextResponse.json({ error: error.message }, { status: 404 });
    }
    return NextResponse.json(
      { error: "Unable to delete syllabus topic." },
      { status: 500 },
    );
  }
}
