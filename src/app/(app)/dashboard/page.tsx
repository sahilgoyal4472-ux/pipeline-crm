import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/session";

export const metadata: Metadata = {
  title: "Dashboard",
};

export default async function DashboardPage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }

  return (
    <div className="flex flex-col gap-6">
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <p className="text-xs font-semibold uppercase tracking-wider text-blue-700">
          Phase 1 · Authentication &amp; Schema Ready
        </p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">
          Welcome, {user.name}
        </h1>
        <p className="mt-2 text-sm text-slate-600">
          You are signed in as{" "}
          <span className="font-medium text-slate-900">{user.email}</span> with
          the{" "}
          <span className="rounded bg-slate-100 px-1.5 py-0.5 text-xs font-semibold text-slate-800">
            {user.role}
          </span>{" "}
          role.
        </p>
      </section>

      <section className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="text-sm font-semibold text-slate-900">Contacts</h2>
          <p className="mt-1 text-xs text-slate-600">
            Prisma model ready (`contacts` table). CRUD UI &amp; API next.
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="text-sm font-semibold text-slate-900">Deals</h2>
          <p className="mt-1 text-xs text-slate-600">
            Prisma model ready (`deals` table with integer cents &amp; stages).
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="text-sm font-semibold text-slate-900">Tasks</h2>
          <p className="mt-1 text-xs text-slate-600">
            Prisma model ready (`tasks` table linked to contacts &amp; deals).
          </p>
        </div>
      </section>
    </div>
  );
}
