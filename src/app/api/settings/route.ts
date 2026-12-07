import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireAuthenticatedUserId, UnauthorizedError } from "@/lib/ownership";
import { prisma } from "@/lib/prisma";

const updateSettingsSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Display name cannot be empty.")
    .max(80, "Display name must be 80 characters or fewer.")
    .optional(),
  timezone: z
    .string()
    .trim()
    .min(1, "Timezone is required.")
    .max(100, "Invalid timezone.")
    .optional(),
});

export async function GET() {
  try {
    const userId = await requireAuthenticatedUserId();
    const now = new Date();

    const [user, settings, credentialAccount, activeSessions] =
      await Promise.all([
        prisma.user.findUnique({
          where: { id: userId },
          select: {
            id: true,
            name: true,
            email: true,
            emailVerified: true,
            createdAt: true,
          },
        }),
        prisma.userSettings.findUnique({
          where: { userId },
          select: {
            timezone: true,
            updatedAt: true,
          },
        }),
        prisma.account.findFirst({
          where: { userId, providerId: "credential" },
          select: { id: true },
        }),
        prisma.session.count({
          where: { userId, expiresAt: { gt: now } },
        }),
      ]);

    if (!user) {
      return NextResponse.json({ error: "User not found." }, { status: 404 });
    }

    return NextResponse.json({
      account: {
        name: user.name,
        email: user.email,
        emailVerified: user.emailVerified,
        createdAt: user.createdAt.toISOString(),
      },
      preferences: {
        timezone: settings?.timezone ?? "UTC",
        updatedAt: settings?.updatedAt.toISOString() ?? null,
      },
      security: {
        hasPasswordAccount: Boolean(credentialAccount),
        activeSessions,
      },
    });
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return NextResponse.json(
        { error: "Authentication required." },
        { status: 401 },
      );
    }
    console.error("[GET /api/settings] Unexpected error:", error);
    return NextResponse.json(
      { error: "Unable to load settings." },
      { status: 500 },
    );
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const userId = await requireAuthenticatedUserId();
    const body: unknown = await request.json().catch(() => null);
    const parsed = updateSettingsSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid settings input." },
        { status: 400 },
      );
    }

    const { name, timezone } = parsed.data;
    if (name === undefined && timezone === undefined) {
      return NextResponse.json(
        { error: "No settings fields provided to update." },
        { status: 400 },
      );
    }

    const result = await prisma.$transaction(async (tx) => {
      const updatedUser =
        name !== undefined
          ? await tx.user.update({
              where: { id: userId },
              data: { name },
              select: {
                name: true,
                email: true,
                emailVerified: true,
                createdAt: true,
              },
            })
          : await tx.user.findUniqueOrThrow({
              where: { id: userId },
              select: {
                name: true,
                email: true,
                emailVerified: true,
                createdAt: true,
              },
            });

      const updatedSettings =
        timezone !== undefined
          ? await tx.userSettings.upsert({
              where: { userId },
              create: { userId, timezone },
              update: { timezone },
              select: { timezone: true, updatedAt: true },
            })
          : await tx.userSettings.findUnique({
              where: { userId },
              select: { timezone: true, updatedAt: true },
            });

      return { updatedUser, updatedSettings };
    });

    return NextResponse.json({
      account: {
        name: result.updatedUser.name,
        email: result.updatedUser.email,
        emailVerified: result.updatedUser.emailVerified,
        createdAt: result.updatedUser.createdAt.toISOString(),
      },
      preferences: {
        timezone: result.updatedSettings?.timezone ?? "UTC",
        updatedAt: result.updatedSettings?.updatedAt.toISOString() ?? null,
      },
    });
  } catch (error) {
    if (error instanceof UnauthorizedError) {
      return NextResponse.json(
        { error: "Authentication required." },
        { status: 401 },
      );
    }
    console.error("[PATCH /api/settings] Unexpected error:", error);
    return NextResponse.json(
      { error: "Unable to save settings." },
      { status: 500 },
    );
  }
}
