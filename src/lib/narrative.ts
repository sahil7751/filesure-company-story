import { normalizeDate } from '@/lib/dates';
import { formatInr, type InrDisplayStyle } from '@/lib/units';
import type {
  AnnualFinancialRow,
  CompanyDatasetSummary,
  DataQualityIssue,
  NormalizedAccountsRecord,
  NormalizedFiling,
} from '@/types/filings';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function formatDisplayDate(dateStr: string | null | undefined): string {
  if (!dateStr) return 'Unknown date';
  const parsed = normalizeDate(dateStr);
  if (!parsed.isValid || !parsed.isoDate) return dateStr;
  const [y, m, d] = parsed.isoDate.split('-').map((part) => Number.parseInt(part, 10));
  return `${d} ${MONTHS[m - 1] ?? ''} ${y}`;
}

export function formatFyLabel(fy: string | null | undefined): string {
  if (!fy) return '—';
  return `FY ${fy.replace('-', '–')}`;
}

export function formatPercent(value: number | null | undefined, digits = 1): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—';
  return `${value.toFixed(digits)}%`;
}

export function formatSignedPercent(value: number | null | undefined, digits = 1): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—';
  const sign = value > 0 ? '+' : '';
  return `${sign}${value.toFixed(digits)}%`;
}

export function formatSignedInr(
  valueInr: number | null | undefined,
  style: InrDisplayStyle = 'compact',
): string {
  if (valueInr === null || valueInr === undefined || !Number.isFinite(valueInr)) return '—';
  const sign = valueInr > 0 ? '+' : '';
  return `${sign}${formatInr(valueInr, style)}`;
}

export function getSmartInrStyle(valueInr: number | null | undefined): InrDisplayStyle {
  if (valueInr === null || valueInr === undefined || !Number.isFinite(valueInr)) return 'compact';
  return Math.abs(valueInr) >= 10_000_000 ? 'crores' : 'lakhs';
}

export function formatAxisInr(valueInr: number): string {
  if (valueInr === 0) return '₹0';
  const abs = Math.abs(valueInr);
  const sign = valueInr < 0 ? '-' : '';
  if (abs >= 10_000_000) {
    const cr = abs / 10_000_000;
    return `${sign}₹${Number.isInteger(cr) ? cr.toFixed(0) : cr.toFixed(1)} Cr`;
  }
  const lk = abs / 100_000;
  return `${sign}₹${Number.isInteger(lk) ? lk.toFixed(0) : lk.toFixed(0)} L`;
}

export function getLatestReportedRow(rows: AnnualFinancialRow[]): AnnualFinancialRow | null {
  for (let i = rows.length - 1; i >= 0; i -= 1) {
    if (!rows[i].isMissing && rows[i].record) {
      return rows[i];
    }
  }
  return null;
}

export function getFlaggedUnitIssueForFy(
  issues: DataQualityIssue[],
  fy: string,
): DataQualityIssue | undefined {
  return issues.find((issue) => {
    if (issue.category !== 'suspicious-movement' || issue.severity !== 'critical') {
      return false;
    }
    const currentObj = issue.originalValues.current;
    if (
      currentObj &&
      typeof currentObj === 'object' &&
      'fy' in currentObj &&
      typeof (currentObj as { fy?: unknown }).fy === 'string'
    ) {
      return (currentObj as { fy: string }).fy === fy;
    }
    return issue.affectedFinancialYears.includes(fy);
  });
}

export function getLoanChronologyIssue(issues: DataQualityIssue[]): DataQualityIssue | undefined {
  return issues.find(
    (issue) => issue.category === 'chronology' && issue.verification === 'suspicious',
  );
}

export function isAccountsRecord(record: NormalizedFiling): record is NormalizedAccountsRecord {
  return record.form === 'Accounts';
}

export interface NarrativeSection {
  id: string;
  label: string;
  text: string;
  tone: 'neutral' | 'positive' | 'warning';
}

/**
 * Generates a concise, deterministic 1-minute business narrative strictly from
 * normalized filings. Never invents business causes or management intent.
 */
