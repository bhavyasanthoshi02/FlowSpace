"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { LogOut, PanelLeftClose, PanelLeftOpen, X } from "lucide-react";
import { BrandMark } from "@/components/common/BrandMark";
import { NavIcon } from "@/components/common/NavIcon";
import { APP_IDENTITY, NAVIGATION_ITEMS } from "@/constants/navigation";
import { signOut } from "@/lib/auth-client";
import styles from "./Sidebar.module.css";

interface SidebarUser {
  name: string;
  email: string;
}

interface SidebarProps {
  user: SidebarUser;
  isCollapsed: boolean;
  onToggleCollapse: () => void;
  isMobileOpen: boolean;
  onCloseMobile: () => void;
}

export function Sidebar({
  user,
  isCollapsed,
  onToggleCollapse,
  isMobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [isSigningOut, setIsSigningOut] = useState(false);

  async function handleSignOut() {
    setIsSigningOut(true);
    try {
      await signOut();
      onCloseMobile();
      router.replace("/sign-in");
      router.refresh();
    } finally {
      setIsSigningOut(false);
    }
  }

  return (
    <>
      {isMobileOpen ? (
        <div
          className={styles.backdrop}
          onClick={onCloseMobile}
          aria-hidden="true"
        />
      ) : null}

      <aside
        className={[
          styles.sidebar,
          isCollapsed ? styles.collapsed : "",
          isMobileOpen ? styles.mobileOpen : "",
        ]
          .filter(Boolean)
          .join(" ")}
        aria-label="Primary navigation"
      >
        <div className={styles.brandRow}>
          <Link
            href="/dashboard"
            className={styles.brandLink}
            onClick={onCloseMobile}
            title={isCollapsed ? `${APP_IDENTITY.name} — ${APP_IDENTITY.tagline}` : undefined}
          >
            <BrandMark size={34} />
            <div className={styles.brandText}>
              <span className={styles.brandName}>{APP_IDENTITY.name}</span>
              <span className={styles.brandTagline}>
                {APP_IDENTITY.tagline}
              </span>
            </div>
          </Link>

          <button
            type="button"
            className={styles.mobileCloseButton}
            onClick={onCloseMobile}
            aria-label="Close navigation menu"
          >
            <X size={20} strokeWidth={1.85} />
          </button>
        </div>

        <nav className={styles.nav} aria-label="Workspace modules">
          <ul className={styles.navList}>
            {NAVIGATION_ITEMS.map((item) => {
              const isActive =
                pathname === item.href ||
                (item.href !== "/" && pathname.startsWith(`${item.href}/`));

              return (
                <li key={item.id} className={styles.navItem}>
                  <Link
                    href={item.href}
                    className={[
                      styles.navLink,
                      isActive ? styles.navLinkActive : "",
                    ]
                      .filter(Boolean)
                      .join(" ")}
                    aria-current={isActive ? "page" : undefined}
                    title={isCollapsed ? item.label : undefined}
                    onClick={onCloseMobile}
                  >
                    <span className={styles.iconSlot} aria-hidden="true">
                      <NavIcon
                        name={item.icon}
                        size={18}
                        strokeWidth={isActive ? 2.1 : 1.75}
                      />
                    </span>
                    <span className={styles.navLabel}>{item.label}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>

        <div className={styles.footer}>
          <div className={styles.userRow} title={`${user.name} (${user.email})`}>
            <span className={styles.userName}>{user.name}</span>
            <span className={styles.userEmail}>{user.email}</span>
          </div>

          <button
            type="button"
            className={styles.signOutButton}
            onClick={handleSignOut}
            disabled={isSigningOut}
            aria-label="Sign out"
            title={isCollapsed ? "Sign out" : undefined}
          >
            <LogOut size={18} strokeWidth={1.8} />
            <span className={styles.collapseLabel}>
              {isSigningOut ? "Signing out..." : "Sign out"}
            </span>
          </button>

          <button
            type="button"
            className={styles.collapseButton}
            onClick={onToggleCollapse}
            aria-label={isCollapsed ? "Expand sidebar" : "Collapse sidebar"}
            aria-expanded={!isCollapsed}
            title={isCollapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            {isCollapsed ? (
              <PanelLeftOpen size={18} strokeWidth={1.8} />
            ) : (
              <>
                <PanelLeftClose size={18} strokeWidth={1.8} />
                <span className={styles.collapseLabel}>Collapse</span>
              </>
            )}
          </button>
        </div>
      </aside>
    </>
  );
}
