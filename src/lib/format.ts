export const DEAL_STAGES = [
  {
    value: "LEAD",
    label: "Lead",
    badgeClass: "bg-slate-100 text-slate-700 border-slate-200",
    headerClass: "border-t-slate-400",
  },
  {
    value: "QUALIFIED",
    label: "Qualified",
    badgeClass: "bg-sky-50 text-sky-800 border-sky-200",
    headerClass: "border-t-sky-500",
  },
  {
    value: "PROPOSAL",
    label: "Proposal",
    badgeClass: "bg-indigo-50 text-indigo-800 border-indigo-200",
    headerClass: "border-t-indigo-500",
  },
  {
    value: "NEGOTIATION",
    label: "Negotiation",
    badgeClass: "bg-amber-50 text-amber-800 border-amber-200",
    headerClass: "border-t-amber-500",
  },
  {
    value: "WON",
    label: "Won",
    badgeClass: "bg-emerald-50 text-emerald-800 border-emerald-200",
    headerClass: "border-t-emerald-600",
  },
  {
    value: "LOST",
    label: "Lost",
    badgeClass: "bg-rose-50 text-rose-800 border-rose-200",
    headerClass: "border-t-rose-500",
  },
] as const;

export type DealStageValue = (typeof DEAL_STAGES)[number]["value"];

export const CONTACT_STATUSES = [
  { value: "LEAD", label: "Lead", badgeClass: "bg-slate-100 text-slate-700" },
  { value: "ACTIVE", label: "Active", badgeClass: "bg-blue-50 text-blue-800" },
  {
    value: "CUSTOMER",
    label: "Customer",
    badgeClass: "bg-emerald-50 text-emerald-800",
  },
  {
    value: "INACTIVE",
    label: "Inactive",
    badgeClass: "bg-zinc-100 text-zinc-600",
  },
] as const;

export type ContactStatusValue = (typeof CONTACT_STATUSES)[number]["value"];

/**
 * Format integer minor units (paise) into Indian Rupee (INR) display format.
 */
export function formatInrFromPaise(valueCents: number): string {
  const rupees = valueCents / 100;
  const hasDecimals = valueCents % 100 !== 0;

  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: hasDecimals ? 2 : 0,
    maximumFractionDigits: 2,
  }).format(rupees);
}

/**
 * Convert an INR amount (rupees) to integer minor units (paise) for storage.
 */
export function rupeesToPaise(rupees: number): number {
  return Math.round(rupees * 100);
}

/**
 * Convert stored minor units (paise) into a form-friendly rupee string.
 */
export function paiseToRupeesInput(valueCents: number): string {
  const rupees = valueCents / 100;
  return valueCents % 100 === 0 ? String(rupees) : rupees.toFixed(2);
}

/**
 * Derive DealStatus and closedAt timestamp consistently from a DealStage.
 */
export function deriveDealLifecycle(stage: DealStageValue): {
  status: "OPEN" | "WON" | "LOST";
  closedAt: Date | null;
} {
  if (stage === "WON") {
    return { status: "WON", closedAt: new Date() };
  }
  if (stage === "LOST") {
    return { status: "LOST", closedAt: new Date() };
  }
  return { status: "OPEN", closedAt: null };
}

export function formatShortDate(iso: string | Date | null): string {
  if (!iso) return "—";
  const date = typeof iso === "string" ? new Date(iso) : iso;
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date);
}

export const TASK_STATUSES = [
  { value: "TODO", label: "To do", badgeClass: "bg-slate-100 text-slate-700" },
  {
    value: "IN_PROGRESS",
    label: "In progress",
    badgeClass: "bg-blue-50 text-blue-800",
  },
  {
    value: "DONE",
    label: "Done",
    badgeClass: "bg-emerald-50 text-emerald-800",
  },
  {
    value: "CANCELLED",
    label: "Cancelled",
    badgeClass: "bg-zinc-100 text-zinc-600",
  },
] as const;

export type TaskStatusValue = (typeof TASK_STATUSES)[number]["value"];

export const TASK_PRIORITIES = [
  { value: "LOW", label: "Low", badgeClass: "bg-slate-100 text-slate-600" },
  {
    value: "MEDIUM",
    label: "Medium",
    badgeClass: "bg-amber-50 text-amber-800",
  },
  { value: "HIGH", label: "High", badgeClass: "bg-rose-50 text-rose-800" },
] as const;

export type TaskPriorityValue = (typeof TASK_PRIORITIES)[number]["value"];

/**
 * Determine whether an open task (TODO or IN_PROGRESS) is past its due date.
 */
export function isTaskOverdue(
  dueAt: string | Date | null,
  status: TaskStatusValue,
  now: Date = new Date()
): boolean {
  if (!dueAt) return false;
  if (status === "DONE" || status === "CANCELLED") return false;
  const due = typeof dueAt === "string" ? new Date(dueAt) : dueAt;
  if (Number.isNaN(due.getTime())) return false;
  return due.getTime() < now.getTime();
}

