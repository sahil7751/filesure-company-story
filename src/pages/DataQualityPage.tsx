import { useMemo, useState } from 'react';
import { ChevronDown, ChevronUp, Search, ShieldCheck } from 'lucide-react';
import { Link } from 'react-router-dom';
import { SeverityBadge, VerificationBadge } from '@/components/Badges';
import { EmptyState } from '@/components/StateViews';
import { formatFyLabel } from '@/lib/narrative';
import type {
  CompanyDatasetSummary,
  IssueSeverity,
  IssueVerification,
} from '@/types/filings';

interface DataQualityPageProps {
  summary: CompanyDatasetSummary;
}

const SEVERITY_OPTIONS: Array<'all' | IssueSeverity> = [
  'all',
  'critical',
  'high',
  'medium',
  'low',
  'info',
];

const VERIFICATION_OPTIONS: Array<'all' | IssueVerification> = [
  'all',
  'confirmed',
  'suspicious',
  'contextual',
];

const SEVERITY_ORDER: Record<IssueSeverity, number> = {
  critical: 0,
  high: 1,
  medium: 2,
  low: 3,
  info: 4,
};

export function DataQualityPage({ summary }: DataQualityPageProps) {
  const [severityFilter, setSeverityFilter] = useState<'all' | IssueSeverity>('all');
  const [verificationFilter, setVerificationFilter] = useState<'all' | IssueVerification>('all');
  const [query, setQuery] = useState('');
  const [expandedIds, setExpandedIds] = useState<Set<string>>(() => new Set(['DQ-007', 'DQ-008', 'DQ-001', 'DQ-003']));

  const toggleExpand = (id: string) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const counts = useMemo(() => {
    const bySeverity: Record<IssueSeverity, number> = {
      critical: 0,
      high: 0,
      medium: 0,
      low: 0,
      info: 0,
    };
    const byVerification: Record<IssueVerification, number> = {
      confirmed: 0,
      suspicious: 0,
      contextual: 0,
    };
    for (const issue of summary.issues) {
      bySeverity[issue.severity] += 1;
      byVerification[issue.verification] += 1;
    }
    return { bySeverity, byVerification };
  }, [summary.issues]);

  const filteredIssues = useMemo(() => {
    const q = query.trim().toLowerCase();
    return [...summary.issues]
      .filter((issue) => {
        if (severityFilter !== 'all' && issue.severity !== severityFilter) return false;
        if (verificationFilter !== 'all' && issue.verification !== verificationFilter) return false;
        if (!q) return true;
        return (
          issue.id.toLowerCase().includes(q) ||
          issue.title.toLowerCase().includes(q) ||
          issue.explanation.toLowerCase().includes(q) ||
          issue.affectedFilingIds.some((fid) => fid.toLowerCase().includes(q)) ||
          issue.affectedFinancialYears.some((fy) => fy.toLowerCase().includes(q))
        );
      })
      .sort((a, b) => SEVERITY_ORDER[a.severity] - SEVERITY_ORDER[b.severity]);
  }, [summary.issues, severityFilter, verificationFilter, query]);

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
      {/* Header */}
      <header className="border-b border-slate-200 pb-5">
        <p className="text-xs font-semibold uppercase tracking-wider text-blue-700">
          Data Quality & Anomalies
        </p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">
          Audit Findings & Verification Log
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Every issue below is detected deterministically from the raw JSON. Confirmed data defects,
          suspicious anomalies, and contextual business events are separated neutrally without
          alleging wrongdoing.
        </p>
      </header>

      {/* Methodology Card */}
      <section className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="flex items-start gap-3">
          <div className="rounded-lg bg-blue-50 p-2 text-blue-700">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <h2 className="text-sm font-semibold text-slate-900">
              How this application handles questionable data
            </h2>
            <div className="mt-2 grid grid-cols-1 gap-3 text-xs leading-relaxed text-slate-600 sm:grid-cols-3">
              <div>
                <p className="font-semibold text-slate-800">1. Never silently mutate or delete</p>
                <p className="mt-0.5">
                  Source filings stay immutable. Duplicate rows, superseded revisions, and unusual
                  values remain visible for audit verification.
                </p>
              </div>
              <div>
                <p className="font-semibold text-slate-800">2. Separate defect from context</p>
                <p className="mt-0.5">
                  <strong>Confirmed</strong> issues are provable from the JSON;{' '}
                  <strong>Suspicious</strong> items need source PDF checks;{' '}
                  <strong>Contextual</strong> items are business or timing facts, not errors.
                </p>
              </div>
              <div>
                <p className="font-semibold text-slate-800">3. Never invent or accuse</p>
                <p className="mt-0.5">
                  Missing years are never interpolated, unusual figures are never replaced with
                  estimates, and anomalies are never framed as fraud.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Summary Counts */}
      <section className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">
        <div className="rounded-lg border border-red-200 bg-red-50/60 p-3">
          <p className="text-[11px] font-medium text-red-700">Critical</p>
          <p className="mt-1 text-xl font-bold text-red-800 tabular-nums">
            {counts.bySeverity.critical}
          </p>
        </div>
        <div className="rounded-lg border border-amber-200 bg-amber-50/60 p-3">
          <p className="text-[11px] font-medium text-amber-800">High</p>
          <p className="mt-1 text-xl font-bold text-amber-900 tabular-nums">
            {counts.bySeverity.high}
          </p>
        </div>
        <div className="rounded-lg border border-blue-200 bg-blue-50/60 p-3">
          <p className="text-[11px] font-medium text-blue-800">Medium</p>
          <p className="mt-1 text-xl font-bold text-blue-900 tabular-nums">
            {counts.bySeverity.medium}
          </p>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-3">
          <p className="text-[11px] font-medium text-slate-600">Low / Info</p>
          <p className="mt-1 text-xl font-bold text-slate-900 tabular-nums">
            {counts.bySeverity.low + counts.bySeverity.info}
          </p>
        </div>
        <div className="rounded-lg border border-slate-200 bg-slate-100/70 p-3">
          <p className="text-[11px] font-medium text-slate-700">Confirmed</p>
          <p className="mt-1 text-xl font-bold text-slate-900 tabular-nums">
            {counts.byVerification.confirmed}
          </p>
        </div>
        <div className="rounded-lg border border-amber-200 bg-white p-3">
          <p className="text-[11px] font-medium text-amber-800">Suspicious</p>
          <p className="mt-1 text-xl font-bold text-amber-800 tabular-nums">
            {counts.byVerification.suspicious}
          </p>
        </div>
        <div className="rounded-lg border border-blue-100 bg-white p-3">
          <p className="text-[11px] font-medium text-blue-800">Contextual</p>
          <p className="mt-1 text-xl font-bold text-blue-800 tabular-nums">
            {counts.byVerification.contextual}
          </p>
        </div>
      </section>

      {/* Filters */}
      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="relative flex-1 lg:max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search ID, filing, or issue…"
            className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm text-slate-800 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-100"
          />
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1.5">
            <label htmlFor="severity-filter" className="text-xs font-medium text-slate-500">
              Severity:
            </label>
            <select
              id="severity-filter"
              value={severityFilter}
              onChange={(e) => setSeverityFilter(e.target.value as 'all' | IssueSeverity)}
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium capitalize text-slate-800 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-100"
            >
              {SEVERITY_OPTIONS.map((opt) => (
                <option key={opt} value={opt}>
                  {opt === 'all' ? 'All severities' : opt}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-1.5">
            <label htmlFor="verification-filter" className="text-xs font-medium text-slate-500">
              Status:
            </label>
            <select
              id="verification-filter"
              value={verificationFilter}
              onChange={(e) => setVerificationFilter(e.target.value as 'all' | IssueVerification)}
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium capitalize text-slate-800 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-100"
            >
              {VERIFICATION_OPTIONS.map((opt) => (
                <option key={opt} value={opt}>
                  {opt === 'all' ? 'All statuses' : opt}
                </option>
              ))}
            </select>
          </div>

          {(severityFilter !== 'all' || verificationFilter !== 'all' || query.trim() !== '') && (
            <button
              type="button"
              onClick={() => {
                setSeverityFilter('all');
                setVerificationFilter('all');
                setQuery('');
              }}
              className="text-xs font-medium text-blue-700 hover:underline"
            >
              Reset
            </button>
          )}
        </div>
      </div>

      {/* Results count */}
      <p className="text-xs text-slate-500">
        Showing <strong className="text-slate-800">{filteredIssues.length}</strong> of{' '}
        <strong className="text-slate-800">{summary.issues.length}</strong> findings
      </p>

      {/* Issues list */}
      {filteredIssues.length === 0 ? (
        <EmptyState
          title="No findings match your filters"
          description="Try clearing your search or switching severity and verification status filters to All."
        />
      ) : (
        <div className="space-y-3">
          {filteredIssues.map((issue) => {
            const expanded = expandedIds.has(issue.id);
            return (
              <article
                key={issue.id}
                className="overflow-hidden rounded-xl border border-slate-200 bg-white transition hover:border-slate-300"
              >
                <button
                  type="button"
                  onClick={() => toggleExpand(issue.id)}
                  className="flex w-full items-start justify-between gap-4 px-5 py-4 text-left"
                  aria-expanded={expanded}
                >
                  <div className="min-w-0 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-semibold text-slate-500">
                        {issue.id}
                      </span>
                      <SeverityBadge severity={issue.severity} />
                      <VerificationBadge verification={issue.verification} />
                      <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wide text-slate-500">
                        {issue.category}
                      </span>
                    </div>
                    <h3 className="text-sm font-semibold text-slate-900">{issue.title}</h3>
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-slate-500">
                      {issue.affectedFilingIds.length > 0 && (
                        <span>
                          Filings:{' '}
                          <span className="font-mono text-slate-700">
                            {issue.affectedFilingIds.join(', ')}
                          </span>
                        </span>
                      )}
                      {issue.affectedFinancialYears.length > 0 && (
                        <span>
                          FY:{' '}
                          <span className="text-slate-700">
                            {issue.affectedFinancialYears.map(formatFyLabel).join(', ')}
                          </span>
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="mt-1 shrink-0 text-slate-400">
                    {expanded ? (
                      <ChevronUp className="h-4.5 w-4.5" />
                    ) : (
                      <ChevronDown className="h-4.5 w-4.5" />
                    )}
                  </div>
                </button>

                {expanded && (
                  <div className="space-y-4 border-t border-slate-100 bg-slate-50/50 px-5 py-4 text-sm">
                    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                      <div>
                        <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                          Why it was flagged
                        </p>
                        <p className="mt-1 leading-relaxed text-slate-700">{issue.explanation}</p>
                      </div>
                      <div>
                        <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                          What we did about it
                        </p>
                        <p className="mt-1 leading-relaxed text-slate-700">
                          {issue.recommendedHandling}
                        </p>
                      </div>
                    </div>

                    {issue.affectedFilingIds.length > 0 && (
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="text-slate-500">Inspect source record(s):</span>
                        {issue.affectedFilingIds.map((fid) => (
                          <Link
                            key={fid}
                            to={`/filings?q=${fid}`}
                            className="inline-flex items-center rounded-md border border-blue-200 bg-white px-2 py-0.5 font-mono text-xs font-medium text-blue-700 hover:bg-blue-50"
                          >
                            {fid} →
                          </Link>
                        ))}
                      </div>
                    )}

                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                        Original evidence values
                      </p>
                      <pre className="mt-1.5 max-h-60 overflow-auto rounded-lg border border-slate-200 bg-slate-900 p-3 font-mono text-[11px] leading-relaxed text-slate-100">
                        {JSON.stringify(issue.originalValues, null, 2)}
                      </pre>
                    </div>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
