import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Banknote,
  Building2,
  CalendarClock,
  FileSpreadsheet,
  FileText,
  Landmark,
  UserMinus,
  UserPlus,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { FormTypeBadge, RecordStatusBadge } from '@/components/Badges';
import { EmptyState } from '@/components/StateViews';
import {
  describeFilingEvent,
  formatDisplayDate,
  formatFyLabel,
  getTimelineCategory,
  type TimelineCategory,
} from '@/lib/narrative';
import type { CompanyDatasetSummary, DataQualityIssue, NormalizedFiling } from '@/types/filings';

interface TimelinePageProps {
  summary: CompanyDatasetSummary;
}

const CATEGORIES: Array<'All' | TimelineCategory> = [
  'All',
  'Financials',
  'Governance',
  'Capital & Debt',
  'Compliance',
];

function getFormIcon(form: string) {
  switch (form) {
    case 'Incorporation':
      return Building2;
    case 'Accounts':
      return FileSpreadsheet;
    case 'Share allotment':
      return Banknote;
    case 'Loan registered':
    case 'Loan repaid':
      return Landmark;
    case 'Director joined':
      return UserPlus;
    case 'Director left':
      return UserMinus;
    default:
      return FileText;
  }
}

interface TimelineEntry {
  key: string;
  kind: 'filing' | 'gap';
  sortDate: string;
  record?: NormalizedFiling;
  gapFy?: string;
}

