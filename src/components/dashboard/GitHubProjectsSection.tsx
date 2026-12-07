import Link from "next/link";
import { ArrowRight, FolderGit2 } from "lucide-react";
import styles from "./GitHubProjectsSection.module.css";

export function GitHubProjectsSection() {
  return (
    <section className={styles.section} aria-labelledby="github-projects-heading">
      <div className={styles.sectionHeader}>
        <div className={styles.titleGroup}>
          <h2 id="github-projects-heading" className={styles.heading}>
            GitHub Projects
          </h2>
          <p className={styles.subtitle}>
            Your connected repositories and project documentation.
          </p>
        </div>

        <Link href="/projects" className={styles.viewAllLink}>
          <span>View all projects</span>
          <ArrowRight size={16} strokeWidth={1.9} aria-hidden="true" />
        </Link>
      </div>

      <div className={styles.emptyState}>
        <div className={styles.iconWrap} aria-hidden="true">
          <FolderGit2 size={22} strokeWidth={1.75} />
        </div>
        <div className={styles.emptyCopy}>
          <h3 className={styles.emptyTitle}>No GitHub projects connected yet</h3>
          <p className={styles.emptyDescription}>
            Your repositories will appear here once GitHub integration is
            connected in a later phase.
          </p>
        </div>
      </div>
    </section>
  );
}
