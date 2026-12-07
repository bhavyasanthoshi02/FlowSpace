"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { CheckCircle2, Link2, Unlink } from "lucide-react";
import styles from "./GoogleDriveSettings.module.css";

interface DriveStatus {
  connected: boolean;
  googleEmail: string | null;
  scope: string | null;
  updatedAt: string | null;
}

const CALLBACK_MESSAGES: Readonly<
  Record<string, { type: "success" | "error"; text: string }>
> = {
  connected: {
    type: "success",
    text: "Google Drive connected. Your private Flowspace folder is ready.",
  },
  denied: {
    type: "error",
    text: "Google Drive connection was cancelled before authorization completed.",
  },
  invalid_state: {
    type: "error",
    text: "Security verification failed while connecting Google Drive. Please try again.",
  },
  error: {
    type: "error",
    text: "Unable to complete Google Drive connection. Please try again.",
  },
};

export function GoogleDriveSettings() {
  const searchParams = useSearchParams();
  const [status, setStatus] = useState<DriveStatus | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isDisconnecting, setIsDisconnecting] = useState(false);
  const [confirmDisconnect, setConfirmDisconnect] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  useEffect(() => {
    const driveParam = searchParams.get("drive");
    if (driveParam && CALLBACK_MESSAGES[driveParam]) {
      setFeedback(CALLBACK_MESSAGES[driveParam] ?? null);
    }
  }, [searchParams]);

  useEffect(() => {
    let active = true;

    async function loadStatus() {
      try {
        const res = await fetch("/api/integrations/google-drive/status");
        if (!res.ok) {
          throw new Error("Unable to load Google Drive status.");
        }
        const data = (await res.json()) as DriveStatus;
        if (active) {
          setStatus(data);
        }
      } catch {
        if (active) {
          setFeedback({
            type: "error",
            text: "Could not check Google Drive connection status.",
          });
        }
      } finally {
        if (active) {
          setIsLoading(false);
        }
      }
    }

    void loadStatus();
    return () => {
      active = false;
    };
  }, []);

  async function handleDisconnect() {
    setIsDisconnecting(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/integrations/google-drive/disconnect", {
        method: "POST",
      });
      if (!res.ok) {
        throw new Error("Disconnect failed.");
      }
      setStatus({
        connected: false,
        googleEmail: null,
        scope: null,
        updatedAt: null,
      });
      setConfirmDisconnect(false);
      setFeedback({
        type: "success",
        text: "Google Drive has been disconnected. Your Flowspace login is unaffected.",
      });
    } catch {
      setFeedback({
        type: "error",
        text: "Unable to disconnect Google Drive. Please try again.",
      });
    } finally {
      setIsDisconnecting(false);
    }
  }

  return (
    <div className={styles.wrapper} aria-label="Google Drive integration">
      {feedback ? (
        <div
          role={feedback.type === "error" ? "alert" : "status"}
          className={
            feedback.type === "error"
              ? styles.bannerError
              : styles.bannerSuccess
          }
        >
          {feedback.text}
        </div>
      ) : null}

      <div className={styles.row}>
        <div className={styles.labelCol}>
          <span className={styles.label}>Status</span>
          <span className={styles.hint}>
            Separate from your Flowspace account login.
          </span>
        </div>
        <div className={styles.controlCol}>
          {isLoading ? (
            <span className={styles.muted}>Checking connection...</span>
          ) : status?.connected ? (
            <span className={styles.badgeConnected}>
              <CheckCircle2 size={13} strokeWidth={2.2} aria-hidden="true" />
              Connected
            </span>
          ) : (
            <span className={styles.badgeDisconnected}>Not connected</span>
          )}
        </div>
      </div>

      {!isLoading && status?.connected ? (
        <>
          <div className={styles.row}>
            <div className={styles.labelCol}>
              <span className={styles.label}>Connected account</span>
            </div>
            <div className={styles.controlCol}>
              <span className={styles.value}>
                {status.googleEmail ?? "Connected Google account"}
              </span>
            </div>
          </div>

          <div className={styles.row}>
            <div className={styles.labelCol}>
              <span className={styles.label}>Access scope</span>
            </div>
            <div className={styles.controlCol}>
              <span className={styles.value}>
                Private Flowspace files only (drive.file)
              </span>
            </div>
          </div>

          <div className={styles.row}>
            <div className={styles.labelCol}>
              <span className={styles.label}>Connection</span>
              <span className={styles.hint}>
                Disconnecting stops new uploads without affecting your login.
              </span>
            </div>
            <div className={styles.controlCol}>
              {confirmDisconnect ? (
                <div className={styles.confirmBox}>
                  <span>Disconnect Google Drive from Flowspace?</span>
                  <div className={styles.actions}>
                    <button
                      type="button"
                      className={styles.dangerButton}
                      onClick={handleDisconnect}
                      disabled={isDisconnecting}
                    >
                      <Unlink size={14} aria-hidden="true" />
                      {isDisconnecting
                        ? "Disconnecting..."
                        : "Confirm disconnect"}
                    </button>
                    <button
                      type="button"
                      className={styles.secondaryButton}
                      onClick={() => setConfirmDisconnect(false)}
                      disabled={isDisconnecting}
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              ) : (
                <div className={styles.actions}>
                  <button
                    type="button"
                    className={styles.secondaryButton}
                    onClick={() => setConfirmDisconnect(true)}
                  >
                    <Unlink size={14} aria-hidden="true" />
                    Disconnect Google Drive
                  </button>
                </div>
              )}
            </div>
          </div>
        </>
      ) : !isLoading ? (
        <div className={styles.row}>
          <div className={styles.labelCol}>
            <span className={styles.label}>Connect storage</span>
            <span className={styles.hint}>
              Upload, preview, and download private documents in Resource
              Library.
            </span>
          </div>
          <div className={styles.controlCol}>
            <div className={styles.actions}>
              <a
                href="/api/integrations/google-drive/connect"
                className={styles.primaryButton}
              >
                <Link2 size={14} aria-hidden="true" />
                Connect Google Drive
              </a>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
