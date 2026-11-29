import { NextResponse } from "next/server";
import type { ZodError } from "zod";

export interface FieldIssue {
  field: string;
  issue: string;
}

/**
 * Build a consistent JSON error response matching the TRD API convention.
 */
export function jsonError(
  statusCode: number,
  error: string,
  message: string,
  details?: FieldIssue[]
): NextResponse {
  return NextResponse.json(
    {
      statusCode,
      error,
      message,
      ...(details ? { details } : {}),
    },
    { status: statusCode }
  );
}

/**
 * Convert a ZodError into a structured 400 VALIDATION_ERROR response.
 */
export function jsonValidationError(zodError: ZodError): NextResponse {
  const details: FieldIssue[] = zodError.issues.map((issue) => ({
    field: issue.path.join(".") || "body",
    issue: issue.message,
  }));

  return jsonError(
    400,
    "VALIDATION_ERROR",
    details[0]?.issue ?? "Invalid request payload.",
    details
  );
}
