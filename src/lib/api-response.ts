import { NextResponse } from "next/server";
import type { ZodError } from "zod";
import { getCurrentUser, type AuthenticatedUser } from "@/lib/session";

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

/**
 * Ensure an API request has a valid authenticated session user.
 */
export async function requireApiUser(): Promise<
  | { ok: true; user: AuthenticatedUser }
  | { ok: false; response: NextResponse }
> {
  const user = await getCurrentUser();
  if (!user) {
    return {
      ok: false,
      response: jsonError(401, "UNAUTHORIZED", "Authentication required."),
    };
  }
  return { ok: true, user };
}

/**
 * Safely parse a JSON request body, returning a 400 response if malformed.
 */
export async function parseJsonBody(
  request: Request
): Promise<
  { ok: true; data: unknown } | { ok: false; response: NextResponse }
> {
  try {
    const data = await request.json();
    return { ok: true, data };
  } catch {
    return {
      ok: false,
      response: jsonError(400, "INVALID_JSON", "Request body must be valid JSON."),
    };
  }
}
