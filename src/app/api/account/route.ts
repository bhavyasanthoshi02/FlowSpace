import { NextResponse } from "next/server";
import { requireAuthenticatedUserId, UnauthorizedError } from "@/lib/ownership";
import { prisma } from "@/lib/prisma";

export async function DELETE() {
  try {
    const userId = await requireAuthenticatedUserId();

    await prisma.user.delete({
      where: { id: userId },
    });

    return NextResponse.json({ deleted: true });
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return NextResponse.json(
        { error: "Authentication required." },
        { status: 401 },
      );
    }
    console.error("[DELETE /api/account] Unexpected error:", error);
    return NextResponse.json(
      { error: "Unable to delete account. Please try again." },
      { status: 500 },
    );
  }
}
