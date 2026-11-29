import bcrypt from "bcrypt";

const BCRYPT_SALT_ROUNDS = 12;

/**
 * Hash a plaintext password using bcrypt before storing in the database.
 */
export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, BCRYPT_SALT_ROUNDS);
}

/**
 * Compare a plaintext password candidate against a stored bcrypt hash.
 */
export async function verifyPassword(
  password: string,
  passwordHash: string
): Promise<boolean> {
  return bcrypt.compare(password, passwordHash);
}
