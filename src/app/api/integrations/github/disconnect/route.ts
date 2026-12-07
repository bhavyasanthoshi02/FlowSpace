import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAuthenticatedUserId, UnauthorizedError } from "@/lib/ownership";
import { disconnectGitHub } from "@/lib/projects/service";

const disconnectSchema = z.object({
  deleteProjects: z.boolean().optional().default(false),
});

export async function POST(request: NextRequest) {
  try {
    const userId = await requireAuthenticatedUserId();
    const body: unknown = await request.json().catch(() => ({}));
    const parsed = disconnectSchema.safeParse(body);
    const deleteProjects = parsed.success ? parsed.data.deleteProjects : false;

    const result = await disconnectGitHub(userId, { deleteProjects });
    return NextResponse.json({
      disconnected: true,
      deletedProjectsCount: result.deletedProjectsCount,
    });
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return NextResponse.json({ error: "Authentication required." }, { status: 401 });
    }
    return NextResponse.json(
      { error: "Unable to disconnect GitHub." },
      { status: 500 },
    );
  }
}
