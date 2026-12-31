import { detectAnomalies } from '@/lib/anomalies';
import {
  diffDaysIso,
  enumerateFinancialYears,
  getFinancialYearEndIso,
  isAdjacentFinancialYear,
  isValidFinancialYear,
  normalizeDate,
  parseFilingIdSequence,
} from '@/lib/dates';
import { convertToInr, getUnitMultiplier } from '@/lib/units';
import { validateRawFiling } from '@/lib/validation';
import type {
  AnnualFinancialRow,
  CapitalSummary,
  CompanyDatasetSummary,
  DirectorTenureEvent,
  LoanSummaryEvent,
  NormalizedAccountsRecord,
  NormalizedFiling,
  NormalizedFilingBase,
  RawDataset,
  RawFiling,
} from '@/types/filings';

function buildBaseRecord(raw: RawFiling, rowIndex: number): NormalizedFilingBase {
  const isObject = Boolean(raw) && typeof raw === 'object' && !Array.isArray(raw);
  const safeRaw = isObject ? raw : ({} as RawFiling);
  const filedNormalized = normalizeDate(safeRaw.filed);
  const validationErrors = validateRawFiling(raw);
  const id = typeof safeRaw.id === 'string' ? safeRaw.id.trim() : '';

  return {
    rowIndex,
    id,
    idSequenceNumber: id ? parseFilingIdSequence(id) : null,
    form: typeof safeRaw.form === 'string' ? safeRaw.form : '',
    filedOriginal: typeof safeRaw.filed === 'string' ? safeRaw.filed : String(safeRaw.filed ?? ''),
    filedNormalized,
    financialYear: typeof safeRaw.financial_year === 'string' ? safeRaw.financial_year : null,
    status: validationErrors.length > 0 ? 'invalid' : 'primary',
    statusReason: validationErrors.length > 0 ? validationErrors.join(' ') : null,
    validationErrors,
    raw,
  };
}

function buildNormalizedFiling(raw: RawFiling, rowIndex: number): NormalizedFiling {
  const base = buildBaseRecord(raw, rowIndex);

  if (raw && typeof raw === 'object' && raw.form === 'Accounts') {
    const originalUnit = typeof raw.unit === 'string' ? raw.unit : null;
    const originalRevenue = typeof raw.revenue === 'number' && Number.isFinite(raw.revenue) ? raw.revenue : null;
    const originalProfit = typeof raw.profit === 'number' && Number.isFinite(raw.profit) ? raw.profit : null;
    const revenueInr = convertToInr(originalRevenue, originalUnit);
    const profitInr = convertToInr(originalProfit, originalUnit);
    const profitMarginPct =
      revenueInr !== null && revenueInr !== 0 && profitInr !== null
        ? (profitInr / revenueInr) * 100
        : null;
    const revisionNote = typeof raw.note === 'string' ? raw.note : null;
    const isRevised = revisionNote !== null && revisionNote.toLowerCase().includes('revised');
    const fyEndIso =
      base.financialYear && isValidFinancialYear(base.financialYear)
        ? getFinancialYearEndIso(base.financialYear)
        : null;
    const daysAfterFyEnd =
      fyEndIso && base.filedNormalized.isoDate
        ? diffDaysIso(fyEndIso, base.filedNormalized.isoDate)
        : null;

    const record: NormalizedAccountsRecord = {
      ...base,
      form: 'Accounts',
      originalUnit,
      unitMultiplier: getUnitMultiplier(originalUnit),
      originalRevenue,
      originalProfit,
      revenueInr,
      profitInr,
      profitMarginPct,
      isLossMaking: profitInr !== null && profitInr < 0,
      isRevised,
      revisionNote,
      daysAfterFyEnd,
    };
    return record;
  }

  return base;
}

function isAccountsRecord(record: NormalizedFiling): record is NormalizedAccountsRecord {
  return record.form === 'Accounts';
}

function compareDateIsoNullable(a: string | null, b: string | null): number {
  if (a === b) return 0;
  if (a === null) return 1;
  if (b === null) return -1;
  return a < b ? -1 : 1;
}

