import { NextRequest, NextResponse } from "next/server";
import { requireAuthenticatedUserId, UnauthorizedError } from "@/lib/ownership";
import { listResourceLibrary } from "@/lib/resources/service";
import { listResourcesQuerySchema } from "@/lib/resources/validation";

export async function GET(request: NextRequest) {
  try {
    const userId = await requireAuthenticatedUserId();
    const params = request.nextUrl.searchParams;

    const parsed = listResourcesQuerySchema.safeParse({
      search: params.get("search") || undefined,
      fileType: params.get("fileType") || undefined,
      semesterId: params.get("semesterId") || undefined,
      subjectId: params.get("subjectId") || undefined,
      sort: params.get("sort") || undefined,
    });

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid filter parameters." },
        { status: 400 },
      );
    }

    const result = await listResourceLibrary(userId, parsed.data);
    return NextResponse.json(result);
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return NextResponse.json({ error: "Authentication required." }, { status: 401 });
    }
    return NextResponse.json(
      { error: "Unable to load Resource Library." },
      { status: 500 },
    );
  }
}
