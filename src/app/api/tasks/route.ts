import { NextRequest, NextResponse } from "next/server";
import { requireAuthenticatedUserId, UnauthorizedError } from "@/lib/ownership";
import { createUserTask, listUserTasks } from "@/lib/tasks/service";
import {
  createTaskSchema,
  listTasksQuerySchema,
} from "@/lib/tasks/validation";

export async function GET(request: NextRequest) {
  try {
    const userId = await requireAuthenticatedUserId();
    const params = request.nextUrl.searchParams;

    const parsed = listTasksQuerySchema.safeParse({
      view: params.get("view") ?? undefined,
      status: params.get("status") || undefined,
      priority: params.get("priority") || undefined,
      category: params.get("category") || undefined,
      search: params.get("search") || undefined,
      localDate: params.get("localDate") || undefined,
    });

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid filter parameters." },
        { status: 400 },
      );
    }

    const result = await listUserTasks(userId, parsed.data);
    return NextResponse.json(result);
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return NextResponse.json({ error: "Authentication required." }, { status: 401 });
    }
    return NextResponse.json(
      { error: "Unable to load tasks." },
      { status: 500 },
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const userId = await requireAuthenticatedUserId();
    const body: unknown = await request.json().catch(() => null);

    const parsed = createTaskSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid task payload." },
        { status: 400 },
      );
    }

    const task = await createUserTask(userId, parsed.data);
    return NextResponse.json({ task }, { status: 201 });
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return NextResponse.json({ error: "Authentication required." }, { status: 401 });
    }
    return NextResponse.json(
      { error: "Unable to create task." },
      { status: 500 },
    );
  }
}
