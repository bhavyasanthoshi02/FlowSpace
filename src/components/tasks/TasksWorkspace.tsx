"use client";

import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Calendar,
  Check,
  Pencil,
  Plus,
  Repeat,
  Search,
  Trash2,
} from "lucide-react";
import type { TaskItem, TaskViewCounts } from "@/lib/tasks/service";
import type {
  TaskCategoryValue,
  TaskPriorityValue,
  TaskStatusValue,
  TaskViewValue,
} from "@/lib/tasks/validation";
import { TaskForm, type TaskFormValues } from "./TaskForm";
import styles from "./TasksWorkspace.module.css";

interface TasksResponse {
  tasks: TaskItem[];
  counts: TaskViewCounts;
}

const VIEW_TABS: readonly { id: TaskViewValue; label: string }[] = [
  { id: "today", label: "Today" },
  { id: "upcoming", label: "Upcoming" },
  { id: "overdue", label: "Overdue" },
  { id: "completed", label: "Completed" },
  { id: "all", label: "All" },
];

const STATUS_LABELS: Record<TaskStatusValue, string> = {
  TODO: "To Do",
  IN_PROGRESS: "In Progress",
  DONE: "Completed",
};

const PRIORITY_LABELS: Record<TaskPriorityValue, string> = {
  LOW: "Low",
  MEDIUM: "Medium",
  HIGH: "High",
};

const CATEGORY_LABELS: Record<TaskCategoryValue, string> = {
  PERSONAL: "Personal",
  ACADEMIC: "Academic",
  PROJECTS: "Projects",
  OTHER: "Other",
};

