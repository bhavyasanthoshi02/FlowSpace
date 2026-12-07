import { NextRequest, NextResponse } from "next/server";
import {
  ForbiddenError,
  requireAuthenticatedUserId,
  UnauthorizedError,
} from "@/lib/ownership";
import {
  deleteUserTask,
  TaskNotFoundError,
  updateUserTask,
} from "@/lib/tasks/service";
import { taskIdSchema, updateTaskSchema } from "@/lib/tasks/validation";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function PATCH(request: NextRequest, context: RouteContext) {
  try {
    const userId = await requireAuthenticatedUserId();
    const { id } = await context.params;

    const parsedId = taskIdSchema.safeParse(id);
    if (!parsedId.success) {
      return NextResponse.json({ error: "Invalid task ID." }, { status: 400 });
    }

    const body: unknown = await request.json().catch(() => null);
    const parsedBody = updateTaskSchema.safeParse(body);
    if (!parsedBody.success) {
      return NextResponse.json(
        { error: parsedBody.error.issues[0]?.message ?? "Invalid update payload." },
        { status: 400 },
      );
    }

    const result = await updateUserTask(userId, parsedId.data, parsedBody.data);
    return NextResponse.json(result);
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return NextResponse.json({ error: "Authentication required." }, { status: 401 });
    }
    if (error instanceof ForbiddenError) {
      return NextResponse.json({ error: error.message }, { status: 403 });
    }
    if (error instanceof TaskNotFoundError) {
      return NextResponse.json({ error: error.message }, { status: 404 });
    }
    return NextResponse.json(
      { error: "Unable to update task." },
      { status: 500 },
    );
  }
}

export async function DELETE(_request: NextRequest, context: RouteContext) {
  try {
    const userId = await requireAuthenticatedUserId();
    const { id } = await context.params;

    const parsedId = taskIdSchema.safeParse(id);
    if (!parsedId.success) {
      return NextResponse.json({ error: "Invalid task ID." }, { status: 400 });
    }

    await deleteUserTask(userId, parsedId.data);
    return NextResponse.json({ deleted: true });
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return NextResponse.json({ error: "Authentication required." }, { status: 401 });
    }
    if (error instanceof ForbiddenError) {
      return NextResponse.json({ error: error.message }, { status: 403 });
    }
    if (error instanceof TaskNotFoundError) {
      return NextResponse.json({ error: error.message }, { status: 404 });
    }
    return NextResponse.json(
      { error: "Unable to delete task." },
      { status: 500 },
    );
  }
}
