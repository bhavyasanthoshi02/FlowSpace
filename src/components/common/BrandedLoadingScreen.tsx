import { BrandMark } from "@/components/common/BrandMark";
import { APP_IDENTITY } from "@/constants/navigation";
import styles from "./BrandedLoadingScreen.module.css";

interface BrandedLoadingScreenProps {
  status?: string;
  error?: string | null;
  onRetry?: () => void;
}

export function BrandedLoadingScreen({
  status = "Preparing your workspace",
  error = null,
  onRetry,
}: BrandedLoadingScreenProps) {
  return (
    <div
      className={styles.screen}
      role={error ? "alert" : "status"}
      aria-live="polite"
    >
      <div className={styles.center}>
        <div className={styles.logoWrap} aria-hidden="true">
          <BrandMark size={48} />
        </div>

        <h1 className={styles.wordmark}>{APP_IDENTITY.name}</h1>
        <p className={styles.tagline}>{APP_IDENTITY.tagline}</p>

        {error ? (
          <div className={styles.errorBox}>
            <p className={styles.errorText}>{error}</p>
            {onRetry ? (
              <button
                type="button"
                className={styles.retryButton}
                onClick={onRetry}
              >
                Try again
              </button>
            ) : null}
          </div>
        ) : (
          <>
            <div className={styles.track} aria-hidden="true">
              <div className={styles.bar} />
            </div>
            <p className={styles.status}>{status}</p>
          </>
        )}
      </div>
    </div>
  );
}
