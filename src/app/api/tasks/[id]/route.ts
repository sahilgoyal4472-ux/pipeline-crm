import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  jsonError,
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
import { updateTaskSchema } from "@/lib/validations/tasks";

interface RouteContext {
  params: Promise<{ id: string }>;
}

export async function GET(
  _request: Request,
  context: RouteContext
): Promise<NextResponse> {
  const auth = await requireApiUser();
  if (!auth.ok) return auth.response;

  const { id } = await context.params;

  const task = await prisma.task.findFirst({
    where: {
      id,
      assigneeId: auth.user.id,
      deletedAt: null,
    },
    select: TASK_SELECT,
  });

  if (!task) {
    return jsonError(404, "NOT_FOUND", "Task not found.");
  }

  return NextResponse.json({ task: serializeTask(task) });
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

  const parsed = updateTaskSchema.safeParse(body.data);
  if (!parsed.success) {
    return jsonValidationError(parsed.error);
  }

  const existing = await prisma.task.findFirst({
    where: {
      id,
      assigneeId: auth.user.id,
      deletedAt: null,
    },
    select: { id: true, completedAt: true },
  });

  if (!existing) {
    return jsonError(404, "NOT_FOUND", "Task not found.");
  }

  const relationError = await verifyTaskRelations(
    auth.user.id,
    parsed.data.contactId,
    parsed.data.dealId
  );
  if (relationError) return relationError;

  const nextCompletedAt =
    parsed.data.status !== undefined
      ? deriveCompletedAt(parsed.data.status, existing.completedAt)
      : undefined;

  const task = await prisma.task.update({
    where: { id: existing.id },
    data: {
      ...(parsed.data.title !== undefined ? { title: parsed.data.title } : {}),
      ...(parsed.data.description !== undefined
        ? { description: parsed.data.description }
        : {}),
      ...(parsed.data.dueAt !== undefined ? { dueAt: parsed.data.dueAt } : {}),
      ...(parsed.data.status !== undefined
        ? { status: parsed.data.status, completedAt: nextCompletedAt }
        : {}),
      ...(parsed.data.priority !== undefined
        ? { priority: parsed.data.priority }
        : {}),
      ...(parsed.data.contactId !== undefined
        ? { contactId: parsed.data.contactId }
        : {}),
      ...(parsed.data.dealId !== undefined
        ? { dealId: parsed.data.dealId }
        : {}),
    },
    select: TASK_SELECT,
  });

  return NextResponse.json({ task: serializeTask(task) });
}

export async function DELETE(
  _request: Request,
  context: RouteContext
): Promise<NextResponse> {
  const auth = await requireApiUser();
  if (!auth.ok) return auth.response;

  const { id } = await context.params;

  const result = await prisma.task.updateMany({
    where: {
      id,
      assigneeId: auth.user.id,
      deletedAt: null,
    },
    data: {
      deletedAt: new Date(),
    },
  });

  if (result.count === 0) {
    return jsonError(404, "NOT_FOUND", "Task not found.");
  }

  return NextResponse.json({ ok: true });
}
