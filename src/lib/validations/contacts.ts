import { z } from "zod";

export const contactStatusEnum = z.enum([
  "LEAD",
  "ACTIVE",
  "CUSTOMER",
  "INACTIVE",
]);

const optionalTrimmedString = (max: number, label: string) =>
  z
    .string()
    .trim()
    .max(max, `${label} must be ${max} characters or fewer.`)
    .optional()
    .or(z.literal(""))
    .transform((val) => (val && val.length > 0 ? val : null));

const optionalEmail = z
  .string()
  .trim()
  .toLowerCase()
  .max(160, "Email must be 160 characters or fewer.")
  .refine(
    (val) => val.length === 0 || z.string().email().safeParse(val).success,
    "Enter an email address in the format you@example.com."
  )
  .optional()
  .or(z.literal(""))
  .transform((val) => (val && val.length > 0 ? val : null));

export const createContactSchema = z.object({
  firstName: z
    .string()
    .trim()
    .min(1, "First name is required.")
    .max(100, "First name must be 100 characters or fewer."),
  lastName: optionalTrimmedString(100, "Last name"),
  email: optionalEmail,
  phone: optionalTrimmedString(40, "Phone"),
  company: optionalTrimmedString(120, "Company"),
  jobTitle: optionalTrimmedString(120, "Job title"),
  status: contactStatusEnum.default("LEAD"),
  notes: optionalTrimmedString(2000, "Notes"),
});

export const updateContactSchema = z.object({
  firstName: z
    .string()
    .trim()
    .min(1, "First name is required.")
    .max(100, "First name must be 100 characters or fewer.")
    .optional(),
  lastName: optionalTrimmedString(100, "Last name"),
  email: optionalEmail,
  phone: optionalTrimmedString(40, "Phone"),
  company: optionalTrimmedString(120, "Company"),
  jobTitle: optionalTrimmedString(120, "Job title"),
  status: contactStatusEnum.optional(),
  notes: optionalTrimmedString(2000, "Notes"),
});

export const contactQuerySchema = z.object({
  search: z.string().trim().max(100).optional().default(""),
  status: z
    .enum(["ALL", "LEAD", "ACTIVE", "CUSTOMER", "INACTIVE"])
    .optional()
    .default("ALL"),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(10),
});

export type CreateContactInput = z.input<typeof createContactSchema>;
export type UpdateContactInput = z.input<typeof updateContactSchema>;
