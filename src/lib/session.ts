import { cache } from "react";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth, type AuthSession } from "@/lib/auth";

export const getServerSession = cache(
  async (): Promise<AuthSession | null> => {
    const session = await auth.api.getSession({
      headers: await headers(),
    });

    return session;
  },
);

export async function requireServerSession(): Promise<AuthSession> {
  const session = await getServerSession();

  if (!session) {
    redirect("/sign-in");
  }

  return session;
}
