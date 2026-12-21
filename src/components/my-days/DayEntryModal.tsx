"use client";

import { useEffect, useState } from "react";
import { X, Trash2 } from "lucide-react";
import type { DailyMoodEntryDTO } from "@/lib/my-days/service";
import type { MoodLevelValue } from "@/lib/my-days/validation";
import { MoodFaceIcon } from "@/components/my-days/ScrapbookDoodles";
import styles from "./DayEntryModal.module.css";

export interface MoodOption {
  value: MoodLevelValue;
  label: string;
  hex: string;
}

export const MOOD_OPTIONS: readonly MoodOption[] = [
  { value: "GREAT", label: "Great", hex: "#C9DEC9" },
  { value: "HAPPY", label: "Happy", hex: "#FAD9C5" },
  { value: "OKAY", label: "Okay", hex: "#F3E8B8" },
  { value: "SAD", label: "Sad", hex: "#DCCFEA" },
] as const;

const SATISFACTION_LABELS: Record<number, string> = {
  1: "Tough day",
  2: "Below expectations",
  3: "Steady progress",
  4: "Productive & good",
  5: "Deeply fulfilling",
};

interface DayEntryModalProps {
  entryDate: string;
  entry: DailyMoodEntryDTO | null;
  isSaving: boolean;
  onClose: () => void;
  onSave: (payload: {
    mood: MoodLevelValue | null;
    satisfaction: number | null;
    reflection: string | null;
  }) => void;
  onClearDay: () => void;
}

function formatReadableDate(entryDate: string): string {
  const [y = 2026, m = 1, d = 1] = entryDate.split("-").map(Number);
  const date = new Date(y, m - 1, d);
  return date.toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  });
}

export function DayEntryModal({
  entryDate,
  entry,
  isSaving,
  onClose,
  onSave,
  onClearDay,
}: DayEntryModalProps) {
  const [mood, setMood] = useState<MoodLevelValue | null>(entry?.mood ?? null);
  const [satisfaction, setSatisfaction] = useState<number | null>(
    entry?.satisfaction ?? null,
  );
  const [reflection, setReflection] = useState<string>(entry?.reflection ?? "");

  useEffect(() => {
    setMood(entry?.mood ?? null);
    setSatisfaction(entry?.satisfaction ?? null);
    setReflection(entry?.reflection ?? "");
  }, [entryDate, entry]);

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        onClose();
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  const hasAnyContent =
    mood !== null || satisfaction !== null || reflection.trim().length > 0;

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    onSave({
      mood,
      satisfaction,
      reflection: reflection.trim().length > 0 ? reflection.trim() : null,
    });
  }

  return (
    <div
      className={styles.backdrop}
      role="dialog"
      aria-modal="true"
      aria-labelledby="day-entry-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className={styles.sheet}>
        <div className={styles.header}>
          <div>
            <span className={styles.eyebrow}>Daily Journal</span>
            <h2 id="day-entry-modal-title" className={styles.title}>
              {formatReadableDate(entryDate)}
            </h2>
          </div>
          <button
            type="button"
            className={styles.closeBtn}
            onClick={onClose}
            aria-label="Close journal entry"
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className={styles.form}>
          {/* Mood section */}
          <div className={styles.section}>
            <div className={styles.sectionHeader}>
              <label className={styles.sectionLabel}>Mood</label>
              {mood !== null && (
                <button
                  type="button"
                  className={styles.clearInlineBtn}
                  onClick={() => setMood(null)}
                >
                  Clear mood
                </button>
              )}
            </div>
            <div className={styles.moodGrid} role="radiogroup" aria-label="Mood">
              {MOOD_OPTIONS.map((option) => {
                const isSelected = mood === option.value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    role="radio"
                    aria-checked={isSelected}
                    className={`${styles.moodChoice} ${
                      isSelected ? styles.moodChoiceSelected : ""
                    }`}
                    onClick={() =>
                      setMood(isSelected ? null : option.value)
                    }
                  >
                    <span
                      className={styles.moodSwatch}
                      style={{ backgroundColor: option.hex }}
                    >
                      <MoodFaceIcon mood={option.value} />
                    </span>
                    <span className={styles.moodText}>{option.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Work Satisfaction section (separate from mood) */}
          <div className={styles.section}>
            <div className={styles.sectionHeader}>
              <label className={styles.sectionLabel}>Work Satisfaction</label>
              {satisfaction !== null && (
                <button
                  type="button"
                  className={styles.clearInlineBtn}
                  onClick={() => setSatisfaction(null)}
                >
                  Clear rating
                </button>
              )}
            </div>
            <div className={styles.satisfactionRow}>
              <div
                className={styles.dotsGroup}
                role="radiogroup"
                aria-label="Work satisfaction rating from 1 to 5"
              >
                {[1, 2, 3, 4, 5].map((rating) => {
                  const isFilled =
                    satisfaction !== null && rating <= satisfaction;
                  const isExact = satisfaction === rating;
                  return (
                    <button
                      key={rating}
                      type="button"
                      role="radio"
                      aria-checked={isExact}
                      aria-label={`${rating} out of 5 — ${SATISFACTION_LABELS[rating]}`}
                      className={`${styles.dotButton} ${
                        isFilled ? styles.dotButtonFilled : ""
                      } ${isExact ? styles.dotButtonExact : ""}`}
                      onClick={() =>
                        setSatisfaction(isExact ? null : rating)
                      }
                    >
                      <span className={styles.dotNumber}>{rating}</span>
                    </button>
                  );
                })}
              </div>
              <span className={styles.satisfactionCaption}>
                {satisfaction !== null
                  ? `${satisfaction}/5 · ${SATISFACTION_LABELS[satisfaction]}`
                  : "Not rated"}
              </span>
            </div>
          </div>

          {/* Reflection section */}
          <div className={styles.section}>
            <div className={styles.sectionHeader}>
              <label
                htmlFor="day-reflection-input"
                className={styles.sectionLabel}
              >
                Daily Reflection
              </label>
              <span className={styles.optionalTag}>Optional</span>
            </div>
            <textarea
              id="day-reflection-input"
              className={styles.textarea}
              rows={4}
              maxLength={2000}
              value={reflection}
              onChange={(e) => setReflection(e.target.value)}
              placeholder="A small note about how your day went, what you finished, or what felt good..."
            />
          </div>

          {/* Actions */}
          <div className={styles.footer}>
            {entry !== null ? (
              <button
                type="button"
                className={styles.deleteBtn}
                onClick={onClearDay}
                disabled={isSaving}
              >
                <Trash2 size={15} />
                <span>Clear day</span>
              </button>
            ) : (
              <span />
            )}

            <div className={styles.footerRight}>
              <button
                type="button"
                className={styles.cancelBtn}
                onClick={onClose}
                disabled={isSaving}
              >
                Cancel
              </button>
              <button
                type="submit"
                className={styles.saveBtn}
                disabled={isSaving}
              >
                {isSaving
                  ? "Saving..."
                  : hasAnyContent
                    ? "Save Entry"
                    : "Save (Empty)"}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
