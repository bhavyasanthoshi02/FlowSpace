"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, ChevronLeft, ChevronRight, Eraser, PenLine } from "lucide-react";
import type { DailyMoodEntryDTO } from "@/lib/my-days/service";
import type { MoodLevelValue } from "@/lib/my-days/validation";
import {
  CameraDoodle,
  ClothespinSvg,
  HangingStringSvg,
  HeadingRaysDoodle,
  HeartDoodle,
  MoodFaceIcon,
} from "@/components/my-days/ScrapbookDoodles";
import {
  DayEntryModal,
  MOOD_OPTIONS,
} from "@/components/my-days/DayEntryModal";
import styles from "./MyDaysWorkspace.module.css";

type ActiveBrush = MoodLevelValue | "CLEAR" | null;

interface MonthResponse {
  month: string;
  entries: DailyMoodEntryDTO[];
}

const MOOD_HEX_MAP: Record<MoodLevelValue, string> = {
  GREAT: "#C9DEC9",
  HAPPY: "#FAD9C5",
  OKAY: "#F3E8B8",
  SAD: "#DCCFEA",
};

const MOOD_LABEL_MAP: Record<MoodLevelValue, string> = {
  GREAT: "Great",
  HAPPY: "Happy",
  OKAY: "Okay",
  SAD: "Sad",
};

// Deterministic handmade paper tilt angles (degrees) for days 1..31
const CARD_TILTS = [
  6.5, -5.5, 4.2, -6.2, 3.8, -6.8,
  -5.4, 5.8, -4.6, 5.2, -5.8, 6.2,
  3.6, -5.8, 5.4, -4.2, 5.8, -6.4,
  4.8, -5.2, 5.6, -5.8, 4.4, -6.2,
  5.8, -4.6, 5.2, -4.8, 3.6, -5.4, 6.0,
] as const;

function formatMonthKey(year: number, monthIndex: number): string {
  return `${year}-${String(monthIndex + 1).padStart(2, "0")}`;
}

