import { useEffect, useMemo, useState } from 'react';
import { Check, Copy, Search, X } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { FormTypeBadge, RecordStatusBadge } from '@/components/Badges';
import { EmptyState } from '@/components/StateViews';
import {
  describeFilingEvent,
  formatDisplayDate,
  formatFyLabel,
  isAccountsRecord,
} from '@/lib/narrative';
import { formatInr } from '@/lib/units';
import type { CompanyDatasetSummary, NormalizedFiling, RecordStatus } from '@/types/filings';

interface FilingsPageProps {
  summary: CompanyDatasetSummary;
}

type SortMode = 'date-asc' | 'date-desc' | 'source-order' | 'id-asc';

export function FilingsPage({ summary }: FilingsPageProps) {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialQuery = searchParams.get('q') ?? '';
  const [query, setQuery] = useState(initialQuery);
  const [formFilter, setFormFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | RecordStatus>('all');
  const [sortMode, setSortMode] = useState<SortMode>('date-asc');
  const [selectedRecord, setSelectedRecord] = useState<NormalizedFiling | null>(null);
  const [copied, setCopied] = useState(false);

  // Sync URL query param updates (e.g., navigating from Data Quality links)
  useEffect(() => {
    const qParam = searchParams.get('q') ?? '';
    setQuery(qParam);
  }, [searchParams]);

  const formTypes = useMemo(
    () => Object.keys(summary.inventory.formCounts).sort(),
    [summary.inventory.formCounts],
  );

  const filteredRecords = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = summary.normalizedFilings.filter((record) => {
      if (formFilter !== 'all' && record.form !== formFilter) return false;
      if (statusFilter !== 'all' && record.status !== statusFilter) return false;
      if (!q) return true;
      return (
        record.id.toLowerCase().includes(q) ||
        record.form.toLowerCase().includes(q) ||
        (record.financialYear ?? '').toLowerCase().includes(q) ||
        record.filedOriginal.toLowerCase().includes(q) ||
        (record.filedNormalized.isoDate ?? '').toLowerCase().includes(q) ||
        JSON.stringify(record.raw).toLowerCase().includes(q)
      );
    });

    const sorted = [...list];
    if (sortMode === 'source-order') {
      sorted.sort((a, b) => a.rowIndex - b.rowIndex);
    } else if (sortMode === 'id-asc') {
      sorted.sort((a, b) => (a.idSequenceNumber ?? 0) - (b.idSequenceNumber ?? 0) || a.rowIndex - b.rowIndex);
    } else if (sortMode === 'date-desc') {
      sorted.sort((a, b) => {
        const da = a.filedNormalized.isoDate ?? '';
        const db = b.filedNormalized.isoDate ?? '';
        return db.localeCompare(da) || a.rowIndex - b.rowIndex;
      });
    } else {
      sorted.sort((a, b) => {
        const da = a.filedNormalized.isoDate ?? '9999-12-31';
        const db = b.filedNormalized.isoDate ?? '9999-12-31';
        return da.localeCompare(db) || (a.idSequenceNumber ?? 0) - (b.idSequenceNumber ?? 0) || a.rowIndex - b.rowIndex;
      });
    }
    return sorted;
  }, [summary.normalizedFilings, query, formFilter, statusFilter, sortMode]);

  const handleQueryChange = (value: string) => {
    setQuery(value);
    if (value.trim()) setSearchParams({ q: value });
    else setSearchParams({});
  };

  const handleCopyJson = async (record: NormalizedFiling) => {
    try {
      await navigator.clipboard.writeText(JSON.stringify(record.raw, null, 2));
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard API may be unavailable in restricted browsers
    }
  };

  const linkedIssuesForSelected = selectedRecord
    ? summary.issues.filter((i) => i.affectedFilingIds.includes(selectedRecord.id))
    : [];

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
      {/* Header */}
      <header className="border-b border-slate-200 pb-5">
        <p className="text-xs font-semibold uppercase tracking-wider text-blue-700">
          Complete Filings Ledger
        </p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">
          Raw & Normalized Filing Explorer
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          All {summary.inventory.totalRawRecords} source records — including duplicate{' '}
          <span className="font-mono text-xs">S1081</span> and superseded{' '}
          <span className="font-mono text-xs">S1166</span>. Click any row to inspect the original
          JSON payload.
        </p>
      </header>

      {/* Filter Toolbar */}
      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="relative flex-1 lg:max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={query}
            onChange={(e) => handleQueryChange(e.target.value)}
            placeholder="Search ID, FY, director, lender, date…"
            className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm text-slate-800 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-100"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2.5 text-xs">
          <select
            aria-label="Filter by filing type"
            value={formFilter}
            onChange={(e) => setFormFilter(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-2.5 py-2 font-medium text-slate-800 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-100"
          >
            <option value="all">All types ({summary.inventory.totalRawRecords})</option>
            {formTypes.map((ft) => (
              <option key={ft} value={ft}>
                {ft} ({summary.inventory.formCounts[ft]})
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by record status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'all' | RecordStatus)}
            className="rounded-lg border border-slate-300 bg-white px-2.5 py-2 font-medium capitalize text-slate-800 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-100"
          >
            <option value="all">All statuses</option>
            <option value="primary">Primary</option>
            <option value="superseded">Superseded</option>
            <option value="duplicate">Duplicate</option>
            <option value="invalid">Invalid</option>
          </select>

          <select
            aria-label="Sort filings"
            value={sortMode}
            onChange={(e) => setSortMode(e.target.value as SortMode)}
            className="rounded-lg border border-slate-300 bg-white px-2.5 py-2 font-medium text-slate-800 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-100"
          >
            <option value="date-asc">Oldest date first</option>
            <option value="date-desc">Newest date first</option>
            <option value="source-order">Source JSON order</option>
            <option value="id-asc">Filing ID</option>
          </select>
        </div>
      </div>

      <p className="text-xs text-slate-500">
        Showing <strong className="text-slate-800">{filteredRecords.length}</strong> of{' '}
        <strong className="text-slate-800">{summary.inventory.totalRawRecords}</strong> total raw
        records
      </p>

      {/* Results */}
      {filteredRecords.length === 0 ? (
        <EmptyState
          title="No filings match your search"
          description="Try clearing the search query or resetting the filing type and status filters."
          action={
            <button
              type="button"
              onClick={() => {
                handleQueryChange('');
                setFormFilter('all');
                setStatusFilter('all');
              }}
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              Reset filters
            </button>
          }
        />
      ) : (
        <>
          {/* Desktop Table */}
          <div className="hidden overflow-hidden rounded-xl border border-slate-200 bg-white md:block">
            <div className="overflow-x-auto">
              <table className="w-full table-fixed divide-y divide-slate-200 text-left text-xs">
                <thead className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="w-12 px-3 py-3">Row</th>
                    <th className="w-20 px-3 py-3">ID</th>
                    <th className="w-32 px-3 py-3">Type</th>
                    <th className="w-28 px-3 py-3">Date</th>
                    <th className="w-24 px-3 py-3">FY</th>
                    <th className="w-24 px-3 py-3">Status</th>
                    <th className="px-3 py-3">Summary</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {filteredRecords.map((record) => {
                    const isNonIso = record.filedNormalized.format === 'dmy-slash';
                    return (
                      <tr
                        key={`${record.id}-${record.rowIndex}`}
                        onClick={() => setSelectedRecord(record)}
                        className={`cursor-pointer transition hover:bg-blue-50/40 ${
                          record.status === 'duplicate' || record.status === 'superseded'
                            ? 'bg-slate-50/60'
                            : ''
                        }`}
                      >
                        <td className="whitespace-nowrap px-3 py-2.5 font-mono text-slate-400">
                          #{record.rowIndex}
                        </td>
                        <td className="whitespace-nowrap px-3 py-2.5 font-mono font-semibold text-blue-700">
                          {record.id}
                        </td>
                        <td className="whitespace-nowrap px-3 py-2.5">
                          <FormTypeBadge form={record.form} />
                        </td>
                        <td className="whitespace-nowrap px-3 py-2.5 tabular-nums">
                          <div className="font-medium text-slate-800">
                            {formatDisplayDate(record.filedNormalized.isoDate)}
                          </div>
                          {isNonIso && (
                            <div className="text-[10px] text-amber-700">
                              raw: {record.filedOriginal}
                            </div>
                          )}
                        </td>
                        <td className="whitespace-nowrap px-3 py-2.5 text-slate-600">
                          {formatFyLabel(record.financialYear)}
                        </td>
                        <td className="whitespace-nowrap px-3 py-2.5">
                          <RecordStatusBadge status={record.status} />
                        </td>
                        <td className="truncate px-3 py-2.5 text-slate-600" title={describeFilingEvent(record)}>
                          {describeFilingEvent(record)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Mobile Card List */}
          <div className="space-y-3 md:hidden">
            {filteredRecords.map((record) => (
              <button
                key={`${record.id}-${record.rowIndex}`}
                type="button"
                onClick={() => setSelectedRecord(record)}
                className="w-full rounded-xl border border-slate-200 bg-white p-4 text-left transition active:bg-slate-50"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-semibold text-blue-700">
                      {record.id}
                    </span>
                    <span className="font-mono text-[10px] text-slate-400">#{record.rowIndex}</span>
                  </div>
                  <RecordStatusBadge status={record.status} />
                </div>
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <FormTypeBadge form={record.form} />
                  <span className="text-xs text-slate-500 tabular-nums">
                    {formatDisplayDate(record.filedNormalized.isoDate)}
                  </span>
                  {record.financialYear && (
                    <span className="text-xs text-slate-500">
                      · {formatFyLabel(record.financialYear)}
                    </span>
                  )}
                </div>
                <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-slate-600">
                  {describeFilingEvent(record)}
                </p>
              </button>
            ))}
          </div>
        </>
      )}

      {/* Original Filing Inspector Drawer */}
      {selectedRecord && (
        <div
          className="fixed inset-0 z-50 flex justify-end"
          role="dialog"
          aria-modal="true"
          aria-labelledby="inspector-title"
        >
          <div
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-[1px]"
            onClick={() => setSelectedRecord(null)}
          />
          <aside className="relative z-10 flex h-full w-full max-w-lg flex-col bg-white shadow-2xl">
            <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-5 py-4">
              <div>
                <div className="flex items-center gap-2">
                  <h2 id="inspector-title" className="font-mono text-base font-bold text-slate-900">
                    {selectedRecord.id}
                  </h2>
                  <RecordStatusBadge status={selectedRecord.status} />
                </div>
                <div className="mt-1 flex items-center gap-2">
                  <FormTypeBadge form={selectedRecord.form} />
                  <span className="text-xs text-slate-500">
                    Source array row #{selectedRecord.rowIndex}
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedRecord(null)}
                aria-label="Close inspector"
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 space-y-5 overflow-y-auto px-5 py-5 text-sm">
              {selectedRecord.statusReason && (
                <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                  <strong>Status note:</strong> {selectedRecord.statusReason}
                </div>
              )}

              <div>
                <h3 className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                  Plain-English Summary
                </h3>
                <p className="mt-1 leading-relaxed text-slate-700">
                  {describeFilingEvent(selectedRecord)}
                </p>
              </div>

              <dl className="grid grid-cols-2 gap-3 rounded-lg border border-slate-200 bg-slate-50/70 p-3.5 text-xs">
                <div>
                  <dt className="text-slate-500">Original date string</dt>
                  <dd className="mt-0.5 font-mono font-medium text-slate-900">
                    {selectedRecord.filedOriginal}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-500">Normalized ISO date</dt>
                  <dd className="mt-0.5 font-mono font-medium text-slate-900">
                    {selectedRecord.filedNormalized.isoDate ?? 'Invalid'}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-500">Financial year</dt>
                  <dd className="mt-0.5 font-medium text-slate-900">
                    {formatFyLabel(selectedRecord.financialYear)}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-500">Date format</dt>
                  <dd className="mt-0.5 font-medium text-slate-900">
                    {selectedRecord.filedNormalized.format}
                  </dd>
                </div>
              </dl>

              {isAccountsRecord(selectedRecord) && (
                <div>
                  <h3 className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                    Original vs Normalized INR
                  </h3>
                  <dl className="mt-2 grid grid-cols-2 gap-3 rounded-lg border border-slate-200 bg-white p-3.5 text-xs tabular-nums">
                    <div>
                      <dt className="text-slate-500">Reported revenue</dt>
                      <dd className="mt-0.5 font-medium text-slate-900">
                        {selectedRecord.originalRevenue} {selectedRecord.originalUnit}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-slate-500">Normalized revenue</dt>
                      <dd className="mt-0.5 font-semibold text-slate-900">
                        {formatInr(selectedRecord.revenueInr, 'full')}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-slate-500">Reported profit</dt>
                      <dd className="mt-0.5 font-medium text-slate-900">
                        {selectedRecord.originalProfit} {selectedRecord.originalUnit}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-slate-500">Normalized profit</dt>
                      <dd className="mt-0.5 font-semibold text-slate-900">
                        {formatInr(selectedRecord.profitInr, 'full')}
                      </dd>
                    </div>
                  </dl>
                </div>
              )}

              {linkedIssuesForSelected.length > 0 && (
                <div>
                  <h3 className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                    Linked Audit Findings ({linkedIssuesForSelected.length})
                  </h3>
                  <ul className="mt-2 space-y-2">
                    {linkedIssuesForSelected.map((issue) => (
                      <li
                        key={issue.id}
                        className="rounded-lg border border-slate-200 bg-white p-2.5 text-xs"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono font-semibold text-slate-500">{issue.id}</span>
                          <span className="capitalize text-slate-500">{issue.verification}</span>
                        </div>
                        <p className="mt-1 font-medium text-slate-800">{issue.title}</p>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <div>
                <div className="flex items-center justify-between">
                  <h3 className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                    Original Source JSON
                  </h3>
                  <button
                    type="button"
                    onClick={() => handleCopyJson(selectedRecord)}
                    className="inline-flex items-center gap-1 rounded px-2 py-1 text-[11px] font-medium text-slate-600 hover:bg-slate-100"
                  >
                    {copied ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-emerald-600" />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        Copy JSON
                      </>
                    )}
                  </button>
                </div>
                <pre className="mt-1.5 overflow-auto rounded-lg border border-slate-200 bg-slate-900 p-3.5 font-mono text-xs leading-relaxed text-slate-100">
                  {JSON.stringify(selectedRecord.raw, null, 2)}
                </pre>
              </div>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
