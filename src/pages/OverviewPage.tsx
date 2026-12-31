import {
  AlertTriangle,
  ArrowRight,
  Calendar,
  FileText,
  IndianRupee,
  Percent,
  TrendingUp,
  Users,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { MetricCard } from '@/components/MetricCard';
import {
  buildCompanyNarrative,
  formatAxisInr,
  formatDisplayDate,
  formatFyLabel,
  formatPercent,
  getFlaggedUnitIssueForFy,
  getLatestReportedRow,
  getSmartInrStyle,
} from '@/lib/narrative';
import { formatInr } from '@/lib/units';
import type { CompanyDatasetSummary } from '@/types/filings';

interface OverviewPageProps {
  summary: CompanyDatasetSummary;
}

export function OverviewPage({ summary }: OverviewPageProps) {
  const latest = getLatestReportedRow(summary.annualFinancials);
  const narrative = buildCompanyNarrative(summary);

  const keyIssues = summary.issues.filter(
    (i) =>
      i.severity === 'critical' ||
      i.severity === 'high' ||
      i.category === 'duplicate' ||
      i.category === 'revision',
  );

  const chartData = summary.annualFinancials.map((row) => ({
    fy: row.financialYear,
    shortFy: `'${row.financialYear.slice(2, 4)}–${row.financialYear.slice(5)}`,
    revenueInr: row.revenueInr,
    profitInr: row.profitInr,
    isMissing: row.isMissing,
    isUnitFlagged: Boolean(getFlaggedUnitIssueForFy(summary.issues, row.financialYear)),
  }));

  // Concise executive milestones derived deterministically from normalized filings
  const milestones: Array<{
    date: string;
    title: string;
    detail: string;
    filingId: string;
    warn?: boolean;
  }> = [];

  for (const record of summary.chronologicalFilings) {
    if (record.status === 'duplicate' || record.status === 'invalid') continue;
    if (record.raw.form === 'Incorporation') {
      milestones.push({
        date: formatDisplayDate(record.filedNormalized.isoDate),
        title: 'Incorporated',
        detail: `Initial capital ${formatInr(summary.capital.initialCapitalInr, 'lakhs')}`,
        filingId: record.id,
      });
    } else if (record.raw.form === 'Share allotment') {
      const evt = summary.capital.allotmentEvents.find((e) => e.filingId === record.id);
      milestones.push({
        date: formatDisplayDate(record.filedNormalized.isoDate),
        title: 'Share allotment',
        detail: evt
          ? `${formatInr(evt.raisedInr, 'lakhs')} raised (${evt.shares.toLocaleString('en-IN')} shares)`
          : 'Equity shares allotted',
        filingId: record.id,
      });
    } else if (record.raw.form === 'Loan registered') {
      const amt = typeof record.raw.amount_inr === 'number' ? record.raw.amount_inr : null;
      milestones.push({
        date: formatDisplayDate(record.filedNormalized.isoDate),
        title: 'Loan registered',
        detail: `${formatInr(amt, 'crores')} (${typeof record.raw.lender === 'string' ? record.raw.lender : 'Lender'})`,
        filingId: record.id,
      });
    } else if (record.raw.form === 'Loan repaid') {
      const amt = typeof record.raw.amount_inr === 'number' ? record.raw.amount_inr : null;
      milestones.push({
        date: formatDisplayDate(record.filedNormalized.isoDate),
        title: 'Loan repaid (date flagged)',
        detail: `${formatInr(amt, 'crores')} — dated before registration`,
        filingId: record.id,
        warn: true,
      });
    } else if (record.raw.form === 'Director joined') {
      milestones.push({
        date: formatDisplayDate(record.filedNormalized.isoDate),
        title: 'Board transition',
        detail: `Arvind Rao left; ${typeof record.raw.name === 'string' ? record.raw.name : 'Director'} joined`,
        filingId: record.id,
      });
    }
  }

  const latestAllotment = summary.capital.allotmentEvents[0] ?? null;
  const reportedAr = summary.annualFinancials.filter((r) => r.annualReturnShareholders !== null);
  const latestAr = reportedAr[reportedAr.length - 1] ?? null;

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
      {/* Header */}
      <header className="flex flex-col gap-4 border-b border-slate-200 pb-6 md:flex-row md:items-start md:justify-between">
        <div className="min-w-0 space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-xs font-medium text-amber-800">
              <AlertTriangle className="h-3.5 w-3.5" />
              Fictional sample dataset — {summary.inventory.sourceNote}
            </span>
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            {summary.inventory.company}
          </h1>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs text-slate-600">
            <span className="inline-flex items-center gap-1.5">
              <Calendar className="h-3.5 w-3.5 text-slate-400" />
              Incorporated{' '}
              <strong className="font-medium text-slate-800">
                {formatDisplayDate(summary.capital.incorporationDateIso)}
              </strong>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Users className="h-3.5 w-3.5 text-slate-400" />
              Directors:{' '}
              <strong className="font-medium text-slate-800">
                {summary.currentDirectors.join(', ') || '—'}
              </strong>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <FileText className="h-3.5 w-3.5 text-slate-400" />
              <strong className="font-medium text-slate-800 tabular-nums">
                {summary.inventory.accountsFinancialYearsPresent.length}
              </strong>{' '}
              of{' '}
              <strong className="font-medium text-slate-800 tabular-nums">
                {summary.annualFinancials.length}
              </strong>{' '}
              FY accounts present
            </span>
          </div>
        </div>

        <div className="flex shrink-0 flex-wrap gap-2">
          <Link
            to="/financials"
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-3.5 py-2 text-sm font-medium text-white shadow-sm transition hover:bg-blue-800"
          >
            View financials
            <ArrowRight className="h-4 w-4" />
          </Link>
          <Link
            to="/data-quality"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
          >
            Audit findings
          </Link>
        </div>
      </header>

      {/* Primary KPI Strip */}
      <section aria-label="Latest key metrics" className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard
          label={latest ? `Revenue · ${formatFyLabel(latest.financialYear)}` : 'Latest revenue'}
          value={formatInr(latest?.revenueInr ?? null, getSmartInrStyle(latest?.revenueInr))}
          subtext={
            latest?.record
              ? `Filing ${latest.record.id} · reported as ${latest.record.originalRevenue} ${latest.record.originalUnit}`
              : 'No Accounts filing available'
          }
          icon={<IndianRupee className="h-4 w-4" />}
          footer={
            latest?.financialYear === '2024-25' ? (
              <Link
                to="/data-quality"
                className="inline-flex items-center gap-1 text-[11px] font-medium text-amber-700 hover:underline"
              >
                <AlertTriangle className="h-3 w-3" />
                YoY % skewed by flagged FY 2023–24 base
              </Link>
            ) : undefined
          }
        />
        <MetricCard
          label={latest ? `Net profit · ${formatFyLabel(latest.financialYear)}` : 'Latest profit'}
          value={formatInr(latest?.profitInr ?? null, getSmartInrStyle(latest?.profitInr))}
          subtext={
            latest?.record
              ? `Reported as ${latest.record.originalProfit} ${latest.record.originalUnit}`
              : undefined
          }
          accent={latest?.profitInr && latest.profitInr > 0 ? 'positive' : 'neutral'}
          icon={<TrendingUp className="h-4 w-4" />}
          footer={
            <span className="text-[11px] text-slate-500">
              {summary.inventory.negativeProfitYears.length} loss year(s):{' '}
              {summary.inventory.negativeProfitYears.map(formatFyLabel).join(', ') || 'None'}
            </span>
          }
        />
        <MetricCard
          label={latest ? `Profit margin · ${formatFyLabel(latest.financialYear)}` : 'Profit margin'}
          value={formatPercent(latest?.profitMarginPct)}
          subtext="Calculated from unrounded exact INR values"
          icon={<Percent className="h-4 w-4" />}
          footer={
            <span className="text-[11px] text-slate-500">
              {latest?.record?.isRevised ? 'Uses latest revised filing' : 'Primary authoritative filing'}
            </span>
          }
        />
        <MetricCard
          label="Filing records"
          value={String(summary.inventory.totalRawRecords)}
          subtext={`${summary.inventory.uniqueFilingIds} unique IDs · ${summary.inventory.duplicateRecordCount} duplicate · ${summary.inventory.supersededRecordCount} superseded`}
          icon={<FileText className="h-4 w-4" />}
          footer={
            <Link
              to="/filings"
              className="inline-flex items-center gap-1 text-[11px] font-medium text-blue-700 hover:underline"
            >
              Inspect complete ledger
              <ArrowRight className="h-3 w-3" />
            </Link>
          }
        />
      </section>

      {/* Important Data-Quality Warnings */}
      <section className="rounded-xl border border-amber-200 bg-amber-50/70 p-4 sm:p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex items-start gap-3">
            <div className="mt-0.5 rounded-lg bg-amber-100 p-1.5 text-amber-800">
              <AlertTriangle className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Key data-quality items to know before interpreting trends
              </h2>
              <p className="mt-0.5 text-xs text-slate-600">
                No source figures were silently altered or deleted. Every item below is surfaced
                with neutral, verifiable evidence.
              </p>
            </div>
          </div>
          <Link
            to="/data-quality"
            className="shrink-0 text-xs font-semibold text-amber-900 underline decoration-amber-400 underline-offset-4 hover:decoration-amber-700"
          >
            View all {summary.issues.length} findings →
          </Link>
        </div>

        <ul className="mt-4 grid grid-cols-1 gap-2.5 md:grid-cols-2 lg:grid-cols-3">
          {keyIssues.map((issue) => (
            <li
              key={issue.id}
              className="rounded-lg border border-amber-200/80 bg-white p-3 text-xs shadow-[0_1px_2px_rgba(15,23,42,0.02)]"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-[11px] font-semibold text-slate-500">
                  {issue.id}
                </span>
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${
                    issue.severity === 'critical'
                      ? 'bg-red-50 text-red-700 ring-1 ring-inset ring-red-200'
                      : issue.severity === 'high'
                        ? 'bg-amber-50 text-amber-800 ring-1 ring-inset ring-amber-200'
                        : 'bg-blue-50 text-blue-700 ring-1 ring-inset ring-blue-200'
                  }`}
                >
                  {issue.verification}
                </span>
              </div>
              <p className="mt-1.5 font-medium leading-snug text-slate-900">{issue.title}</p>
            </li>
          ))}
        </ul>
      </section>

      {/* Main 2-column content: 1-min story + revenue snapshot */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* 1-Minute Business Story */}
        <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 lg:col-span-7">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3.5">
            <div>
              <h2 className="text-base font-semibold text-slate-900">1-Minute Business Story</h2>
              <p className="text-xs text-slate-500">
                Deterministic summary generated strictly from verified filing records
              </p>
            </div>
          </div>

          <div className="mt-4 space-y-4">
            {narrative.map((item) => (
              <div key={item.id} className="flex gap-3">
                <div
                  className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${
                    item.tone === 'positive'
                      ? 'bg-emerald-600'
                      : item.tone === 'warning'
                        ? 'bg-amber-600'
                        : 'bg-blue-600'
                  }`}
                />
                <div className="min-w-0">
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    {item.label}
                  </h3>
                  <p className="mt-1 text-sm leading-relaxed text-slate-700">{item.text}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Right column: Mini Revenue Chart + Capital Snapshot */}
        <div className="space-y-6 lg:col-span-5">
          <section className="rounded-xl border border-slate-200 bg-white p-5">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold text-slate-900">Annual Revenue Snapshot</h2>
                <p className="text-xs text-slate-500">Normalized INR · FY 2020–21 missing</p>
              </div>
              <Link
                to="/financials"
                className="text-xs font-medium text-blue-700 hover:underline"
              >
                Expand →
              </Link>
            </div>

            <div className="mt-4 h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                  <XAxis
                    dataKey="shortFy"
                    tick={{ fontSize: 11, fill: '#64748b' }}
                    axisLine={{ stroke: '#e2e8f0' }}
                    tickLine={false}
                  />
                  <YAxis
                    tickFormatter={formatAxisInr}
                    tick={{ fontSize: 11, fill: '#64748b' }}
                    axisLine={false}
                    tickLine={false}
                    width={52}
                  />
                  <Tooltip
                    cursor={{ fill: '#f1f5f9' }}
                    content={({ active, payload }) => {
                      if (!active || !payload?.length) return null;
                      const pt = payload[0].payload as (typeof chartData)[number];
                      return (
                        <div className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs shadow-lg">
                          <p className="font-semibold text-slate-900">{formatFyLabel(pt.fy)}</p>
                          {pt.isMissing ? (
                            <p className="mt-1 text-slate-500">Accounts filing missing</p>
                          ) : (
                            <>
                              <p className="mt-1 text-slate-700 tabular-nums">
                                Revenue: {formatInr(pt.revenueInr, getSmartInrStyle(pt.revenueInr))}
                              </p>
                              <p className="text-slate-700 tabular-nums">
                                Profit: {formatInr(pt.profitInr, getSmartInrStyle(pt.profitInr))}
                              </p>
                              {pt.isUnitFlagged && (
                                <p className="mt-1 font-medium text-amber-700">
                                  Suspected unit-label mismatch (reported as lakhs)
                                </p>
                              )}
                            </>
                          )}
                        </div>
                      );
                    }}
                  />
                  <Bar dataKey="revenueInr" radius={[4, 4, 0, 0]} maxBarSize={32}>
                    {chartData.map((entry) => (
                      <Cell
                        key={entry.fy}
                        fill={
                          entry.isMissing
                            ? 'transparent'
                            : entry.isUnitFlagged
                              ? '#d97706'
                              : '#1d4ed8'
                        }
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-3 text-[11px] text-slate-500">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm bg-blue-700" /> Reported revenue
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm bg-amber-600" /> Flagged unit (S1239)
              </span>
            </div>
          </section>

          {/* Capital & Governance */}
          <section className="rounded-xl border border-slate-200 bg-white p-5">
            <h2 className="text-sm font-semibold text-slate-900">Capital & Governance</h2>
            <dl className="mt-3 divide-y divide-slate-100 text-sm">
              <div className="flex items-center justify-between py-2.5">
                <dt className="text-slate-500">Initial capital (2016)</dt>
                <dd className="font-medium text-slate-900 tabular-nums">
                  {formatInr(summary.capital.initialCapitalInr, 'lakhs')}
                </dd>
              </div>
              <div className="flex items-center justify-between py-2.5">
                <dt className="text-slate-500">Equity raised (allotment)</dt>
                <dd className="text-right">
                  <div className="font-medium text-slate-900 tabular-nums">
                    {formatInr(summary.capital.totalRaisedFromAllotmentsInr, 'lakhs')}
                  </div>
                  {latestAllotment && (
                    <div className="text-[11px] text-slate-500 tabular-nums">
                      {latestAllotment.shares.toLocaleString('en-IN')} shares · implied{' '}
                      {formatInr(latestAllotment.impliedPricePerShareInr, 'full')}/sh
                    </div>
                  )}
                </dd>
              </div>
              <div className="flex items-center justify-between py-2.5">
                <dt className="text-slate-500">Latest reported shareholders</dt>
                <dd className="text-right">
                  <div className="font-medium text-slate-900 tabular-nums">
                    {latestAr?.annualReturnShareholders ?? '—'}
                  </div>
                  {latestAr && (
                    <div className="text-[11px] text-slate-500">
                      As of {formatFyLabel(latestAr.financialYear)} ({latestAr.annualReturnFilingId})
                    </div>
                  )}
                </dd>
              </div>
              <div className="flex items-center justify-between py-2.5">
                <dt className="text-slate-500">Current directors</dt>
                <dd className="text-right font-medium text-slate-900">
                  {summary.currentDirectors.join(', ') || '—'}
                </dd>
              </div>
            </dl>
          </section>
        </div>
      </div>

      {/* Key Corporate Milestones */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3.5">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Key Business Milestones</h2>
            <p className="text-xs text-slate-500">Ordered chronologically by normalized filing date</p>
          </div>
          <Link to="/timeline" className="text-xs font-medium text-blue-700 hover:underline">
            Full 19-record timeline →
          </Link>
        </div>

        <ol className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {milestones.map((m) => (
            <li
              key={m.filingId}
              className={`rounded-lg border p-3.5 ${
                m.warn
                  ? 'border-amber-200 bg-amber-50/50'
                  : 'border-slate-200 bg-slate-50/40'
              }`}
            >
              <div className="flex items-center justify-between gap-2 text-[11px]">
                <span className="font-medium text-slate-500">{m.date}</span>
                <span className="font-mono text-slate-400">{m.filingId}</span>
              </div>
              <p className="mt-1.5 text-sm font-semibold text-slate-900">{m.title}</p>
              <p className="mt-1 text-xs leading-relaxed text-slate-600">{m.detail}</p>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