function formatDateKey(year: number, monthIndex: number, day: number): string {
  return `${year}-${String(monthIndex + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

function parseMonthKey(monthKey: string): { year: number; monthIndex: number } {
  const [y = 2026, m = 1] = monthKey.split("-").map(Number);
  return { year: y, monthIndex: m - 1 };
}

function shiftMonth(monthKey: string, delta: number): string {
  const { year, monthIndex } = parseMonthKey(monthKey);
  const next = new Date(year, monthIndex + delta, 1);
  return formatMonthKey(next.getFullYear(), next.getMonth());
}

function getMonthHeading(monthKey: string): string {
  const { year, monthIndex } = parseMonthKey(monthKey);
  return new Date(year, monthIndex, 1).toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
  });
}

function getDaysInMonth(monthKey: string): number {
  const { year, monthIndex } = parseMonthKey(monthKey);
  return new Date(year, monthIndex + 1, 0).getDate();
}

function buildHangingRows(totalDays: number, perRow: number): number[][] {
  const days = Array.from({ length: totalDays }, (_, i) => i + 1);
  // On desktop (6 per row) for 31-day months, group into 6,6,6,6,7 (5 strings)
  // matching the bullet-journal reference layout.
  if (perRow === 6 && totalDays === 31) {
    return [
      days.slice(0, 6),
      days.slice(6, 12),
      days.slice(12, 18),
      days.slice(18, 24),
      days.slice(24, 31),
    ];
  }
  const rows: number[][] = [];
  for (let i = 0; i < days.length; i += perRow) {
    rows.push(days.slice(i, i + perRow));
  }
  return rows;
}

async function fetchMonthEntries(month: string): Promise<MonthResponse> {
  const res = await fetch(`/api/my-days?month=${encodeURIComponent(month)}`, {
    cache: "no-store",
  });
  if (!res.ok) {
    const body = (await res.json().catch(() => null)) as { error?: string } | null;
    throw new Error(body?.error ?? "Unable to load mood entries.");
  }
  return (await res.json()) as MonthResponse;
}

export function MyDaysWorkspace({ initialMonth }: { initialMonth: string }) {
  const queryClient = useQueryClient();

  const [monthKey, setMonthKey] = useState<string>(initialMonth);
  const [todayKey, setTodayKey] = useState<string>("");
  const [todayMonthKey, setTodayMonthKey] = useState<string>(initialMonth);
  const [activeBrush, setActiveBrush] = useState<ActiveBrush>(null);
  const [editingDate, setEditingDate] = useState<string | null>(null);
  const [cardsPerRow, setCardsPerRow] = useState<number>(6);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  // Sync user's local calendar date after hydration
  useEffect(() => {
    const now = new Date();
    const localMonth = formatMonthKey(now.getFullYear(), now.getMonth());
    const localToday = formatDateKey(
      now.getFullYear(),
      now.getMonth(),
      now.getDate(),
    );
    setTodayKey(localToday);
    setTodayMonthKey(localMonth);
    setMonthKey(localMonth);
  }, []);

  // Responsive card count per hanging string
  useEffect(() => {
    function updatePerRow() {
      const width = window.innerWidth;
      if (width <= 580) {
        setCardsPerRow(3);
      } else if (width <= 900) {
        setCardsPerRow(4);
      } else {
        setCardsPerRow(6);
      }
    }
    updatePerRow();
    window.addEventListener("resize", updatePerRow);
    return () => window.removeEventListener("resize", updatePerRow);
  }, []);

  const { data, isLoading, isError, error } = useQuery<MonthResponse, Error>({
    queryKey: ["my-days", monthKey],
    queryFn: () => fetchMonthEntries(monthKey),
  });

  const entriesByDate = useMemo(() => {
    const map = new Map<string, DailyMoodEntryDTO>();
    for (const entry of data?.entries ?? []) {
      map.set(entry.entryDate, entry);
    }
    return map;
  }, [data]);

  const saveEntryMutation = useMutation({
    mutationFn: async (params: {
      entryDate: string;
      mood?: MoodLevelValue | null;
      satisfaction?: number | null;
      reflection?: string | null;
      closeModalOnSuccess?: boolean;
    }) => {
      const { entryDate, mood, satisfaction, reflection } = params;
      const res = await fetch(`/api/my-days/${encodeURIComponent(entryDate)}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(mood !== undefined ? { mood } : {}),
          ...(satisfaction !== undefined ? { satisfaction } : {}),
          ...(reflection !== undefined ? { reflection } : {}),
        }),
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => null)) as { error?: string } | null;
        throw new Error(body?.error ?? "Unable to save day entry.");
      }
      return (await res.json()) as {
        entryDate: string;
        entry: DailyMoodEntryDTO | null;
      };
    },
    onMutate: async (variables) => {
      setErrorBanner(null);
      const targetMonth = variables.entryDate.slice(0, 7);
      const queryKey = ["my-days", targetMonth];
      await queryClient.cancelQueries({ queryKey });

      const previous = queryClient.getQueryData<MonthResponse>(queryKey);
      const existingList = previous?.entries ?? [];
      const existing = existingList.find(
        (e) => e.entryDate === variables.entryDate,
      );

      const nextMood =
        variables.mood !== undefined
          ? variables.mood
          : (existing?.mood ?? null);
      const nextSatisfaction =
        variables.satisfaction !== undefined
          ? variables.satisfaction
          : (existing?.satisfaction ?? null);
      const nextReflection =
        variables.reflection !== undefined
          ? variables.reflection
          : (existing?.reflection ?? null);

      const isNowEmpty =
        nextMood === null &&
        nextSatisfaction === null &&
        (nextReflection === null || nextReflection.trim() === "");

      const nextEntries = existingList.filter(
        (e) => e.entryDate !== variables.entryDate,
      );

      if (!isNowEmpty) {
        const nowIso = new Date().toISOString();
        nextEntries.push({
          id: existing?.id ?? `temp-${variables.entryDate}`,
          entryDate: variables.entryDate,
          mood: nextMood,
          satisfaction: nextSatisfaction,
          reflection: nextReflection,
          createdAt: existing?.createdAt ?? nowIso,
          updatedAt: nowIso,
        });
        nextEntries.sort((a, b) => a.entryDate.localeCompare(b.entryDate));
      }

      queryClient.setQueryData<MonthResponse>(queryKey, {
        month: targetMonth,
        entries: nextEntries,
      });

      return { previous, queryKey };
    },
    onError: (err, _variables, context) => {
      if (context?.previous) {
        queryClient.setQueryData(context.queryKey, context.previous);
      }
      setErrorBanner(
        err instanceof Error ? err.message : "Could not save your change.",
      );
    },
    onSuccess: (result, variables) => {
      const targetMonth = result.entryDate.slice(0, 7);
      const queryKey = ["my-days", targetMonth];
      queryClient.setQueryData<MonthResponse>(queryKey, (current) => {
        const list = (current?.entries ?? []).filter(
          (e) => e.entryDate !== result.entryDate,
        );
        if (result.entry) {
          list.push(result.entry);
          list.sort((a, b) => a.entryDate.localeCompare(b.entryDate));
        }
        return { month: targetMonth, entries: list };
      });
      if (variables.closeModalOnSuccess) {
        setEditingDate(null);
      }
    },
  });

  const deleteEntryMutation = useMutation({
    mutationFn: async (entryDate: string) => {
      const res = await fetch(`/api/my-days/${encodeURIComponent(entryDate)}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => null)) as { error?: string } | null;
        throw new Error(body?.error ?? "Unable to clear day entry.");
      }
      return { entryDate };
    },
    onMutate: async (entryDate) => {
      setErrorBanner(null);
      const targetMonth = entryDate.slice(0, 7);
      const queryKey = ["my-days", targetMonth];
      await queryClient.cancelQueries({ queryKey });
      const previous = queryClient.getQueryData<MonthResponse>(queryKey);
      queryClient.setQueryData<MonthResponse>(queryKey, {
        month: targetMonth,
        entries: (previous?.entries ?? []).filter(
          (e) => e.entryDate !== entryDate,
        ),
      });
      return { previous, queryKey };
    },
    onError: (err, _entryDate, context) => {
      if (context?.previous) {
        queryClient.setQueryData(context.queryKey, context.previous);
      }
      setErrorBanner(
        err instanceof Error ? err.message : "Could not clear this day.",
      );
    },
    onSuccess: () => {
      setEditingDate(null);
    },
  });

  const { year, monthIndex } = parseMonthKey(monthKey);
  const totalDays = getDaysInMonth(monthKey);
  const rows = useMemo(
    () => buildHangingRows(totalDays, cardsPerRow),
    [totalDays, cardsPerRow],
  );

  function handleToggleBrush(brush: MoodLevelValue | "CLEAR") {
    setActiveBrush((current) => (current === brush ? null : brush));
  }

  function handleCardClick(dateStr: string) {
    if (activeBrush === "CLEAR") {
      saveEntryMutation.mutate({ entryDate: dateStr, mood: null });
      return;
    }
    if (activeBrush !== null) {
      saveEntryMutation.mutate({ entryDate: dateStr, mood: activeBrush });
      return;
    }
    setEditingDate(dateStr);
  }

  const editingEntry = editingDate ? (entriesByDate.get(editingDate) ?? null) : null;
  const isCurrentMonth = monthKey === todayMonthKey;

  return (
    <section className={styles.scrapbookPage} aria-label="My Days Mood Tracker">
      {/* Top minimal bar */}
      <div className={styles.topBar}>
        <Link href="/dashboard" className={styles.backLink} aria-label="Back to Dashboard">
          <ArrowLeft size={18} strokeWidth={1.9} />
          <span className={styles.backText}>My Days</span>
        </Link>

        <div className={styles.monthControls}>
          <button
            type="button"
            className={styles.todayBtn}
            onClick={() => setMonthKey(todayMonthKey)}
            disabled={isCurrentMonth}
            aria-label="Jump to current month"
          >
            Today
          </button>

          <div className={styles.monthPill} role="group" aria-label="Month navigation">
            <button
              type="button"
              className={styles.monthArrowBtn}
              onClick={() => setMonthKey((prev) => shiftMonth(prev, -1))}
              aria-label="Previous month"
            >
              <ChevronLeft size={16} strokeWidth={2} />
            </button>
            <span className={styles.monthLabel}>{getMonthHeading(monthKey)}</span>
            <button
              type="button"
              className={styles.monthArrowBtn}
              onClick={() => setMonthKey((prev) => shiftMonth(prev, 1))}
              aria-label="Next month"
            >
              <ChevronRight size={16} strokeWidth={2} />
            </button>
          </div>
        </div>
      </div>

      {/* Scrapbook handwritten heading with camera doodle */}
      <header className={styles.titleBlock}>
        <HeadingRaysDoodle className={styles.raysDoodle} />
        <h1 className={styles.scriptTitle}>Mood Tracker</h1>
        <CameraDoodle className={styles.cameraDoodle} />
      </header>

      {/* Mood Colour Palette Legend (Paint Toolbar) */}
      <div className={styles.paletteWrapper}>
        <div
          className={styles.palette}
          role="toolbar"
          aria-label="Mood colour palette"
        >
          {MOOD_OPTIONS.map((option) => {
            const isSelected = activeBrush === option.value;
            return (
              <button
                key={option.value}
                type="button"
                aria-pressed={isSelected}
                className={`${styles.paletteItem} ${
                  isSelected ? styles.paletteItemSelected : ""
                }`}
                onClick={() => handleToggleBrush(option.value)}
              >
                <span
                  className={styles.paletteSwatch}
                  style={{ backgroundColor: option.hex }}
                >
                  <MoodFaceIcon mood={option.value} />
                </span>
                <span className={styles.paletteLabel}>{option.label}</span>
              </button>
            );
          })}

          <button
            type="button"
            aria-pressed={activeBrush === "CLEAR"}
            className={`${styles.paletteItem} ${styles.clearBrushItem} ${
              activeBrush === "CLEAR" ? styles.paletteItemSelected : ""
            }`}
            onClick={() => handleToggleBrush("CLEAR")}
            title="Click a day card to clear its mood colour"
          >
            <span className={`${styles.paletteSwatch} ${styles.clearSwatch}`}>
              <Eraser size={14} strokeWidth={1.9} />
            </span>
            <span className={styles.paletteLabel}>Clear</span>
          </button>
        </div>

        <p className={styles.modeHint}>
          {activeBrush === "CLEAR"
            ? "Eraser active — click any card to clear its mood, or click its dots to edit details."
            : activeBrush !== null
              ? `Painting with ${MOOD_LABEL_MAP[activeBrush]} — click days to colour, or click the dots to rate work satisfaction.`
              : "Select a mood above to paint days, or click any card to record mood, work satisfaction & reflection."}
        </p>
      </div>

      {(errorBanner || isError) && (
        <div className={styles.errorBanner} role="alert">
          {errorBanner ?? error?.message ?? "Unable to load your entries."}
        </div>
      )}

      {/* Hanging Polaroid Strings */}
      <div
        className={`${styles.stringsBoard} ${
          activeBrush !== null ? styles.paintingCursor : ""
        }`}
        aria-busy={isLoading}
      >
        {rows.map((rowDays, rowIdx) => (
          <div key={`${monthKey}-row-${rowIdx}`} className={styles.stringRow}>
            <HangingStringSvg className={styles.stringSvg} />

            <div className={styles.cardsTrack}>
              {rowDays.map((day, idxInRow) => {
                const dateStr = formatDateKey(year, monthIndex, day);
                const entry = entriesByDate.get(dateStr) ?? null;
                const isToday = dateStr === todayKey;
                const hasReflection = Boolean(entry?.reflection);
                const satisfaction = entry?.satisfaction ?? 0;
                const moodBg = entry?.mood ? MOOD_HEX_MAP[entry.mood] : undefined;

                // Parabolic sag matching HangingStringSvg's quadratic Bezier curve
                const t = (idxInRow + 0.5) / rowDays.length;
                const u = 0.08 + t * 0.84;
                const sagPx = Math.max(0, Math.round(22 * 4 * u * (1 - u) - 6));
                const tiltDeg = CARD_TILTS[(day - 1) % CARD_TILTS.length];
                const dayPadded = String(day).padStart(2, "0");

                return (
                  <div
                    key={dateStr}
                    className={styles.cardSlot}
                    style={
                      {
                        "--sag-y": `${sagPx}px`,
                        "--tilt": `${tiltDeg}deg`,
                      } as React.CSSProperties
                    }
                  >
                    <div
                      className={`${styles.polaroidCard} ${
                        isToday ? styles.polaroidToday : ""
                      }`}
                    >
                      <ClothespinSvg className={styles.clothespin} />

                      {/* Main Polaroid body: paints mood if brush is active, else opens modal */}
                      <button
                        type="button"
                        className={styles.cardBodyBtn}
                        onClick={() => handleCardClick(dateStr)}
                        aria-label={`${getMonthHeading(monthKey)} ${day}${
                          entry?.mood ? `, mood ${MOOD_LABEL_MAP[entry.mood]}` : ", uncoloured"
                        }${
                          satisfaction > 0
                            ? `, work satisfaction ${satisfaction} out of 5`
                            : ""
                        }`}
                      >
                        <div
                          className={styles.photoArea}
                          style={moodBg ? { backgroundColor: moodBg } : undefined}
                        >
                          {isToday && (
                            <span
                              className={styles.todayDot}
                              title="Today"
                              aria-hidden="true"
                            />
                          )}
                          {hasReflection && (
                            <span
                              className={styles.reflectionDot}
                              title="Has daily reflection"
                              aria-hidden="true"
                            />
                          )}
                          <span className={styles.dateNumber}>{dayPadded}</span>
                        </div>
                      </button>

                      {/* Subtle quick-open journal icon on hover (helpful while painting) */}
                      <button
                        type="button"
                        className={styles.quickEditBtn}
                        onClick={(e) => {
                          e.stopPropagation();
                          setEditingDate(dateStr);
                        }}
                        aria-label={`Open journal entry for ${dateStr}`}
                        title="Edit mood, satisfaction & reflection"
                      >
                        <PenLine size={11} strokeWidth={2.1} />
                      </button>

                      {/* Bottom Polaroid chin: 5 work satisfaction dots */}
                      <button
                        type="button"
                        className={styles.satisfactionChin}
                        onClick={(e) => {
                          e.stopPropagation();
                          setEditingDate(dateStr);
                        }}
                        aria-label={`Work satisfaction ${satisfaction} of 5 for day ${day}. Click to edit.`}
                        title={
                          satisfaction > 0
                            ? `Work satisfaction: ${satisfaction}/5 (click to edit)`
                            : "Rate work satisfaction & add reflection"
                        }
                      >
                        {[1, 2, 3, 4, 5].map((dot) => (
                          <span
                            key={dot}
                            className={`${styles.satDot} ${
                              dot <= satisfaction ? styles.satDotFilled : ""
                            }`}
                          />
                        ))}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      {/* Bottom-right charming heart doodle */}
      <div className={styles.bottomDoodleRow}>
        <HeartDoodle className={styles.heartDoodle} />
      </div>

      {/* Day Detail Modal (Mood + Work Satisfaction 1-5 + Optional Reflection) */}
      {editingDate !== null && (
        <DayEntryModal
          entryDate={editingDate}
          entry={editingEntry}
          isSaving={saveEntryMutation.isPending || deleteEntryMutation.isPending}
          onClose={() => setEditingDate(null)}
          onSave={(payload) =>
            saveEntryMutation.mutate({
              entryDate: editingDate,
              mood: payload.mood,
              satisfaction: payload.satisfaction,
              reflection: payload.reflection,
              closeModalOnSuccess: true,
            })
          }
          onClearDay={() => deleteEntryMutation.mutate(editingDate)}
        />
      )}
    </section>
  );
}
