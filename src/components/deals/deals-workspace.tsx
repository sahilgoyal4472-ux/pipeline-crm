"use client";

import { useState, type DragEvent, type FormEvent } from "react";
import { TextField } from "@/components/auth/auth-fields";
import { SelectField } from "@/components/ui/form-fields";
import { ModalDialog } from "@/components/ui/modal-dialog";
import {
  DEAL_STAGES,
  formatInrFromPaise,
  formatShortDate,
  paiseToRupeesInput,
  type DealStageValue,
} from "@/lib/format";
import { createDealSchema } from "@/lib/validations/deals";

export interface DealContactSummary {
  id: string;
  firstName: string;
  lastName: string | null;
  company: string | null;
}

export interface DealRecord {
  id: string;
  title: string;
  valueCents: number;
  currency: string;
  stage: DealStageValue;
  status: "OPEN" | "WON" | "LOST";
  expectedCloseDate: string | null;
  closedAt: string | null;
  contactId: string | null;
  contact: DealContactSummary | null;
  createdAt: string;
  updatedAt: string;
}

interface DealsWorkspaceProps {
  initialDeals: DealRecord[];
  contacts: DealContactSummary[];
}

interface DealFormState {
  title: string;
  valueRupees: string;
  stage: DealStageValue;
  contactId: string;
  expectedCloseDate: string;
}

type FormFieldKey = keyof DealFormState;
type FormErrors = Partial<Record<FormFieldKey, string>>;

const EMPTY_FORM: DealFormState = {
  title: "",
  valueRupees: "",
  stage: "LEAD",
  contactId: "",
  expectedCloseDate: "",
};

const FIELD_ELEMENT_IDS: Record<FormFieldKey, string> = {
  title: "deal-title",
  valueRupees: "deal-value-rupees",
  stage: "deal-stage",
  contactId: "deal-contact-id",
  expectedCloseDate: "deal-expected-close-date",
};

function contactDisplayName(contact: DealContactSummary): string {
  const full = [contact.firstName, contact.lastName].filter(Boolean).join(" ");
  return contact.company ? `${full} (${contact.company})` : full;
}

function toDateInputValue(iso: string | null): string {
  if (!iso) return "";
  return iso.slice(0, 10);
}

