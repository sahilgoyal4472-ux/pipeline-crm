import { z } from "zod";

export const taskStatusEnum = z.enum([
  "TODO",
  "IN_PROGRESS",
  "DONE",
  "CANCELLED",
]);

export const taskPriorityEnum = z.enum(["LOW", "MEDIUM", "HIGH"]);

const optionalUuid = (label: string) =>
  z
    .string()
    .trim()
    .refine(
      (val) => val.length === 0 || z.string().uuid().safeParse(val).success,
      `Invalid ${label} selection.`
    )
    .optional()
    .nullable()
    .transform((val) => (val && val.length > 0 ? val : null));

const optionalDueAt = z
  .string()
  .trim()
  .refine(
    (val) => val.length === 0 || !Number.isNaN(Date.parse(val)),
    "Enter a valid due date."
  )
  .optional()
  .nullable()
  .transform((val) => {
    if (!val || val.length === 0) return null;
    // Interpret date-only strings (YYYY-MM-DD) as end of day local-neutral UTC so due-today is clear.
    if (/^\d{4}-\d{2}-\d{2}$/.test(val)) {
      return new Date(`${val}T23:59:59.000Z`);
    }
    return new Date(val);
  });

const optionalDescription = z
  .string()
  .trim()
  .max(2000, "Description must be 2000 characters or fewer.")
  .optional()
  .nullable()
  .transform((val) => (val && val.length > 0 ? val : null));

export const createTaskSchema = z.object({
  title: z
    .string()
    .trim()
    .min(2, "Task title must be at least 2 characters.")
    .max(200, "Task title must be 200 characters or fewer."),
  description: optionalDescription,
  dueAt: optionalDueAt,
  status: taskStatusEnum.default("TODO"),
  priority: taskPriorityEnum.default("MEDIUM"),
  contactId: optionalUuid("contact"),
  dealId: optionalUuid("deal"),
});

export const updateTaskSchema = z.object({
  title: z
    .string()
    .trim()
    .min(2, "Task title must be at least 2 characters.")
    .max(200, "Task title must be 200 characters or fewer.")
    .optional(),
  description: optionalDescription,
  dueAt: optionalDueAt,
  status: taskStatusEnum.optional(),
  priority: taskPriorityEnum.optional(),
  contactId: optionalUuid("contact"),
  dealId: optionalUuid("deal"),
});

export const taskQuerySchema = z.object({
  filter: z
    .enum(["ALL", "OPEN", "OVERDUE", "DONE"])
    .optional()
    .default("ALL"),
  search: z.string().trim().max(100).optional().default(""),
});

export type CreateTaskInput = z.input<typeof createTaskSchema>;
export type UpdateTaskInput = z.input<typeof updateTaskSchema>;
