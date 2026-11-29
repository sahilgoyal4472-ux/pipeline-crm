"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const NAV_ITEMS = [
  { href: "/dashboard", label: "Dashboard", ready: true },
  { href: "/contacts", label: "Contacts", ready: true },
  { href: "/deals", label: "Deals", ready: true },
  { href: "/tasks", label: "Tasks", ready: false },
] as const;

export function AppNav() {
  const pathname = usePathname();

  return (
    <nav aria-label="Primary">
      <ul className="flex flex-wrap gap-1 md:flex-col">
        {NAV_ITEMS.map((item) => {
          const isActive =
            pathname === item.href || pathname.startsWith(`${item.href}/`);

          if (!item.ready) {
            return (
              <li key={item.href}>
                <span
                  aria-disabled="true"
                  className="flex min-h-[44px] items-center justify-between rounded-lg px-3 py-2 text-sm font-medium text-slate-400"
                >
                  <span>{item.label}</span>
                  <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[11px] font-medium text-slate-500">
                    Soon
                  </span>
                </span>
              </li>
            );
          }

          return (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={isActive ? "page" : undefined}
                className={`flex min-h-[44px] items-center justify-between rounded-lg border-l-4 px-3 py-2 text-sm font-medium transition-colors ${
                  isActive
                    ? "border-blue-500 bg-slate-900 text-white"
                    : "border-transparent text-slate-700 hover:bg-slate-100 hover:text-slate-900"
                }`}
              >
                <span>{item.label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
