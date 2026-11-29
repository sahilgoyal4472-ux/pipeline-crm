import type { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { jsonError } from "@/lib/api-response";
import type { TaskPriorityValue, TaskStatusValue } from "@/lib/format";

export const TASK_SELECT = {
  id: true,
  title: true,
  description: true,
  dueAt: true,
  status: true,
  priority: true,
  completedAt: true,
  contactId: true,
  dealId: true,
  contact: {
    select: {
      id: true,
      firstName: true,
      lastName: true,
      company: true,
      deletedAt: true,
    },
  },
  deal: {
    select: {
      id: true,
      title: true,
      deletedAt: true,
    },
  },
  createdAt: true,
  updatedAt: true,
} as const;

export interface SerializedTask {
  id: string;
  title: string;
  description: string | null;
  dueAt: string | null;
  status: TaskStatusValue;
  priority: TaskPriorityValue;
  completedAt: string | null;
  contactId: string | null;
  dealId: string | null;
  contact: {
    id: string;
    firstName: string;
    lastName: string | null;
    company: string | null;
  } | null;
  deal: {
    id: string;
    title: string;
  } | null;
  createdAt: string;
  updatedAt: string;
}

interface RawTaskRow {
  id: string;
  title: string;
  description: string | null;
  dueAt: Date | null;
  status: TaskStatusValue;
  priority: TaskPriorityValue;
  completedAt: Date | null;
  contactId: string | null;
  dealId: string | null;
  contact: {
    id: string;
    firstName: string;
    lastName: string | null;
    company: string | null;
    deletedAt: Date | null;
  } | null;
  deal: {
    id: string;
    title: string;
    deletedAt: Date | null;
  } | null;
  createdAt: Date;
  updatedAt: Date;
}

export function serializeTask(row: RawTaskRow): SerializedTask {
  const activeContact =
    row.contact && row.contact.deletedAt === null
      ? {
          id: row.contact.id,
          firstName: row.contact.firstName,
          lastName: row.contact.lastName,
          company: row.contact.company,
        }
      : null;

  const activeDeal =
    row.deal && row.deal.deletedAt === null
      ? {
          id: row.deal.id,
          title: row.deal.title,
        }
      : null;

  return {
    id: row.id,
    title: row.title,
    description: row.description,
    dueAt: row.dueAt ? row.dueAt.toISOString() : null,
    status: row.status,
    priority: row.priority,
    completedAt: row.completedAt ? row.completedAt.toISOString() : null,
    contactId: activeContact ? row.contactId : null,
    dealId: activeDeal ? row.dealId : null,
    contact: activeContact,
    deal: activeDeal,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

/**
 * Verify optional contactId and dealId belong to the authenticated user.
 */
export async function verifyTaskRelations(
  userId: string,
  contactId: string | null | undefined,
  dealId: string | null | undefined
): Promise<NextResponse | null> {
  if (contactId) {
    const ownedContact = await prisma.contact.findFirst({
      where: { id: contactId, ownerId: userId, deletedAt: null },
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

  if (dealId) {
    const ownedDeal = await prisma.deal.findFirst({
      where: { id: dealId, ownerId: userId, deletedAt: null },
      select: { id: true },
    });
    if (!ownedDeal) {
      return jsonError(
        400,
        "INVALID_DEAL",
        "Selected deal was not found in your workspace."
      );
    }
  }

  return null;
}

/**
 * Derive completedAt consistently whenever a task status changes.
 */
export function deriveCompletedAt(
  status: TaskStatusValue,
  previousCompletedAt: Date | null
): Date | null {
  if (status === "DONE") {
    return previousCompletedAt ?? new Date();
  }
  return null;
}
