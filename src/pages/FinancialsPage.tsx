import { useMemo, useState } from 'react';
import { AlertTriangle, Info } from 'lucide-react';
import { Link } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  formatAxisInr,
  formatDisplayDate,
  formatFyLabel,
  formatPercent,
  formatSignedInr,
  formatSignedPercent,
  getFlaggedUnitIssueForFy,
  getSmartInrStyle,
} from '@/lib/narrative';
import { formatInr } from '@/lib/units';
import type { AnnualFinancialRow, CompanyDatasetSummary } from '@/types/filings';

interface FinancialsPageProps {
  summary: CompanyDatasetSummary;
}

interface ChartDatum {
  fy: string;
  shortFy: string;
  revenueInr: number | null;
  profitInr: number | null;
  marginPct: number | null;
  isMissing: boolean;
  isLoss: boolean;
  isUnitFlagged: boolean;
  originalLabel: string | null;
  filingId: string | null;
  yoyRevenueGrowthPct: number | null;
}

export function FinancialsPage({ summary }: FinancialsPageProps) {
  const [selectedFy, setSelectedFy] = useState<string>('all');

  const chartData: ChartDatum[] = useMemo(
    () =>
      summary.annualFinancials.map((row) => ({
        fy: row.financialYear,
        shortFy: row.isMissing
          ? `${row.financialYear.slice(2, 4)}–${row.financialYear.slice(5)}*`
          : `${row.financialYear.slice(2, 4)}–${row.financialYear.slice(5)}`,
        revenueInr: row.revenueInr,
        profitInr: row.profitInr,
        marginPct: row.profitMarginPct,
        isMissing: row.isMissing,
        isLoss: row.isLossYear,
        isUnitFlagged: Boolean(getFlaggedUnitIssueForFy(summary.issues, row.financialYear)),
        originalLabel: row.record
          ? `${row.record.originalRevenue} / ${row.record.originalProfit} ${row.record.originalUnit}`
          : null,
        filingId: row.record?.id ?? null,
        yoyRevenueGrowthPct: row.yoyRevenueGrowthPct,
      })),
    [summary.annualFinancials, summary.issues],
  );

  const selectedRow: AnnualFinancialRow | null = useMemo(
    () =>
      selectedFy === 'all'
        ? null
        : summary.annualFinancials.find((r) => r.financialYear === selectedFy) ?? null,
    [selectedFy, summary.annualFinancials],
  );

  const flaggedUnitRow = summary.annualFinancials.find((r) =>
    Boolean(getFlaggedUnitIssueForFy(summary.issues, r.financialYear)),
  );
  const prevToFlagged = flaggedUnitRow
    ? summary.annualFinancials[
        summary.annualFinancials.findIndex((r) => r.financialYear === flaggedUnitRow.financialYear) - 1
      ]
    : null;
  const nextToFlagged = flaggedUnitRow
    ? summary.annualFinancials[
        summary.annualFinancials.findIndex((r) => r.financialYear === flaggedUnitRow.financialYear) + 1
      ]
    : null;

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
      {/* Header */}
      <header className="flex flex-col gap-4 border-b border-slate-200 pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-blue-700">
            Financial Performance
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">
            Normalized Annual Financials (INR)
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Exact decimal conversion from mixed filing units (rupees, lakhs, crores). Latest valid
            revision selected per financial year.
          </p>
        </div>

        {/* FY selector */}
        <div className="shrink-0">
          <label htmlFor="fy-select" className="block text-[11px] font-medium text-slate-500">
            Focus financial year
          </label>
          <select
            id="fy-select"
            value={selectedFy}
            onChange={(e) => setSelectedFy(e.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-800 shadow-sm focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-100 sm:w-44"
          >
            <option value="all">All years ({summary.annualFinancials.length})</option>
            {summary.annualFinancials.map((row) => (
              <option key={row.financialYear} value={row.financialYear}>
                {formatFyLabel(row.financialYear)}
                {row.isMissing ? ' (Missing)' : ''}
                {getFlaggedUnitIssueForFy(summary.issues, row.financialYear) ? ' (Unit flag)' : ''}
              </option>
            ))}
          </select>
        </div>
      </header>

      {/* Authoritative FY 2023-24 warning */}
      {flaggedUnitRow && (
        <section className="rounded-xl border border-amber-300 bg-amber-50 p-4 sm:p-5">
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" />
            <div className="min-w-0 space-y-1.5 text-sm">
              <h2 className="font-semibold text-amber-950">
                Suspected unit-label mismatch on {formatFyLabel(flaggedUnitRow.financialYear)}{' '}
                ({flaggedUnitRow.record?.id}) — reported value kept authoritative
              </h2>
              <p className="leading-relaxed text-amber-900/90">
                The filing reports{' '}
                <strong className="tabular-nums">
                  {formatInr(flaggedUnitRow.revenueInr, 'lakhs')} revenue
                </strong>{' '}
                and{' '}
                <strong className="tabular-nums">
                  {formatInr(flaggedUnitRow.profitInr, 'lakhs')} profit
                </strong>{' '}
                (unit label:{' '}
                <code className="rounded bg-amber-100 px-1 py-0.5 text-xs">
                  {flaggedUnitRow.record?.originalUnit ?? 'unknown'}
                </code>
                ). This produces a sharp{' '}
                <strong className="tabular-nums">
                  {formatSignedPercent(flaggedUnitRow.yoyRevenueGrowthPct)}
                </strong>{' '}
                YoY revenue drop from{' '}
                {prevToFlagged ? formatInr(prevToFlagged.revenueInr, 'crores') : 'prior year'}{' '}
                followed by a{' '}
                <strong className="tabular-nums">
                  {nextToFlagged ? formatSignedPercent(nextToFlagged.yoyRevenueGrowthPct) : 'large'}
                </strong>{' '}
                rebound in {nextToFlagged ? formatFyLabel(nextToFlagged.financialYear) : 'the next year'}.
                Yet net profit margin stays nearly flat ({formatPercent(prevToFlagged?.profitMarginPct)} →{' '}
                {formatPercent(flaggedUnitRow.profitMarginPct)} →{' '}
                {formatPercent(nextToFlagged?.profitMarginPct)}).
              </p>
              <p className="text-xs text-amber-900/80">
                <strong>Policy:</strong> We do <em>not</em> silently change this figure to crores.
                Every chart and table displays the authoritative reported value (
                {formatInr(flaggedUnitRow.revenueInr, 'lakhs')} /{' '}
                {formatInr(flaggedUnitRow.profitInr, 'lakhs')}). Confirm against the original AOC-4
                filing before drawing conclusions.
              </p>
            </div>
          </div>
        </section>
      )}

      {/* Focused FY Detail Panel */}
      {selectedRow && (
        <section className="rounded-xl border border-blue-200 bg-blue-50/40 p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                {formatFyLabel(selectedRow.financialYear)} Detail
              </h2>
              <p className="text-xs text-slate-600">
                {selectedRow.isMissing
                  ? 'No Accounts filing present for this financial year.'
                  : `Filing ${selectedRow.record?.id} · filed ${formatDisplayDate(selectedRow.record?.filedNormalized.isoDate)}${selectedRow.record?.isRevised ? ' · Revised' : ''}`}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setSelectedFy('all')}
              className="text-xs font-medium text-blue-700 hover:underline"
            >
              Reset focus
            </button>
          </div>

          {selectedRow.isMissing ? (
            <p className="mt-3 text-sm text-slate-700">
              FY {selectedRow.financialYear} is explicitly preserved as a gap. No values are
              interpolated, and YoY growth into {formatFyLabel(summary.annualFinancials[summary.annualFinancials.findIndex((r) => r.financialYear === selectedRow.financialYear) + 1]?.financialYear)} is intentionally blocked.
            </p>
          ) : (
            <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-4">
              <div>
                <p className="text-[11px] font-medium uppercase tracking-wide text-slate-500">
                  Revenue (INR)
                </p>
                <p className="mt-1 text-lg font-semibold text-slate-900 tabular-nums">
                  {formatInr(selectedRow.revenueInr, getSmartInrStyle(selectedRow.revenueInr))}
                </p>
                <p className="text-[11px] text-slate-500">
                  Raw: {selectedRow.record?.originalRevenue} {selectedRow.record?.originalUnit}
                </p>
              </div>
              <div>
                <p className="text-[11px] font-medium uppercase tracking-wide text-slate-500">
                  Profit (INR)
                </p>
                <p
                  className={`mt-1 text-lg font-semibold tabular-nums ${
                    selectedRow.isLossYear ? 'text-red-700' : 'text-emerald-700'
                  }`}
                >
                  {formatInr(selectedRow.profitInr, getSmartInrStyle(selectedRow.profitInr))}
                </p>
                <p className="text-[11px] text-slate-500">
                  Raw: {selectedRow.record?.originalProfit} {selectedRow.record?.originalUnit}
                </p>
              </div>
              <div>
                <p className="text-[11px] font-medium uppercase tracking-wide text-slate-500">
                  Profit margin
                </p>
                <p className="mt-1 text-lg font-semibold text-slate-900 tabular-nums">
                  {formatPercent(selectedRow.profitMarginPct, 2)}
                </p>
                <p className="text-[11px] text-slate-500">
                  {selectedRow.isLossYear ? 'Loss-making year' : 'Profitable year'}
                </p>
              </div>
              <div>
                <p className="text-[11px] font-medium uppercase tracking-wide text-slate-500">
                  YoY Revenue
                </p>
                <p className="mt-1 text-lg font-semibold text-slate-900 tabular-nums">
                  {formatSignedPercent(selectedRow.yoyRevenueGrowthPct)}
                </p>
                <p className="text-[11px] text-slate-500">
                  {selectedRow.yoyComparisonBlockedReason
                    ? selectedRow.yoyComparisonBlockedReason
                    : formatSignedInr(selectedRow.yoyRevenueChangeInr, 'lakhs')}
                </p>
              </div>
            </div>
          )}

          {selectedRow.supersededRecords.length > 0 && (
            <div className="mt-3 rounded-lg border border-blue-200 bg-white px-3 py-2 text-xs text-slate-700">
              <strong>Revision history:</strong> Supersedes original filing{' '}
              {selectedRow.supersededRecords.map((r) => (
                <span key={r.id}>
                  <Link
                    to={`/filings?q=${r.id}`}
                    className="font-mono font-semibold text-blue-700 hover:underline"
                  >
                    {r.id}
                  </Link>{' '}
                  ({r.originalRevenue} L rev / {r.originalProfit} L profit, filed{' '}
                  {formatDisplayDate(r.filedNormalized.isoDate)})
                </span>
              ))}
              . Both filings are never summed.
            </div>
          )}
        </section>
      )}

      {/* Charts Grid */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        {/* Annual Revenue Chart */}
        <section className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Annual Revenue</h2>
              <p className="text-xs text-slate-500">
                Normalized INR · *FY 2020–21 missing (shown as blank gap, not zero)
              </p>
            </div>
          </div>

          <div className="mt-4 h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 12, right: 12, left: 4, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                <XAxis
                  dataKey="shortFy"
                  tick={{ fontSize: 11, fill: '#475569' }}
                  axisLine={{ stroke: '#cbd5e1' }}
                  tickLine={false}
                />
                <YAxis
                  tickFormatter={formatAxisInr}
                  tick={{ fontSize: 11, fill: '#64748b' }}
                  axisLine={false}
                  tickLine={false}
                  width={56}
                />
                <Tooltip
                  cursor={{ fill: '#f1f5f9' }}
                  content={({ active, payload }) => {
                    if (!active || !payload?.length) return null;
                    const pt = payload[0].payload as ChartDatum;
                    return (
                      <div className="rounded-lg border border-slate-200 bg-white p-3 text-xs shadow-lg">
                        <p className="font-semibold text-slate-900">
                          {formatFyLabel(pt.fy)} {pt.filingId ? `(${pt.filingId})` : ''}
                        </p>
                        {pt.isMissing ? (
                          <p className="mt-1 text-slate-500">
                            Missing Accounts filing — not treated as zero.
                          </p>
                        ) : (
                          <div className="mt-1 space-y-0.5 tabular-nums">
                            <p className="font-medium text-slate-900">
                              Revenue: {formatInr(pt.revenueInr, getSmartInrStyle(pt.revenueInr))}
                            </p>
                            <p className="text-slate-500">Exact: {formatInr(pt.revenueInr, 'full')}</p>
                            <p className="text-slate-500">
                              YoY: {formatSignedPercent(pt.yoyRevenueGrowthPct)}
                            </p>
                            {pt.isUnitFlagged && (
                              <p className="pt-1 font-medium text-amber-700">
                                Flagged: reported as lakhs — suspected unit mismatch
                              </p>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  }}
                />
                <Bar dataKey="revenueInr" radius={[4, 4, 0, 0]} maxBarSize={38}>
                  {chartData.map((entry) => {
                    const dimmed = selectedFy !== 'all' && selectedFy !== entry.fy;
                    return (
                      <Cell
                        key={entry.fy}
                        fill={
                          entry.isMissing
                            ? 'transparent'
                            : entry.isUnitFlagged
                              ? '#d97706'
                              : '#1d4ed8'
                        }
                        fillOpacity={dimmed ? 0.35 : 1}
                      />
                    );
                  })}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-4 text-[11px] text-slate-600">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-blue-700" /> Reported revenue
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-amber-600" /> Flagged unit (₹8.91 L)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm border border-dashed border-slate-400" /> Missing FY
            </span>
          </div>
        </section>

        {/* Annual Profit Chart */}
        <section className="rounded-xl border border-slate-200 bg-white p-5">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Annual Net Profit / Loss</h2>
            <p className="text-xs text-slate-500">
              Normalized INR · loss years highlighted below zero axis
            </p>
          </div>

          <div className="mt-4 h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 12, right: 12, left: 4, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                <XAxis
                  dataKey="shortFy"
                  tick={{ fontSize: 11, fill: '#475569' }}
                  axisLine={{ stroke: '#cbd5e1' }}
                  tickLine={false}
                />
                <YAxis
                  tickFormatter={formatAxisInr}
                  tick={{ fontSize: 11, fill: '#64748b' }}
                  axisLine={false}
                  tickLine={false}
                  width={56}
                />
                <ReferenceLine y={0} stroke="#64748b" strokeWidth={1} />
                <Tooltip
                  cursor={{ fill: '#f1f5f9' }}
                  content={({ active, payload }) => {
                    if (!active || !payload?.length) return null;
                    const pt = payload[0].payload as ChartDatum;
                    return (
                      <div className="rounded-lg border border-slate-200 bg-white p-3 text-xs shadow-lg">
                        <p className="font-semibold text-slate-900">
                          {formatFyLabel(pt.fy)} {pt.filingId ? `(${pt.filingId})` : ''}
                        </p>
                        {pt.isMissing ? (
                          <p className="mt-1 text-slate-500">Missing Accounts filing</p>
                        ) : (
                          <div className="mt-1 space-y-0.5 tabular-nums">
                            <p
                              className={`font-medium ${
                                pt.isLoss ? 'text-red-700' : 'text-emerald-700'
                              }`}
                            >
                              Net {pt.isLoss ? 'loss' : 'profit'}:{' '}
                              {formatInr(pt.profitInr, getSmartInrStyle(pt.profitInr))}
                            </p>
                            <p className="text-slate-500">Exact: {formatInr(pt.profitInr, 'full')}</p>
                            <p className="text-slate-500">Margin: {formatPercent(pt.marginPct, 2)}</p>
                            {pt.isUnitFlagged && (
                              <p className="pt-1 font-medium text-amber-700">
                                Reported as 0.77 lakhs (flagged)
                              </p>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  }}
                />
                <Bar dataKey="profitInr" radius={[4, 4, 0, 0]} maxBarSize={38}>
                  {chartData.map((entry) => {
                    const dimmed = selectedFy !== 'all' && selectedFy !== entry.fy;
                    return (
                      <Cell
                        key={entry.fy}
                        fill={
                          entry.isMissing
                            ? 'transparent'
                            : entry.isUnitFlagged
                              ? '#d97706'
                              : entry.isLoss
                                ? '#b91c1c'
                                : '#047857'
                        }
                        fillOpacity={dimmed ? 0.35 : 1}
                      />
                    );
                  })}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-4 text-[11px] text-slate-600">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-emerald-700" /> Profit year
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-red-700" /> Loss year
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-sm bg-amber-600" /> Flagged unit (₹0.77 L)
            </span>
          </div>
        </section>
      </div>

      {/* Profit Margin Trend (connectNulls=false so missing FY 2020-21 visibly breaks line!) */}
      <section className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Net Profit Margin Trend (%)</h2>
            <p className="text-xs text-slate-500">
              Line intentionally breaks across missing FY 2020–21. Notice margin stability across FY
              2022–23 → FY 2024–25 (8.5% → 8.6% → 9.1%).
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-medium text-slate-700">
            <Info className="h-3.5 w-3.5 text-slate-500" />
            Margin clue behind S1239 unit flag
          </span>
        </div>

        <div className="mt-4 h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={chartData} margin={{ top: 12, right: 16, left: 4, bottom: 4 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
              <XAxis
                dataKey="shortFy"
                tick={{ fontSize: 11, fill: '#475569' }}
                axisLine={{ stroke: '#cbd5e1' }}
                tickLine={false}
              />
              <YAxis
                tickFormatter={(v: number) => `${v}%`}
                tick={{ fontSize: 11, fill: '#64748b' }}
                axisLine={false}
                tickLine={false}
                width={48}
                domain={[-20, 15]}
              />
              <ReferenceLine y={0} stroke="#64748b" strokeDasharray="4 4" />
              <Tooltip
                content={({ active, payload }) => {
                  if (!active || !payload?.length) return null;
                  const pt = payload[0].payload as ChartDatum;
                  return (
                    <div className="rounded-lg border border-slate-200 bg-white p-3 text-xs shadow-lg">
                      <p className="font-semibold text-slate-900">{formatFyLabel(pt.fy)}</p>
                      {pt.isMissing ? (
                        <p className="mt-1 text-slate-500">Missing Accounts filing</p>
                      ) : (
                        <>
                          <p
                            className={`mt-1 font-medium tabular-nums ${
                              pt.isLoss ? 'text-red-700' : 'text-emerald-700'
                            }`}
                          >
                            Net margin: {formatPercent(pt.marginPct, 2)}
                          </p>
                          {pt.isUnitFlagged && (
                            <p className="mt-1 text-amber-700">
                              Margin unaffected by a ×100 unit-label shift
                            </p>
                          )}
                        </>
                      )}
                    </div>
                  );
                }}
              />
              <Line
                type="monotone"
                dataKey="marginPct"
                stroke="#1d4ed8"
                strokeWidth={2.5}
                connectNulls={false}
                dot={(props) => {
                  const pt = props.payload as ChartDatum;
                  if (pt.isMissing || props.cx === undefined || props.cy === undefined) {
                    return <g key={pt.fy} />;
                  }
                  const fill = pt.isUnitFlagged ? '#d97706' : pt.isLoss ? '#b91c1c' : '#1d4ed8';
                  return (
                    <circle
                      key={pt.fy}
                      cx={props.cx}
                      cy={props.cy}
                      r={pt.isUnitFlagged ? 6 : 4.5}
                      fill={fill}
                      stroke="#ffffff"
                      strokeWidth={2}
                    />
                  );
                }}
                activeDot={{ r: 6 }}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </section>

      {/* Non-authoritative illustrative unit check note */}
      {flaggedUnitRow && (
        <section className="rounded-xl border border-dashed border-amber-300 bg-white p-4 text-xs leading-relaxed text-slate-600 sm:p-5">
          <p className="font-semibold uppercase tracking-wide text-amber-800">
            Non-authoritative analytical note (separate from reported data)
          </p>
          <p className="mt-1.5">
            Because a unit-label error scales numerator and denominator identically,{' '}
            <strong className="text-slate-800">S1239</strong> maintains an{' '}
            <span className="tabular-nums font-medium text-slate-800">8.64%</span> profit margin
            regardless of whether the unit is lakhs or crores. Purely for context: if the source
            filing were actually denominated in crores instead of lakhs,{' '}
            <span className="tabular-nums font-medium text-slate-800">₹8.91 Cr</span> revenue /{' '}
            <span className="tabular-nums font-medium text-slate-800">₹0.77 Cr</span> profit would
            sit between FY 2022–23 (₹6.38 Cr) and FY 2024–25 (₹11.25 Cr). This is an{' '}
            <em>unverified hypothesis</em> — the application continues to display and calculate from
            the reported <strong className="text-slate-800">₹8.91 lakh / ₹0.77 lakh</strong> values.
          </p>
        </section>
      )}

      {/* Year-over-Year Detailed Table */}
      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="border-b border-slate-200 px-5 py-4">
          <h2 className="text-base font-semibold text-slate-900">
            Year-by-Year Normalized Financial Table
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Original units preserved alongside exact INR values. Growth is never calculated across a
            missing year.
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
            <thead className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
              <tr>
                <th className="sticky left-0 z-10 bg-slate-50 px-4 py-3">FY</th>
                <th className="px-4 py-3">Filing</th>
                <th className="px-4 py-3">Original unit & raw</th>
                <th className="px-4 py-3 text-right">Revenue (INR)</th>
                <th className="px-4 py-3 text-right">Profit (INR)</th>
                <th className="px-4 py-3 text-right">Margin</th>
                <th className="px-4 py-3 text-right">YoY Revenue</th>
                <th className="px-4 py-3 text-right">YoY Profit</th>
                <th className="px-4 py-3">Notes</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {summary.annualFinancials.map((row) => {
                const isFlagged = Boolean(getFlaggedUnitIssueForFy(summary.issues, row.financialYear));
                const isSelected = selectedFy === row.financialYear;
                return (
                  <tr
                    key={row.financialYear}
                    onClick={() =>
                      setSelectedFy(isSelected ? 'all' : row.financialYear)
                    }
                    className={`cursor-pointer transition hover:bg-slate-50 ${
                      row.isMissing
                        ? 'bg-slate-50/70 text-slate-500'
                        : isFlagged
                          ? 'bg-amber-50/50'
                          : isSelected
                            ? 'bg-blue-50/60'
                            : ''
                    }`}
                  >
                    <td
                      className={`sticky left-0 z-10 whitespace-nowrap px-4 py-3 font-semibold text-slate-900 ${
                        row.isMissing
                          ? 'bg-slate-50'
                          : isFlagged
                            ? 'bg-amber-50'
                            : isSelected
                              ? 'bg-blue-50'
                              : 'bg-white'
                      }`}
                    >
                      {formatFyLabel(row.financialYear)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">
                      {row.record ? (
                        <Link
                          to={`/filings?q=${row.record.id}`}
                          onClick={(e) => e.stopPropagation()}
                          className="font-mono font-medium text-blue-700 hover:underline"
                        >
                          {row.record.id}
                        </Link>
                      ) : (
                        <span className="rounded bg-slate-200 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-slate-600">
                          Missing
                        </span>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 tabular-nums text-slate-600">
                      {row.record ? (
                        <>
                          <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-700">
                            {row.record.originalUnit}
                          </span>{' '}
                          {row.record.originalRevenue} / {row.record.originalProfit}
                        </>
                      ) : (
                        '—'
                      )}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right font-medium text-slate-900 tabular-nums">
                      {row.isMissing ? '—' : formatInr(row.revenueInr, getSmartInrStyle(row.revenueInr))}
                    </td>
                    <td
                      className={`whitespace-nowrap px-4 py-3 text-right font-medium tabular-nums ${
                        row.isMissing
                          ? 'text-slate-400'
                          : row.isLossYear
                            ? 'text-red-700'
                            : 'text-emerald-700'
                      }`}
                    >
                      {row.isMissing ? '—' : formatInr(row.profitInr, getSmartInrStyle(row.profitInr))}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right tabular-nums text-slate-700">
                      {formatPercent(row.profitMarginPct, 2)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right tabular-nums">
                      {row.yoyRevenueGrowthPct !== null ? (
                        <div>
                          <div
                            className={`font-medium ${
                              row.yoyRevenueGrowthPct < 0 ? 'text-red-700' : 'text-emerald-700'
                            }`}
                          >
                            {formatSignedPercent(row.yoyRevenueGrowthPct)}
                          </div>
                          <div className="text-[10px] text-slate-500">
                            {formatSignedInr(row.yoyRevenueChangeInr, 'lakhs')}
                          </div>
                        </div>
                      ) : (
                        <span className="text-slate-400">
                          {row.yoyComparisonBlockedReason?.includes('missing') ? 'Gap blocked' : '—'}
                        </span>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right tabular-nums">
                      {row.yoyProfitChangeInr !== null ? (
                        <div>
                          <div
                            className={`font-medium ${
                              row.yoyProfitChangeInr < 0 ? 'text-red-700' : 'text-emerald-700'
                            }`}
                          >
                            {row.yoyProfitGrowthPct !== null
                              ? formatSignedPercent(row.yoyProfitGrowthPct)
                              : 'Prior ≤ 0'}
                          </div>
                          <div className="text-[10px] text-slate-500">
                            {formatSignedInr(row.yoyProfitChangeInr, 'lakhs')}
                          </div>
                        </div>
                      ) : (
                        <span className="text-slate-400">
                          {row.yoyComparisonBlockedReason?.includes('missing') ? 'Gap blocked' : '—'}
                        </span>
                      )}
                    </td>
                    <td className="min-w-[180px] px-4 py-3 text-[11px] text-slate-600">
                      <div className="flex flex-wrap gap-1">
                        {row.isMissing && (
                          <span className="rounded bg-slate-200 px-1.5 py-0.5 font-medium text-slate-700">
                            No filing present
                          </span>
                        )}
                        {row.isPartialFirstYear && (
                          <span className="rounded bg-blue-50 px-1.5 py-0.5 font-medium text-blue-800">
                            Partial year
                          </span>
                        )}
                        {row.isLossYear && (
                          <span className="rounded bg-red-50 px-1.5 py-0.5 font-medium text-red-700">
                            Loss year
                          </span>
                        )}
                        {row.record?.isRevised && (
                          <span className="rounded bg-blue-50 px-1.5 py-0.5 font-medium text-blue-800">
                            Revised (vs {row.supersededRecords.map((r) => r.id).join(', ')})
                          </span>
                        )}
                        {row.duplicateRecords.length > 0 && (
                          <span className="rounded bg-slate-100 px-1.5 py-0.5 font-medium text-slate-700">
                            Deduped ({row.duplicateRecords.length})
                          </span>
                        )}
                        {isFlagged && (
                          <span className="rounded bg-amber-100 px-1.5 py-0.5 font-semibold text-amber-800">
                            Unit flag ({row.record?.id})
                          </span>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
