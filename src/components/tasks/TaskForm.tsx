"use client";

import { useState, type FormEvent } from "react";
import { DatePicker } from "@/components/common/DatePicker";
import {
  createTaskSchema,
  type RecurrenceFrequencyValue,
  type TaskCategoryValue,
  type TaskPriorityValue,
  type TaskStatusValue,
} from "@/lib/tasks/validation";
import styles from "./TaskForm.module.css";

export interface TaskFormValues {
  title: string;
  description: string;
  dueDate: string;
  priority: TaskPriorityValue;
  status: TaskStatusValue;
  category: TaskCategoryValue;
  recurrenceFrequency: RecurrenceFrequencyValue;
}

interface TaskFormProps {
  heading: string;
  submitLabel: string;
  initialValues?: Partial<TaskFormValues>;
  isSubmitting: boolean;
  serverError?: string | null;
  onSubmit: (values: TaskFormValues) => void;
  onCancel: () => void;
}

export function TaskForm({
  heading,
  submitLabel,
  initialValues,
  isSubmitting,
  serverError,
  onSubmit,
  onCancel,
}: TaskFormProps) {
  const [title, setTitle] = useState(initialValues?.title ?? "");
  const [description, setDescription] = useState(
    initialValues?.description ?? "",
  );
  const [dueDate, setDueDate] = useState(initialValues?.dueDate ?? "");
  const [priority, setPriority] = useState<TaskPriorityValue>(
    initialValues?.priority ?? "MEDIUM",
  );
  const [status, setStatus] = useState<TaskStatusValue>(
    initialValues?.status ?? "TODO",
  );
  const [category, setCategory] = useState<TaskCategoryValue>(
    initialValues?.category ?? "PERSONAL",
  );
  const [recurrenceFrequency, setRecurrenceFrequency] =
    useState<RecurrenceFrequencyValue>(
      initialValues?.recurrenceFrequency ?? "NONE",
    );
  const [validationError, setValidationError] = useState<string | null>(null);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setValidationError(null);

    const parsed = createTaskSchema.safeParse({
      title,
      description: description || null,
      dueDate: dueDate || null,
      priority,
      status,
      category,
      recurrence: { frequency: recurrenceFrequency, interval: 1 },
    });

    if (!parsed.success) {
      setValidationError(
        parsed.error.issues[0]?.message ?? "Please check the task details.",
      );
      return;
    }

    onSubmit({
      title: parsed.data.title,
      description: parsed.data.description ?? "",
      dueDate: parsed.data.dueDate ?? "",
      priority: parsed.data.priority,
      status: parsed.data.status,
      category: parsed.data.category,
      recurrenceFrequency,
    });
  }

  const displayError = validationError ?? serverError;

  return (
    <form onSubmit={handleSubmit} className={styles.formCard} noValidate>
      <div className={styles.formHeader}>
        <h2 className={styles.formTitle}>{heading}</h2>
      </div>

      {displayError ? (
        <div role="alert" className={styles.errorBanner}>
          {displayError}
        </div>
      ) : null}

      <div className={styles.field}>
        <label htmlFor="task-title" className={styles.label}>
          Title
        </label>
        <input
          id="task-title"
          type="text"
          className={styles.input}
          placeholder="e.g., Complete Database Systems assignment"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          disabled={isSubmitting}
          required
        />
      </div>

      <div className={styles.field}>
        <label htmlFor="task-description" className={styles.label}>
          Description (optional)
        </label>
        <textarea
          id="task-description"
          className={styles.textarea}
          placeholder="Add notes, links, or next steps..."
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          disabled={isSubmitting}
        />
      </div>

      <div className={styles.grid}>
        <div className={styles.field}>
          <label htmlFor="task-due-date" className={styles.label}>
            Due date
          </label>
          <DatePicker
            id="task-due-date"
            value={dueDate}
            onChange={setDueDate}
            placeholder="Select due date"
            disabled={isSubmitting}
          />
        </div>

        <div className={styles.field}>
          <label htmlFor="task-priority" className={styles.label}>
            Priority
          </label>
          <select
            id="task-priority"
            className={styles.select}
            value={priority}
            onChange={(e) => setPriority(e.target.value as TaskPriorityValue)}
            disabled={isSubmitting}
          >
            <option value="LOW">Low</option>
            <option value="MEDIUM">Medium</option>
            <option value="HIGH">High</option>
          </select>
        </div>

        <div className={styles.field}>
          <label htmlFor="task-status" className={styles.label}>
            Status
          </label>
          <select
            id="task-status"
            className={styles.select}
            value={status}
            onChange={(e) => setStatus(e.target.value as TaskStatusValue)}
            disabled={isSubmitting}
          >
            <option value="TODO">To Do</option>
            <option value="IN_PROGRESS">In Progress</option>
            <option value="DONE">Completed</option>
          </select>
        </div>

        <div className={styles.field}>
          <label htmlFor="task-category" className={styles.label}>
            Category
          </label>
          <select
            id="task-category"
            className={styles.select}
            value={category}
            onChange={(e) => setCategory(e.target.value as TaskCategoryValue)}
            disabled={isSubmitting}
          >
            <option value="PERSONAL">Personal</option>
            <option value="ACADEMIC">Academic</option>
            <option value="PROJECTS">Projects</option>
            <option value="OTHER">Other</option>
          </select>
        </div>

        <div className={styles.field}>
          <label htmlFor="task-recurrence" className={styles.label}>
            Repeats
          </label>
          <select
            id="task-recurrence"
            className={styles.select}
            value={recurrenceFrequency}
            onChange={(e) =>
              setRecurrenceFrequency(e.target.value as RecurrenceFrequencyValue)
            }
            disabled={isSubmitting}
          >
            <option value="NONE">Does not repeat</option>
            <option value="DAILY">Daily</option>
            <option value="WEEKLY">Weekly</option>
            <option value="MONTHLY">Monthly</option>
          </select>
        </div>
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
