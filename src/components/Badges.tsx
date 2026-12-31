import type { IssueSeverity, IssueVerification, RecordStatus } from '@/types/filings';

const SEVERITY_STYLES: Record<IssueSeverity, string> = {
  critical: 'border-red-200 bg-red-50 text-red-700',
  high: 'border-amber-200 bg-amber-50 text-amber-800',
  medium: 'border-blue-200 bg-blue-50 text-blue-800',
  low: 'border-slate-200 bg-slate-100 text-slate-700',
  info: 'border-slate-200 bg-white text-slate-600',
};

const SEVERITY_DOT: Record<IssueSeverity, string> = {
  critical: 'bg-red-600',
  high: 'bg-amber-600',
  medium: 'bg-blue-600',
  low: 'bg-slate-500',
  info: 'bg-slate-400',
};

export function SeverityBadge({ severity }: { severity: IssueSeverity }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium capitalize ${SEVERITY_STYLES[severity]}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${SEVERITY_DOT[severity]}`} />
      {severity}
    </span>
  );
}

const VERIFICATION_STYLES: Record<IssueVerification, string> = {
  confirmed: 'border-slate-300 bg-slate-100 text-slate-800',
  suspicious: 'border-amber-300 bg-amber-50 text-amber-800',
  contextual: 'border-blue-200 bg-blue-50/70 text-blue-800',
};

export function VerificationBadge({ verification }: { verification: IssueVerification }) {
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium capitalize ${VERIFICATION_STYLES[verification]}`}
    >
      {verification}
    </span>
  );
}

const STATUS_STYLES: Record<RecordStatus, string> = {
  primary: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  superseded: 'border-amber-200 bg-amber-50 text-amber-800',
  duplicate: 'border-blue-200 bg-blue-50 text-blue-700',
  invalid: 'border-red-200 bg-red-50 text-red-700',
};

export function RecordStatusBadge({ status }: { status: RecordStatus }) {
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium capitalize ${STATUS_STYLES[status]}`}
    >
      {status}
    </span>
  );
}

export function FormTypeBadge({ form }: { form: string }) {
  const palette: Record<string, string> = {
    Accounts: 'bg-blue-50 text-blue-800 border-blue-100',
    'Annual return': 'bg-slate-100 text-slate-700 border-slate-200',
    Incorporation: 'bg-indigo-50 text-indigo-800 border-indigo-100',
    'Share allotment': 'bg-emerald-50 text-emerald-800 border-emerald-100',
    'Loan registered': 'bg-amber-50 text-amber-800 border-amber-100',
    'Loan repaid': 'bg-amber-50 text-amber-800 border-amber-100',
    'Director joined': 'bg-slate-100 text-slate-700 border-slate-200',
    'Director left': 'bg-slate-100 text-slate-700 border-slate-200',
  };
  const cls = palette[form] ?? 'bg-slate-100 text-slate-700 border-slate-200';
  return (
    <span className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-medium ${cls}`}>
      {form}
    </span>
  );
}
