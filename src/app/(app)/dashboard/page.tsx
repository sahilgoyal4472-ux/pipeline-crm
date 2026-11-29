import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/session";
import {
  DEAL_STAGES,
  formatInrFromPaise,
  formatShortDate,
  isTaskOverdue,
  type DealStageValue,
} from "@/lib/format";
import {
  DealsByStageChart,
  type StageChartPoint,
} from "@/components/dashboard/deals-by-stage-chart";

export const metadata: Metadata = {
  title: "Dashboard",
};

const STAGE_BAR_COLORS: Record<DealStageValue, string> = {
  LEAD: "bg-slate-500",
  QUALIFIED: "bg-sky-500",
  PROPOSAL: "bg-indigo-500",
  NEGOTIATION: "bg-amber-500",
  WON: "bg-emerald-600",
  LOST: "bg-rose-500",
};

export default async function DashboardPage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }

  const now = new Date();

  const [contactCount, deals, openTasks] = await Promise.all([
    prisma.contact.count({
      where: { ownerId: user.id, deletedAt: null },
    }),
    prisma.deal.findMany({
      where: { ownerId: user.id, deletedAt: null },
      select: {
        id: true,
        stage: true,
        status: true,
        valueCents: true,
      },
    }),
    prisma.task.findMany({
      where: {
        assigneeId: user.id,
        deletedAt: null,
        status: { in: ["TODO", "IN_PROGRESS"] },
      },
      orderBy: [{ dueAt: "asc" }, { createdAt: "desc" }],
      select: {
        id: true,
        title: true,
        dueAt: true,
        status: true,
        priority: true,
      },
    }),
  ]);

  const openDeals = deals.filter((d) => d.status === "OPEN");
  const wonDeals = deals.filter((d) => d.status === "WON");
  const lostDeals = deals.filter((d) => d.status === "LOST");

  const openPipelinePaise = openDeals.reduce((sum, d) => sum + d.valueCents, 0);
  const wonRevenuePaise = wonDeals.reduce((sum, d) => sum + d.valueCents, 0);

  const decidedCount = wonDeals.length + lostDeals.length;
  const winRatePercent =
    decidedCount > 0 ? Math.round((wonDeals.length / decidedCount) * 100) : null;

  const overdueTasks = openTasks.filter((t) =>
    isTaskOverdue(t.dueAt, t.status, now)
  );

  const stagePoints: StageChartPoint[] = DEAL_STAGES.map((stage) => {
    const stageDeals = deals.filter((d) => d.stage === stage.value);
    return {
      stage: stage.value,
      label: stage.label,
      count: stageDeals.length,
      valueCents: stageDeals.reduce((sum, d) => sum + d.valueCents, 0),
      barColorClass: STAGE_BAR_COLORS[stage.value],
      badgeClass: stage.badgeClass,
    };
  });

  const topOpenTasks = openTasks.slice(0, 5);

  return (
    <div className="flex flex-col gap-6">
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              Welcome, {user.name}
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Pipeline &amp; activity summary for {user.email} ({contactCount}{" "}
              {contactCount === 1 ? "contact" : "contacts"}).
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link
              href="/contacts"
              className="inline-flex min-h-[40px] items-center rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Contacts
            </Link>
            <Link
              href="/tasks"
              className="inline-flex min-h-[40px] items-center rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Tasks
            </Link>
            <Link
              href="/deals"
              className="inline-flex min-h-[40px] items-center rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800"
            >
              Kanban board
            </Link>
          </div>
        </div>
      </section>

      <section
        aria-label="Key performance indicators"
        className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"
      >
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Open Pipeline
          </p>
          <p className="mt-2 text-2xl font-bold tabular-nums text-slate-900">
            {formatInrFromPaise(openPipelinePaise)}
          </p>
          <p className="mt-1 text-xs text-slate-600">
            {openDeals.length} active{" "}
            {openDeals.length === 1 ? "deal" : "deals"}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Won Revenue
          </p>
          <p className="mt-2 text-2xl font-bold tabular-nums text-emerald-700">
            {formatInrFromPaise(wonRevenuePaise)}
          </p>
          <p className="mt-1 text-xs text-slate-600">
            From {wonDeals.length} won{" "}
            {wonDeals.length === 1 ? "deal" : "deals"}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Win Rate
          </p>
          <p className="mt-2 text-2xl font-bold tabular-nums text-slate-900">
            {winRatePercent !== null ? `${winRatePercent}%` : "—"}
          </p>
          <p className="mt-1 text-xs text-slate-600">
            {decidedCount > 0
              ? `${wonDeals.length} won · ${lostDeals.length} lost`
              : "No closed deals yet"}
          </p>
        </div>

        <Link
          href="/tasks"
          className={`block rounded-xl border p-5 shadow-sm transition-colors ${
            overdueTasks.length > 0
              ? "border-rose-300 bg-rose-50/70 hover:bg-rose-50"
              : "border-slate-200 bg-white hover:bg-slate-50"
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <p
              className={`text-xs font-semibold uppercase tracking-wider ${
                overdueTasks.length > 0 ? "text-rose-700" : "text-slate-500"
              }`}
            >
              Overdue Tasks
            </p>
            {overdueTasks.length > 0 ? (
              <span className="rounded-full bg-rose-100 px-2 py-0.5 text-[11px] font-semibold text-rose-800">
                Action needed
              </span>
            ) : null}
          </div>
          <p
            className={`mt-2 text-2xl font-bold tabular-nums ${
              overdueTasks.length > 0 ? "text-rose-700" : "text-slate-900"
            }`}
          >
            {overdueTasks.length}
          </p>
          <p className="mt-1 text-xs text-slate-600">
            {openTasks.length} total open{" "}
            {openTasks.length === 1 ? "task" : "tasks"}
          </p>
        </Link>
      </section>

      <div className="grid gap-6 lg:grid-cols-5">
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-3">
          <DealsByStageChart stages={stagePoints} />
        </section>

        <section className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-2">
          <div>
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-semibold text-slate-900">
                Priority tasks
              </h2>
              <Link
                href="/tasks"
                className="text-sm font-medium text-blue-700 hover:underline"
              >
                View all
              </Link>
            </div>

            {topOpenTasks.length === 0 ? (
              <p className="mt-4 text-sm text-slate-600">
                No open tasks right now.
              </p>
            ) : (
              <ul className="mt-4 flex flex-col gap-2.5">
                {topOpenTasks.map((task) => {
                  const overdue = isTaskOverdue(task.dueAt, task.status, now);
                  return (
                    <li
                      key={task.id}
                      className={`rounded-xl border px-3.5 py-2.5 ${
                        overdue
                          ? "border-rose-300 bg-rose-50/70"
                          : "border-slate-200 bg-slate-50/60"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-sm font-medium text-slate-900">
                          {task.title}
                        </p>
                        {overdue ? (
                          <span className="shrink-0 rounded-full bg-rose-100 px-2 py-0.5 text-[11px] font-semibold text-rose-800">
                            Overdue
                          </span>
                        ) : null}
                      </div>
                      <p
                        className={`mt-1 text-xs ${
                          overdue
                            ? "font-semibold text-rose-700"
                            : "text-slate-600"
                        }`}
                      >
                        Due: {task.dueAt ? formatShortDate(task.dueAt) : "No date"}
                      </p>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
