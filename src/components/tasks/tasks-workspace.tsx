"use client";

import { useState, type FormEvent } from "react";
import { TextField } from "@/components/auth/auth-fields";
import { SelectField, TextareaField } from "@/components/ui/form-fields";
import { ModalDialog } from "@/components/ui/modal-dialog";
import {
  TASK_PRIORITIES,
  TASK_STATUSES,
  formatShortDate,
  isTaskOverdue,
  type TaskPriorityValue,
  type TaskStatusValue,
} from "@/lib/format";
import type { SerializedTask } from "@/lib/task-helpers";
import { createTaskSchema } from "@/lib/validations/tasks";

export interface TaskContactOption {
  id: string;
  firstName: string;
  lastName: string | null;
  company: string | null;
}

export interface TaskDealOption {
  id: string;
  title: string;
}

interface TasksWorkspaceProps {
  initialTasks: SerializedTask[];
  contacts: TaskContactOption[];
  deals: TaskDealOption[];
}

type TaskFilter = "ALL" | "OPEN" | "OVERDUE" | "DONE";

interface TaskFormState {
  title: string;
  description: string;
  dueAt: string;
  status: TaskStatusValue;
  priority: TaskPriorityValue;
  contactId: string;
  dealId: string;
}

type FormFieldKey = keyof TaskFormState;
type FormErrors = Partial<Record<FormFieldKey, string>>;

const EMPTY_FORM: TaskFormState = {
  title: "",
  description: "",
  dueAt: "",
  status: "TODO",
  priority: "MEDIUM",
  contactId: "",
  dealId: "",
};

const FIELD_ELEMENT_IDS: Record<FormFieldKey, string> = {
  title: "task-title",
  description: "task-description",
  dueAt: "task-due-at",
  status: "task-status",
  priority: "task-priority",
  contactId: "task-contact-id",
  dealId: "task-deal-id",
};

function contactLabel(c: TaskContactOption): string {
  const full = [c.firstName, c.lastName].filter(Boolean).join(" ");
  return c.company ? `${full} (${c.company})` : full;
}

function toDateInputValue(iso: string | null): string {
  if (!iso) return "";
  return iso.slice(0, 10);
}

