import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/session";
import {
  DealsWorkspace,
  type DealContactSummary,
  type DealRecord,
} from "@/components/deals/deals-workspace";

export const metadata: Metadata = {
  title: "Deals",
};

export default async function DealsPage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }

  const [dealRows, contactRows] = await Promise.all([
    prisma.deal.findMany({
      where: {
        ownerId: user.id,
        deletedAt: null,
      },
      orderBy: { updatedAt: "desc" },
      select: {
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
      },
    }),
    prisma.contact.findMany({
      where: {
        ownerId: user.id,
        deletedAt: null,
      },
      orderBy: [{ firstName: "asc" }, { lastName: "asc" }],
      select: {
        id: true,
        firstName: true,
        lastName: true,
        company: true,
      },
    }),
  ]);

  const initialDeals: DealRecord[] = dealRows.map((row) => ({
    id: row.id,
    title: row.title,
    valueCents: row.valueCents,
    currency: row.currency,
    stage: row.stage,
    status: row.status,
    expectedCloseDate: row.expectedCloseDate
      ? row.expectedCloseDate.toISOString()
      : null,
    closedAt: row.closedAt ? row.closedAt.toISOString() : null,
    contactId: row.contactId,
    contact:
      row.contact && row.contact.deletedAt === null
        ? {
            id: row.contact.id,
            firstName: row.contact.firstName,
            lastName: row.contact.lastName,
            company: row.contact.company,
          }
        : null,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  }));

  const contacts: DealContactSummary[] = contactRows;

  return <DealsWorkspace initialDeals={initialDeals} contacts={contacts} />;
}
