"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Calendar, ChevronLeft, ChevronRight } from "lucide-react";
import styles from "./DatePicker.module.css";

interface DatePickerProps {
  id?: string;
  name?: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  disabled?: boolean;
  required?: boolean;
  min?: string;
  max?: string;
  ariaLabel?: string;
  className?: string;
}

const WEEKDAYS = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"] as const;
const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
] as const;

function toDateKey(year: number, monthIndex: number, day: number): string {
  const mm = String(monthIndex + 1).padStart(2, "0");
  const dd = String(day).padStart(2, "0");
  return `${year}-${mm}-${dd}`;
}

function parseDateKey(key: string): { year: number; month: number; day: number } | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(key.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]) - 1;
  const day = Number(match[3]);
  if (month < 0 || month > 11 || day < 1 || day > 31) return null;
  return { year, month, day };
}

function formatDisplayDate(key: string): string {
  const parsed = parseDateKey(key);
  if (!parsed) return "";
  const date = new Date(parsed.year, parsed.month, parsed.day);
  return date.toLocaleDateString([], {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function getTodayKey(): string {
  const now = new Date();
  return toDateKey(now.getFullYear(), now.getMonth(), now.getDate());
}

export function DatePicker({
  id,
  name,
  value,
  onChange,
  placeholder = "Select date",
  disabled = false,
  required = false,
  min,
  max,
  ariaLabel,
  className,
}: DatePickerProps) {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const [isOpen, setIsOpen] = useState(false);

  const todayKey = useMemo(() => getTodayKey(), []);
  const initialView = useMemo(() => {
    const parsed = parseDateKey(value) ?? parseDateKey(todayKey);
    return parsed
      ? { year: parsed.year, month: parsed.month }
      : { year: new Date().getFullYear(), month: new Date().getMonth() };
  }, [value, todayKey]);

  const [viewYear, setViewYear] = useState(initialView.year);
  const [viewMonth, setViewMonth] = useState(initialView.month);

  useEffect(() => {
    if (!isOpen) return;
    const parsed = parseDateKey(value);
    if (parsed) {
      setViewYear(parsed.year);
      setViewMonth(parsed.month);
    }
  }, [isOpen, value]);

  useEffect(() => {
    if (!isOpen) return;
    function handleOutsideClick(e: MouseEvent) {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    }
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setIsOpen(false);
      }
    }
    document.addEventListener("mousedown", handleOutsideClick);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen]);

  const calendarDays = useMemo(() => {
    const firstDayOfWeek = new Date(viewYear, viewMonth, 1).getDay();
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const daysInPrevMonth = new Date(viewYear, viewMonth, 0).getDate();

    const cells: Array<{ key: string; day: number; outside: boolean }> = [];

    // Leading days from previous month
    const prevMonth = viewMonth === 0 ? 11 : viewMonth - 1;
    const prevYear = viewMonth === 0 ? viewYear - 1 : viewYear;
    for (let i = firstDayOfWeek - 1; i >= 0; i -= 1) {
      const d = daysInPrevMonth - i;
      cells.push({
        key: toDateKey(prevYear, prevMonth, d),
        day: d,
        outside: true,
      });
    }

    // Current month days
    for (let d = 1; d <= daysInMonth; d += 1) {
      cells.push({
        key: toDateKey(viewYear, viewMonth, d),
        day: d,
        outside: false,
      });
    }

    // Trailing days to complete 35 or 42 cells cleanly
    const nextMonth = viewMonth === 11 ? 0 : viewMonth + 1;
    const nextYear = viewMonth === 11 ? viewYear + 1 : viewYear;
    const targetCount = cells.length <= 35 ? 35 : 42;
    let nextDay = 1;
    while (cells.length < targetCount) {
      cells.push({
        key: toDateKey(nextYear, nextMonth, nextDay),
        day: nextDay,
        outside: true,
      });
      nextDay += 1;
    }

    return cells;
  }, [viewYear, viewMonth]);

  function isOutOfRange(key: string): boolean {
    if (min && key < min) return true;
    if (max && key > max) return true;
    return false;
  }

  function handlePrevMonth() {
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear((y) => y - 1);
    } else {
      setViewMonth((m) => m - 1);
    }
  }

  function handleNextMonth() {
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear((y) => y + 1);
    } else {
      setViewMonth((m) => m + 1);
    }
  }

  function selectDate(key: string) {
    if (isOutOfRange(key)) return;
    onChange(key);
    setIsOpen(false);
  }

  const displayText = value ? formatDisplayDate(value) : "";

  return (
    <div ref={rootRef} className={`${styles.root} ${className ?? ""}`}>
      {name ? <input type="hidden" name={name} value={value} /> : null}
      <button
        id={id}
        type="button"
        disabled={disabled}
        aria-label={ariaLabel}
        aria-haspopup="dialog"
        aria-expanded={isOpen}
        className={[styles.trigger, isOpen ? styles.triggerOpen : ""]
          .filter(Boolean)
          .join(" ")}
        onClick={() => setIsOpen((prev) => !prev)}
      >
        <span className={displayText ? undefined : styles.triggerPlaceholder}>
          {displayText || placeholder}
        </span>
        <Calendar size={14} className={styles.triggerIcon} aria-hidden="true" />
      </button>

      {isOpen ? (
        <div
          role="dialog"
          aria-label="Choose date"
          className={styles.popover}
        >
          <div className={styles.header}>
            <span className={styles.monthLabel}>
              {MONTHS[viewMonth]} {viewYear}
            </span>
            <div className={styles.navGroup}>
              <button
                type="button"
                className={styles.navBtn}
                aria-label="Previous month"
                onClick={handlePrevMonth}
              >
                <ChevronLeft size={14} />
              </button>
              <button
                type="button"
                className={styles.navBtn}
                aria-label="Next month"
                onClick={handleNextMonth}
              >
                <ChevronRight size={14} />
              </button>
            </div>
          </div>

          <div className={styles.weekdays} aria-hidden="true">
            {WEEKDAYS.map((wd) => (
              <span key={wd} className={styles.weekday}>
                {wd}
              </span>
            ))}
          </div>

          <div className={styles.grid} role="grid">
            {calendarDays.map((cell) => {
              const isSelected = value === cell.key;
              const isToday = todayKey === cell.key;
              const cellDisabled = isOutOfRange(cell.key);

              return (
                <button
                  key={cell.key}
                  type="button"
                  disabled={cellDisabled}
                  aria-label={formatDisplayDate(cell.key)}
                  aria-pressed={isSelected}
                  className={[
                    styles.dayCell,
                    cell.outside ? styles.dayOutside : "",
                    isToday ? styles.dayToday : "",
                    isSelected ? styles.daySelected : "",
                  ]
                    .filter(Boolean)
                    .join(" ")}
                  onClick={() => selectDate(cell.key)}
                >
                  {cell.day}
                </button>
              );
            })}
          </div>

          <div className={styles.footer}>
            <button
              type="button"
              className={styles.footerBtn}
              disabled={required || !value}
              onClick={() => {
                onChange("");
                setIsOpen(false);
              }}
            >
              Clear
            </button>
            <button
              type="button"
              className={styles.footerBtn}
              disabled={isOutOfRange(todayKey)}
              onClick={() => selectDate(todayKey)}
            >
              Today
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
