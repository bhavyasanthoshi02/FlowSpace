"use client";

import { useLocalTime } from "@/hooks/useLocalTime";
import styles from "./DashboardOverview.module.css";

export function DashboardOverview() {
  const { greeting, formattedDate, quote, isReady } = useLocalTime();

  return (
    <section className={styles.hero} aria-label="Daily overview">
      <div className={styles.dateRow}>
        <span className={styles.dateDot} aria-hidden="true" />
        <time className={styles.date}>
          {isReady ? formattedDate : "Loading date..."}
        </time>
      </div>

      <h1 className={styles.greeting}>{greeting}</h1>

      <blockquote className={styles.quoteBlock}>
        <p className={styles.quoteText}>&ldquo;{quote.text}&rdquo;</p>
        <footer className={styles.quoteAuthor}>— {quote.author}</footer>
      </blockquote>
    </section>
  );
}
