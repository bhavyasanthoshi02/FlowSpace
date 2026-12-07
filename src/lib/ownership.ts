import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getServerSession } from "@/lib/session";

export class UnauthorizedError extends Error {
  constructor(message = "Authentication required.") {
    super(message);
    this.name = "UnauthorizedError";
  }
}

export class ForbiddenError extends Error {
  constructor(message = "You do not have access to this resource.") {
    super(message);
    this.name = "ForbiddenError";
  }
}

/**
 * Derives the authenticated user ID strictly from the server-side Better Auth
 * session. Never trust a client-supplied userId as proof of ownership.
 */
export async function requireAuthenticatedUserId(): Promise<string> {
  const session = await getServerSession();

  if (!session?.user?.id) {
    throw new UnauthorizedError();
  }

  return session.user.id;
}

/**
 * Verifies that a record's owner matches the authenticated user ID.
 */
export function assertUserOwnership(
  recordUserId: string,
  authenticatedUserId: string,
): void {
  if (recordUserId !== authenticatedUserId) {
    throw new ForbiddenError();
  }
}

/**
 * Runs a multi-record operation inside a Prisma transaction scoped to the
 * authenticated user derived from the server session.
 */
export async function withAuthenticatedTransaction<T>(
  operation: (tx: Prisma.TransactionClient, userId: string) => Promise<T>,
): Promise<T> {
  const userId = await requireAuthenticatedUserId();

  return prisma.$transaction((tx) => operation(tx, userId));
}
