"use client";

import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Bell,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  Clock,
  MapPin,
  Pencil,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import {
  addDays,
  addMonths,
  formatDateKey,
  getDayRange,
  getMonthGrid,
  getWeekGrid,
  parseDateKey,
} from "@/lib/calendar/dates";
import type {
  CalendarEventItem,
  CalendarTaskItem,
} from "@/lib/calendar/service";
import { TaskForm, type TaskFormValues } from "@/components/tasks/TaskForm";
import { EventForm, type EventFormValues } from "./EventForm";
import styles from "./CalendarWorkspace.module.css";

type CalendarViewMode = "month" | "week" | "day";

interface CalendarResponse {
  events: CalendarEventItem[];
  tasks: CalendarTaskItem[];
}

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;

function getTodayKey(): string {
  const now = new Date();
  return formatDateKey(now.getFullYear(), now.getMonth(), now.getDate());
}

function getEventLocalDateKey(event: CalendarEventItem): string {
  if (event.allDay) {
    return event.dateKey;
  }
  const d = new Date(event.startsAt);
  return formatDateKey(d.getFullYear(), d.getMonth(), d.getDate());
}

function formatTimeShort(iso: string): string {
  return new Intl.DateTimeFormat("en-US", {
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(iso));
}

function toLocalTimeInput(iso: string): string {
  const d = new Date(iso);
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

function formatPeriodHeading(mode: CalendarViewMode, anchor: string): string {
  const { year, monthIndex, day } = parseDateKey(anchor);
  const date = new Date(year, monthIndex, day);

  if (mode === "month") {
    return new Intl.DateTimeFormat("en-US", {
      month: "long",
      year: "numeric",
    }).format(date);
  }

  if (mode === "day") {
    return new Intl.DateTimeFormat("en-US", {
      weekday: "long",
      month: "long",
      day: "numeric",
      year: "numeric",
    }).format(date);
  }

  const week = getWeekGrid(anchor);
  const s = parseDateKey(week.start);
  const e = parseDateKey(week.end);
  const startLabel = new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
  }).format(new Date(s.year, s.monthIndex, s.day));
  const endLabel = new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(new Date(e.year, e.monthIndex, e.day));
  return `${startLabel} – ${endLabel}`;
}

