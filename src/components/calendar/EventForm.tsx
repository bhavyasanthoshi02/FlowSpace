"use client";

import { useState, type FormEvent } from "react";
import { DatePicker } from "@/components/common/DatePicker";
import { createCalendarEventSchema } from "@/lib/calendar/validation";
import styles from "./EventForm.module.css";

export interface EventFormValues {
  title: string;
  description: string;
  location: string;
  date: string;
  allDay: boolean;
  startTime: string;
  endTime: string;
  startsAtIso: string | null;
  endsAtIso: string | null;
  reminderAt: string | null;
}

interface EventFormProps {
  heading: string;
  submitLabel: string;
  initialValues: Partial<EventFormValues> & { date: string };
  isSubmitting: boolean;
  serverError?: string | null;
  onSubmit: (values: EventFormValues) => void;
  onCancel: () => void;
}

function toLocalIso(dateKey: string, timeStr: string): string | null {
  if (!dateKey || !timeStr) return null;
  const [y, m, d] = dateKey.split("-").map(Number);
  const [hh, mm] = timeStr.split(":").map(Number);
  if (!y || !m || !d || hh === undefined || mm === undefined) return null;
  const local = new Date(y, m - 1, d, hh, mm, 0, 0);
  return Number.isNaN(local.getTime()) ? null : local.toISOString();
}

function toDateTimeLocalInput(iso: string | null | undefined): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function EventForm({
  heading,
  submitLabel,
  initialValues,
  isSubmitting,
  serverError,
  onSubmit,
  onCancel,
}: EventFormProps) {
  const [title, setTitle] = useState(initialValues.title ?? "");
  const [description, setDescription] = useState(
    initialValues.description ?? "",
  );
  const [location, setLocation] = useState(initialValues.location ?? "");
  const [date, setDate] = useState(initialValues.date);
  const [allDay, setAllDay] = useState(initialValues.allDay ?? false);
  const [startTime, setStartTime] = useState(
    initialValues.startTime ?? "09:00",
  );
  const [endTime, setEndTime] = useState(initialValues.endTime ?? "10:00");
  const [reminderLocal, setReminderLocal] = useState(
    toDateTimeLocalInput(initialValues.reminderAt),
  );
  const [validationError, setValidationError] = useState<string | null>(null);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setValidationError(null);

    const startsAtIso = allDay ? null : toLocalIso(date, startTime);
    const endsAtIso = allDay || !endTime ? null : toLocalIso(date, endTime);
    const reminderAt = reminderLocal
      ? new Date(reminderLocal).toISOString()
      : null;

    const parsed = createCalendarEventSchema.safeParse({
      title,
      description: description || null,
      location: location || null,
      date,
      allDay,
      startTime: allDay ? null : startTime || null,
      endTime: allDay ? null : endTime || null,
      startsAtIso,
      endsAtIso,
      reminderAt,
    });

    if (!parsed.success) {
      setValidationError(
        parsed.error.issues[0]?.message ?? "Please check the event details.",
      );
      return;
    }

    onSubmit({
      title: parsed.data.title,
      description: parsed.data.description ?? "",
      location: parsed.data.location ?? "",
      date: parsed.data.date,
      allDay: parsed.data.allDay,
      startTime: allDay ? "" : startTime,
      endTime: allDay ? "" : endTime,
      startsAtIso,
      endsAtIso,
      reminderAt,
    });
  }

  const displayError = validationError ?? serverError;

  return (
    <form onSubmit={handleSubmit} className={styles.formCard} noValidate>
      <h2 className={styles.formTitle}>{heading}</h2>

      {displayError ? (
        <div role="alert" className={styles.errorBanner}>
          {displayError}
        </div>
      ) : null}

      <div className={styles.field}>
        <label htmlFor="event-title" className={styles.label}>
          Title
        </label>
        <input
          id="event-title"
          type="text"
          className={styles.input}
          placeholder="e.g., Operating Systems lecture"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          disabled={isSubmitting}
          required
        />
      </div>

      <label className={styles.checkboxRow}>
        <input
          type="checkbox"
          checked={allDay}
          onChange={(e) => setAllDay(e.target.checked)}
          disabled={isSubmitting}
        />
        <span>All-day event</span>
      </label>

      <div className={styles.grid}>
        <div className={styles.field}>
          <label htmlFor="event-date" className={styles.label}>
            Date
          </label>
          <DatePicker
            id="event-date"
            value={date}
            onChange={setDate}
            placeholder="Select date"
            disabled={isSubmitting}
            required
          />
        </div>

        {!allDay ? (
          <>
            <div className={styles.field}>
              <label htmlFor="event-start-time" className={styles.label}>
                Start time
              </label>
              <input
                id="event-start-time"
                type="time"
                className={styles.input}
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                disabled={isSubmitting}
                required
              />
            </div>

            <div className={styles.field}>
              <label htmlFor="event-end-time" className={styles.label}>
                End time
              </label>
              <input
                id="event-end-time"
                type="time"
                className={styles.input}
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                disabled={isSubmitting}
              />
            </div>
          </>
        ) : null}
      </div>

      <div className={styles.grid}>
        <div className={styles.field}>
          <label htmlFor="event-location" className={styles.label}>
            Location (optional)
          </label>
          <input
            id="event-location"
            type="text"
            className={styles.input}
            placeholder="e.g., Room 304 or Online"
            value={location}
            onChange={(e) => setLocation(e.target.value)}
            disabled={isSubmitting}
          />
        </div>

        <div className={styles.field}>
          <label htmlFor="event-reminder" className={styles.label}>
            Reminder time (optional)
          </label>
          <input
            id="event-reminder"
            type="datetime-local"
            className={styles.input}
            value={reminderLocal}
            onChange={(e) => setReminderLocal(e.target.value)}
            disabled={isSubmitting}
          />
          <span className={styles.helperText}>
            Saved with the event; background notification delivery is planned
            for a later phase.
          </span>
        </div>
      </div>

      <div className={styles.field}>
        <label htmlFor="event-description" className={styles.label}>
          Description (optional)
        </label>
        <textarea
          id="event-description"
          className={styles.textarea}
          placeholder="Add notes, agenda, or meeting details..."
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          disabled={isSubmitting}
        />
      </div>

      <div className={styles.actions}>
        <button
          type="button"
          className={styles.secondaryButton}
          onClick={onCancel}
          disabled={isSubmitting}
        >
          Cancel
        </button>
        <button
          type="submit"
          className={styles.primaryButton}
          disabled={isSubmitting}
        >
          {isSubmitting ? "Saving..." : submitLabel}
        </button>
      </div>
    </form>
  );
}