export function normalizeDataset(dataset: RawDataset): CompanyDatasetSummary {
  const normalizedFilings: NormalizedFiling[] = dataset.filings.map((raw, idx) =>
    buildNormalizedFiling(raw, idx),
  );

  // Step 1: Resolve duplicate filing IDs (keep ISO-dated valid entry first)
  const recordsById = new Map<string, NormalizedFiling[]>();
  for (const record of normalizedFilings) {
    if (!record.id) continue;
    const group = recordsById.get(record.id) ?? [];
    group.push(record);
    recordsById.set(record.id, group);
  }
  for (const group of recordsById.values()) {
    if (group.length <= 1) continue;
    // Prefer valid + ISO format, then original row order
    group.sort((a, b) => {
      const aScore = (a.status !== 'invalid' ? 2 : 0) + (a.filedNormalized.format === 'iso' ? 1 : 0);
      const bScore = (b.status !== 'invalid' ? 2 : 0) + (b.filedNormalized.format === 'iso' ? 1 : 0);
      if (aScore !== bScore) return bScore - aScore;
      return a.rowIndex - b.rowIndex;
    });
    for (let i = 1; i < group.length; i += 1) {
      if (group[i].status !== 'invalid') {
        group[i].status = 'duplicate';
        group[i].statusReason = `Duplicate of filing ID ${group[0].id} (row ${group[0].rowIndex}); excluded from primary aggregations.`;
      }
    }
  }

  // Step 2: Resolve Accounts revisions per financial year
  const accountsByFy = new Map<string, NormalizedAccountsRecord[]>();
  const duplicatesByFy = new Map<string, NormalizedAccountsRecord[]>();

  for (const record of normalizedFilings) {
    if (!isAccountsRecord(record) || !record.financialYear || !isValidFinancialYear(record.financialYear)) {
      continue;
    }
    if (record.status === 'duplicate') {
      const dups = duplicatesByFy.get(record.financialYear) ?? [];
      dups.push(record);
      duplicatesByFy.set(record.financialYear, dups);
      continue;
    }
    if (record.status === 'invalid') {
      continue;
    }
    const list = accountsByFy.get(record.financialYear) ?? [];
    list.push(record);
    accountsByFy.set(record.financialYear, list);
  }

  for (const [, group] of accountsByFy.entries()) {
    if (group.length <= 1) continue;
    group.sort((a, b) => {
      const dateCmp = compareDateIsoNullable(a.filedNormalized.isoDate, b.filedNormalized.isoDate);
      if (dateCmp !== 0) return dateCmp;
      if (a.isRevised !== b.isRevised) return a.isRevised ? 1 : -1;
      const aSeq = a.idSequenceNumber ?? -1;
      const bSeq = b.idSequenceNumber ?? -1;
      if (aSeq !== bSeq) return aSeq - bSeq;
      return a.rowIndex - b.rowIndex;
    });
    const latest = group[group.length - 1];
    for (let i = 0; i < group.length - 1; i += 1) {
      group[i].status = 'superseded';
      group[i].statusReason = `Superseded by revised Accounts filing ${latest.id} (${latest.filedNormalized.isoDate ?? 'unknown date'}).`;
    }
  }

  // Step 3: Collect Annual returns by financial year
  const annualReturnsByFy = new Map<string, { filingId: string; shareholders: number }>();
  for (const record of normalizedFilings) {
    if (
      record.status === 'primary' &&
      record.raw &&
      record.raw.form === 'Annual return' &&
      record.financialYear &&
      isValidFinancialYear(record.financialYear) &&
      typeof record.raw.shareholders === 'number'
    ) {
      annualReturnsByFy.set(record.financialYear, {
        filingId: record.id,
        shareholders: record.raw.shareholders,
      });
    }
  }

  // Step 4: Determine continuous FY span across Accounts and Annual returns
  const allValidFys = [
    ...new Set([...accountsByFy.keys(), ...annualReturnsByFy.keys()]),
  ].sort();

  const fullFySpan =
    allValidFys.length > 0
      ? enumerateFinancialYears(allValidFys[0], allValidFys[allValidFys.length - 1])
      : [];

  // Identify incorporation date for partial first year detection
  const incorporationFiling = normalizedFilings.find(
    (f) => f.status !== 'invalid' && f.raw && f.raw.form === 'Incorporation',
  );
  const incorporationDateIso = incorporationFiling?.filedNormalized.isoDate ?? null;

  // Step 5: Build continuous AnnualFinancialRow[] without skipping missing years
  const annualFinancials: AnnualFinancialRow[] = [];

  for (let i = 0; i < fullFySpan.length; i += 1) {
    const fy = fullFySpan[i];
    const fyAccounts = accountsByFy.get(fy) ?? [];
    const primary = fyAccounts.find((r) => r.status === 'primary') ?? null;
    const supersededRecords = fyAccounts.filter((r) => r.status === 'superseded');
    const duplicateRecords = duplicatesByFy.get(fy) ?? [];
    const ar = annualReturnsByFy.get(fy) ?? null;

    const fyStartIso = `${fy.slice(0, 4)}-04-01`;
    const fyEndIso = getFinancialYearEndIso(fy);
    const isPartialFirstYear =
      incorporationDateIso !== null &&
      fyEndIso !== null &&
      incorporationDateIso > fyStartIso &&
      incorporationDateIso <= fyEndIso;

    let yoyRevenueChangeInr: number | null = null;
    let yoyRevenueGrowthPct: number | null = null;
    let yoyProfitChangeInr: number | null = null;
    let yoyProfitGrowthPct: number | null = null;
    let yoyComparisonBlockedReason: string | null = null;
    let yoyProfitGrowthBlockedReason: string | null = null;

    if (i === 0) {
      yoyComparisonBlockedReason = 'First financial year in dataset; no prior year available.';
    } else {
      const prev = annualFinancials[i - 1];
      if (!primary) {
        yoyComparisonBlockedReason = `Accounts filing missing for FY ${fy}.`;
      } else if (prev.isMissing) {
        yoyComparisonBlockedReason = `Prior financial year FY ${prev.financialYear} is missing; growth cannot be calculated across a gap.`;
      } else if (!isAdjacentFinancialYear(prev.financialYear, fy)) {
        yoyComparisonBlockedReason = `FY ${prev.financialYear} and FY ${fy} are not adjacent financial years.`;
      } else {
        if (primary.revenueInr !== null && prev.revenueInr !== null) {
          yoyRevenueChangeInr = primary.revenueInr - prev.revenueInr;
          if (prev.revenueInr > 0) {
            yoyRevenueGrowthPct = (yoyRevenueChangeInr / prev.revenueInr) * 100;
          } else {
            yoyComparisonBlockedReason = `Prior year revenue is ${prev.revenueInr}; percentage growth is undefined.`;
          }
        }
        if (primary.profitInr !== null && prev.profitInr !== null) {
          yoyProfitChangeInr = primary.profitInr - prev.profitInr;
          if (prev.profitInr > 0) {
            yoyProfitGrowthPct = (yoyProfitChangeInr / prev.profitInr) * 100;
          } else {
            yoyProfitGrowthBlockedReason =
              'Prior year profit was zero or negative; absolute INR change is shown instead of a misleading percentage.';
          }
        }
      }
    }

    annualFinancials.push({
      financialYear: fy,
      isMissing: primary === null,
      record: primary,
      supersededRecords,
      duplicateRecords,
      revenueInr: primary?.revenueInr ?? null,
      profitInr: primary?.profitInr ?? null,
      profitMarginPct: primary?.profitMarginPct ?? null,
      yoyRevenueChangeInr,
      yoyRevenueGrowthPct,
      yoyProfitChangeInr,
      yoyProfitGrowthPct,
      yoyComparisonBlockedReason,
      yoyProfitGrowthBlockedReason,
      isLossYear: primary !== null && primary.profitInr !== null && primary.profitInr < 0,
      isPartialFirstYear,
      annualReturnFilingId: ar?.filingId ?? null,
      annualReturnShareholders: ar?.shareholders ?? null,
      anomalyIds: [],
    });
  }

  // Step 6: Build chronological view (never mutating raw order)
  const chronologicalFilings = [...normalizedFilings].sort((a, b) => {
    const dateCmp = compareDateIsoNullable(a.filedNormalized.isoDate, b.filedNormalized.isoDate);
    if (dateCmp !== 0) return dateCmp;
    const aSeq = a.idSequenceNumber ?? Number.MAX_SAFE_INTEGER;
    const bSeq = b.idSequenceNumber ?? Number.MAX_SAFE_INTEGER;
    if (aSeq !== bSeq) return aSeq - bSeq;
    return a.rowIndex - b.rowIndex;
  });

  // Step 7: Directors history
  const directorEvents: DirectorTenureEvent[] = [];
  const activeDirectors = new Set<string>();
  for (const record of chronologicalFilings) {
    if (record.status === 'duplicate' || record.status === 'invalid') continue;
    if (record.raw.form === 'Incorporation' && Array.isArray(record.raw.directors)) {
      for (const name of record.raw.directors) {
        directorEvents.push({
          filingId: record.id,
          dateIso: record.filedNormalized.isoDate,
          action: 'appointed_at_incorporation',
          name,
        });
        activeDirectors.add(name);
      }
    } else if (record.raw.form === 'Director joined' && typeof record.raw.name === 'string') {
      directorEvents.push({
        filingId: record.id,
        dateIso: record.filedNormalized.isoDate,
        action: 'joined',
        name: record.raw.name,
      });
      activeDirectors.add(record.raw.name);
    } else if (record.raw.form === 'Director left' && typeof record.raw.name === 'string') {
      directorEvents.push({
        filingId: record.id,
        dateIso: record.filedNormalized.isoDate,
        action: 'left',
        name: record.raw.name,
      });
      activeDirectors.delete(record.raw.name);
    }
  }

  // Step 8: Loan events
  const loanEvents: LoanSummaryEvent[] = [];
  for (const record of normalizedFilings) {
    if (record.status === 'duplicate' || record.status === 'invalid') continue;
    if (
      (record.raw.form === 'Loan registered' || record.raw.form === 'Loan repaid') &&
      typeof record.raw.lender === 'string' &&
      typeof record.raw.amount_inr === 'number'
    ) {
      loanEvents.push({
        filingId: record.id,
        form: record.raw.form,
        filedOriginal: record.filedOriginal,
        dateIso: record.filedNormalized.isoDate,
        lender: record.raw.lender,
        amountInr: record.raw.amount_inr,
        idSequenceNumber: record.idSequenceNumber,
      });
    }
  }

  // Step 9: Capital summary
  const allotmentEvents = normalizedFilings
    .filter((f) => f.status === 'primary' && f.raw && f.raw.form === 'Share allotment')
    .map((f) => {
      const raw = f.raw as Extract<RawFiling, { form: 'Share allotment' }>;
      return {
        filingId: f.id,
        dateIso: f.filedNormalized.isoDate,
        shares: raw.shares,
        raisedInr: raw.raised_inr,
        impliedPricePerShareInr: raw.shares > 0 ? raw.raised_inr / raw.shares : null,
      };
    });

  const capital: CapitalSummary = {
    incorporationDateIso,
    initialCapitalInr:
      incorporationFiling?.raw.form === 'Incorporation' &&
      typeof incorporationFiling.raw.capital_inr === 'number'
        ? incorporationFiling.raw.capital_inr
        : null,
    allotmentEvents,
    totalRaisedFromAllotmentsInr: allotmentEvents.reduce((sum, e) => sum + e.raisedInr, 0),
  };

  // Step 10: Inventory counts
  const formCounts: Record<string, number> = {};
  const uniqueIds = new Set<string>();
  for (const record of normalizedFilings) {
    if (record.id) uniqueIds.add(record.id);
    formCounts[record.form] = (formCounts[record.form] ?? 0) + 1;
  }

  const accountsFinancialYearsPresent = annualFinancials
    .filter((r) => !r.isMissing)
    .map((r) => r.financialYear);
  const accountsFinancialYearsMissing = annualFinancials
    .filter((r) => r.isMissing)
    .map((r) => r.financialYear);
  const annualReturnFinancialYearsPresent = annualFinancials
    .filter((r) => r.annualReturnFilingId !== null)
    .map((r) => r.financialYear);
  const annualReturnFinancialYearsMissing = annualFinancials
    .filter((r) => r.annualReturnFilingId === null)
    .map((r) => r.financialYear);
  const negativeProfitYears = annualFinancials
    .filter((r) => r.isLossYear)
    .map((r) => r.financialYear);

  // Step 11: Anomaly detection
  const issues = detectAnomalies({
    normalizedFilings,
    annualFinancials,
    loanEvents,
    capital,
    accountsFinancialYearsMissing,
    annualReturnFinancialYearsMissing,
  });

  // Back-link anomaly IDs onto AnnualFinancialRow
  for (const issue of issues) {
    for (const fy of issue.affectedFinancialYears) {
      const row = annualFinancials.find((r) => r.financialYear === fy);
      if (row && !row.anomalyIds.includes(issue.id)) {
        row.anomalyIds.push(issue.id);
      }
    }
  }

  return {
    inventory: {
      company: dataset.company,
      sourceNote: dataset.note,
      totalRawRecords: normalizedFilings.length,
      uniqueFilingIds: uniqueIds.size,
      duplicateRecordCount: normalizedFilings.filter((r) => r.status === 'duplicate').length,
      supersededRecordCount: normalizedFilings.filter((r) => r.status === 'superseded').length,
      invalidRecordCount: normalizedFilings.filter((r) => r.status === 'invalid').length,
      formCounts,
      accountsFinancialYearsPresent,
      accountsFinancialYearsMissing,
      annualReturnFinancialYearsPresent,
      annualReturnFinancialYearsMissing,
      negativeProfitYears,
    },
    normalizedFilings,
    chronologicalFilings,
    annualFinancials,
    issues,
    directorEvents,
    currentDirectors: [...activeDirectors],
    loanEvents,
    capital,
  };
}