export function CalendarWorkspace() {
  const queryClient = useQueryClient();
  const todayKey = useMemo(() => getTodayKey(), []);

  const [viewMode, setViewMode] = useState<CalendarViewMode>("month");
  const [anchorDate, setAnchorDate] = useState<string>(todayKey);

  const [createDate, setCreateDate] = useState<string | null>(null);
  const [selectedEvent, setSelectedEvent] = useState<CalendarEventItem | null>(
    null,
  );
  const [editingEvent, setEditingEvent] = useState<CalendarEventItem | null>(
    null,
  );
  const [confirmDeleteEventId, setConfirmDeleteEventId] = useState<
    string | null
  >(null);
  const [selectedTask, setSelectedTask] = useState<CalendarTaskItem | null>(
    null,
  );
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const range = useMemo(() => {
    if (viewMode === "month") return getMonthGrid(anchorDate);
    if (viewMode === "week") return getWeekGrid(anchorDate);
    return getDayRange(anchorDate);
  }, [viewMode, anchorDate]);

  const calendarQuery = useQuery<CalendarResponse>({
    queryKey: ["calendar", range.start, range.end],
    queryFn: async () => {
      const params = new URLSearchParams({
        start: range.start,
        end: range.end,
      });
      const res = await fetch(`/api/calendar?${params.toString()}`);
      const data = (await res.json()) as CalendarResponse & { error?: string };
      if (!res.ok) {
        throw new Error(data.error ?? "Unable to load calendar.");
      }
      return data;
    },
  });

  const createEventMutation = useMutation({
    mutationFn: async (values: EventFormValues) => {
      const res = await fetch("/api/calendar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: values.title,
          description: values.description || null,
          location: values.location || null,
          date: values.date,
          allDay: values.allDay,
          startTime: values.allDay ? null : values.startTime || null,
          endTime: values.allDay ? null : values.endTime || null,
          startsAtIso: values.startsAtIso,
          endsAtIso: values.endsAtIso,
          reminderAt: values.reminderAt,
        }),
      });
      const data = (await res.json()) as {
        event?: CalendarEventItem;
        error?: string;
      };
      if (!res.ok) {
        throw new Error(data.error ?? "Unable to create event.");
      }
      return data.event;
    },
    onSuccess: () => {
      setCreateDate(null);
      setFeedback({ type: "success", text: "Calendar event created." });
      void queryClient.invalidateQueries({ queryKey: ["calendar"] });
    },
    onError: (err: Error) => setFeedback({ type: "error", text: err.message }),
  });

  const updateEventMutation = useMutation({
    mutationFn: async (payload: { id: string; values: EventFormValues }) => {
      const res = await fetch(
        `/api/calendar/${encodeURIComponent(payload.id)}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title: payload.values.title,
            description: payload.values.description || null,
            location: payload.values.location || null,
            date: payload.values.date,
            allDay: payload.values.allDay,
            startTime: payload.values.allDay
              ? null
              : payload.values.startTime || null,
            endTime: payload.values.allDay
              ? null
              : payload.values.endTime || null,
            startsAtIso: payload.values.startsAtIso,
            endsAtIso: payload.values.endsAtIso,
            reminderAt: payload.values.reminderAt,
          }),
        },
      );
      const data = (await res.json()) as {
        event?: CalendarEventItem;
        error?: string;
      };
      if (!res.ok) {
        throw new Error(data.error ?? "Unable to update event.");
      }
      return data.event;
    },
    onSuccess: (updated) => {
      setEditingEvent(null);
      setSelectedEvent(updated ?? null);
      setFeedback({ type: "success", text: "Calendar event updated." });
      void queryClient.invalidateQueries({ queryKey: ["calendar"] });
    },
    onError: (err: Error) => setFeedback({ type: "error", text: err.message }),
  });

  const deleteEventMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/calendar/${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        throw new Error(data.error ?? "Unable to delete event.");
      }
    },
    onSuccess: () => {
      setConfirmDeleteEventId(null);
      setSelectedEvent(null);
      setEditingEvent(null);
      setFeedback({ type: "success", text: "Calendar event deleted." });
      void queryClient.invalidateQueries({ queryKey: ["calendar"] });
    },
    onError: (err: Error) => setFeedback({ type: "error", text: err.message }),
  });

  const updateTaskMutation = useMutation({
    mutationFn: async (payload: { id: string; values: TaskFormValues }) => {
      const res = await fetch(`/api/tasks/${encodeURIComponent(payload.id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: payload.values.title,
          description: payload.values.description || null,
          dueDate: payload.values.dueDate || null,
          priority: payload.values.priority,
          status: payload.values.status,
          category: payload.values.category,
          recurrence: {
            frequency: payload.values.recurrenceFrequency,
            interval: 1,
          },
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        throw new Error(data.error ?? "Unable to update task.");
      }
    },
    onSuccess: () => {
      setSelectedTask(null);
      setFeedback({ type: "success", text: "Task updated." });
      void queryClient.invalidateQueries({ queryKey: ["calendar"] });
      void queryClient.invalidateQueries({ queryKey: ["tasks"] });
    },
    onError: (err: Error) => setFeedback({ type: "error", text: err.message }),
  });

  const itemsByDay = useMemo(() => {
    const map = new Map<
      string,
      { events: CalendarEventItem[]; tasks: CalendarTaskItem[] }
    >();

    const ensure = (key: string) => {
      const existing = map.get(key);
      if (existing) return existing;
      const entry = { events: [], tasks: [] };
      map.set(key, entry);
      return entry;
    };

    for (const event of calendarQuery.data?.events ?? []) {
      ensure(getEventLocalDateKey(event)).events.push(event);
    }

    for (const task of calendarQuery.data?.tasks ?? []) {
      ensure(task.dueDate).tasks.push(task);
    }

    return map;
  }, [calendarQuery.data]);

  function handleNavigate(direction: -1 | 1) {
    if (viewMode === "month") {
      setAnchorDate((prev) => addMonths(prev, direction));
    } else if (viewMode === "week") {
      setAnchorDate((prev) => addDays(prev, direction * 7));
    } else {
      setAnchorDate((prev) => addDays(prev, direction));
    }
  }

  function openCreateForDate(dateKey: string) {
    setSelectedEvent(null);
    setEditingEvent(null);
    setSelectedTask(null);
    setCreateDate(dateKey);
  }

  return (
    <section className={styles.workspace} aria-label="Calendar workspace">
      <div className={styles.toolbar}>
        <div className={styles.navGroup}>
          <button
            type="button"
            className={styles.navButton}
            onClick={() => handleNavigate(-1)}
            aria-label="Previous period"
          >
            <ChevronLeft size={16} strokeWidth={2} />
          </button>
          <button
            type="button"
            className={styles.navButton}
            onClick={() => setAnchorDate(todayKey)}
          >
            Today
          </button>
          <button
            type="button"
            className={styles.navButton}
            onClick={() => handleNavigate(1)}
            aria-label="Next period"
          >
            <ChevronRight size={16} strokeWidth={2} />
          </button>
          <h2 className={styles.periodHeading}>
            {formatPeriodHeading(viewMode, anchorDate)}
          </h2>
        </div>

        <div className={styles.rightGroup}>
          <div
            className={styles.viewSwitcher}
            role="tablist"
            aria-label="Calendar view mode"
          >
            {(["month", "week", "day"] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                role="tab"
                aria-selected={viewMode === mode}
                className={[
                  styles.viewButton,
                  viewMode === mode ? styles.viewButtonActive : "",
                ]
                  .filter(Boolean)
                  .join(" ")}
                onClick={() => setViewMode(mode)}
              >
                {mode.charAt(0).toUpperCase() + mode.slice(1)}
              </button>
            ))}
          </div>

          <button
            type="button"
            className={styles.newEventButton}
            onClick={() => openCreateForDate(anchorDate)}
          >
            <Plus size={16} strokeWidth={2} aria-hidden="true" />
            New event
          </button>
        </div>
      </div>

      <div className={styles.legend}>
        <span className={styles.legendItem}>
          <span className={styles.dotEvent} aria-hidden="true" />
          Calendar event
        </span>
        <span className={styles.legendItem}>
          <span className={styles.dotTask} aria-hidden="true" />
          Task due date
        </span>
      </div>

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

      {createDate ? (
        <EventForm
          heading="Create calendar event"
          submitLabel="Create event"
          initialValues={{ date: createDate }}
          isSubmitting={createEventMutation.isPending}
          serverError={
            createEventMutation.error instanceof Error
              ? createEventMutation.error.message
              : null
          }
          onSubmit={(values) => createEventMutation.mutate(values)}
          onCancel={() => setCreateDate(null)}
        />
      ) : null}

      {editingEvent ? (
        <EventForm
          key={editingEvent.id}
          heading="Edit calendar event"
          submitLabel="Save changes"
          initialValues={{
            title: editingEvent.title,
            description: editingEvent.description ?? "",
            location: editingEvent.location ?? "",
            date: getEventLocalDateKey(editingEvent),
            allDay: editingEvent.allDay,
            startTime: editingEvent.allDay
              ? "09:00"
              : toLocalTimeInput(editingEvent.startsAt),
            endTime:
              !editingEvent.allDay && editingEvent.endsAt
                ? toLocalTimeInput(editingEvent.endsAt)
                : "",
            reminderAt: editingEvent.reminderAt,
          }}
          isSubmitting={updateEventMutation.isPending}
          serverError={
            updateEventMutation.error instanceof Error
              ? updateEventMutation.error.message
              : null
          }
          onSubmit={(values) =>
            updateEventMutation.mutate({ id: editingEvent.id, values })
          }
          onCancel={() => setEditingEvent(null)}
        />
      ) : null}

      {selectedEvent && !editingEvent ? (
        <div className={styles.detailCard} aria-label="Event details">
          <div className={styles.detailHeader}>
            <h3 className={styles.detailTitle}>{selectedEvent.title}</h3>
            <button
              type="button"
              className={styles.navButton}
              onClick={() => setSelectedEvent(null)}
              aria-label="Close event details"
            >
              <X size={15} />
            </button>
          </div>
          <div className={styles.detailMeta}>
            <span className={styles.detailMetaItem}>
              <Clock size={13} aria-hidden="true" />
              {selectedEvent.allDay
                ? `All day · ${selectedEvent.dateKey}`
                : `${getEventLocalDateKey(selectedEvent)} · ${formatTimeShort(selectedEvent.startsAt)}${selectedEvent.endsAt ? ` – ${formatTimeShort(selectedEvent.endsAt)}` : ""}`}
            </span>
            {selectedEvent.location ? (
              <span className={styles.detailMetaItem}>
                <MapPin size={13} aria-hidden="true" />
                {selectedEvent.location}
              </span>
            ) : null}
            {selectedEvent.reminderAt ? (
              <span className={styles.detailMetaItem}>
                <Bell size={13} aria-hidden="true" />
                Reminder: {new Date(selectedEvent.reminderAt).toLocaleString()}
              </span>
            ) : null}
          </div>
          {selectedEvent.description ? (
            <p className={styles.detailDescription}>
              {selectedEvent.description}
            </p>
          ) : null}
          <div className={styles.detailActions}>
            <button
              type="button"
              className={styles.navButton}
              onClick={() => setEditingEvent(selectedEvent)}
            >
              <Pencil size={13} aria-hidden="true" /> Edit
            </button>
            {confirmDeleteEventId === selectedEvent.id ? (
              <>
                <button
                  type="button"
                  className={styles.newEventButton}
                  onClick={() => deleteEventMutation.mutate(selectedEvent.id)}
                  disabled={deleteEventMutation.isPending}
                >
                  {deleteEventMutation.isPending
                    ? "Deleting..."
                    : "Confirm delete"}
                </button>
                <button
                  type="button"
                  className={styles.navButton}
                  onClick={() => setConfirmDeleteEventId(null)}
                >
                  Cancel
                </button>
              </>
            ) : (
              <button
                type="button"
                className={styles.navButton}
                onClick={() => setConfirmDeleteEventId(selectedEvent.id)}
              >
                <Trash2 size={13} aria-hidden="true" /> Delete
              </button>
            )}
          </div>
        </div>
      ) : null}

      {selectedTask ? (
        <TaskForm
          key={selectedTask.id}
          heading="Edit task from calendar"
          submitLabel="Save task"
          initialValues={{
            title: selectedTask.title,
            description: selectedTask.description ?? "",
            dueDate: selectedTask.dueDate,
            priority: selectedTask.priority,
            status: selectedTask.status,
            category: selectedTask.category,
            recurrenceFrequency: selectedTask.recurrenceFrequency,
          }}
          isSubmitting={updateTaskMutation.isPending}
          serverError={
            updateTaskMutation.error instanceof Error
              ? updateTaskMutation.error.message
              : null
          }
          onSubmit={(values) =>
            updateTaskMutation.mutate({ id: selectedTask.id, values })
          }
          onCancel={() => setSelectedTask(null)}
        />
      ) : null}

      {calendarQuery.isError ? (
        <div role="alert" className={styles.bannerError}>
          {calendarQuery.error instanceof Error
            ? calendarQuery.error.message
            : "Unable to load calendar."}
        </div>
      ) : null}

      <div className={styles.calendarSurface}>
        {viewMode === "month" ? (
          <>
            <div className={styles.weekdayRow}>
              {WEEKDAYS.map((day) => (
                <div key={day} className={styles.weekdayCell}>
                  {day}
                </div>
              ))}
            </div>
            <div className={styles.monthGrid}>
              {getMonthGrid(anchorDate).days.map((cell) => {
                const dayItems = itemsByDay.get(cell.dateKey);
                const isToday = cell.dateKey === todayKey;
                const dayNum = parseDateKey(cell.dateKey).day;

                return (
                  <div
                    key={cell.dateKey}
                    className={[
                      styles.dayCell,
                      !cell.inCurrentMonth ? styles.dayCellOutside : "",
                    ]
                      .filter(Boolean)
                      .join(" ")}
                  >
                    <div className={styles.dayCellHeader}>
                      <span
                        className={[
                          styles.dayNumber,
                          isToday ? styles.dayNumberToday : "",
                        ]
                          .filter(Boolean)
                          .join(" ")}
                      >
                        {dayNum}
                      </span>
                      <button
                        type="button"
                        className={styles.quickAddDay}
                        aria-label={`Add event on ${cell.dateKey}`}
                        onClick={() => openCreateForDate(cell.dateKey)}
                      >
                        <Plus size={13} />
                      </button>
                    </div>

                    <div className={styles.chipList}>
                      {dayItems?.events.map((event) => (
                        <button
                          key={event.id}
                          type="button"
                          className={styles.eventChip}
                          onClick={() => {
                            setCreateDate(null);
                            setSelectedTask(null);
                            setEditingEvent(null);
                            setSelectedEvent(event);
                          }}
                        >
                          {!event.allDay
                            ? `${formatTimeShort(event.startsAt)} `
                            : ""}
                          {event.title}
                        </button>
                      ))}
                      {dayItems?.tasks.map((task) => (
                        <button
                          key={task.id}
                          type="button"
                          className={[
                            styles.taskChip,
                            task.status === "DONE" ? styles.taskChipDone : "",
                          ]
                            .filter(Boolean)
                            .join(" ")}
                          onClick={() => {
                            setCreateDate(null);
                            setSelectedEvent(null);
                            setEditingEvent(null);
                            setSelectedTask(task);
                          }}
                        >
                          <CheckSquare size={11} aria-hidden="true" />
                          {task.title}
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        ) : null}

        {viewMode === "week" ? (
          <div className={styles.weekGrid}>
            {getWeekGrid(anchorDate).days.map((dateKey, idx) => {
              const dayItems = itemsByDay.get(dateKey);
              const isToday = dateKey === todayKey;
              const dayNum = parseDateKey(dateKey).day;

              return (
                <div key={dateKey} className={styles.weekColumn}>
                  <div className={styles.weekColumnHeader}>
                    <span className={styles.weekdayCell}>{WEEKDAYS[idx]}</span>
                    <span
                      className={[
                        styles.dayNumber,
                        isToday ? styles.dayNumberToday : "",
                      ]
                        .filter(Boolean)
                        .join(" ")}
                    >
                      {dayNum}
                    </span>
                  </div>
                  <div className={styles.chipList}>
                    {dayItems?.events.map((event) => (
                      <button
                        key={event.id}
                        type="button"
                        className={styles.eventChip}
                        onClick={() => {
                          setCreateDate(null);
                          setSelectedTask(null);
                          setEditingEvent(null);
                          setSelectedEvent(event);
                        }}
                      >
                        {!event.allDay
                          ? `${formatTimeShort(event.startsAt)} `
                          : "All day · "}
                        {event.title}
                      </button>
                    ))}
                    {dayItems?.tasks.map((task) => (
                      <button
                        key={task.id}
                        type="button"
                        className={[
                          styles.taskChip,
                          task.status === "DONE" ? styles.taskChipDone : "",
                        ]
                          .filter(Boolean)
                          .join(" ")}
                        onClick={() => {
                          setCreateDate(null);
                          setSelectedEvent(null);
                          setEditingEvent(null);
                          setSelectedTask(task);
                        }}
                      >
                        <CheckSquare size={11} aria-hidden="true" />
                        {task.title}
                      </button>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        ) : null}

        {viewMode === "day" ? (
          <div className={styles.dayAgenda}>
            {calendarQuery.isLoading ? (
              <p className={styles.agendaEmpty}>Loading day schedule...</p>
            ) : (itemsByDay.get(anchorDate)?.events.length ?? 0) === 0 &&
              (itemsByDay.get(anchorDate)?.tasks.length ?? 0) === 0 ? (
              <p className={styles.agendaEmpty}>
                No events or tasks scheduled for this day.
              </p>
            ) : (
              <>
                {itemsByDay.get(anchorDate)?.events.map((event) => (
                  <button
                    key={event.id}
                    type="button"
                    className={`${styles.agendaItem} ${styles.agendaItemEvent}`}
                    onClick={() => {
                      setCreateDate(null);
                      setSelectedTask(null);
                      setEditingEvent(null);
                      setSelectedEvent(event);
                    }}
                  >
                    <div>
                      <div className={styles.agendaItemTitle}>{event.title}</div>
                      <div className={styles.agendaItemSub}>
                        {event.allDay
                          ? "All day"
                          : `${formatTimeShort(event.startsAt)}${event.endsAt ? ` – ${formatTimeShort(event.endsAt)}` : ""}`}
                        {event.location ? ` · ${event.location}` : ""}
                      </div>
                    </div>
                  </button>
                ))}
                {itemsByDay.get(anchorDate)?.tasks.map((task) => (
                  <button
                    key={task.id}
                    type="button"
                    className={[
                      styles.agendaItem,
                      styles.agendaItemTask,
                      task.status === "DONE" ? styles.taskChipDone : "",
                    ]
                      .filter(Boolean)
                      .join(" ")}
                    onClick={() => {
                      setCreateDate(null);
                      setSelectedEvent(null);
                      setEditingEvent(null);
                      setSelectedTask(task);
                    }}
                  >
                    <div>
                      <div className={styles.agendaItemTitle}>{task.title}</div>
                      <div className={styles.agendaItemSub}>
                        Task · {task.priority} · {task.category}
                      </div>
                    </div>
                  </button>
                ))}
              </>
            )}
          </div>
        ) : null}
      </div>
    </section>
  );
}
