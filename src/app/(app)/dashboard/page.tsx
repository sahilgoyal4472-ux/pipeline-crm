import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/session";
import { DEAL_STAGES, formatInrFromPaise } from "@/lib/format";

export const metadata: Metadata = {
  title: "Dashboard",
};

export default async function DashboardPage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }

  const [contactCount, deals] = await Promise.all([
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
  ]);

  const openDeals = deals.filter((d) => d.status === "OPEN");
  const wonDeals = deals.filter((d) => d.status === "WON");
  const openPipelinePaise = openDeals.reduce((sum, d) => sum + d.valueCents, 0);
  const wonRevenuePaise = wonDeals.reduce((sum, d) => sum + d.valueCents, 0);

  return (
    <div className="flex flex-col gap-6">
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              Welcome, {user.name}
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Your personal CRM pipeline overview ({user.email} · {user.role}).
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link
              href="/contacts"
              className="inline-flex min-h-[40px] items-center rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              View contacts
            </Link>
            <Link
              href="/deals"
              className="inline-flex min-h-[40px] items-center rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800"
            >
              Open pipeline board
            </Link>
          </div>
        </div>
      </section>

      <section aria-label="Key metrics" className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            My Contacts
          </p>
          <p className="mt-2 text-3xl font-bold tabular-nums text-slate-900">
            {contactCount}
          </p>
          <p className="mt-1 text-xs text-slate-600">
            Active contacts in your workspace
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Open Pipeline
          </p>
          <p className="mt-2 text-3xl font-bold tabular-nums text-slate-900">
            {formatInrFromPaise(openPipelinePaise)}
          </p>
          <p className="mt-1 text-xs text-slate-600">
            Across {openDeals.length} open{" "}
            {openDeals.length === 1 ? "deal" : "deals"}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Won Revenue
          </p>
          <p className="mt-2 text-3xl font-bold tabular-nums text-emerald-700">
            {formatInrFromPaise(wonRevenuePaise)}
          </p>
          <p className="mt-1 text-xs text-slate-600">
            From {wonDeals.length} won{" "}
            {wonDeals.length === 1 ? "deal" : "deals"}
          </p>
        </div>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-semibold text-slate-900">
            Pipeline by stage
          </h2>
          <Link
            href="/deals"
            className="text-sm font-medium text-blue-700 hover:underline"
          >
            Manage board
          </Link>
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {DEAL_STAGES.map((stage) => {
            const stageDeals = deals.filter((d) => d.stage === stage.value);
            const stagePaise = stageDeals.reduce(
              (sum, d) => sum + d.valueCents,
              0
            );
            return (
              <div
                key={stage.value}
                className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-3"
              >
                <div>
                  <span
                    className={`inline-block rounded-full border px-2.5 py-0.5 text-xs font-semibold ${stage.badgeClass}`}
                  >
                    {stage.label}
                  </span>
                  <p className="mt-1.5 text-xs text-slate-600">
                    {stageDeals.length}{" "}
                    {stageDeals.length === 1 ? "deal" : "deals"}
                  </p>
                </div>
                <p className="text-sm font-semibold tabular-nums text-slate-900">
                  {formatInrFromPaise(stagePaise)}
                </p>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
