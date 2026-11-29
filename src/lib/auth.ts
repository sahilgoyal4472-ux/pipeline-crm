import type { JWTPayload } from "jose";
import { SignJWT } from "jose/jwt/sign";
import { jwtVerify } from "jose/jwt/verify";
import { z } from "zod";

export const SESSION_COOKIE_NAME = "pipeline_session";
export const SESSION_DURATION_SECONDS = 60 * 60 * 24 * 7; // 7 days

export type UserRole = "ADMIN" | "MANAGER" | "REP";

export interface SessionPayload extends JWTPayload {
  sub: string;
  email: string;
  name: string;
  role: UserRole;
}

const jwtSecretSchema = z
  .string()
  .min(16, "JWT_SECRET must be at least 16 characters long");

function getJwtSecretKey(): Uint8Array {
  const parsed = jwtSecretSchema.safeParse(process.env.JWT_SECRET);
  if (!parsed.success) {
    throw new Error(
      "Missing or invalid JWT_SECRET environment variable (minimum 16 characters)."
    );
  }
  return new TextEncoder().encode(parsed.data);
}

/**
 * Sign an HS256 JWT containing the authenticated user's identity and role.
 * Uses `jose` so the same token verification works in Edge middleware.
 */
export async function signSessionToken(payload: {
  userId: string;
  email: string;
  name: string;
  role: UserRole;
}): Promise<string> {
  return new SignJWT({
    email: payload.email,
    name: payload.name,
    role: payload.role,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(payload.userId)
    .setIssuedAt()
    .setExpirationTime(`${SESSION_DURATION_SECONDS}s`)
    .sign(getJwtSecretKey());
}

/**
 * Verify a session JWT and return its typed payload, or null if invalid/expired.
 */
export async function verifySessionToken(
  token: string
): Promise<SessionPayload | null> {
  try {
    const { payload } = await jwtVerify(token, getJwtSecretKey(), {
      algorithms: ["HS256"],
    });

    if (
      typeof payload.sub !== "string" ||
      typeof payload.email !== "string" ||
      typeof payload.name !== "string" ||
      (payload.role !== "ADMIN" &&
        payload.role !== "MANAGER" &&
        payload.role !== "REP")
    ) {
      return null;
    }

    return payload as SessionPayload;
  } catch {
    return null;
  }
}