export function TasksWorkspace({
  initialTasks,
  contacts,
  deals,
}: TasksWorkspaceProps) {
  const [tasks, setTasks] = useState<SerializedTask[]>(initialTasks);
  const [filter, setFilter] = useState<TaskFilter>("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [listError, setListError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  // Create / Edit modal state
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<SerializedTask | null>(null);
  const [formState, setFormState] = useState<TaskFormState>(EMPTY_FORM);
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [fieldErrors, setFieldErrors] = useState<FormErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  // Delete confirmation modal state
  const [deletingTask, setDeletingTask] = useState<SerializedTask | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const overdueCount = tasks.filter((t) =>
    isTaskOverdue(t.dueAt, t.status)
  ).length;
  const openCount = tasks.filter(
    (t) => t.status === "TODO" || t.status === "IN_PROGRESS"
  ).length;
  const doneCount = tasks.filter((t) => t.status === "DONE").length;

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const visibleTasks = tasks.filter((task) => {
    if (
      filter === "OPEN" &&
      task.status !== "TODO" &&
      task.status !== "IN_PROGRESS"
    ) {
      return false;
    }
    if (filter === "OVERDUE" && !isTaskOverdue(task.dueAt, task.status)) {
      return false;
    }
    if (filter === "DONE" && task.status !== "DONE") {
      return false;
    }

    if (normalizedQuery) {
      const contactText = task.contact
        ? contactLabel(task.contact).toLowerCase()
        : "";
      const dealText = task.deal ? task.deal.title.toLowerCase() : "";
      const descText = task.description ? task.description.toLowerCase() : "";
      return (
        task.title.toLowerCase().includes(normalizedQuery) ||
        descText.includes(normalizedQuery) ||
        contactText.includes(normalizedQuery) ||
        dealText.includes(normalizedQuery)
      );
    }

    return true;
  });

  function openCreateModal(): void {
    setEditingTask(null);
    setFormState(EMPTY_FORM);
    setTouched({});
    setFieldErrors({});
    setFormError(null);
    setEditorOpen(true);
  }

  function openEditModal(task: SerializedTask): void {
    setEditingTask(task);
    setFormState({
      title: task.title,
      description: task.description ?? "",
      dueAt: toDateInputValue(task.dueAt),
      status: task.status,
      priority: task.priority,
      contactId: task.contactId ?? "",
      dealId: task.dealId ?? "",
    });
    setTouched({});
    setFieldErrors({});
    setFormError(null);
    setEditorOpen(true);
  }

  function validateSingle(
    field: FormFieldKey,
    value: string
  ): string | undefined {
    const result = createTaskSchema.shape[field].safeParse(value);
    return result.success ? undefined : result.error.issues[0]?.message;
  }

  function handleFieldChange(field: FormFieldKey, value: string): void {
    setTouched((prev) => ({ ...prev, [field]: true }));
    setFormState((prev) => ({ ...prev, [field]: value }));

    if (fieldErrors[field]) {
      const issue = validateSingle(field, value);
      if (!issue) {
        setFieldErrors((prev) => ({ ...prev, [field]: undefined }));
      }
    }
    if (formError) setFormError(null);
  }

  function handleFieldBlur(field: FormFieldKey, value: string): void {
    if (!touched[field] && value.length === 0) return;
    const issue = validateSingle(field, value);
    setFieldErrors((prev) => ({ ...prev, [field]: issue }));
  }

  async function handleSaveTask(
    event: FormEvent<HTMLFormElement>
  ): Promise<void> {
    event.preventDefault();
    setFormError(null);

    const parsed = createTaskSchema.safeParse(formState);
    if (!parsed.success) {
      const nextErrors: FormErrors = {};
      let firstInvalidField: FormFieldKey | null = null;

      for (const issue of parsed.error.issues) {
        const key = issue.path[0] as FormFieldKey | undefined;
        if (key && key in FIELD_ELEMENT_IDS && !nextErrors[key]) {
          nextErrors[key] = issue.message;
          if (!firstInvalidField) firstInvalidField = key;
        }
      }

      setFieldErrors(nextErrors);
      if (firstInvalidField) {
        document.getElementById(FIELD_ELEMENT_IDS[firstInvalidField])?.focus();
      }
      return;
    }

    setIsSaving(true);
    try {
      const endpoint = editingTask
        ? `/api/tasks/${editingTask.id}`
        : "/api/tasks";
      const method = editingTask ? "PATCH" : "POST";

      const res = await fetch(endpoint, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: formState.title,
          description: formState.description || null,
          dueAt: formState.dueAt || null,
          status: formState.status,
          priority: formState.priority,
          contactId: formState.contactId || null,
          dealId: formState.dealId || null,
        }),
      });

      const payload = (await res.json()) as {
        task?: SerializedTask;
        message?: string;
        details?: Array<{ field: string; issue: string }>;
      };

      if (!res.ok || !payload.task) {
        if (payload.details) {
          const serverErrors: FormErrors = {};
          for (const detail of payload.details) {
            const key = detail.field as FormFieldKey;
            if (key in FIELD_ELEMENT_IDS) {
              serverErrors[key] = detail.issue;
            }
          }
          setFieldErrors(serverErrors);
        }
        setFormError(payload.message ?? "Unable to save task.");
        return;
      }

      const saved = payload.task;
      setTasks((prev) =>
        editingTask
          ? prev.map((t) => (t.id === saved.id ? saved : t))
          : [saved, ...prev]
      );
      setEditorOpen(false);
      setStatusMessage(
        editingTask
          ? `Updated task "${saved.title}".`
          : `Created task "${saved.title}".`
      );
    } catch {
      setFormError("Network error while saving task.");
    } finally {
      setIsSaving(false);
    }
  }

  async function handleToggleDone(task: SerializedTask): Promise<void> {
    const nextStatus: TaskStatusValue =
      task.status === "DONE" ? "TODO" : "DONE";
    const previousTasks = tasks;
    setListError(null);

    setTasks((prev) =>
      prev.map((t) => (t.id === task.id ? { ...t, status: nextStatus } : t))
    );

    try {
      const res = await fetch(`/api/tasks/${task.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });

      const payload = (await res.json()) as {
        task?: SerializedTask;
        message?: string;
      };

      if (!res.ok || !payload.task) {
        setTasks(previousTasks);
        setListError(payload.message ?? "Unable to update task status.");
        return;
      }

      const updated = payload.task;
      setTasks((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
      setStatusMessage(
        nextStatus === "DONE"
          ? `Marked "${updated.title}" as done.`
          : `Reopened "${updated.title}".`
      );
    } catch {
      setTasks(previousTasks);
      setListError("Network error while updating task status.");
    }
  }

  async function handleConfirmDelete(): Promise<void> {
    if (!deletingTask) return;
    setIsDeleting(true);
    setDeleteError(null);

    try {
      const res = await fetch(`/api/tasks/${deletingTask.id}`, {
        method: "DELETE",
      });
      const payload = (await res.json()) as { message?: string };

      if (!res.ok) {
        setDeleteError(payload.message ?? "Unable to delete task.");
        return;
      }

      const deletedTitle = deletingTask.title;
      setTasks((prev) => prev.filter((t) => t.id !== deletingTask.id));
      setDeletingTask(null);
      setStatusMessage(`Deleted task "${deletedTitle}".`);
    } catch {
      setDeleteError("Network error while deleting task.");
    } finally {
      setIsDeleting(false);
    }
  }

  const filterTabs: Array<{ value: TaskFilter; label: string; count: number }> =
    [
      { value: "ALL", label: "All", count: tasks.length },
      { value: "OPEN", label: "Open", count: openCount },
      { value: "OVERDUE", label: "Overdue", count: overdueCount },
      { value: "DONE", label: "Done", count: doneCount },
    ];

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Tasks
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Track follow-ups, due dates, and links to contacts or deals.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreateModal}
          className="min-h-[44px] rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-slate-800"
        >
          + Add task
        </button>
      </div>

      <section
        aria-label="Task summary"
        className="grid gap-3 sm:grid-cols-3"
      >
        <div className="rounded-xl border border-slate-200 bg-white px-4 py-3.5 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Open Tasks
          </p>
          <p className="mt-1 text-xl font-bold tabular-nums text-slate-900">
            {openCount}
          </p>
        </div>

        <div
          className={`rounded-xl border px-4 py-3.5 shadow-sm ${
            overdueCount > 0
              ? "border-rose-300 bg-rose-50/70"
              : "border-slate-200 bg-white"
          }`}
        >
          <p
            className={`text-xs font-semibold uppercase tracking-wider ${
              overdueCount > 0 ? "text-rose-700" : "text-slate-500"
            }`}
          >
            Overdue
          </p>
          <p
            className={`mt-1 text-xl font-bold tabular-nums ${
              overdueCount > 0 ? "text-rose-700" : "text-slate-900"
            }`}
          >
            {overdueCount}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white px-4 py-3.5 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Completed
          </p>
          <p className="mt-1 text-xl font-bold tabular-nums text-emerald-700">
            {doneCount}
          </p>
        </div>
      </section>

      {statusMessage ? (
        <div
          role="status"
          aria-live="polite"
          className="flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900"
        >
          <span>{statusMessage}</span>
          <button
            type="button"
            onClick={() => setStatusMessage(null)}
            className="text-xs font-semibold text-emerald-800 underline-offset-2 hover:underline"
          >
            Dismiss
          </button>
        </div>
      ) : null}

      {listError ? (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
        >
          {listError}
        </div>
      ) : null}

      <section className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter tasks">
          {filterTabs.map((tab) => {
            const active = filter === tab.value;
            return (
              <button
                key={tab.value}
                type="button"
                aria-pressed={active}
                onClick={() => setFilter(tab.value)}
                className={`min-h-[38px] rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${
                  active
                    ? "bg-slate-900 text-white"
                    : "border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                }`}
              >
                {tab.label} ({tab.count})
              </button>
            );
          })}
        </div>

        <search className="sm:w-72">
          <form onSubmit={(e) => e.preventDefault()}>
            <label htmlFor="tasks-search" className="visually-hidden">
              Search tasks
            </label>
            <input
              id="tasks-search"
              name="search"
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search tasks, contacts, deals"
              spellCheck={false}
              className="crm-input min-h-[40px] w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 placeholder:text-slate-400"
            />
          </form>
        </search>
      </section>

      {visibleTasks.length === 0 ? (
        <section className="rounded-2xl border border-slate-200 bg-white p-10 text-center shadow-sm">
          <h2 className="text-base font-semibold text-slate-900">
            {tasks.length === 0 ? "No tasks yet" : "No matching tasks"}
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            {tasks.length === 0
              ? "Create a follow-up task and link it to a contact or deal."
              : "Try switching filters or clearing your search query."}
          </p>
          <div className="mt-4">
            {tasks.length === 0 ? (
              <button
                type="button"
                onClick={openCreateModal}
                className="min-h-[44px] rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800"
              >
                + Add task
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setFilter("ALL");
                  setSearchQuery("");
                }}
                className="min-h-[44px] rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Reset filters
              </button>
            )}
          </div>
        </section>
      ) : (
        <ul className="flex flex-col gap-3">
          {visibleTasks.map((task) => {
            const overdue = isTaskOverdue(task.dueAt, task.status);
            const isDone = task.status === "DONE";
            const statusMeta =
              TASK_STATUSES.find((s) => s.value === task.status) ??
              TASK_STATUSES[0];
            const priorityMeta =
              TASK_PRIORITIES.find((p) => p.value === task.priority) ??
              TASK_PRIORITIES[1];

            return (
              <li
                key={task.id}
                className={`rounded-2xl border p-4 shadow-xs transition-colors ${
                  overdue
                    ? "border-rose-300 bg-rose-50/60"
                    : isDone
                      ? "border-slate-200 bg-slate-50/80"
                      : "border-slate-200 bg-white"
                }`}
              >
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="flex items-start gap-3">
                    <button
                      type="button"
                      aria-pressed={isDone}
                      aria-label={
                        isDone
                          ? `Reopen ${task.title}`
                          : `Mark ${task.title} as done`
                      }
                      onClick={() => void handleToggleDone(task)}
                      className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md border text-xs font-bold transition-colors ${
                        isDone
                          ? "border-emerald-600 bg-emerald-600 text-white"
                          : "border-slate-400 bg-white text-transparent hover:border-slate-700"
                      }`}
                    >
                      <span aria-hidden="true">✓</span>
                    </button>

                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2
                          className={`text-base font-semibold ${
                            isDone
                              ? "text-slate-500 line-through"
                              : "text-slate-900"
                          }`}
                        >
                          {task.title}
                        </h2>

                        {overdue ? (
                          <span className="rounded-full border border-rose-300 bg-rose-100 px-2.5 py-0.5 text-xs font-semibold text-rose-800">
                            Overdue
                          </span>
                        ) : null}

                        <span
                          className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${statusMeta.badgeClass}`}
                        >
                          {statusMeta.label}
                        </span>

                        <span
                          className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${priorityMeta.badgeClass}`}
                        >
                          {priorityMeta.label} priority
                        </span>
                      </div>

                      {task.description ? (
                        <p className="mt-1 text-sm text-slate-600">
                          {task.description}
                        </p>
                      ) : null}

                      <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600">
                        <span
                          className={
                            overdue ? "font-semibold text-rose-700" : ""
                          }
                        >
                          Due:{" "}
                          {task.dueAt ? formatShortDate(task.dueAt) : "No due date"}
                        </span>

                        {task.contact ? (
                          <span>Contact: {contactLabel(task.contact)}</span>
                        ) : null}

                        {task.deal ? (
                          <span>Deal: {task.deal.title}</span>
                        ) : null}
                      </div>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-2 self-end sm:self-start">
                    <button
                      type="button"
                      onClick={() => void handleToggleDone(task)}
                      className="min-h-[36px] rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
                    >
                      {isDone ? "Reopen" : "Mark done"}
                    </button>
                    <button
                      type="button"
                      onClick={() => openEditModal(task)}
                      aria-label={`Edit ${task.title}`}
                      className="min-h-[36px] rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setDeleteError(null);
                        setDeletingTask(task);
                      }}
                      aria-label={`Delete ${task.title}`}
                      className="min-h-[36px] rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-medium text-red-700 hover:bg-red-100"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <ModalDialog
        open={editorOpen}
        title={editingTask ? "Edit task" : "Add task"}
        onClose={() => setEditorOpen(false)}
      >
        <form
          onSubmit={handleSaveTask}
          method="POST"
          noValidate
          className="flex flex-col gap-4"
        >
          {formError ? (
            <div
              role="alert"
              className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
            >
              {formError}
            </div>
          ) : null}

          <TextField
            id="task-title"
            name="title"
            label="Task title"
            value={formState.title}
            error={fieldErrors.title}
            autoComplete="off"
            onChange={(value) => handleFieldChange("title", value)}
            onBlur={() => handleFieldBlur("title", formState.title)}
            inputProps={{
              type: "text",
              required: true,
              autoFocus: true,
              placeholder: "e.g. Send revised proposal to Acme India",
              enterKeyHint: "next",
            }}
          />

          <div className="grid gap-4 sm:grid-cols-3">
            <TextField
              id="task-due-at"
              name="dueAt"
              label="Due date"
              value={formState.dueAt}
              error={fieldErrors.dueAt}
              autoComplete="off"
              onChange={(value) => handleFieldChange("dueAt", value)}
              onBlur={() => handleFieldBlur("dueAt", formState.dueAt)}
              inputProps={{
                type: "date",
                enterKeyHint: "next",
              }}
            />

            <SelectField
              id="task-priority"
              name="priority"
              label="Priority"
              value={formState.priority}
              error={fieldErrors.priority}
              onChange={(value) => handleFieldChange("priority", value)}
            >
              {TASK_PRIORITIES.map((priority) => (
                <option key={priority.value} value={priority.value}>
                  {priority.label}
                </option>
              ))}
            </SelectField>

            <SelectField
              id="task-status"
              name="status"
              label="Status"
              value={formState.status}
              error={fieldErrors.status}
              onChange={(value) => handleFieldChange("status", value)}
            >
              {TASK_STATUSES.map((status) => (
                <option key={status.value} value={status.value}>
                  {status.label}
                </option>
              ))}
            </SelectField>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <SelectField
              id="task-contact-id"
              name="contactId"
              label="Linked contact (optional)"
              value={formState.contactId}
              error={fieldErrors.contactId}
              onChange={(value) => handleFieldChange("contactId", value)}
            >
              <option value="">No linked contact</option>
              {contacts.map((contact) => (
                <option key={contact.id} value={contact.id}>
                  {contactLabel(contact)}
                </option>
              ))}
            </SelectField>

            <SelectField
              id="task-deal-id"
              name="dealId"
              label="Linked deal (optional)"
              value={formState.dealId}
              error={fieldErrors.dealId}
              onChange={(value) => handleFieldChange("dealId", value)}
            >
              <option value="">No linked deal</option>
              {deals.map((deal) => (
                <option key={deal.id} value={deal.id}>
                  {deal.title}
                </option>
              ))}
            </SelectField>
          </div>

          <TextareaField
            id="task-description"
            name="description"
            label="Description"
            value={formState.description}
            error={fieldErrors.description}
            onChange={(value) => handleFieldChange("description", value)}
            onBlur={() =>
              handleFieldBlur("description", formState.description)
            }
            textareaProps={{
              rows: 3,
              enterKeyHint: "done",
            }}
          />

          <div className="mt-2 flex flex-wrap justify-end gap-3 border-t border-slate-200 pt-4">
            <button
              type="button"
              onClick={() => setEditorOpen(false)}
              className="min-h-[44px] rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSaving}
              aria-busy={isSaving}
              className="min-h-[44px] rounded-lg bg-slate-900 px-5 py-2 text-sm font-semibold text-white hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isSaving
                ? "Saving..."
                : editingTask
                  ? "Save changes"
                  : "Create task"}
            </button>
          </div>
        </form>
      </ModalDialog>

      <ModalDialog
        open={Boolean(deletingTask)}
        title="Delete task?"
        onClose={() => setDeletingTask(null)}
      >
        <div className="flex flex-col gap-4">
          {deleteError ? (
            <div
              role="alert"
              className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
            >
              {deleteError}
            </div>
          ) : null}

          <p className="text-sm text-slate-700">
            Are you sure you want to delete{" "}
            <span className="font-semibold text-slate-900">
              {deletingTask?.title ?? ""}
            </span>
            ?
          </p>

          <div className="flex flex-wrap justify-end gap-3 pt-2">
            <button
              type="button"
              autoFocus
              onClick={() => setDeletingTask(null)}
              className="min-h-[44px] rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={isDeleting}
              aria-busy={isDeleting}
              onClick={() => void handleConfirmDelete()}
              className="min-h-[44px] rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-60"
            >
              {isDeleting ? "Deleting..." : "Delete task"}
            </button>
          </div>
        </div>
      </ModalDialog>
    </div>
  );
}
