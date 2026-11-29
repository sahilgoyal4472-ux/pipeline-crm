import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  jsonError,
  jsonValidationError,
  parseJsonBody,
  requireApiUser,
} from "@/lib/api-response";
import { updateContactSchema } from "@/lib/validations/contacts";

interface RouteContext {
  params: Promise<{ id: string }>;
}

const CONTACT_SELECT = {
  id: true,
  firstName: true,
  lastName: true,
  email: true,
  phone: true,
  company: true,
  jobTitle: true,
  status: true,
  notes: true,
  createdAt: true,
  updatedAt: true,
} as const;

export async function GET(
  _request: Request,
  context: RouteContext
): Promise<NextResponse> {
  const auth = await requireApiUser();
  if (!auth.ok) return auth.response;

  const { id } = await context.params;

  const contact = await prisma.contact.findFirst({
    where: {
      id,
      ownerId: auth.user.id,
      deletedAt: null,
    },
    select: CONTACT_SELECT,
  });

  if (!contact) {
    return jsonError(404, "NOT_FOUND", "Contact not found.");
  }

  return NextResponse.json({ contact });
}

export async function PATCH(
  request: Request,
  context: RouteContext
): Promise<NextResponse> {
  const auth = await requireApiUser();
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  const body = await parseJsonBody(request);
  if (!body.ok) return body.response;

  const parsed = updateContactSchema.safeParse(body.data);
  if (!parsed.success) {
    return jsonValidationError(parsed.error);
  }

  const existing = await prisma.contact.findFirst({
    where: {
      id,
      ownerId: auth.user.id,
      deletedAt: null,
    },
    select: { id: true },
  });

  if (!existing) {
    return jsonError(404, "NOT_FOUND", "Contact not found.");
  }

  const contact = await prisma.contact.update({
    where: { id: existing.id },
    data: {
      ...(parsed.data.firstName !== undefined
        ? { firstName: parsed.data.firstName }
        : {}),
      ...(parsed.data.lastName !== undefined
        ? { lastName: parsed.data.lastName }
        : {}),
      ...(parsed.data.email !== undefined ? { email: parsed.data.email } : {}),
      ...(parsed.data.phone !== undefined ? { phone: parsed.data.phone } : {}),
      ...(parsed.data.company !== undefined
        ? { company: parsed.data.company }
        : {}),
      ...(parsed.data.jobTitle !== undefined
        ? { jobTitle: parsed.data.jobTitle }
        : {}),
      ...(parsed.data.status !== undefined
        ? { status: parsed.data.status }
        : {}),
      ...(parsed.data.notes !== undefined ? { notes: parsed.data.notes } : {}),
    },
    select: CONTACT_SELECT,
  });

  return NextResponse.json({ contact });
}

export async function DELETE(
  _request: Request,
  context: RouteContext
): Promise<NextResponse> {
  const auth = await requireApiUser();
  if (!auth.ok) return auth.response;

  const { id } = await context.params;

  const result = await prisma.contact.updateMany({
    where: {
      id,
      ownerId: auth.user.id,
      deletedAt: null,
    },
    data: {
      deletedAt: new Date(),
    },
  });

  if (result.count === 0) {
    return jsonError(404, "NOT_FOUND", "Contact not found.");
  }

  return NextResponse.json({ ok: true });
}
