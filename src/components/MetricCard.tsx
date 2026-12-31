import type { ReactNode } from 'react';

interface MetricCardProps {
  label: string;
  value: string;
  subtext?: string;
  icon?: ReactNode;
  accent?: 'neutral' | 'positive' | 'warning';
  footer?: ReactNode;
}

export function MetricCard({
  label,
  value,
  subtext,
  icon,
  accent = 'neutral',
  footer,
}: MetricCardProps) {
  const valueClass =
    accent === 'positive'
      ? 'text-emerald-700'
      : accent === 'warning'
        ? 'text-amber-700'
        : 'text-slate-900';

  return (
    <div className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
      <div>
        <div className="flex items-start justify-between gap-2">
          <p className="text-xs font-medium uppercase tracking-wide text-slate-500">{label}</p>
          {icon && <div className="text-slate-400">{icon}</div>}
        </div>
        <p className={`mt-2 text-2xl font-semibold tracking-tight tabular-nums ${valueClass}`}>
          {value}
        </p>
        {subtext && <p className="mt-1 text-xs leading-relaxed text-slate-500">{subtext}</p>}
      </div>
      {footer && <div className="mt-3 border-t border-slate-100 pt-2.5">{footer}</div>}
    </div>
  );
}
