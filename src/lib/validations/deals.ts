import { z } from "zod";

export const dealStageEnum = z.enum([
  "LEAD",
  "QUALIFIED",
  "PROPOSAL",
  "NEGOTIATION",
  "WON",
  "LOST",
]);

const optionalContactId = z
  .string()
  .trim()
  .refine(
    (val) => val.length === 0 || z.string().uuid().safeParse(val).success,
    "Invalid contact selection."
  )
  .optional()
  .nullable()
  .transform((val) => (val && val.length > 0 ? val : null));

const optionalDateInput = z
  .string()
  .trim()
  .refine(
    (val) => val.length === 0 || !Number.isNaN(Date.parse(val)),
    "Enter a valid expected close date."
  )
  .optional()
  .nullable()
  .transform((val) => (val && val.length > 0 ? new Date(val) : null));

const valueRupeesSchema = z.coerce
  .number({ message: "Enter a valid numeric deal value in INR." })
  .finite("Enter a valid numeric deal value in INR.")
  .min(0, "Deal value must be ₹0 or greater.")
  .max(1_000_000_000, "Deal value must be ₹1,00,00,00,000 or less.");

export const createDealSchema = z.object({
  title: z
    .string()
    .trim()
    .min(2, "Deal title must be at least 2 characters.")
    .max(200, "Deal title must be 200 characters or fewer."),
  valueRupees: valueRupeesSchema,
  stage: dealStageEnum.default("LEAD"),
  contactId: optionalContactId,
  expectedCloseDate: optionalDateInput,
});

export const updateDealSchema = z.object({
  title: z
    .string()
    .trim()
    .min(2, "Deal title must be at least 2 characters.")
    .max(200, "Deal title must be 200 characters or fewer.")
    .optional(),
  valueRupees: valueRupeesSchema.optional(),
  stage: dealStageEnum.optional(),
  contactId: optionalContactId,
  expectedCloseDate: optionalDateInput,
});

export const dealQuerySchema = z.object({
  search: z.string().trim().max(100).optional().default(""),
  stage: z
    .enum(["ALL", "LEAD", "QUALIFIED", "PROPOSAL", "NEGOTIATION", "WON", "LOST"])
    .optional()
    .default("ALL"),
});

export type CreateDealInput = z.input<typeof createDealSchema>;
export type UpdateDealInput = z.input<typeof updateDealSchema>;