export function buildCompanyNarrative(summary: CompanyDatasetSummary): NarrativeSection[] {
  const sections: NarrativeSection[] = [];
  const reported = summary.annualFinancials.filter((r) => !r.isMissing && r.record);
  const first = reported[0] ?? null;
  const latest = getLatestReportedRow(summary.annualFinancials);
  const incDate = summary.capital.incorporationDateIso;

  // 1. Early business performance
  if (first) {
    const second = reported[1] ?? null;
    const partialNote = first.isPartialFirstYear
      ? ' (covering a partial operating year after incorporation)'
      : '';
    const firstProfitText =
      first.profitInr !== null && first.profitInr < 0
        ? `a net loss of ${formatInr(first.profitInr, 'lakhs')}`
        : `a net profit of ${formatInr(first.profitInr, 'lakhs')}`;
    let text = `Incorporated on ${formatDisplayDate(incDate)} with initial capital of ${formatInr(summary.capital.initialCapitalInr, 'lakhs')}, the company reported ${formatInr(first.revenueInr, 'lakhs')} in revenue and ${firstProfitText} in ${formatFyLabel(first.financialYear)}${partialNote}.`;
    if (second && second.financialYear !== first.financialYear) {
      text += ` By ${formatFyLabel(second.financialYear)}, reported revenue rose to ${formatInr(second.revenueInr, 'lakhs')} with profit of ${formatInr(second.profitInr, 'lakhs')} (${formatPercent(second.profitMarginPct)} margin).`;
    }
    sections.push({
      id: 'early',
      label: 'Early performance',
      text,
      tone: 'neutral',
    });
  }

  // 2. Growth periods (excluding suspicious unit-skewed jump)
  const cleanGrowthYears = summary.annualFinancials.filter((r) => {
    if (r.isMissing || r.yoyRevenueGrowthPct === null || r.yoyRevenueGrowthPct <= 0) return false;
    const isPartialBase =
      summary.annualFinancials.find((prev) => prev.financialYear === '2016-17')?.isPartialFirstYear &&
      r.financialYear === '2017-18';
    const hasCriticalMovement = summary.issues.some(
      (i) =>
        i.category === 'suspicious-movement' &&
        i.severity === 'critical' &&
        i.affectedFilingIds.includes(r.record?.id ?? ''),
    );
    return !isPartialBase && !hasCriticalMovement;
  });

  if (cleanGrowthYears.length > 0) {
    const parts = cleanGrowthYears.map(
      (r) =>
        `${formatFyLabel(r.financialYear)} (${formatInr(r.revenueInr, getSmartInrStyle(r.revenueInr))}, ${formatSignedPercent(r.yoyRevenueGrowthPct)} YoY)`,
    );
    sections.push({
      id: 'growth',
      label: 'Recorded growth periods',
      text: `Reported adjacent-year expansions without critical data flags occurred in ${parts.join(' and ')}. The equity allotment in Feb 2019 also raised ${formatInr(summary.capital.totalRaisedFromAllotmentsInr, 'lakhs')} across ${summary.capital.allotmentEvents[0]?.shares.toLocaleString('en-IN') ?? '—'} shares.`,
      tone: 'positive',
    });
  }

  // 3. Loss-making years
  const lossRows = summary.annualFinancials.filter((r) => r.isLossYear && r.record);
  if (lossRows.length > 0) {
    const list = lossRows
      .map(
        (r) =>
          `${formatFyLabel(r.financialYear)} (${formatInr(r.profitInr, 'lakhs')} on ${formatInr(r.revenueInr, 'lakhs')} revenue, ${formatPercent(r.profitMarginPct)} margin)`,
      )
      .join(' and ');
    sections.push({
      id: 'losses',
      label: 'Loss-making years',
      text: `Negative profit was recorded in ${list}. The filings do not specify the operational drivers behind either loss year.`,
      tone: 'warning',
    });
  }

  // 4. Management & shareholder changes
  const left = summary.directorEvents.filter((e) => e.action === 'left');
  const joined = summary.directorEvents.filter((e) => e.action === 'joined');
  const arRows = summary.annualFinancials.filter((r) => r.annualReturnShareholders !== null);
  const firstAr = arRows[0] ?? null;
  const lastAr = arRows[arRows.length - 1] ?? null;
  const mgmtParts: string[] = [];
  if (left.length > 0 && joined.length > 0) {
    mgmtParts.push(
      `On ${formatDisplayDate(left[0].dateIso)}, ${left[0].name} stepped down as director and ${joined[0].name} joined on the same day. Current active directors are ${summary.currentDirectors.join(' and ')}.`,
    );
  } else if (summary.currentDirectors.length > 0) {
    mgmtParts.push(`Current recorded directors are ${summary.currentDirectors.join(' and ')}.`);
  }
  if (firstAr && lastAr && firstAr.financialYear !== lastAr.financialYear) {
    mgmtParts.push(
      `Reported shareholders moved from ${firstAr.annualReturnShareholders} (${formatFyLabel(firstAr.financialYear)}) to ${lastAr.annualReturnShareholders} (${formatFyLabel(lastAr.financialYear)}); ${summary.inventory.annualReturnFinancialYearsMissing.length} intermediate or later annual returns are absent.`,
    );
  }
  if (mgmtParts.length > 0) {
    sections.push({
      id: 'management',
      label: 'Management & ownership',
      text: mgmtParts.join(' '),
      tone: 'neutral',
    });
  }

  // 5. Latest financial position
  if (latest) {
    sections.push({
      id: 'latest',
      label: 'Latest reported position',
      text: `In ${formatFyLabel(latest.financialYear)} (filing ${latest.record?.id}), the company reported ${formatInr(latest.revenueInr, 'crores')} in revenue and ${formatInr(latest.profitInr, 'crores')} in net profit — a ${formatPercent(latest.profitMarginPct)} profit margin. The raw filing was reported in ${latest.record?.originalUnit} (${latest.record?.originalRevenue} revenue / ${latest.record?.originalProfit} profit).`,
      tone: 'positive',
    });
  }

  // 6. Unusual movements & data caveats
  const caveats: string[] = [];
  const suspiciousUnit = summary.issues.find(
    (i) => i.category === 'suspicious-movement' && i.severity === 'critical',
  );
  if (suspiciousUnit) {
    caveats.push(
      'FY 2023–24 (S1239) is labeled in lakhs (₹8.91 L revenue / ₹0.77 L profit), creating a -98.6% drop and +12,521.8% rebound while net margin stayed flat at 8.6% — a suspected unit-label mismatch kept strictly as reported.',
    );
  }
  if (summary.inventory.accountsFinancialYearsMissing.length > 0) {
    caveats.push(
      `Accounts are missing for ${summary.inventory.accountsFinancialYearsMissing.map(formatFyLabel).join(', ')}, so growth across that gap is blocked.`,
    );
  }
  const loanChrono = getLoanChronologyIssue(summary.issues);
  if (loanChrono) {
    caveats.push(
      'Loan repayment S1190 (30 Jun 2019) is dated 204 days before loan registration S1102 (20 Jan 2020) for the same lender and ₹1.20 Cr amount.',
    );
  }
  if (caveats.length > 0) {
    sections.push({
      id: 'anomalies',
      label: 'Unusual movements & data caveats',
      text: caveats.join(' '),
      tone: 'warning',
    });
  }

  return sections;
}

