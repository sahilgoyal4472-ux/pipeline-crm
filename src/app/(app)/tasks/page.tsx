import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/session";
import { TASK_SELECT, serializeTask } from "@/lib/task-helpers";
import { TasksWorkspace } from "@/components/tasks/tasks-workspace";

export const metadata: Metadata = {
  title: "Tasks",
};

export default async function TasksPage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }

  const [taskRows, contactRows, dealRows] = await Promise.all([
    prisma.task.findMany({
      where: {
        assigneeId: user.id,
        deletedAt: null,
      },
      orderBy: [{ dueAt: "asc" }, { createdAt: "desc" }],
      select: TASK_SELECT,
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
    prisma.deal.findMany({
      where: {
        ownerId: user.id,
        deletedAt: null,
      },
      orderBy: { updatedAt: "desc" },
      select: {
        id: true,
        title: true,
      },
    }),
  ]);

  return (
    <TasksWorkspace
      initialTasks={taskRows.map(serializeTask)}
      contacts={contactRows}
      deals={dealRows}
    />
  );
}
