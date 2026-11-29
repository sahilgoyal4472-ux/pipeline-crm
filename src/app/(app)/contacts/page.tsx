import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/session";
import {
  ContactsWorkspace,
  type ContactRecord,
} from "@/components/contacts/contacts-workspace";

export const metadata: Metadata = {
  title: "Contacts",
};

const INITIAL_LIMIT = 10;

export default async function ContactsPage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }

  const where = {
    ownerId: user.id,
    deletedAt: null,
  };

  const [total, rows] = await Promise.all([
    prisma.contact.count({ where }),
    prisma.contact.findMany({
      where,
      orderBy: { createdAt: "desc" },
      take: INITIAL_LIMIT,
      select: {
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
      },
    }),
  ]);

  const initialContacts: ContactRecord[] = rows.map((row) => ({
    ...row,
    createdAt: row.createdAt.toISOString(),
  }));

  return (
    <ContactsWorkspace
      initialContacts={initialContacts}
      initialMeta={{
        page: 1,
        limit: INITIAL_LIMIT,
        total,
        totalPages: Math.max(1, Math.ceil(total / INITIAL_LIMIT)),
      }}
    />
  );
}
