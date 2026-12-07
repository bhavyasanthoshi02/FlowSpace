"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { Menu } from "lucide-react";
import { BrandMark } from "@/components/common/BrandMark";
import { Sidebar } from "@/components/navigation/Sidebar";
import { APP_IDENTITY } from "@/constants/navigation";
import styles from "./AppShell.module.css";

interface AppShellUser {
  name: string;
  email: string;
}

interface AppShellProps {
  children: ReactNode;
  user: AppShellUser;
}

export function AppShell({ children, user }: AppShellProps) {
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [isMobileOpen, setIsMobileOpen] = useState(false);

  useEffect(() => {
    if (!isMobileOpen) {
      return;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsMobileOpen(false);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isMobileOpen]);

  return (
    <div className={styles.shell}>
      <Sidebar
        user={user}
        isCollapsed={isCollapsed}
        onToggleCollapse={() => setIsCollapsed((prev) => !prev)}
        isMobileOpen={isMobileOpen}
        onCloseMobile={() => setIsMobileOpen(false)}
      />

      <div className={styles.workspace}>
        <header className={styles.mobileHeader}>
          <button
            type="button"
            className={styles.menuButton}
            onClick={() => setIsMobileOpen(true)}
            aria-label="Open navigation menu"
            aria-expanded={isMobileOpen}
          >
            <Menu size={20} strokeWidth={1.85} />
          </button>

          <Link href="/dashboard" className={styles.mobileBrand}>
            <BrandMark size={28} />
            <span className={styles.mobileBrandName}>{APP_IDENTITY.name}</span>
          </Link>
        </header>

        <main className={styles.main}>
          <div className={styles.content}>{children}</div>
        </main>
      </div>
    </div>
  );
}
