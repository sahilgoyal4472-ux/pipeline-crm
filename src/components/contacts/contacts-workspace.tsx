"use client";

import { useState, type FormEvent } from "react";
import { TextField } from "@/components/auth/auth-fields";
import { SelectField, TextareaField } from "@/components/ui/form-fields";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { CONTACT_STATUSES, type ContactStatusValue } from "@/lib/format";
import { createContactSchema } from "@/lib/validations/contacts";

export interface ContactRecord {
  id: string;
  firstName: string;
  lastName: string | null;
  email: string | null;
  phone: string | null;
  company: string | null;
  jobTitle: string | null;
  status: ContactStatusValue;
  notes: string | null;
  createdAt: string;
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

interface ContactsWorkspaceProps {
  initialContacts: ContactRecord[];
  initialMeta: PaginationMeta;
}

interface ContactFormState {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  company: string;
  jobTitle: string;
  status: ContactStatusValue;
  notes: string;
}

type FormFieldKey = keyof ContactFormState;
type FormErrors = Partial<Record<FormFieldKey, string>>;

const EMPTY_FORM: ContactFormState = {
  firstName: "",
  lastName: "",
  email: "",
  phone: "",
  company: "",
  jobTitle: "",
  status: "LEAD",
  notes: "",
};

const FIELD_ELEMENT_IDS: Record<FormFieldKey, string> = {
  firstName: "contact-first-name",
  lastName: "contact-last-name",
  email: "contact-email",
  phone: "contact-phone",
  company: "contact-company",
  jobTitle: "contact-job-title",
  status: "contact-status",
  notes: "contact-notes",
};

function statusBadge(status: ContactStatusValue) {
  return (
    CONTACT_STATUSES.find((item) => item.value === status) ??
    CONTACT_STATUSES[0]
  );
}

function fullName(contact: ContactRecord): string {
  return [contact.firstName, contact.lastName].filter(Boolean).join(" ");
}

export function ContactsWorkspace({
  initialContacts,
  initialMeta,
}: ContactsWorkspaceProps) {
  const [contacts, setContacts] = useState<ContactRecord[]>(initialContacts);
  const [meta, setMeta] = useState<PaginationMeta>(initialMeta);
  const [searchInput, setSearchInput] = useState("");
  const [appliedSearch, setAppliedSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");

  const [isLoading, setIsLoading] = useState(false);
  const [listError, setListError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  // Create / Edit modal state
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingContact, setEditingContact] = useState<ContactRecord | null>(
    null
  );
  const [formState, setFormState] = useState<ContactFormState>(EMPTY_FORM);
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [fieldErrors, setFieldErrors] = useState<FormErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  // Delete confirmation modal state
  const [deletingContact, setDeletingContact] = useState<ContactRecord | null>(
    null
  );
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  async function fetchContacts(
    nextPage: number,
    nextSearch: string,
    nextStatus: string
  ): Promise<void> {
    setIsLoading(true);
    setListError(null);

    try {
      const params = new URLSearchParams({
        page: String(nextPage),
        limit: String(meta.limit),
      });
      if (nextSearch.trim()) params.set("search", nextSearch.trim());
      if (nextStatus !== "ALL") params.set("status", nextStatus);

      const res = await fetch(`/api/contacts?${params.toString()}`);
      const payload = (await res.json()) as {
        data?: ContactRecord[];
        meta?: PaginationMeta;
        message?: string;
      };

      if (!res.ok || !payload.data || !payload.meta) {
        setListError(payload.message ?? "Unable to load contacts.");
        return;
      }

      setContacts(payload.data);
      setMeta(payload.meta);
    } catch {
      setListError("Network error while loading contacts.");
    } finally {
      setIsLoading(false);
    }
  }

  function handleSearchSubmit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    setAppliedSearch(searchInput);
    void fetchContacts(1, searchInput, statusFilter);
  }

  function handleStatusFilterChange(nextStatus: string): void {
    setStatusFilter(nextStatus);
    void fetchContacts(1, appliedSearch, nextStatus);
  }

  function handleResetFilters(): void {
    setSearchInput("");
    setAppliedSearch("");
    setStatusFilter("ALL");
    void fetchContacts(1, "", "ALL");
  }

  function openCreateModal(): void {
    setEditingContact(null);
    setFormState(EMPTY_FORM);
    setTouched({});
    setFieldErrors({});
    setFormError(null);
    setEditorOpen(true);
  }

  function openEditModal(contact: ContactRecord): void {
    setEditingContact(contact);
    setFormState({
      firstName: contact.firstName,
      lastName: contact.lastName ?? "",
      email: contact.email ?? "",
      phone: contact.phone ?? "",
      company: contact.company ?? "",
      jobTitle: contact.jobTitle ?? "",
      status: contact.status,
      notes: contact.notes ?? "",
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
    const result = createContactSchema.shape[field].safeParse(value);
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

  async function handleSaveContact(
    event: FormEvent<HTMLFormElement>
  ): Promise<void> {
    event.preventDefault();
    setFormError(null);

    const parsed = createContactSchema.safeParse(formState);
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
      const endpoint = editingContact
        ? `/api/contacts/${editingContact.id}`
        : "/api/contacts";
      const method = editingContact ? "PATCH" : "POST";

      const res = await fetch(endpoint, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formState),
      });

      const payload = (await res.json()) as {
        message?: string;
        details?: Array<{ field: string; issue: string }>;
      };

      if (!res.ok) {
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
        setFormError(payload.message ?? "Unable to save contact.");
        return;
      }

      setEditorOpen(false);
      const savedName = [formState.firstName.trim(), formState.lastName.trim()]
        .filter(Boolean)
        .join(" ");
      setStatusMessage(
        editingContact
          ? `Updated contact ${savedName}.`
          : `Created contact ${savedName}.`
      );
      await fetchContacts(
        editingContact ? meta.page : 1,
        appliedSearch,
        statusFilter
      );
    } catch {
      setFormError("Network error while saving contact.");
    } finally {
      setIsSaving(false);
    }
  }

  async function handleConfirmDelete(): Promise<void> {
    if (!deletingContact) return;
    setIsDeleting(true);
    setDeleteError(null);

    try {
      const res = await fetch(`/api/contacts/${deletingContact.id}`, {
        method: "DELETE",
      });
      const payload = (await res.json()) as { message?: string };

      if (!res.ok) {
        setDeleteError(payload.message ?? "Unable to delete contact.");
        return;
      }

      const deletedName = fullName(deletingContact);
      setDeletingContact(null);
      setStatusMessage(`Deleted contact ${deletedName}.`);

      const nextPage =
        contacts.length === 1 && meta.page > 1 ? meta.page - 1 : meta.page;
      await fetchContacts(nextPage, appliedSearch, statusFilter);
    } catch {
      setDeleteError("Network error while deleting contact.");
    } finally {
      setIsDeleting(false);
    }
  }

  const startItem = meta.total === 0 ? 0 : (meta.page - 1) * meta.limit + 1;
  const endItem = Math.min(meta.total, meta.page * meta.limit);
  const hasFilters = appliedSearch.length > 0 || statusFilter !== "ALL";

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Contacts
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Manage people and leads owned by you.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreateModal}
          className="min-h-[44px] rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-slate-800"
        >
          + Add contact
        </button>
      </div>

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