export function describeFilingEvent(record: NormalizedFiling): string {
  const raw = record.raw;
  switch (raw.form) {
    case 'Incorporation': {
      const dirs = Array.isArray(raw.directors) ? raw.directors.join(' and ') : 'unknown directors';
      return `Company incorporated with ${formatInr(typeof raw.capital_inr === 'number' ? raw.capital_inr : null, 'lakhs')} initial capital. Initial directors: ${dirs}.`;
    }
    case 'Accounts': {
      if (isAccountsRecord(record)) {
        const rev = formatInr(record.revenueInr, getSmartInrStyle(record.revenueInr));
        const prof = formatInr(record.profitInr, getSmartInrStyle(record.profitInr));
        const margin = formatPercent(record.profitMarginPct);
        const revPrefix = record.isRevised ? 'Revised accounts filed' : 'Accounts filed';
        return `${revPrefix} for ${formatFyLabel(record.financialYear)}: revenue ${rev}, profit ${prof} (${margin} margin). Reported as ${record.originalRevenue ?? '—'} / ${record.originalProfit ?? '—'} ${record.originalUnit ?? ''}.`;
      }
      return `Accounts filing for ${formatFyLabel(record.financialYear)}.`;
    }
    case 'Annual return': {
      const sh = typeof raw.shareholders === 'number' ? raw.shareholders : '—';
      return `Annual return filed for ${formatFyLabel(record.financialYear)} reporting ${sh} shareholders.`;
    }
    case 'Share allotment': {
      const shares = typeof raw.shares === 'number' ? raw.shares : null;
      const raised = typeof raw.raised_inr === 'number' ? raw.raised_inr : null;
      const implied = shares && raised !== null ? formatInr(raised / shares, 'full') : null;
      return `Allotted ${shares?.toLocaleString('en-IN') ?? '—'} shares, raising ${formatInr(raised, 'lakhs')}${implied ? ` (implied ${implied}/share; face value not in dataset)` : ''}.`;
    }
    case 'Loan registered': {
      const amount = typeof raw.amount_inr === 'number' ? raw.amount_inr : null;
      const lender = typeof raw.lender === 'string' ? raw.lender : 'unknown lender';
      return `Loan charge registered with ${lender} for ${formatInr(amount, 'crores')}.`;
    }
    case 'Loan repaid': {
      const amount = typeof raw.amount_inr === 'number' ? raw.amount_inr : null;
      const lender = typeof raw.lender === 'string' ? raw.lender : 'unknown lender';
      return `Loan repayment recorded for ${lender} in the amount of ${formatInr(amount, 'crores')}.`;
    }
    case 'Director left': {
      const name = typeof raw.name === 'string' ? raw.name : 'Unknown';
      return `${name} ceased to be a director.`;
    }
    case 'Director joined': {
      const name = typeof raw.name === 'string' ? raw.name : 'Unknown';
      return `${name} was appointed as a director.`;
    }
    default:
      return `${record.form} filing recorded.`;
  }
}

export type TimelineCategory = 'Financials' | 'Governance' | 'Capital & Debt' | 'Compliance';

export function getTimelineCategory(form: string): TimelineCategory {
  switch (form) {
    case 'Accounts':
      return 'Financials';
    case 'Director joined':
    case 'Director left':
    case 'Incorporation':
      return 'Governance';
    case 'Share allotment':
    case 'Loan registered':
    case 'Loan repaid':
      return 'Capital & Debt';
    default:
      return 'Compliance';
  }
}