export function DealsWorkspace({
  initialDeals,
  contacts,
}: DealsWorkspaceProps) {
  const [deals, setDeals] = useState<DealRecord[]>(initialDeals);
  const [searchQuery, setSearchQuery] = useState("");
  const [draggingDealId, setDraggingDealId] = useState<string | null>(null);
  const [dragOverStage, setDragOverStage] = useState<DealStageValue | null>(
    null
  );
  const [boardError, setBoardError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  // Create / Edit modal state
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingDeal, setEditingDeal] = useState<DealRecord | null>(null);
  const [formState, setFormState] = useState<DealFormState>(EMPTY_FORM);
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [fieldErrors, setFieldErrors] = useState<FormErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  // Delete confirmation state
  const [deletingDeal, setDeletingDeal] = useState<DealRecord | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const visibleDeals = normalizedQuery
    ? deals.filter((deal) => {
        const contactText = deal.contact
          ? contactDisplayName(deal.contact).toLowerCase()
          : "";
        return (
          deal.title.toLowerCase().includes(normalizedQuery) ||
          contactText.includes(normalizedQuery)
        );
      })
    : deals;

  const openPipelinePaise = deals
    .filter((d) => d.stage !== "WON" && d.stage !== "LOST")
    .reduce((sum, d) => sum + d.valueCents, 0);
  const wonRevenuePaise = deals
    .filter((d) => d.stage === "WON")
    .reduce((sum, d) => sum + d.valueCents, 0);

  function openCreateModal(defaultStage: DealStageValue = "LEAD"): void {
    setEditingDeal(null);
    setFormState({ ...EMPTY_FORM, stage: defaultStage });
    setTouched({});
    setFieldErrors({});
    setFormError(null);
    setEditorOpen(true);
  }

  function openEditModal(deal: DealRecord): void {
    setEditingDeal(deal);
    setFormState({
      title: deal.title,
      valueRupees: paiseToRupeesInput(deal.valueCents),
      stage: deal.stage,
      contactId: deal.contactId ?? "",
      expectedCloseDate: toDateInputValue(deal.expectedCloseDate),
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
    if (field === "valueRupees" && value.trim() === "") {
      return "Enter a valid numeric deal value in INR.";
    }
    const result = createDealSchema.shape[field].safeParse(value);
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

  async function handleSaveDeal(
    event: FormEvent<HTMLFormElement>
  ): Promise<void> {
    event.preventDefault();
    setFormError(null);

    const payloadForValidation = {
      ...formState,
      valueRupees:
        formState.valueRupees.trim() === "" ? NaN : formState.valueRupees,
    };

    const parsed = createDealSchema.safeParse(payloadForValidation);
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
      const endpoint = editingDeal
        ? `/api/deals/${editingDeal.id}`
        : "/api/deals";
      const method = editingDeal ? "PATCH" : "POST";

      const res = await fetch(endpoint, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: formState.title,
          valueRupees: formState.valueRupees,
          stage: formState.stage,
          contactId: formState.contactId || null,
          expectedCloseDate: formState.expectedCloseDate || null,
        }),
      });

      const payload = (await res.json()) as {
        deal?: DealRecord;
        message?: string;
        details?: Array<{ field: string; issue: string }>;
      };

      if (!res.ok || !payload.deal) {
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
        setFormError(payload.message ?? "Unable to save deal.");
        return;
      }

      const savedDeal = payload.deal;
      setDeals((prev) =>
        editingDeal
          ? prev.map((d) => (d.id === savedDeal.id ? savedDeal : d))
          : [savedDeal, ...prev]
      );
      setEditorOpen(false);
      setStatusMessage(
        editingDeal
          ? `Updated deal "${savedDeal.title}".`
          : `Created deal "${savedDeal.title}".`
      );
    } catch {
      setFormError("Network error while saving deal.");
    } finally {
      setIsSaving(false);
    }
  }

  async function moveDealToStage(
    dealId: string,
    targetStage: DealStageValue
  ): Promise<void> {
    const existing = deals.find((d) => d.id === dealId);
    if (!existing || existing.stage === targetStage) return;

    const previousDeals = deals;
    setBoardError(null);

    // Optimistically move card so drag-and-drop feels immediate.
    setDeals((prev) =>
      prev.map((d) => (d.id === dealId ? { ...d, stage: targetStage } : d))
    );

    try {
      const res = await fetch(`/api/deals/${dealId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ stage: targetStage }),
      });

      const payload = (await res.json()) as {
        deal?: DealRecord;
        message?: string;
      };

      if (!res.ok || !payload.deal) {
        setDeals(previousDeals);
        setBoardError(
          payload.message ?? "Unable to move deal. Changes were reverted."
        );
        return;
      }

      const updated = payload.deal;
      setDeals((prev) => prev.map((d) => (d.id === updated.id ? updated : d)));
      const stageLabel =
        DEAL_STAGES.find((s) => s.value === targetStage)?.label ?? targetStage;
      setStatusMessage(`Moved "${updated.title}" to ${stageLabel}.`);
    } catch {
      setDeals(previousDeals);
      setBoardError("Network error while moving deal. Changes were reverted.");
    }
  }

  async function handleConfirmDelete(): Promise<void> {
    if (!deletingDeal) return;
    setIsDeleting(true);
    setDeleteError(null);

    try {
      const res = await fetch(`/api/deals/${deletingDeal.id}`, {
        method: "DELETE",
      });
      const payload = (await res.json()) as { message?: string };

      if (!res.ok) {
        setDeleteError(payload.message ?? "Unable to delete deal.");
        return;
      }

      const deletedTitle = deletingDeal.title;
      setDeals((prev) => prev.filter((d) => d.id !== deletingDeal.id));
      setDeletingDeal(null);
      setStatusMessage(`Deleted deal "${deletedTitle}".`);
    } catch {
      setDeleteError("Network error while deleting deal.");
    } finally {
      setIsDeleting(false);
    }
  }

  function handleDragStart(
    event: DragEvent<HTMLElement>,
    dealId: string
  ): void {
    event.dataTransfer.setData("text/plain", dealId);
    event.dataTransfer.effectAllowed = "move";
    setDraggingDealId(dealId);
  }

  function handleDragEnd(): void {
    setDraggingDealId(null);
    setDragOverStage(null);
  }

  function handleColumnDragOver(
    event: DragEvent<HTMLElement>,
    stage: DealStageValue
  ): void {
    event.preventDefault();
    event.dataTransfer.dropEffect = "move";
    if (dragOverStage !== stage) {
      setDragOverStage(stage);
    }
  }

  function handleColumnDrop(
    event: DragEvent<HTMLElement>,
    stage: DealStageValue
  ): void {
    event.preventDefault();
    const droppedDealId =
      event.dataTransfer.getData("text/plain") || draggingDealId;
    setDraggingDealId(null);
    setDragOverStage(null);
    if (droppedDealId) {
      void moveDealToStage(droppedDealId, stage);
    }
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Deals Pipeline
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Drag deals between stages or use the stage selector. Values in INR
            (₹).
          </p>
        </div>
        <button
          type="button"
          onClick={() => openCreateModal("LEAD")}
          className="min-h-[44px] rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-slate-800"
        >
          + Add deal
        </button>
      </div>

      <section
        aria-label="Pipeline totals"
        className="grid gap-3 sm:grid-cols-3"
      >
        <div className="rounded-xl border border-slate-200 bg-white px-4 py-3.5 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Open Pipeline
          </p>
          <p className="mt-1 text-xl font-bold tabular-nums text-slate-900">
            {formatInrFromPaise(openPipelinePaise)}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white px-4 py-3.5 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Won Revenue
          </p>
          <p className="mt-1 text-xl font-bold tabular-nums text-emerald-700">
            {formatInrFromPaise(wonRevenuePaise)}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white px-4 py-3.5 shadow-sm">
          <search>
            <form
              onSubmit={(e) => e.preventDefault()}
              className="flex flex-col gap-1"
            >
              <label
                htmlFor="deals-board-filter"
                className="text-xs font-semibold uppercase tracking-wider text-slate-500"
              >
                Filter board
              </label>
              <input
                id="deals-board-filter"
                name="search"
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Filter by deal or contact"
                spellCheck={false}
                className="crm-input min-h-[38px] w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 placeholder:text-slate-400"
              />
            </form>
          </search>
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

      {boardError ? (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
        >
          {boardError}
        </div>
      ) : null}

      <section
        aria-label="Kanban pipeline board"
        className="overflow-x-auto pb-2"
      >
        <div className="grid min-w-[1080px] grid-cols-6 gap-3">
          {DEAL_STAGES.map((stage) => {
            const columnDeals = visibleDeals.filter(
              (deal) => deal.stage === stage.value
            );
            const columnTotalPaise = columnDeals.reduce(
              (sum, d) => sum + d.valueCents,
              0
            );
            const isDropTarget = dragOverStage === stage.value;

            return (
              <section
                key={stage.value}
                aria-label={`${stage.label} stage`}
                onDragOver={(e) => handleColumnDragOver(e, stage.value)}
                onDragLeave={() => {
                  if (dragOverStage === stage.value) {
                    setDragOverStage(null);
                  }
                }}
                onDrop={(e) => handleColumnDrop(e, stage.value)}
                className={`flex min-h-[420px] flex-col rounded-xl border border-t-4 bg-slate-100/80 p-2.5 transition-colors ${stage.headerClass} ${
                  isDropTarget
                    ? "border-blue-500 bg-blue-50/70 ring-2 ring-blue-300"
                    : "border-slate-200"
                }`}
              >
                <header className="mb-2.5 flex items-start justify-between gap-2 px-1">
                  <div>
                    <div className="flex items-center gap-1.5">
                      <h2 className="text-sm font-semibold text-slate-900">
                        {stage.label}
                      </h2>
                      <span className="rounded-full bg-white px-2 py-0.5 text-xs font-semibold text-slate-600 shadow-xs">
                        {columnDeals.length}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs font-medium tabular-nums text-slate-600">
                      {formatInrFromPaise(columnTotalPaise)}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => openCreateModal(stage.value)}
                    aria-label={`Add deal to ${stage.label}`}
                    className="min-h-[30px] rounded-md px-2 text-xs font-semibold text-slate-600 hover:bg-white hover:text-slate-900"
                  >
                    +
                  </button>
                </header>

                <div className="flex flex-1 flex-col gap-2.5">
                  {columnDeals.length === 0 ? (
                    <div className="flex flex-1 items-center justify-center rounded-lg border border-dashed border-slate-300/80 px-3 py-6 text-center text-xs text-slate-500">
                      {isDropTarget ? "Drop deal here" : "No deals"}
                    </div>
                  ) : (
                    columnDeals.map((deal) => {
                      const isDragging = draggingDealId === deal.id;
                      return (
                        <article
                          key={deal.id}
                          draggable
                          onDragStart={(e) => handleDragStart(e, deal.id)}
                          onDragEnd={handleDragEnd}
                          className={`cursor-grab rounded-xl border border-slate-200 bg-white p-3 shadow-xs transition-opacity active:cursor-grabbing ${
                            isDragging ? "opacity-50" : "opacity-100"
                          }`}
                        >
                          <h3 className="text-sm font-semibold leading-snug text-slate-900">
                            {deal.title}
                          </h3>
                          <p className="mt-1 text-base font-bold tabular-nums text-slate-900">
                            {formatInrFromPaise(deal.valueCents)}
                          </p>

                          {deal.contact ? (
                            <p className="mt-1.5 truncate text-xs text-slate-600">
                              {contactDisplayName(deal.contact)}
                            </p>
                          ) : null}

                          {deal.expectedCloseDate ? (
                            <p className="mt-1 text-[11px] text-slate-500">
                              Close: {formatShortDate(deal.expectedCloseDate)}
                            </p>
                          ) : null}

                          <div className="mt-3 flex flex-col gap-2 border-t border-slate-100 pt-2.5">
                            <label
                              htmlFor={`move-stage-${deal.id}`}
                              className="visually-hidden"
                            >
                              Move stage for {deal.title}
                            </label>
                            <select
                              id={`move-stage-${deal.id}`}
                              value={deal.stage}
                              onChange={(e) =>
                                void moveDealToStage(
                                  deal.id,
                                  e.target.value as DealStageValue
                                )
                              }
                              className="min-h-[34px] w-full rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-xs font-medium text-slate-700"
                            >
                              {DEAL_STAGES.map((option) => (
                                <option key={option.value} value={option.value}>
                                  Stage: {option.label}
                                </option>
                              ))}
                            </select>

                            <div className="flex items-center justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={() => openEditModal(deal)}
                                aria-label={`Edit ${deal.title}`}
                                className="min-h-[32px] rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
                              >
                                Edit
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setDeleteError(null);
                                  setDeletingDeal(deal);
                                }}
                                aria-label={`Delete ${deal.title}`}
                                className="min-h-[32px] rounded-md border border-red-200 bg-red-50 px-2.5 py-1 text-xs font-medium text-red-700 hover:bg-red-100"
                              >
                                Delete
                              </button>
                            </div>
                          </div>
                        </article>
                      );
                    })
                  )}
                </div>
              </section>
            );
          })}
        </div>
      </section>

      <ModalDialog
        open={editorOpen}
        title={editingDeal ? "Edit deal" : "Add deal"}
        onClose={() => setEditorOpen(false)}
      >
        <form
          onSubmit={handleSaveDeal}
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
            id="deal-title"
            name="title"
            label="Deal title"
            value={formState.title}
            error={fieldErrors.title}
            autoComplete="off"
            onChange={(value) => handleFieldChange("title", value)}
            onBlur={() => handleFieldBlur("title", formState.title)}
            inputProps={{
              type: "text",
              required: true,
              autoFocus: true,
              placeholder: "e.g. Acme Corp Annual License",
              enterKeyHint: "next",
            }}
          />

          <TextField
            id="deal-value-rupees"
            name="valueRupees"
            label="Deal value (INR ₹)"
            hint="Enter amount in Indian Rupees, e.g. 250000"
            value={formState.valueRupees}
            error={fieldErrors.valueRupees}
            autoComplete="off"
            onChange={(value) => handleFieldChange("valueRupees", value)}
            onBlur={() =>
              handleFieldBlur("valueRupees", formState.valueRupees)
            }
            inputProps={{
              type: "number",
              inputMode: "decimal",
              min: 0,
              step: "0.01",
              required: true,
              enterKeyHint: "next",
            }}
          />

          <div className="grid gap-4 sm:grid-cols-2">
            <SelectField
              id="deal-stage"
              name="stage"
              label="Stage"
              value={formState.stage}
              error={fieldErrors.stage}
              onChange={(value) => handleFieldChange("stage", value)}
            >
              {DEAL_STAGES.map((stage) => (
                <option key={stage.value} value={stage.value}>
                  {stage.label}
                </option>
              ))}
            </SelectField>

            <TextField
              id="deal-expected-close-date"
              name="expectedCloseDate"
              label="Expected close date"
              value={formState.expectedCloseDate}
              error={fieldErrors.expectedCloseDate}
              autoComplete="off"
              onChange={(value) =>
                handleFieldChange("expectedCloseDate", value)
              }
              onBlur={() =>
                handleFieldBlur(
                  "expectedCloseDate",
                  formState.expectedCloseDate
                )
              }
              inputProps={{
                type: "date",
                enterKeyHint: "done",
              }}
            />
          </div>

          <SelectField
            id="deal-contact-id"
            name="contactId"
            label="Linked contact"
            value={formState.contactId}
            error={fieldErrors.contactId}
            onChange={(value) => handleFieldChange("contactId", value)}
          >
            <option value="">No linked contact</option>
            {contacts.map((contact) => (
              <option key={contact.id} value={contact.id}>
                {contactDisplayName(contact)}
              </option>
            ))}
          </SelectField>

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
                : editingDeal
                  ? "Save changes"
                  : "Create deal"}
            </button>
          </div>
        </form>
      </ModalDialog>

      <ModalDialog
        open={Boolean(deletingDeal)}
        title="Delete deal?"
        onClose={() => setDeletingDeal(null)}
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
              {deletingDeal?.title ?? ""}
            </span>
            ?
          </p>

          <div className="flex flex-wrap justify-end gap-3 pt-2">
            <button
              type="button"
              autoFocus
              onClick={() => setDeletingDeal(null)}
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
              {isDeleting ? "Deleting..." : "Delete deal"}
            </button>
          </div>
        </div>
      </ModalDialog>
    </div>
  );
}
