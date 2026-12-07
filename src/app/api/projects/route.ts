import { NextRequest, NextResponse } from "next/server";
import { requireAuthenticatedUserId, UnauthorizedError } from "@/lib/ownership";
import {
  createUserProject,
  listUserProjects,
} from "@/lib/projects/service";
import {
  createProjectSchema,
  listProjectsQuerySchema,
} from "@/lib/projects/validation";

export async function GET(request: NextRequest) {
  try {
    const userId = await requireAuthenticatedUserId();
    const params = request.nextUrl.searchParams;

    const parsed = listProjectsQuerySchema.safeParse({
      search: params.get("search") || undefined,
      status: params.get("status") || undefined,
      language: params.get("language") || undefined,
      sort: params.get("sort") || undefined,
    });

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid filter parameters." },
        { status: 400 },
      );
    }

    const result = await listUserProjects(userId, parsed.data);
    return NextResponse.json(result);
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return NextResponse.json({ error: "Authentication required." }, { status: 401 });
    }
    return NextResponse.json(
      { error: "Unable to load projects." },
      { status: 500 },
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const userId = await requireAuthenticatedUserId();
    const body: unknown = await request.json().catch(() => null);
    const parsed = createProjectSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid project payload." },
        { status: 400 },
      );
    }

    const project = await createUserProject(userId, parsed.data);
    return NextResponse.json({ project }, { status: 201 });
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return NextResponse.json({ error: "Authentication required." }, { status: 401 });
    }
    return NextResponse.json(
      { error: "Unable to create project." },
      { status: 500 },
    );
  }
}
