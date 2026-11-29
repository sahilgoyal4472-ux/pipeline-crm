import { formatInrFromPaise, type DealStageValue } from "@/lib/format";

export interface StageChartPoint {
  stage: DealStageValue;
  label: string;
  count: number;
  valueCents: number;
  barColorClass: string;
  badgeClass: string;
}

interface DealsByStageChartProps {
  stages: StageChartPoint[];
}

export function DealsByStageChart({ stages }: DealsByStageChartProps) {
  const maxValueCents = Math.max(
    ...stages.map((s) => s.valueCents),
    1
  );
  const totalDeals = stages.reduce((sum, s) => sum + s.count, 0);
  const totalValueCents = stages.reduce((sum, s) => sum + s.valueCents, 0);

  return (
    <figure className="flex flex-col gap-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <figcaption className="text-base font-semibold text-slate-900">
          Deals by stage (INR)
        </figcaption>
        <p className="text-xs text-slate-600">
          {totalDeals} {totalDeals === 1 ? "deal" : "deals"} ·{" "}
          <span className="font-semibold tabular-nums text-slate-900">
            {formatInrFromPaise(totalValueCents)}
          </span>{" "}
          total
        </p>
      </div>

      <div aria-hidden="true" className="flex flex-col gap-3">
        {stages.map((item) => {
          const widthPct =
            item.valueCents === 0
              ? 0
              : Math.max(4, Math.round((item.valueCents / maxValueCents) * 100));

          return (
            <div key={item.stage} className="flex flex-col gap-1">
              <div className="flex items-center justify-between gap-2 text-sm">
                <div className="flex items-center gap-2">
                  <span
                    className={`inline-block rounded-full border px-2.5 py-0.5 text-xs font-semibold ${item.badgeClass}`}
                  >
                    {item.label}
                  </span>
                  <span className="text-xs text-slate-500">
                    {item.count} {item.count === 1 ? "deal" : "deals"}
                  </span>
                </div>
                <span className="font-semibold tabular-nums text-slate-900">
                  {formatInrFromPaise(item.valueCents)}
                </span>
              </div>
              <div className="h-3 w-full overflow-hidden rounded-full bg-slate-100">
                <div
                  className={`h-full rounded-full transition-all ${item.barColorClass}`}
                  style={{ width: `${widthPct}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>

      {/* Semantic data table alternative for screen readers */}
      <table className="visually-hidden">
        <caption>Deals by pipeline stage summary</caption>
        <thead>
          <tr>
            <th scope="col">Stage</th>
            <th scope="col">Deal count</th>
            <th scope="col">Total value in INR</th>
          </tr>
        </thead>
        <tbody>
          {stages.map((item) => (
            <tr key={item.stage}>
              <th scope="row">{item.label}</th>
              <td>{item.count}</td>
              <td>{formatInrFromPaise(item.valueCents)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}
