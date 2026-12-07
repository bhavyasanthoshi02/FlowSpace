import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import { BrandMark } from "@/components/common/BrandMark";
import { APP_IDENTITY } from "@/constants/navigation";
import { getServerSession } from "@/lib/session";
import styles from "./AuthLayout.module.css";

interface AuthLayoutProps {
  children: ReactNode;
}

export default async function AuthLayout({ children }: AuthLayoutProps) {
  const session = await getServerSession();

  if (session) {
    redirect("/dashboard");
  }

  return (
    <div className={styles.page}>
      <main className={styles.container}>
        <div className={styles.brand}>
          <BrandMark size={42} />
          <div className={styles.brandText}>
            <span className={styles.brandName}>{APP_IDENTITY.name}</span>
            <span className={styles.brandTagline}>{APP_IDENTITY.tagline}</span>
          </div>
        </div>
        {children}
      </main>
    </div>
  );
}
