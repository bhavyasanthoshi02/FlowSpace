"use client";

import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  HardDrive,
  Info,
  LogOut,
  Shield,
  Sliders,
  User,
} from "lucide-react";
import { authClient, signOut } from "@/lib/auth-client";
import { GoogleDriveSettings } from "./GoogleDriveSettings";
import styles from "./SettingsWorkspace.module.css";

interface SettingsPayload {
  account: {
    name: string;
    email: string;
    emailVerified: boolean;
    createdAt: string;
  };
  preferences: {
    timezone: string;
    updatedAt: string | null;
  };
  security: {
    hasPasswordAccount: boolean;
    activeSessions: number;
  };
}

type SettingsSection = "account" | "preferences" | "drive" | "security" | "about";

const NAV_ITEMS: Array<{
  id: SettingsSection;
  label: string;
  icon: typeof User;
}> = [
  { id: "account", label: "Account", icon: User },
  { id: "preferences", label: "Preferences", icon: Sliders },
  { id: "drive", label: "Google Drive", icon: HardDrive },
  { id: "security", label: "Security", icon: Shield },
  { id: "about", label: "About", icon: Info },
];

const COMMON_TIMEZONES = [
  "UTC",
  "Asia/Kolkata",
  "America/New_York",
  "America/Chicago",
  "America/Denver",
  "America/Los_Angeles",
  "Europe/London",
  "Europe/Berlin",
  "Asia/Singapore",
  "Asia/Tokyo",
  "Australia/Sydney",
];

function formatDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString([], {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
}

export function SettingsWorkspace() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();
  const [activeSection, setActiveSection] = useState<SettingsSection>(() =>
    searchParams.get("drive") ? "drive" : "account",
  );

  const [nameInput, setNameInput] = useState("");
  const [accountMsg, setAccountMsg] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const [timezoneInput, setTimezoneInput] = useState("UTC");
  const [prefMsg, setPrefMsg] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [securityMsg, setSecurityMsg] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);
  const [isChangingPassword, setIsChangingPassword] = useState(false);
  const [confirmSignOut, setConfirmSignOut] = useState(false);
  const [isSigningOut, setIsSigningOut] = useState(false);

  const { data, isLoading, isError } = useQuery<SettingsPayload>({
    queryKey: ["user-settings"],
    queryFn: async () => {
      const res = await fetch("/api/settings");
      const payload = (await res.json()) as SettingsPayload & {
        error?: string;
      };
      if (!res.ok) {
        throw new Error(payload.error ?? "Unable to load settings.");
      }
      return payload;
    },
  });

  useEffect(() => {
    if (data) {
      setNameInput(data.account.name);
      setTimezoneInput(data.preferences.timezone);
    }
  }, [data]);

  const updateSettingsMutation = useMutation({
    mutationFn: async (patch: { name?: string; timezone?: string }) => {
      const res = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      const payload = (await res.json()) as { error?: string };
      if (!res.ok) {
        throw new Error(payload.error ?? "Unable to save settings.");
      }
      return patch;
    },
    onSuccess: (patch) => {
      void queryClient.invalidateQueries({ queryKey: ["user-settings"] });
      void queryClient.invalidateQueries({ queryKey: ["dashboard-overview"] });
      if (patch.name !== undefined) {
        setAccountMsg({ type: "success", text: "Display name updated." });
      }
      if (patch.timezone !== undefined) {
        setPrefMsg({ type: "success", text: "Timezone preference saved." });
      }
    },
    onError: (err: Error, patch) => {
      if (patch.name !== undefined) {
        setAccountMsg({ type: "error", text: err.message });
      }
      if (patch.timezone !== undefined) {
        setPrefMsg({ type: "error", text: err.message });
      }
    },
  });

  async function handlePasswordChange(e: React.FormEvent) {
    e.preventDefault();
    setSecurityMsg(null);
    if (newPassword.length < 8) {
      setSecurityMsg({
        type: "error",
        text: "New password must be at least 8 characters.",
      });
      return;
    }
    if (newPassword !== confirmPassword) {
      setSecurityMsg({
        type: "error",
        text: "New passwords do not match.",
      });
      return;
    }

    setIsChangingPassword(true);
    try {
      const res = await authClient.changePassword({
        currentPassword,
        newPassword,
        revokeOtherSessions: true,
      });
      if (res.error) {
        setSecurityMsg({
          type: "error",
          text: res.error.message ?? "Unable to change password.",
        });
      } else {
        setCurrentPassword("");
        setNewPassword("");
        setConfirmPassword("");
        setSecurityMsg({
          type: "success",
          text: "Password updated and other sessions signed out.",
        });
      }
    } catch {
      setSecurityMsg({
        type: "error",
        text: "Unable to change password. Please try again.",
      });
    } finally {
      setIsChangingPassword(false);
    }
  }

  async function handleSignOut() {
    setIsSigningOut(true);
    try {
      await signOut();
      router.push("/sign-in");
      router.refresh();
    } finally {
      setIsSigningOut(false);
    }
  }

  const timezoneOptions = COMMON_TIMEZONES.includes(timezoneInput)
    ? COMMON_TIMEZONES
    : [timezoneInput, ...COMMON_TIMEZONES];

  const isNameDirty = data ? nameInput.trim() !== data.account.name : false;
  const isTimezoneDirty = data
    ? timezoneInput !== data.preferences.timezone
    : false;

  const initial = (data?.account.name || data?.account.email || "F")
    .trim()
    .charAt(0)
    .toUpperCase();

  return (
    <div className={styles.shell}>
      <nav className={styles.nav} aria-label="Settings sections">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              className={[
                styles.navItem,
                activeSection === item.id ? styles.navItemActive : "",
              ]
                .filter(Boolean)
                .join(" ")}
              onClick={() => setActiveSection(item.id)}
            >
              <Icon size={15} strokeWidth={1.9} />
              {item.label}
            </button>
          );
        })}
      </nav>

      <div className={styles.content}>
        {isError ? (
          <div role="alert" className={styles.bannerError}>
            Unable to load account settings. Please refresh the page.
          </div>
        ) : null}

        {activeSection === "account" ? (
          <section className={styles.section} aria-labelledby="settings-account">
            <div className={styles.sectionHeader}>
              <h2 id="settings-account" className={styles.sectionTitle}>
                Account
              </h2>
              <p className={styles.sectionDesc}>
                Your personal identity and profile information in Flowspace.
              </p>
            </div>

            {accountMsg ? (
              <div
                role={accountMsg.type === "error" ? "alert" : "status"}
                className={
                  accountMsg.type === "error"
                    ? styles.bannerError
                    : styles.bannerSuccess
                }
              >
                {accountMsg.text}
              </div>
            ) : null}

            <div className={styles.profileStrip}>
              <div className={styles.avatar} aria-hidden="true">
                {initial}
              </div>
              <div className={styles.profileMeta}>
                <span className={styles.profileName}>
                  {isLoading ? "Loading..." : (data?.account.name ?? "—")}
                </span>
                <span className={styles.profileEmail}>
                  {data?.account.email ?? ""}
                </span>
              </div>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                setAccountMsg(null);
                if (!nameInput.trim()) return;
                updateSettingsMutation.mutate({ name: nameInput.trim() });
              }}
            >
              <div className={styles.row}>
                <div className={styles.rowLabelCol}>
                  <label htmlFor="settings-name" className={styles.rowLabel}>
                    Display name
                  </label>
                  <span className={styles.rowHint}>
                    Shown in your Dashboard greeting and workspace header.
                  </span>
                </div>
                <div className={styles.rowControlCol}>
                  <input
                    id="settings-name"
                    type="text"
                    className={styles.input}
                    value={nameInput}
                    disabled={isLoading}
                    onChange={(e) => setNameInput(e.target.value)}
                  />
                  <div className={styles.actions}>
                    <button
                      type="submit"
                      className={styles.primaryButton}
                      disabled={
                        !isNameDirty ||
                        updateSettingsMutation.isPending ||
                        isLoading
                      }
                    >
                      Save changes
                    </button>
                    {isNameDirty ? (
                      <button
                        type="button"
                        className={styles.secondaryButton}
                        onClick={() => {
                          if (data) setNameInput(data.account.name);
                          setAccountMsg(null);
                        }}
                      >
                        Cancel
                      </button>
                    ) : null}
                  </div>
                </div>
              </div>
            </form>

            <div className={styles.row}>
              <div className={styles.rowLabelCol}>
                <span className={styles.rowLabel}>Email address</span>
                <span className={styles.rowHint}>
                  Used to sign in to your Flowspace account.
                </span>
              </div>
              <div className={styles.rowControlCol}>
                <span className={styles.readOnlyValue}>
                  {data?.account.email ?? "—"}
                </span>
                {data ? (
                  <span
                    className={
                      data.account.emailVerified
                        ? styles.statusPill
                        : styles.statusPillMuted
                    }
                  >
                    {data.account.emailVerified ? "Verified" : "Unverified"}
                  </span>
                ) : null}
              </div>
            </div>

            {data ? (
              <div className={styles.row}>
                <div className={styles.rowLabelCol}>
                  <span className={styles.rowLabel}>Member since</span>
                </div>
                <div className={styles.rowControlCol}>
                  <span className={styles.readOnlyValue}>
                    {formatDate(data.account.createdAt)}
                  </span>
                </div>
              </div>
            ) : null}
          </section>
        ) : null}

        {activeSection === "preferences" ? (
          <section
            className={styles.section}
            aria-labelledby="settings-preferences"
          >
            <div className={styles.sectionHeader}>
              <h2 id="settings-preferences" className={styles.sectionTitle}>
                Preferences
              </h2>
              <p className={styles.sectionDesc}>
                Customize how Flowspace aligns with your local schedule.
              </p>
            </div>

            {prefMsg ? (
              <div
                role={prefMsg.type === "error" ? "alert" : "status"}
                className={
                  prefMsg.type === "error"
                    ? styles.bannerError
                    : styles.bannerSuccess
                }
              >
                {prefMsg.text}
              </div>
            ) : null}

            <form
              onSubmit={(e) => {
                e.preventDefault();
                setPrefMsg(null);
                updateSettingsMutation.mutate({ timezone: timezoneInput });
              }}
            >
              <div className={styles.row}>
                <div className={styles.rowLabelCol}>
                  <label htmlFor="settings-timezone" className={styles.rowLabel}>
                    Timezone
                  </label>
                  <span className={styles.rowHint}>
                    Saved to your workspace settings for consistent scheduling.
                  </span>
                </div>
                <div className={styles.rowControlCol}>
                  <select
                    id="settings-timezone"
                    className={styles.select}
                    value={timezoneInput}
                    disabled={isLoading}
                    onChange={(e) => setTimezoneInput(e.target.value)}
                  >
                    {timezoneOptions.map((tz) => (
                      <option key={tz} value={tz}>
                        {tz}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    className={styles.textButton}
                    onClick={() => {
                      const browserTz =
                        Intl.DateTimeFormat().resolvedOptions().timeZone;
                      if (browserTz) setTimezoneInput(browserTz);
                    }}
                  >
                    Detect browser timezone
                  </button>
                  <div className={styles.actions}>
                    <button
                      type="submit"
                      className={styles.primaryButton}
                      disabled={
                        !isTimezoneDirty ||
                        updateSettingsMutation.isPending ||
                        isLoading
                      }
                    >
                      Save preference
                    </button>
                    {isTimezoneDirty ? (
                      <button
                        type="button"
                        className={styles.secondaryButton}
                        onClick={() => {
                          if (data) setTimezoneInput(data.preferences.timezone);
                          setPrefMsg(null);
                        }}
                      >
                        Cancel
                      </button>
                    ) : null}
                  </div>
                </div>
              </div>
            </form>
          </section>
        ) : null}

        {activeSection === "drive" ? (
          <section className={styles.section} aria-labelledby="settings-drive">
            <div className={styles.sectionHeader}>
              <h2 id="settings-drive" className={styles.sectionTitle}>
                Google Drive
              </h2>
              <p className={styles.sectionDesc}>
                Store private study documents and resources in your dedicated
                Flowspace Drive folder.
              </p>
            </div>
            <GoogleDriveSettings />
          </section>
        ) : null}

        {activeSection === "security" ? (
          <section
            className={styles.section}
            aria-labelledby="settings-security"
          >
            <div className={styles.sectionHeader}>
              <h2 id="settings-security" className={styles.sectionTitle}>
                Security
              </h2>
              <p className={styles.sectionDesc}>
                Manage your authentication credentials and active sessions.
              </p>
            </div>

            {securityMsg ? (
              <div
                role={securityMsg.type === "error" ? "alert" : "status"}
                className={
                  securityMsg.type === "error"
                    ? styles.bannerError
                    : styles.bannerSuccess
                }
              >
                {securityMsg.text}
              </div>
            ) : null}

            {data ? (
              <>
                <div className={styles.row}>
                  <div className={styles.rowLabelCol}>
                    <span className={styles.rowLabel}>Sign-in method</span>
                  </div>
                  <div className={styles.rowControlCol}>
                    <span className={styles.readOnlyValue}>
                      {data.security.hasPasswordAccount
                        ? "Email & Password"
                        : "External Provider"}
                    </span>
                  </div>
                </div>

                <div className={styles.row}>
                  <div className={styles.rowLabelCol}>
                    <span className={styles.rowLabel}>Active sessions</span>
                    <span className={styles.rowHint}>
                      Devices currently signed in to your account.
                    </span>
                  </div>
                  <div className={styles.rowControlCol}>
                    <span className={styles.readOnlyValue}>
                      {data.security.activeSessions}
                    </span>
                  </div>
                </div>
              </>
            ) : null}

            {data?.security.hasPasswordAccount ? (
              <form onSubmit={handlePasswordChange}>
                <div className={styles.row}>
                  <div className={styles.rowLabelCol}>
                    <span className={styles.rowLabel}>Password</span>
                    <span className={styles.rowHint}>
                      Use at least 8 characters. Other sessions will be signed
                      out.
                    </span>
                  </div>
                  <div className={styles.rowControlCol}>
                    <div className={styles.passwordStack}>
                      <input
                        id="current-password"
                        type="password"
                        className={styles.input}
                        placeholder="Current password"
                        aria-label="Current password"
                        value={currentPassword}
                        onChange={(e) => setCurrentPassword(e.target.value)}
                        required
                      />
                      <input
                        id="new-password"
                        type="password"
                        className={styles.input}
                        placeholder="New password"
                        aria-label="New password"
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        minLength={8}
                        required
                      />
                      <input
                        id="confirm-password"
                        type="password"
                        className={styles.input}
                        placeholder="Confirm new password"
                        aria-label="Confirm new password"
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        minLength={8}
                        required
                      />
                    </div>
                    <div className={styles.actions}>
                      <button
                        type="submit"
                        className={styles.primaryButton}
                        disabled={isChangingPassword}
                      >
                        {isChangingPassword ? "Updating..." : "Update password"}
                      </button>
                    </div>
                  </div>
                </div>
              </form>
            ) : null}

            <div className={styles.row}>
              <div className={styles.rowLabelCol}>
                <span className={styles.rowLabel}>Sign out</span>
                <span className={styles.rowHint}>
                  End your current Flowspace session on this device.
                </span>
              </div>
              <div className={styles.rowControlCol}>
                {!confirmSignOut ? (
                  <div className={styles.actions}>
                    <button
                      type="button"
                      className={styles.dangerButton}
                      onClick={() => setConfirmSignOut(true)}
                    >
                      <LogOut size={14} />
                      Sign out
                    </button>
                  </div>
                ) : (
                  <div className={styles.confirmBox}>
                    <span>Are you sure you want to sign out?</span>
                    <div className={styles.actions}>
                      <button
                        type="button"
                        className={styles.dangerButton}
                        disabled={isSigningOut}
                        onClick={handleSignOut}
                      >
                        {isSigningOut ? "Signing out..." : "Confirm sign out"}
                      </button>
                      <button
                        type="button"
                        className={styles.secondaryButton}
                        disabled={isSigningOut}
                        onClick={() => setConfirmSignOut(false)}
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </section>
        ) : null}

        {activeSection === "about" ? (
          <section className={styles.section} aria-labelledby="settings-about">
            <div className={styles.sectionHeader}>
              <h2 id="settings-about" className={styles.sectionTitle}>
                About Flowspace
              </h2>
              <p className={styles.sectionDesc}>
                Application details and workspace information.
              </p>
            </div>

            <div className={styles.row}>
              <div className={styles.rowLabelCol}>
                <span className={styles.rowLabel}>Application</span>
              </div>
              <div className={styles.rowControlCol}>
                <span className={styles.readOnlyValue}>Flowspace</span>
              </div>
            </div>

            <div className={styles.row}>
              <div className={styles.rowLabelCol}>
                <span className={styles.rowLabel}>Version</span>
              </div>
              <div className={styles.rowControlCol}>
                <span className={styles.readOnlyValue}>0.1.0</span>
              </div>
            </div>

            <div className={styles.row}>
              <div className={styles.rowLabelCol}>
                <span className={styles.rowLabel}>Description</span>
              </div>
              <div className={styles.rowControlCol}>
                <span className={styles.readOnlyValue}>
                  Personal Academic &amp; Productivity Workspace
                </span>
              </div>
            </div>
          </section>
        ) : null}
      </div>
    </div>
  );
}
