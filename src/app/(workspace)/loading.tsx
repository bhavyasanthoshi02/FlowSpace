import styles from "./loading.module.css";

export default function WorkspaceLoading() {
  return (
    <div className={styles.wrapper} aria-label="Loading page" role="status">
      <div className={styles.headerBlock}>
        <div className={styles.titleSkeleton} />
        <div className={styles.subtitleSkeleton} />
      </div>
      <div className={styles.stripSkeleton} />
      <div className={styles.grid}>
        <div className={styles.panelSkeleton} />
        <div className={styles.panelSkeleton} />
      </div>
    </div>
  );
}
