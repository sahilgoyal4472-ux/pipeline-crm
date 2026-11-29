import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/session";
import { jsonError } from "@/lib/api-response";

export async function GET(): Promise<NextResponse> {
  const user = await getCurrentUser();
  if (!user) {
    return jsonError(401, "UNAUTHORIZED", "Authentication required.");
  }
  return NextResponse.json({ user });
}
