import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  jsonError,
  jsonValidationError,
  parseJsonBody,
  requireApiUser,
} from "@/lib/api-response";
import { deriveDealLifecycle, rupeesToPaise } from "@/lib/format";
import { updateDealSchema } from "@/lib/validations/deals";

interface RouteContext {
  params: Promise<{ id: string }>;
}

const DEAL_SELECT = {
  id: true,
  title: true,
  valueCents: true,
  currency: true,
  stage: true,
  status: true,
  expectedCloseDate: true,
  closedAt: true,
  contactId: true,
  contact: {
    select: {
      id: true,
      firstName: true,
      lastName: true,
      company: true,
      deletedAt: true,
    },
  },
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

  const deal = await prisma.deal.findFirst({
    where: {
      id,
      ownerId: auth.user.id,
      deletedAt: null,
    },
    select: DEAL_SELECT,
  });

  if (!deal) {
    return jsonError(404, "NOT_FOUND", "Deal not found.");
  }

  return NextResponse.json({
    deal: {
      ...deal,
      contact:
        deal.contact && deal.contact.deletedAt === null
          ? {
              id: deal.contact.id,
              firstName: deal.contact.firstName,
              lastName: deal.contact.lastName,
              company: deal.contact.company,
            }
          : null,
    },
  });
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

  const parsed = updateDealSchema.safeParse(body.data);
  if (!parsed.success) {
    return jsonValidationError(parsed.error);
  }

  const existing = await prisma.deal.findFirst({
    where: {
      id,
      ownerId: auth.user.id,
      deletedAt: null,
    },
    select: { id: true, stage: true },
  });

  if (!existing) {
    return jsonError(404, "NOT_FOUND", "Deal not found.");
  }

  if (parsed.data.contactId) {
    const ownedContact = await prisma.contact.findFirst({
      where: {
        id: parsed.data.contactId,
        ownerId: auth.user.id,
        deletedAt: null,
      },
      select: { id: true },
    });
    if (!ownedContact) {
      return jsonError(
        400,
        "INVALID_CONTACT",
        "Selected contact was not found in your workspace."
      );
    }
  }

  const lifecycle =
    parsed.data.stage !== undefined && parsed.data.stage !== existing.stage
      ? deriveDealLifecycle(parsed.data.stage)
      : null;

  const deal = await prisma.deal.update({
    where: { id: existing.id },
    data: {
      ...(parsed.data.title !== undefined ? { title: parsed.data.title } : {}),
      ...(parsed.data.valueRupees !== undefined
        ? { valueCents: rupeesToPaise(parsed.data.valueRupees), currency: "INR" }
        : {}),
      ...(parsed.data.stage !== undefined ? { stage: parsed.data.stage } : {}),
      ...(lifecycle
        ? { status: lifecycle.status, closedAt: lifecycle.closedAt }
        : {}),
      ...(parsed.data.contactId !== undefined
        ? { contactId: parsed.data.contactId }
        : {}),
      ...(parsed.data.expectedCloseDate !== undefined
        ? { expectedCloseDate: parsed.data.expectedCloseDate }
        : {}),
    },
    select: DEAL_SELECT,
  });

  return NextResponse.json({
    deal: {
      ...deal,
      contact:
        deal.contact && deal.contact.deletedAt === null
          ? {
              id: deal.contact.id,
              firstName: deal.contact.firstName,
              lastName: deal.contact.lastName,
              company: deal.contact.company,
            }
          : null,
    },
  });
}

export async function DELETE(
  _request: Request,
  context: RouteContext
): Promise<NextResponse> {
  const auth = await requireApiUser();
  if (!auth.ok) return auth.response;

  const { id } = await context.params;

  const result = await prisma.deal.updateMany({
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
    return jsonError(404, "NOT_FOUND", "Deal not found.");
  }

  return NextResponse.json({ ok: true });
}