      <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <search>
          <form
            onSubmit={handleSearchSubmit}
            className="flex flex-col gap-3 sm:flex-row sm:items-end"
          >
            <div className="flex flex-1 flex-col gap-1">
              <label
                htmlFor="contacts-search"
                className="text-xs font-semibold uppercase tracking-wider text-slate-600"
              >
                Search contacts
              </label>
              <input
                id="contacts-search"
                name="search"
                type="search"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search by name, email, company, or phone"
                spellCheck={false}
                enterKeyHint="search"
                className="crm-input min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-base text-slate-900 placeholder:text-slate-400"
              />
            </div>

            <div className="flex flex-col gap-1 sm:w-44">
              <label
                htmlFor="contacts-status-filter"
                className="text-xs font-semibold uppercase tracking-wider text-slate-600"
              >
                Status
              </label>
              <select
                id="contacts-status-filter"
                name="status"
                value={statusFilter}
                onChange={(e) => handleStatusFilterChange(e.target.value)}
                className="crm-input min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-base text-slate-900"
              >
                <option value="ALL">All statuses</option>
                {CONTACT_STATUSES.map((status) => (
                  <option key={status.value} value={status.value}>
                    {status.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex gap-2">
              <button
                type="submit"
                disabled={isLoading}
                className="min-h-[44px] rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
              >
                Search
              </button>
              {hasFilters ? (
                <button
                  type="button"
                  onClick={handleResetFilters}
                  className="min-h-[44px] rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Clear
                </button>
              ) : null}
            </div>
          </form>
        </search>
      </section>

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        {isLoading && contacts.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-600">
            Loading contacts...
          </div>
        ) : contacts.length === 0 ? (
          <div className="p-10 text-center">
            <h2 className="text-base font-semibold text-slate-900">
              {hasFilters
                ? "No contacts match your search"
                : "No contacts yet"}
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              {hasFilters
                ? "Try adjusting your search query or status filter."
                : "Add your first contact to start building your sales pipeline."}
            </p>
            <div className="mt-4">
              {hasFilters ? (
                <button
                  type="button"
                  onClick={handleResetFilters}
                  className="min-h-[44px] rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Clear filters
                </button>
              ) : (
                <button
                  type="button"
                  onClick={openCreateModal}
                  className="min-h-[44px] rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800"
                >
                  + Add contact
                </button>
              )}
            </div>
          </div>
        ) : (
          <div
            tabIndex={0}
            role="region"
            aria-labelledby="contacts-table-caption"
            className={`table-wrapper responsive-table ${isLoading ? "opacity-60" : ""}`}
          >
            <table>
              <caption id="contacts-table-caption" className="visually-hidden">
                Contacts directory
              </caption>
              <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wider text-slate-600">
                <tr>
                  <th scope="col" className="border-b border-slate-200 px-4 py-3">
                    Name
                  </th>
                  <th scope="col" className="border-b border-slate-200 px-4 py-3">
                    Company
                  </th>
                  <th scope="col" className="border-b border-slate-200 px-4 py-3">
                    Email
                  </th>
                  <th scope="col" className="border-b border-slate-200 px-4 py-3">
                    Phone
                  </th>
                  <th scope="col" className="border-b border-slate-200 px-4 py-3">
                    Status
                  </th>
                  <th
                    scope="col"
                    className="border-b border-slate-200 px-4 py-3 text-right"
                  >
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-sm text-slate-700">
                {contacts.map((contact) => {
                  const name = fullName(contact);
                  const badge = statusBadge(contact.status);

                  return (
                    <tr key={contact.id} className="hover:bg-slate-50/70">
                      <th
                        scope="row"
                        className="px-4 py-3.5 text-left font-medium text-slate-900"
                      >
                        <div>{name}</div>
                        {contact.jobTitle ? (
                          <div className="text-xs font-normal text-slate-500">
                            {contact.jobTitle}
                          </div>
                        ) : null}
                      </th>
                      <td data-label="Company" className="px-4 py-3.5">
                        {contact.company ?? "—"}
                      </td>
                      <td data-label="Email" className="px-4 py-3.5">
                        {contact.email ?? "—"}
                      </td>
                      <td data-label="Phone" className="px-4 py-3.5">
                        {contact.phone ?? "—"}
                      </td>
                      <td data-label="Status" className="px-4 py-3.5">
                        <span
                          className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold ${badge.badgeClass}`}
                        >
                          {badge.label}
                        </span>
                      </td>
                      <td
                        data-label="Actions"
                        className="px-4 py-3.5 text-right"
                      >
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => openEditModal(contact)}
                            aria-label={`Edit ${name}`}
                            className="min-h-[36px] rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setDeleteError(null);
                              setDeletingContact(contact);
                            }}
                            aria-label={`Delete ${name}`}
                            className="min-h-[36px] rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-medium text-red-700 hover:bg-red-100"
                          >
                            Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-slate-50/70 px-4 py-3 text-sm text-slate-600">
          <p>
            Showing <span className="font-medium text-slate-900">{startItem}</span>
            –<span className="font-medium text-slate-900">{endItem}</span> of{" "}
            <span className="font-medium text-slate-900">{meta.total}</span>{" "}
            {meta.total === 1 ? "contact" : "contacts"}
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={meta.page <= 1 || isLoading}
              onClick={() =>
                void fetchContacts(meta.page - 1, appliedSearch, statusFilter)
              }
              className="min-h-[40px] rounded-lg border border-slate-300 bg-white px-3.5 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50"
            >
              Previous
            </button>
            <span className="px-2 text-xs font-medium text-slate-700">
              Page {meta.page} of {meta.totalPages}
            </span>
            <button
              type="button"
              disabled={meta.page >= meta.totalPages || isLoading}
              onClick={() =>
                void fetchContacts(meta.page + 1, appliedSearch, statusFilter)
              }
              className="min-h-[40px] rounded-lg border border-slate-300 bg-white px-3.5 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50"
            >
              Next
            </button>
          </div>
        </div>
      </section>

      <ModalDialog
        open={editorOpen}
        title={editingContact ? "Edit contact" : "Add contact"}
        onClose={() => setEditorOpen(false)}
      >
        <form
          onSubmit={handleSaveContact}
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

          <div className="grid gap-4 sm:grid-cols-2">
            <TextField
              id="contact-first-name"
              name="firstName"
              label="First name"
              value={formState.firstName}
              error={fieldErrors.firstName}
              autoComplete="given-name"
              onChange={(value) => handleFieldChange("firstName", value)}
              onBlur={() => handleFieldBlur("firstName", formState.firstName)}
              inputProps={{
                type: "text",
                required: true,
                autoFocus: true,
                enterKeyHint: "next",
              }}
            />

            <TextField
              id="contact-last-name"
              name="lastName"
              label="Last name"
              value={formState.lastName}
              error={fieldErrors.lastName}
              autoComplete="family-name"
              onChange={(value) => handleFieldChange("lastName", value)}
              onBlur={() => handleFieldBlur("lastName", formState.lastName)}
              inputProps={{
                type: "text",
                enterKeyHint: "next",
              }}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <TextField
              id="contact-email"
              name="email"
              label="Email address"
              hint="Format: you@example.com"
              value={formState.email}
              error={fieldErrors.email}
              autoComplete="email"
              onChange={(value) => handleFieldChange("email", value)}
              onBlur={() => handleFieldBlur("email", formState.email)}
              inputProps={{
                type: "email",
                spellCheck: false,
                autoCapitalize: "none",
                enterKeyHint: "next",
              }}
            />

            <TextField
              id="contact-phone"
              name="phone"
              label="Phone"
              value={formState.phone}
              error={fieldErrors.phone}
              autoComplete="tel"
              onChange={(value) => handleFieldChange("phone", value)}
              onBlur={() => handleFieldBlur("phone", formState.phone)}
              inputProps={{
                type: "tel",
                enterKeyHint: "next",
              }}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <TextField
              id="contact-company"
              name="company"
              label="Company"
              value={formState.company}
              error={fieldErrors.company}
              autoComplete="organization"
              onChange={(value) => handleFieldChange("company", value)}
              onBlur={() => handleFieldBlur("company", formState.company)}
              inputProps={{
                type: "text",
                enterKeyHint: "next",
              }}
            />

            <TextField
              id="contact-job-title"
              name="jobTitle"
              label="Job title"
              value={formState.jobTitle}
              error={fieldErrors.jobTitle}
              autoComplete="organization-title"
              onChange={(value) => handleFieldChange("jobTitle", value)}
              onBlur={() => handleFieldBlur("jobTitle", formState.jobTitle)}
              inputProps={{
                type: "text",
                enterKeyHint: "next",
              }}
            />
          </div>

          <SelectField
            id="contact-status"
            name="status"
            label="Status"
            value={formState.status}
            error={fieldErrors.status}
            onChange={(value) => handleFieldChange("status", value)}
          >
            {CONTACT_STATUSES.map((status) => (
              <option key={status.value} value={status.value}>
                {status.label}
              </option>
            ))}
          </SelectField>

          <TextareaField
            id="contact-notes"
            name="notes"
            label="Notes"
            value={formState.notes}
            error={fieldErrors.notes}
            onChange={(value) => handleFieldChange("notes", value)}
            onBlur={() => handleFieldBlur("notes", formState.notes)}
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
                : editingContact
                  ? "Save changes"
                  : "Create contact"}
            </button>
          </div>
        </form>
      </ModalDialog>

      <ModalDialog
        open={Boolean(deletingContact)}
        title="Delete contact?"
        onClose={() => setDeletingContact(null)}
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
            Are you sure you want to remove{" "}
            <span className="font-semibold text-slate-900">
              {deletingContact ? fullName(deletingContact) : ""}
            </span>{" "}
            from your contacts? Any linked deals will remain intact.
          </p>

          <div className="flex flex-wrap justify-end gap-3 pt-2">
            <button
              type="button"
              autoFocus
              onClick={() => setDeletingContact(null)}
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
              {isDeleting ? "Deleting..." : "Delete contact"}
            </button>
          </div>
        </div>
      </ModalDialog>
    </div>
  );
}
