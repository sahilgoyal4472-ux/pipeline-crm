import { NextResponse, type NextRequest } from "next/server";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import {
  jsonValidationError,
  parseJsonBody,
  requireApiUser,
} from "@/lib/api-response";
import {
  TASK_SELECT,
  deriveCompletedAt,
  serializeTask,
  verifyTaskRelations,
} from "@/lib/task-helpers";
import { createTaskSchema, taskQuerySchema } from "@/lib/validations/tasks";

export async function GET(request: NextRequest): Promise<NextResponse> {
  const auth = await requireApiUser();
  if (!auth.ok) return auth.response;

  const { searchParams } = request.nextUrl;
  const parsed = taskQuerySchema.safeParse({
    filter: searchParams.get("filter") ?? undefined,
    search: searchParams.get("search") ?? undefined,
  });

  if (!parsed.success) {
    return jsonValidationError(parsed.error);
  }

  const { filter, search } = parsed.data;
  const now = new Date();

  const filterClause: Prisma.TaskWhereInput =
    filter === "OPEN"
      ? { status: { in: ["TODO", "IN_PROGRESS"] } }
      : filter === "OVERDUE"
        ? {
            status: { in: ["TODO", "IN_PROGRESS"] },
            dueAt: { lt: now },
          }
        : filter === "DONE"
          ? { status: "DONE" }
          : {};

  const where: Prisma.TaskWhereInput = {
    assigneeId: auth.user.id,
    deletedAt: null,
    ...filterClause,
    ...(search
      ? {
          OR: [
            { title: { contains: search } },
            { description: { contains: search } },
          ],
        }
      : {}),
  };

  const rows = await prisma.task.findMany({
    where,
    orderBy: [{ dueAt: "asc" }, { createdAt: "desc" }],
    select: TASK_SELECT,
  });

  return NextResponse.json({
    data: rows.map(serializeTask),
  });
}

export async function POST(request: Request): Promise<NextResponse> {
  const auth = await requireApiUser();
  if (!auth.ok) return auth.response;

  const body = await parseJsonBody(request);
  if (!body.ok) return body.response;

  const parsed = createTaskSchema.safeParse(body.data);
  if (!parsed.success) {
    return jsonValidationError(parsed.error);
  }

  const { title, description, dueAt, status, priority, contactId, dealId } =
    parsed.data;

  const relationError = await verifyTaskRelations(
    auth.user.id,
    contactId,
    dealId
  );
  if (relationError) return relationError;

  const task = await prisma.task.create({
    data: {
      assigneeId: auth.user.id,
      title,
      description,
      dueAt,
      status,
      priority,
      completedAt: deriveCompletedAt(status, null),
      contactId,
      dealId,
    },
    select: TASK_SELECT,
  });

  return NextResponse.json({ task: serializeTask(task) }, { status: 201 });
}
