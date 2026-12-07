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
  const [showSignOutModal, setShowSignOutModal] = useState(false);
  const [isSigningOut, setIsSigningOut] = useState(false);
  const [isDeletingAccount, setIsDeletingAccount] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);

  async function handleSignOut() {
    setIsSigningOut(true);
    setModalError(null);
    try {
      await signOut();
      setShowSignOutModal(false);
      onCloseMobile();
      router.replace("/sign-in");
      router.refresh();
    } catch {
      setModalError("Unable to sign out. Please try again.");
    } finally {
      setIsSigningOut(false);
    }
  }

  async function handleDeleteAccount() {
    setIsDeletingAccount(true);
    setModalError(null);
    try {
      const res = await fetch("/api/account", { method: "DELETE" });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(data.error ?? "Unable to delete account.");
      }
      await signOut().catch(() => undefined);
      setShowSignOutModal(false);
      onCloseMobile();
      router.replace("/sign-in");
      router.refresh();
    } catch (err) {
      setModalError(
        err instanceof Error ? err.message : "Unable to delete account.",
      );
    } finally {
      setIsDeletingAccount(false);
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
            title={
              isCollapsed
                ? `${APP_IDENTITY.name} — ${APP_IDENTITY.tagline}`
                : undefined
            }
          >
            <BrandMark size={32} />
            <div className={styles.brandText}>
              <span className={styles.brandName}>{APP_IDENTITY.name}</span>
              <span className={styles.brandTagline}>
                {APP_IDENTITY.tagline}
              </span>
            </div>
          </Link>

          <button
            type="button"
            className={styles.headerCollapseButton}
            onClick={onToggleCollapse}
            aria-label={isCollapsed ? "Expand sidebar" : "Collapse sidebar"}
            aria-expanded={!isCollapsed}
            title={isCollapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            {isCollapsed ? (
              <PanelLeftOpen size={16} strokeWidth={1.9} />
            ) : (
              <PanelLeftClose size={16} strokeWidth={1.9} />
            )}
          </button>

          <button
            type="button"
            className={styles.mobileCloseButton}
            onClick={onCloseMobile}
            aria-label="Close navigation menu"
          >
            <X size={19} strokeWidth={1.9} />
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
                        size={17}
                        strokeWidth={isActive ? 2.1 : 1.8}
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
            onClick={() => {
              setModalError(null);
              setShowSignOutModal(true);
            }}
            disabled={isSigningOut || isDeletingAccount}
            aria-label="Sign out"
            title={isCollapsed ? "Sign out" : undefined}
          >
            <LogOut size={16} strokeWidth={1.85} />
            <span className={styles.signOutLabel}>Sign out</span>
          </button>
        </div>
      </aside>

      {showSignOutModal ? (
        <div
          className={styles.modalBackdrop}
          onClick={() => {
            if (!isSigningOut && !isDeletingAccount) {
              setShowSignOutModal(false);
            }
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="signout-modal-title"
            className={styles.modal}
            onClick={(e) => e.stopPropagation()}
          >
            <div className={styles.modalHeader}>
              <h2 id="signout-modal-title" className={styles.modalTitle}>
                Leaving Flowspace?
              </h2>
              <button
                type="button"
                className={styles.modalClose}
                aria-label="Close dialog"
                disabled={isSigningOut || isDeletingAccount}
                onClick={() => setShowSignOutModal(false)}
              >
                <X size={16} />
              </button>
            </div>

            <p className={styles.modalDesc}>
              Choose whether to just sign out of your session or permanently
              delete your Flowspace account and all saved data.
            </p>

            {modalError ? (
              <div role="alert" className={styles.modalError}>
                {modalError}
              </div>
            ) : null}

            <div className={styles.modalActions}>
              <button
                type="button"
                className={styles.modalPrimary}
                disabled={isSigningOut || isDeletingAccount}
                onClick={handleSignOut}
              >
                {isSigningOut ? "Signing out..." : "Just Sign Out"}
              </button>
              <button
                type="button"
                className={styles.modalDanger}
                disabled={isSigningOut || isDeletingAccount}
                onClick={handleDeleteAccount}
              >
                {isDeletingAccount ? "Deleting account..." : "Delete Account"}
              </button>
              <button
                type="button"
                className={styles.modalCancel}
                disabled={isSigningOut || isDeletingAccount}
                onClick={() => setShowSignOutModal(false)}
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
