import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

const cachedPrisma = globalForPrisma.prisma;
const isStaleClient =
  cachedPrisma !== undefined &&
  (typeof (cachedPrisma as unknown as Record<string, unknown>).codingProfile ===
    "undefined" ||
    typeof (cachedPrisma as unknown as Record<string, unknown>).hackathon ===
      "undefined" ||
    typeof (cachedPrisma as unknown as Record<string, unknown>).course ===
      "undefined" ||
    typeof (cachedPrisma as unknown as Record<string, unknown>).exam ===
      "undefined" ||
    typeof (cachedPrisma as unknown as Record<string, unknown>).dailyMoodEntry ===
      "undefined");

export const prisma =
  !cachedPrisma || isStaleClient
    ? new PrismaClient({
        log: process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"],
      })
    : cachedPrisma;

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}