function getLocalDateString(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function formatDueDate(dateKey: string): string {
  const [y, m, d] = dateKey.split("-").map(Number);
  if (!y || !m || !d) {
    return dateKey;
  }
  const date = new Date(y, m - 1, d);
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(date);
}

export function TasksWorkspace() {
  const queryClient = useQueryClient();
  const localDate = useMemo(() => getLocalDateString(), []);

  const [view, setView] = useState<TaskViewValue>("today");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<TaskStatusValue | "">("");
  const [priorityFilter, setPriorityFilter] = useState<TaskPriorityValue | "">(
    "",
  );
  const [categoryFilter, setCategoryFilter] = useState<TaskCategoryValue | "">(
    "",
  );

  const [showCreateForm, setShowCreateForm] = useState(false);
  const [editingTask, setEditingTask] = useState<TaskItem | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [pendingStatusIds, setPendingStatusIds] = useState<ReadonlySet<string>>(
    () => new Set(),
  );
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const queryKey = [
    "tasks",
    view,
    statusFilter,
    priorityFilter,
    categoryFilter,
    search.trim(),
    localDate,
  ] as const;

  const tasksQuery = useQuery<TasksResponse>({
    queryKey,
    queryFn: async () => {
      const params = new URLSearchParams({ view, localDate });
      if (statusFilter) params.set("status", statusFilter);
      if (priorityFilter) params.set("priority", priorityFilter);
      if (categoryFilter) params.set("category", categoryFilter);
      if (search.trim()) params.set("search", search.trim());

      const res = await fetch(`/api/tasks?${params.toString()}`);
      const data = (await res.json()) as TasksResponse & { error?: string };
      if (!res.ok) {
        throw new Error(data.error ?? "Unable to load tasks.");
      }
      return data;
    },
  });

  const createMutation = useMutation({
    mutationFn: async (values: TaskFormValues) => {
      const res = await fetch("/api/tasks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: values.title,
          description: values.description || null,
          dueDate: values.dueDate || null,
          priority: values.priority,
          status: values.status,
          category: values.category,
          recurrence: { frequency: values.recurrenceFrequency, interval: 1 },
        }),
      });
      const data = (await res.json()) as { task?: TaskItem; error?: string };
      if (!res.ok) {
        throw new Error(data.error ?? "Unable to create task.");
      }
      return data.task;
    },
    onSuccess: () => {
      setShowCreateForm(false);
      setFeedback({ type: "success", text: "Task created." });
      void queryClient.invalidateQueries({ queryKey: ["tasks"] });
    },
    onError: (err: Error) => {
      setFeedback({ type: "error", text: err.message });
    },
  });

  const updateMutation = useMutation({
    mutationFn: async (payload: {
      id: string;
      body: Record<string, unknown>;
    }) => {
      const res = await fetch(`/api/tasks/${encodeURIComponent(payload.id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload.body),
      });
      const data = (await res.json()) as {
        task?: TaskItem;
        nextOccurrence?: TaskItem | null;
        error?: string;
      };
      if (!res.ok) {
        throw new Error(data.error ?? "Unable to update task.");
      }
      return data;
    },
    onSuccess: (data) => {
      setEditingTask(null);
      if (data.nextOccurrence) {
        setFeedback({
          type: "success",
          text: `Task completed. Next recurring occurrence scheduled for ${data.nextOccurrence.dueDate ? formatDueDate(data.nextOccurrence.dueDate) : "later"}.`,
        });
      } else {
        setFeedback({ type: "success", text: "Task updated." });
      }
      void queryClient.invalidateQueries({ queryKey: ["tasks"] });
    },
    onError: (err: Error) => {
      setFeedback({ type: "error", text: err.message });
    },
  });

  const statusMutation = useMutation({
    mutationFn: async (payload: { id: string; status: TaskStatusValue }) => {
      const res = await fetch(`/api/tasks/${encodeURIComponent(payload.id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: payload.status }),
      });
      const data = (await res.json()) as {
        task?: TaskItem;
        nextOccurrence?: TaskItem | null;
        error?: string;
      };
      if (!res.ok) {
        throw new Error(data.error ?? "Unable to update task status.");
      }
      return data;
    },
    onMutate: async (payload) => {
      setFeedback(null);
      setPendingStatusIds((prev) => {
        const next = new Set(prev);
        next.add(payload.id);
        return next;
      });

      await queryClient.cancelQueries({ queryKey: ["tasks"] });
      const previous = queryClient.getQueriesData<TasksResponse>({
        queryKey: ["tasks"],
      });

      queryClient.setQueriesData<TasksResponse>({ queryKey: ["tasks"] }, (old) => {
        if (!old) {
          return old;
        }
        return {
          ...old,
          tasks: old.tasks.map((item) =>
            item.id === payload.id ? { ...item, status: payload.status } : item,
          ),
        };
      });

      return { previous };
    },
    onError: (err: Error, _payload, context) => {
      if (context?.previous) {
        for (const [key, data] of context.previous) {
          queryClient.setQueryData(key, data);
        }
      }
      setFeedback({
        type: "error",
        text: err.message || "Could not update task status. Restored previous status.",
      });
    },
    onSuccess: (data) => {
      if (data.nextOccurrence) {
        setFeedback({
          type: "success",
          text: `Task completed. Next recurring occurrence scheduled for ${data.nextOccurrence.dueDate ? formatDueDate(data.nextOccurrence.dueDate) : "later"}.`,
        });
      }
    },
    onSettled: (_data, _error, payload) => {
      setPendingStatusIds((prev) => {
        const next = new Set(prev);
        next.delete(payload.id);
        return next;
      });
      void queryClient.invalidateQueries({ queryKey: ["tasks"] });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await fetch(`/api/tasks/${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        throw new Error(data.error ?? "Unable to delete task.");
      }
    },
    onSuccess: () => {
      setConfirmDeleteId(null);
      setFeedback({ type: "success", text: "Task deleted." });
      void queryClient.invalidateQueries({ queryKey: ["tasks"] });
    },
    onError: (err: Error) => {
      setFeedback({ type: "error", text: err.message });
    },
  });

  const counts = tasksQuery.data?.counts ?? {
    all: 0,
    today: 0,
    upcoming: 0,
    overdue: 0,
    completed: 0,
  };
  const tasks = tasksQuery.data?.tasks ?? [];

  return (
    <section className={styles.workspace} aria-label="Task management">
      <div className={styles.topBar}>
        <div className={styles.tabs} role="tablist" aria-label="Task views">
          {VIEW_TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={view === tab.id}
              className={[styles.tab, view === tab.id ? styles.tabActive : ""]
                .filter(Boolean)
                .join(" ")}
              onClick={() => setView(tab.id)}
            >
              <span>{tab.label}</span>
              <span className={styles.tabCount}>{counts[tab.id]}</span>
            </button>
          ))}
        </div>

        <button
          type="button"
          className={styles.newTaskButton}
          onClick={() => {
            setEditingTask(null);
            setShowCreateForm((prev) => !prev);
          }}
        >
          <Plus size={16} strokeWidth={2} aria-hidden="true" />
          New task
        </button>
      </div>

      <div className={styles.filtersRow}>
        <div className={styles.searchWrap}>
          <Search
            size={16}
            strokeWidth={1.85}
            className={styles.searchIcon}
            aria-hidden="true"
          />
          <input
            type="search"
            className={styles.searchInput}
            placeholder="Search tasks..."
            aria-label="Search tasks"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <select
          aria-label="Filter by status"
          className={styles.filterSelect}
          value={statusFilter}
          onChange={(e) =>
            setStatusFilter(e.target.value as TaskStatusValue | "")
          }
        >
          <option value="">All statuses</option>
          <option value="TODO">To Do</option>
          <option value="IN_PROGRESS">In Progress</option>
          <option value="DONE">Completed</option>
        </select>

        <select
          aria-label="Filter by priority"
          className={styles.filterSelect}
          value={priorityFilter}
          onChange={(e) =>
            setPriorityFilter(e.target.value as TaskPriorityValue | "")
          }
        >
          <option value="">All priorities</option>
          <option value="HIGH">High</option>
          <option value="MEDIUM">Medium</option>
          <option value="LOW">Low</option>
        </select>

        <select
          aria-label="Filter by category"
          className={styles.filterSelect}
          value={categoryFilter}
          onChange={(e) =>
            setCategoryFilter(e.target.value as TaskCategoryValue | "")
          }
        >
          <option value="">All categories</option>
          <option value="PERSONAL">Personal</option>
          <option value="ACADEMIC">Academic</option>
          <option value="PROJECTS">Projects</option>
          <option value="OTHER">Other</option>
        </select>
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

      {showCreateForm ? (
        <TaskForm
          heading="Create a new task"
          submitLabel="Create task"
          initialValues={{ dueDate: view === "today" ? localDate : "" }}
          isSubmitting={createMutation.isPending}
          serverError={
            createMutation.error instanceof Error
              ? createMutation.error.message
              : null
          }
          onSubmit={(values) => createMutation.mutate(values)}
          onCancel={() => setShowCreateForm(false)}
        />
      ) : null}

      {editingTask ? (
        <TaskForm
          key={editingTask.id}
          heading="Edit task"
          submitLabel="Save changes"
          initialValues={{
            title: editingTask.title,
            description: editingTask.description ?? "",
            dueDate: editingTask.dueDate ?? "",
            priority: editingTask.priority,
            status: editingTask.status,
            category: editingTask.category,
            recurrenceFrequency: editingTask.recurrence?.frequency ?? "NONE",
          }}
          isSubmitting={updateMutation.isPending}
          serverError={
            updateMutation.error instanceof Error
              ? updateMutation.error.message
              : null
          }
          onSubmit={(values) =>
            updateMutation.mutate({
              id: editingTask.id,
              body: {
                title: values.title,
                description: values.description || null,
                dueDate: values.dueDate || null,
                priority: values.priority,
                status: values.status,
                category: values.category,
                recurrence: {
                  frequency: values.recurrenceFrequency,
                  interval: 1,
                },
              },
            })
          }
          onCancel={() => setEditingTask(null)}
        />
      ) : null}

      {tasksQuery.isLoading ? (
        <div className={styles.emptyState}>
          <p className={styles.emptyText}>Loading your tasks...</p>
        </div>
      ) : tasksQuery.isError ? (
        <div role="alert" className={styles.bannerError}>
          {tasksQuery.error instanceof Error
            ? tasksQuery.error.message
            : "Unable to load tasks."}
        </div>
      ) : tasks.length === 0 ? (
        <div className={styles.emptyState}>
          <h3 className={styles.emptyTitle}>No tasks in this view</h3>
          <p className={styles.emptyText}>
            Create a new task or adjust your filters to see other items.
          </p>
        </div>
      ) : (
        <div className={styles.listSurface}>
          {tasks.map((task) => {
            const isDone = task.status === "DONE";
            const isConfirmingDelete = confirmDeleteId === task.id;
            const isStatusPending = pendingStatusIds.has(task.id);

            return (
              <article key={task.id} className={styles.taskRow}>
                <div className={styles.taskMain}>
                  <button
                    type="button"
                    className={[
                      styles.checkButton,
                      isDone ? styles.checkButtonDone : "",
                    ]
                      .filter(Boolean)
                      .join(" ")}
                    aria-label={
                      isDone
                        ? `Mark "${task.title}" as To Do`
                        : `Mark "${task.title}" as Completed`
                    }
                    onClick={() => {
                      if (isStatusPending) return;
                      statusMutation.mutate({
                        id: task.id,
                        status: isDone ? "TODO" : "DONE",
                      });
                    }}
                    disabled={isStatusPending}
                  >
                    {isDone ? <Check size={13} strokeWidth={2.4} /> : null}
                  </button>

                  <div className={styles.taskBody}>
                    <h3
                      className={[
                        styles.taskTitle,
                        isDone ? styles.taskTitleDone : "",
                      ]
                        .filter(Boolean)
                        .join(" ")}
                    >
                      {task.title}
                    </h3>
                    {task.description ? (
                      <p className={styles.taskDescription}>
                        {task.description}
                      </p>
                    ) : null}

                    <div className={styles.metaRow}>
                      <span
                        className={[
                          styles.pill,
                          task.priority === "HIGH"
                            ? styles.pillPriorityHigh
                            : "",
                        ]
                          .filter(Boolean)
                          .join(" ")}
                      >
                        {PRIORITY_LABELS[task.priority]}
                      </span>
                      <select
                        aria-label={`Change status for "${task.title}"`}
                        className={[
                          styles.statusSelect,
                          task.status === "IN_PROGRESS"
                            ? styles.statusSelectInProgress
                            : "",
                          task.status === "DONE" ? styles.statusSelectDone : "",
                          isStatusPending ? styles.statusSelectPending : "",
                        ]
                          .filter(Boolean)
                          .join(" ")}
                        value={task.status}
                        disabled={isStatusPending}
                        onChange={(e) => {
                          const nextStatus = e.target.value as TaskStatusValue;
                          if (nextStatus === task.status || isStatusPending) {
                            return;
                          }
                          statusMutation.mutate({
                            id: task.id,
                            status: nextStatus,
                          });
                        }}
                      >
                        <option value="TODO">{STATUS_LABELS.TODO}</option>
                        <option value="IN_PROGRESS">
                          {STATUS_LABELS.IN_PROGRESS}
                        </option>
                        <option value="DONE">{STATUS_LABELS.DONE}</option>
                      </select>
                      <span className={[styles.pill, styles.pillSage].join(" ")}>
                        {CATEGORY_LABELS[task.category]}
                      </span>
                      {task.dueDate ? (
                        <span className={styles.pill}>
                          <Calendar size={12} strokeWidth={1.9} aria-hidden="true" />
                          {formatDueDate(task.dueDate)}
                        </span>
                      ) : null}
                      {task.recurrence ? (
                        <span className={styles.pill}>
                          <Repeat size={12} strokeWidth={1.9} aria-hidden="true" />
                          {task.recurrence.frequency.charAt(0) +
                            task.recurrence.frequency.slice(1).toLowerCase()}
                        </span>
                      ) : null}
                    </div>
                  </div>
                </div>

                <div className={styles.rowActions}>
                  <button
                    type="button"
                    className={styles.iconAction}
                    onClick={() => {
                      setShowCreateForm(false);
                      setEditingTask(task);
                    }}
                  >
                    <Pencil size={13} strokeWidth={1.9} aria-hidden="true" />
                    Edit
                  </button>

                  {isConfirmingDelete ? (
                    <>
                      <button
                        type="button"
                        className={styles.confirmDeleteButton}
                        onClick={() => deleteMutation.mutate(task.id)}
                        disabled={deleteMutation.isPending}
                      >
                        {deleteMutation.isPending ? "Deleting..." : "Confirm"}
                      </button>
                      <button
                        type="button"
                        className={styles.iconAction}
                        onClick={() => setConfirmDeleteId(null)}
                        disabled={deleteMutation.isPending}
                      >
                        Cancel
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      className={styles.iconAction}
                      onClick={() => setConfirmDeleteId(task.id)}
                      aria-label={`Delete "${task.title}"`}
                    >
                      <Trash2 size={13} strokeWidth={1.9} aria-hidden="true" />
                      Delete
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
