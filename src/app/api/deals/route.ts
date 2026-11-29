import { NextResponse, type NextRequest } from "next/server";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import {
  jsonError,
  jsonValidationError,
  parseJsonBody,
  requireApiUser,
} from "@/lib/api-response";
import { deriveDealLifecycle, rupeesToPaise } from "@/lib/format";
import { createDealSchema, dealQuerySchema } from "@/lib/validations/deals";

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

export async function GET(request: NextRequest): Promise<NextResponse> {
  const auth = await requireApiUser();
  if (!auth.ok) return auth.response;

  const { searchParams } = request.nextUrl;
  const parsed = dealQuerySchema.safeParse({
    search: searchParams.get("search") ?? undefined,
    stage: searchParams.get("stage") ?? undefined,
  });

  if (!parsed.success) {
    return jsonValidationError(parsed.error);
  }

  const { search, stage } = parsed.data;

  const where: Prisma.DealWhereInput = {
    ownerId: auth.user.id,
    deletedAt: null,
    ...(stage !== "ALL" ? { stage } : {}),
    ...(search ? { title: { contains: search } } : {}),
  };

  const deals = await prisma.deal.findMany({
    where,
    orderBy: { updatedAt: "desc" },
    select: DEAL_SELECT,
  });

  const normalized = deals.map((deal) => ({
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
  }));

  return NextResponse.json({ data: normalized });
}

export async function POST(request: Request): Promise<NextResponse> {
  const auth = await requireApiUser();
  if (!auth.ok) return auth.response;

  const body = await parseJsonBody(request);
  if (!body.ok) return body.response;

  const parsed = createDealSchema.safeParse(body.data);
  if (!parsed.success) {
    return jsonValidationError(parsed.error);
  }

  const { title, valueRupees, stage, contactId, expectedCloseDate } =
    parsed.data;

  // Ensure any linked contact belongs to the logged-in user.
  if (contactId) {
    const ownedContact = await prisma.contact.findFirst({
      where: {
        id: contactId,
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

  const lifecycle = deriveDealLifecycle(stage);

  const deal = await prisma.deal.create({
    data: {
      ownerId: auth.user.id,
      title,
      valueCents: rupeesToPaise(valueRupees),
      currency: "INR",
      stage,
      status: lifecycle.status,
      closedAt: lifecycle.closedAt,
      contactId,
      expectedCloseDate,
    },
    select: DEAL_SELECT,
  });

  return NextResponse.json(
    {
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
    },
    { status: 201 }
  );
}