export function TimelinePage({ summary }: TimelinePageProps) {
  const [category, setCategory] = useState<'All' | TimelineCategory>('All');
  const [showSecondary, setShowSecondary] = useState(true);

  const issuesByFilingId = useMemo(() => {
    const map = new Map<string, DataQualityIssue[]>();
    for (const issue of summary.issues) {
      for (const fid of issue.affectedFilingIds) {
        const list = map.get(fid) ?? [];
        list.push(issue);
        map.set(fid, list);
      }
    }
    return map;
  }, [summary.issues]);

  const entries: TimelineEntry[] = useMemo(() => {
    const list: TimelineEntry[] = [];
    for (const record of summary.chronologicalFilings) {
      if (!showSecondary && (record.status === 'duplicate' || record.status === 'superseded')) {
        continue;
      }
      if (category !== 'All' && getTimelineCategory(record.form) !== category) {
        continue;
      }
      list.push({
        key: `${record.id}-${record.rowIndex}`,
        kind: 'filing',
        sortDate: record.filedNormalized.isoDate ?? '9999-12-31',
        record,
      });
    }

    // Insert explicit gap marker for missing Accounts FYs (e.g. FY 2020-21)
    if (category === 'All' || category === 'Financials') {
      for (const fy of summary.inventory.accountsFinancialYearsMissing) {
        const endYear = Number.parseInt(fy.slice(0, 4), 10) + 1;
        list.push({
          key: `gap-${fy}`,
          kind: 'gap',
          sortDate: `${endYear}-10-31`,
          gapFy: fy,
        });
      }
    }

    return list.sort((a, b) => (a.sortDate < b.sortDate ? -1 : a.sortDate > b.sortDate ? 1 : 0));
  }, [summary.chronologicalFilings, summary.inventory.accountsFinancialYearsMissing, category, showSecondary]);

  const arrayDisorderIssues = summary.issues.filter((i) => i.category === 'array-order');
  const loanChronologyIssue = summary.issues.find(
    (i) => i.category === 'chronology' && i.verification === 'suspicious',
  );

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
      {/* Header */}
      <header className="border-b border-slate-200 pb-5">
        <p className="text-xs font-semibold uppercase tracking-wider text-blue-700">
          Company Timeline
        </p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">
          Chronological Filing & Event History
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Sorted strictly by normalized ISO filing date — never by raw source order or filing ID
          alone.
        </p>
      </header>

      {/* Chronology disclosure banner */}
      {(loanChronologyIssue || arrayDisorderIssues.length > 0) && (
        <section className="rounded-xl border border-amber-200 bg-amber-50/70 p-4 text-xs leading-relaxed text-amber-950">
          <div className="flex items-start gap-2.5">
            <CalendarClock className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
            <div className="space-y-1">
              <p className="font-semibold">Chronology note</p>
              <p className="text-amber-900/90">
                The source JSON contains {arrayDisorderIssues.length} backward date jump(s) in raw
                array order (including <strong>S1190</strong> placed after Dec 2022 despite carrying
                date <strong>30 Jun 2019</strong>). Events below are sorted by normalized ISO date,
                and conflicting dates remain unaltered with inline warnings.
              </p>
            </div>
          </div>
        </section>
      )}

      {/* Filter Bar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter timeline category">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`rounded-full border px-3 py-1.5 text-xs font-medium transition ${
                category === cat
                  ? 'border-blue-700 bg-blue-700 text-white'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-slate-600">
          <input
            type="checkbox"
            checked={showSecondary}
            onChange={(e) => setShowSecondary(e.target.checked)}
            className="h-3.5 w-3.5 rounded border-slate-300 text-blue-700 focus:ring-blue-500"
          />
          Show duplicate & superseded records
        </label>
      </div>

      {/* Timeline list */}
      {entries.length === 0 ? (
        <EmptyState
          title="No timeline events match these filters"
          description="Try selecting All categories or enabling duplicate/superseded records."
          action={
            <button
              type="button"
              onClick={() => {
                setCategory('All');
                setShowSecondary(true);
              }}
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              Reset filters
            </button>
          }
        />
      ) : (
        <ol className="relative space-y-4 border-l-2 border-slate-200 pl-6 sm:ml-28 sm:pl-8">
          {entries.map((entry) => {
            if (entry.kind === 'gap' && entry.gapFy) {
              return (
                <li key={entry.key} className="relative">
                  <span className="absolute -left-[31px] top-4 flex h-3.5 w-3.5 items-center justify-center rounded-full border-2 border-dashed border-slate-400 bg-slate-50 sm:-left-[39px]" />
                  <div className="rounded-xl border border-dashed border-slate-300 bg-slate-100/70 p-4">
                    <div className="sm:absolute sm:-left-36 sm:top-3.5 sm:w-24 sm:text-right">
                      <span className="text-[11px] font-medium text-slate-500">
                        {formatFyLabel(entry.gapFy)}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded bg-slate-200 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-slate-700">
                        Missing filing gap
                      </span>
                      <span className="text-xs font-semibold text-slate-800">
                        No Accounts record for {formatFyLabel(entry.gapFy)}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-slate-600">
                      Expected filing period marker. Values are not interpolated, and YoY growth
                      across this gap is blocked.
                    </p>
                  </div>
                </li>
              );
            }

            const record = entry.record!;
            const Icon = getFormIcon(record.form);
            const recordIssues = issuesByFilingId.get(record.id) ?? [];
            const hasCriticalOrHigh = recordIssues.some(
              (i) => i.severity === 'critical' || i.severity === 'high',
            );
            const isLoanFlag = record.id === 'S1190' && Boolean(loanChronologyIssue);
            const isUnitFlag = recordIssues.some(
              (i) => i.category === 'suspicious-movement' && i.affectedFilingIds.includes(record.id) && i.severity === 'critical' && record.id === 'S1239',
            );
            const isLateContext = recordIssues.some(
              (i) => i.category === 'chronology' && i.verification === 'contextual',
            );
            const isNonIso = record.filedNormalized.format === 'dmy-slash';

            return (
              <li key={entry.key} className="relative">
                {/* Node dot */}
                <span
                  className={`absolute -left-[31px] top-4 flex h-3.5 w-3.5 items-center justify-center rounded-full border-2 border-white ring-2 sm:-left-[39px] ${
                    isLoanFlag || isUnitFlag
                      ? 'bg-amber-600 ring-amber-200'
                      : record.status === 'duplicate' || record.status === 'superseded'
                        ? 'bg-slate-400 ring-slate-200'
                        : 'bg-blue-700 ring-blue-100'
                  }`}
                />

                {/* Desktop left date column */}
                <div className="mb-1 sm:absolute sm:-left-36 sm:top-3.5 sm:mb-0 sm:w-24 sm:text-right">
                  <p className="text-xs font-semibold text-slate-800 tabular-nums">
                    {formatDisplayDate(record.filedNormalized.isoDate)}
                  </p>
                  {isNonIso && (
                    <p className="text-[10px] font-medium text-amber-700">
                      raw: {record.filedOriginal}
                    </p>
                  )}
                </div>

                {/* Event card */}
                <article
                  className={`rounded-xl border p-4 transition ${
                    isLoanFlag || isUnitFlag
                      ? 'border-amber-300 bg-amber-50/40'
                      : record.status === 'duplicate' || record.status === 'superseded'
                        ? 'border-slate-200 bg-slate-50/70'
                        : 'border-slate-200 bg-white'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex h-6 w-6 items-center justify-center rounded-md bg-slate-100 text-slate-600">
                        <Icon className="h-3.5 w-3.5" />
                      </span>
                      <FormTypeBadge form={record.form} />
                      <Link
                        to={`/filings?q=${record.id}`}
                        className="font-mono text-xs font-semibold text-blue-700 hover:underline"
                      >
                        {record.id}
                      </Link>
                      {record.financialYear && (
                        <span className="text-[11px] font-medium text-slate-500">
                          {formatFyLabel(record.financialYear)}
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      {record.status !== 'primary' && <RecordStatusBadge status={record.status} />}
                      <span className="font-mono text-[10px] text-slate-400">
                        row #{record.rowIndex}
                      </span>
                    </div>
                  </div>

                  <p className="mt-2 text-sm leading-relaxed text-slate-700">
                    {describeFilingEvent(record)}
                  </p>

                  {record.statusReason && (
                    <p className="mt-2 text-xs text-slate-500">{record.statusReason}</p>
                  )}

                  {/* Chronology / anomaly callouts */}
                  {isLoanFlag && loanChronologyIssue && (
                    <div className="mt-2.5 flex items-start gap-2 rounded-lg border border-amber-300 bg-white px-3 py-2 text-xs text-amber-900">
                      <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-700" />
                      <div>
                        <strong>Unusual chronology ({loanChronologyIssue.id}):</strong> This
                        repayment is dated 204 days <em>before</em> loan registration{' '}
                        <Link to="/filings?q=S1102" className="font-mono underline">
                          S1102
                        </Link>{' '}
                        (20 Jan 2020) for the same lender and ₹1.20 Cr amount, though its ID places
                        it between late 2022 and late 2023. Date preserved verbatim.
                      </div>
                    </div>
                  )}

                  {isUnitFlag && (
                    <div className="mt-2.5 flex items-start gap-2 rounded-lg border border-amber-300 bg-white px-3 py-2 text-xs text-amber-900">
                      <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-700" />
                      <div>
                        <strong>Suspected unit-label mismatch:</strong> Reported as lakhs (₹8.91 L
                        rev / ₹0.77 L profit) despite surrounding crores-scale filings and consistent
                        ~8.6% margin. Kept as reported pending source verification.
                      </div>
                    </div>
                  )}

                  {isLateContext && (
                    <p className="mt-2 text-xs text-slate-500">
                      Timing note: Filed 287 days after FY end (vs usual ~210–213 days). FY 2019–20
                      coincided with COVID-19 statutory deadline extensions in India.
                    </p>
                  )}

                  {hasCriticalOrHigh && !isLoanFlag && !isUnitFlag && (
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {recordIssues
                        .filter((i) => i.severity === 'critical' || i.severity === 'high')
                        .map((i) => (
                          <Link
                            key={i.id}
                            to="/data-quality"
                            className="inline-flex items-center gap-1 rounded bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-700 hover:bg-slate-200"
                          >
                            {i.id}: {i.verification}
                          </Link>
                        ))}
                    </div>
                  )}
                </article>
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}
