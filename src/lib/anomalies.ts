import { diffDaysIso } from '@/lib/dates';
import { formatInr } from '@/lib/units';
import type {
  AnnualFinancialRow,
  CapitalSummary,
  DataQualityIssue,
  LoanSummaryEvent,
  NormalizedAccountsRecord,
  NormalizedFiling,
} from '@/types/filings';

interface AnomalyContext {
  normalizedFilings: NormalizedFiling[];
  annualFinancials: AnnualFinancialRow[];
  loanEvents: LoanSummaryEvent[];
  capital: CapitalSummary;
  accountsFinancialYearsMissing: string[];
  annualReturnFinancialYearsMissing: string[];
}

const LATE_FILING_THRESHOLD_DAYS = 215; // Typical Oct deadline is ~210-213 days after March 31 FY end
const SUSPICIOUS_REVENUE_DROP_PCT = -80;
const SUSPICIOUS_REVENUE_JUMP_PCT = 500;
const MARGIN_STABILITY_TOLERANCE_PP = 2.0; // Percentage points

function areNormalizedRecordsContentEqual(a: NormalizedFiling, b: NormalizedFiling): boolean {
  const { filed: _aFiled, ...restA } = a.raw as unknown as Record<string, unknown>;
  const { filed: _bFiled, ...restB } = b.raw as unknown as Record<string, unknown>;
  return (
    a.filedNormalized.isoDate !== null &&
    a.filedNormalized.isoDate === b.filedNormalized.isoDate &&
    JSON.stringify(restA, Object.keys(restA).sort()) === JSON.stringify(restB, Object.keys(restB).sort())
  );
}

export function detectAnomalies(ctx: AnomalyContext): DataQualityIssue[] {
  const issues: DataQualityIssue[] = [];
  let seq = 1;
  const nextId = () => `DQ-${String(seq++).padStart(3, '0')}`;

  // 1. Invalid / incomplete records
  for (const record of ctx.normalizedFilings) {
    if (record.validationErrors.length > 0) {
      issues.push({
        id: nextId(),
        title: `Invalid or incomplete record: ${record.id || `row ${record.rowIndex}`}`,
        category: record.validationErrors.some((e) => e.toLowerCase().includes('missing'))
          ? 'missing-value'
          : 'invalid-record',
        severity: 'high',
        verification: 'confirmed',
        affectedFilingIds: record.id ? [record.id] : [],
        affectedRowIndices: [record.rowIndex],
        affectedFinancialYears: record.financialYear ? [record.financialYear] : [],
        originalValues: { raw: record.raw },
        explanation: record.validationErrors.join(' '),
        recommendedHandling:
          'Exclude from financial aggregations while keeping the raw record visible in the filing audit table.',
      });
    }
  }

  // 2. Duplicate filing IDs
  const byId = new Map<string, NormalizedFiling[]>();
  for (const record of ctx.normalizedFilings) {
    if (!record.id) continue;
    const list = byId.get(record.id) ?? [];
    list.push(record);
    byId.set(record.id, list);
  }
  for (const [id, group] of byId.entries()) {
    if (group.length <= 1) continue;
    const [canonical, ...dups] = group;
    const allMatch = dups.every((d) => areNormalizedRecordsContentEqual(canonical, d));
    const dateFormats = group.map((g) => g.filedOriginal);
    issues.push({
      id: nextId(),
      title: allMatch
        ? `Duplicate filing ID ${id} with differing date representations`
        : `Duplicate filing ID ${id} with conflicting record values`,
      category: 'duplicate',
      severity: allMatch ? 'medium' : 'critical',
      verification: 'confirmed',
      affectedFilingIds: [id],
      affectedRowIndices: group.map((g) => g.rowIndex),
      affectedFinancialYears: [...new Set(group.map((g) => g.financialYear).filter((v): v is string => v !== null))],
      originalValues: {
        filedStrings: dateFormats,
        normalizedDates: group.map((g) => g.filedNormalized.isoDate),
        rows: group.map((g) => g.raw),
      },
      explanation: allMatch
        ? `Filing ID ${id} appears ${group.length} times with identical business values and the same calendar date (${group[0].filedNormalized.isoDate ?? 'unknown'}), differing only in date string formatting (${dateFormats.join(' vs ')}).`
        : `Filing ID ${id} appears ${group.length} times with differing content fields. This cannot be resolved automatically by deduplication.`,
      recommendedHandling: allMatch
        ? 'Retain the canonical ISO-dated record for primary reporting and timeline views. Preserve duplicate row(s) in the raw audit trail and never double-count.'
        : 'Flag for manual verification against source MCA records; do not silently discard either payload.',
    });
  }

  // 3. Non-ISO date format inconsistencies
  for (const record of ctx.normalizedFilings) {
    if (record.filedNormalized.format === 'dmy-slash') {
      issues.push({
        id: nextId(),
        title: `Non-ISO date format on filing ${record.id}`,
        category: 'date-format',
        severity: 'low',
        verification: 'confirmed',
        affectedFilingIds: [record.id],
        affectedRowIndices: [record.rowIndex],
        affectedFinancialYears: record.financialYear ? [record.financialYear] : [],
        originalValues: {
          filedOriginal: record.filedOriginal,
          filedIso: record.filedNormalized.isoDate,
        },
        explanation: `Date "${record.filedOriginal}" uses DD/MM/YYYY instead of ISO YYYY-MM-DD used across the rest of the dataset.`,
        recommendedHandling:
          'Normalize internally to ISO YYYY-MM-DD while preserving the original string for auditability.',
      });
    }
  }

  // 4. Revised / superseded Accounts filings
  for (const row of ctx.annualFinancials) {
    if (row.supersededRecords.length > 0 && row.record) {
      for (const oldRec of row.supersededRecords) {
        const revDelta =
          row.record.revenueInr !== null && oldRec.revenueInr !== null
            ? row.record.revenueInr - oldRec.revenueInr
            : null;
        const profDelta =
          row.record.profitInr !== null && oldRec.profitInr !== null
            ? row.record.profitInr - oldRec.profitInr
            : null;
        issues.push({
          id: nextId(),
          title: `Revised Accounts filing supersedes original for FY ${row.financialYear}`,
          category: 'revision',
          severity: 'medium',
          verification: 'confirmed',
          affectedFilingIds: [oldRec.id, row.record.id],
          affectedRowIndices: [oldRec.rowIndex, row.record.rowIndex],
          affectedFinancialYears: [row.financialYear],
          originalValues: {
            original: {
              id: oldRec.id,
              filed: oldRec.filedOriginal,
              unit: oldRec.originalUnit,
              revenue: oldRec.originalRevenue,
              profit: oldRec.originalProfit,
            },
            revised: {
              id: row.record.id,
              filed: row.record.filedOriginal,
              unit: row.record.originalUnit,
              revenue: row.record.originalRevenue,
              profit: row.record.originalProfit,
              note: row.record.revisionNote,
            },
            revenueDeltaInr: revDelta,
            profitDeltaInr: profDelta,
          },
          explanation: `FY ${row.financialYear} has both an original filing (${oldRec.id}, filed ${oldRec.filedNormalized.isoDate}) and a revised filing (${row.record.id}, filed ${row.record.filedNormalized.isoDate}${row.record.revisionNote ? `, note: "${row.record.revisionNote}"` : ''}). Revenue changed by ${formatInr(revDelta, 'lakhs')} and profit changed by ${formatInr(profDelta, 'lakhs')}.`,
          recommendedHandling: `Use ${row.record.id} for primary financial reporting and KPIs. Preserve ${oldRec.id} in filing history with a "Superseded" badge and never sum both filings.`,
        });
      }
    }
  }

  // 5. Missing financial years in Accounts
  if (ctx.accountsFinancialYearsMissing.length > 0) {
    issues.push({
      id: nextId(),
      title: `Missing Accounts filing(s) for ${ctx.accountsFinancialYearsMissing.join(', ')}`,
      category: 'missing-year',
      severity: 'high',
      verification: 'confirmed',
      affectedFilingIds: [],
      affectedRowIndices: [],
      affectedFinancialYears: [...ctx.accountsFinancialYearsMissing],
      originalValues: {
        presentYears: ctx.annualFinancials.filter((r) => !r.isMissing).map((r) => r.financialYear),
        missingYears: ctx.accountsFinancialYearsMissing,
      },
      explanation: `No Accounts record is present for FY ${ctx.accountsFinancialYearsMissing.join(', ')} within the continuous filing span.`,
      recommendedHandling:
        'Render as an explicit gap/missing bar on charts and tables. Do not interpolate values and do not calculate YoY growth across the missing year.',
    });
  }

  // 6. Mixed financial units across primary Accounts records
  const primaryAccounts = ctx.normalizedFilings.filter(
    (f): f is NormalizedAccountsRecord => f.form === 'Accounts' && f.status === 'primary',
  );
  const distinctUnits = [...new Set(primaryAccounts.map((a) => a.originalUnit).filter((u): u is string => u !== null))];
  if (distinctUnits.length > 1) {
    const unitMap: Record<string, string[]> = {};
    for (const acc of primaryAccounts) {
      if (!acc.originalUnit) continue;
      unitMap[acc.originalUnit] = unitMap[acc.originalUnit] ?? [];
      unitMap[acc.originalUnit].push(`${acc.financialYear} (${acc.id})`);
    }
    issues.push({
      id: nextId(),
      title: `Mixed financial units across Accounts filings (${distinctUnits.join(', ')})`,
      category: 'unit-variation',
      severity: 'info',
      verification: 'confirmed',
      affectedFilingIds: primaryAccounts.map((a) => a.id),
      affectedRowIndices: primaryAccounts.map((a) => a.rowIndex),
      affectedFinancialYears: primaryAccounts.map((a) => a.financialYear).filter((v): v is string => v !== null),
      originalValues: { unitsByFiling: unitMap },
      explanation: `Accounts records report figures in ${distinctUnits.length} different units (${distinctUnits.join(', ')}). Summing or plotting raw numbers directly would severely distort comparisons.`,
      recommendedHandling:
        'Normalize all financial figures deterministically into exact INR (rupees × 1, lakhs × 100,000, crores × 10,000,000) while preserving original units and values.',
    });
  }

  // 7. Suspicious financial movements & potential unit-label mismatch
  for (let i = 0; i < ctx.annualFinancials.length; i += 1) {
    const curr = ctx.annualFinancials[i];
    if (curr.isMissing || !curr.record || curr.yoyRevenueGrowthPct === null) continue;
    const prev = i > 0 ? ctx.annualFinancials[i - 1] : null;
    if (!prev || prev.isMissing || !prev.record) continue;

    // Partial first year -> second full year is contextual, not a data error
    if (prev.isPartialFirstYear && curr.yoyRevenueGrowthPct > 100) {
      issues.push({
        id: nextId(),
        title: `High FY ${curr.financialYear} growth reflects partial-year FY ${prev.financialYear} base`,
        category: 'business-event',
        severity: 'info',
        verification: 'contextual',
        affectedFilingIds: [prev.record.id, curr.record.id],
        affectedRowIndices: [prev.record.rowIndex, curr.record.rowIndex],
        affectedFinancialYears: [prev.financialYear, curr.financialYear],
        originalValues: {
          prevRevenueInr: prev.revenueInr,
          currRevenueInr: curr.revenueInr,
          yoyGrowthPct: curr.yoyRevenueGrowthPct,
        },
        explanation: `FY ${prev.financialYear} started mid-year at incorporation (${ctx.capital.incorporationDateIso ?? 'unknown'}). Revenue growth of +${curr.yoyRevenueGrowthPct.toFixed(1)}% in FY ${curr.financialYear} therefore compares a partial first year against a full operating year.`,
        recommendedHandling:
          'Annotate FY 2016-17 as a partial operating year so readers interpret the FY 2017-18 YoY growth accurately.',
      });
      continue;
    }

    const next = i + 1 < ctx.annualFinancials.length ? ctx.annualFinancials[i + 1] : null;
    const isExtremeDrop = curr.yoyRevenueGrowthPct < SUSPICIOUS_REVENUE_DROP_PCT;
    const isExtremeJump = curr.yoyRevenueGrowthPct > SUSPICIOUS_REVENUE_JUMP_PCT;

    if (isExtremeDrop) {
      const marginPrev = prev.profitMarginPct;
      const marginCurr = curr.profitMarginPct;
      const marginNext = next && !next.isMissing ? next.profitMarginPct : null;
      const marginStablePrev =
        marginPrev !== null && marginCurr !== null && Math.abs(marginCurr - marginPrev) <= MARGIN_STABILITY_TOLERANCE_PP;
      const marginStableNext =
        marginNext !== null && marginCurr !== null && Math.abs(marginNext - marginCurr) <= MARGIN_STABILITY_TOLERANCE_PP;

      const possibleCroresUnitMismatch =
        curr.record.originalUnit === 'lakhs' &&
        prev.revenueInr !== null &&
        curr.revenueInr !== null &&
        curr.revenueInr * 100 > prev.revenueInr * 0.5 &&
        curr.revenueInr * 100 < prev.revenueInr * 3.0;

      const affectedIds = [prev.record.id, curr.record.id];
      const affectedRows = [prev.record.rowIndex, curr.record.rowIndex];
      const affectedFys = [prev.financialYear, curr.financialYear];
      if (next?.record && next.yoyRevenueGrowthPct !== null && next.yoyRevenueGrowthPct > SUSPICIOUS_REVENUE_JUMP_PCT) {
        affectedIds.push(next.record.id);
        affectedRows.push(next.record.rowIndex);
        affectedFys.push(next.financialYear);
      }

      issues.push({
        id: nextId(),
        title: possibleCroresUnitMismatch
          ? `Suspected unit-label mismatch on FY ${curr.financialYear} Accounts (${curr.record.id})`
          : `Extreme revenue drop in FY ${curr.financialYear} (${curr.record.id})`,
        category: 'suspicious-movement',
        severity: 'critical',
        verification: 'suspicious',
        affectedFilingIds: affectedIds,
        affectedRowIndices: affectedRows,
        affectedFinancialYears: affectedFys,
        originalValues: {
          previous: {
            id: prev.record.id,
            fy: prev.financialYear,
            unit: prev.record.originalUnit,
            revenue: prev.record.originalRevenue,
            profit: prev.record.originalProfit,
            revenueInr: prev.revenueInr,
            profitMarginPct: marginPrev,
          },
          current: {
            id: curr.record.id,
            fy: curr.financialYear,
            unit: curr.record.originalUnit,
            revenue: curr.record.originalRevenue,
            profit: curr.record.originalProfit,
            revenueInr: curr.revenueInr,
            profitMarginPct: marginCurr,
          },
          next:
            next && next.record
              ? {
                  id: next.record.id,
                  fy: next.financialYear,
                  unit: next.record.originalUnit,
                  revenue: next.record.originalRevenue,
                  profit: next.record.originalProfit,
                  revenueInr: next.revenueInr,
                  profitMarginPct: marginNext,
                }
              : null,
        },
        explanation: possibleCroresUnitMismatch
          ? `FY ${curr.financialYear} (${curr.record.id}) is labeled "lakhs" (${curr.record.originalRevenue} L = ${formatInr(curr.revenueInr, 'lakhs')}), creating a ${curr.yoyRevenueGrowthPct.toFixed(2)}% revenue drop vs FY ${prev.financialYear} (${formatInr(prev.revenueInr, 'crores')})${next?.yoyRevenueGrowthPct ? ` followed by a +${next.yoyRevenueGrowthPct.toFixed(0)}% rebound in FY ${next.financialYear}` : ''}. Yet the net profit margin stays nearly constant (${marginPrev?.toFixed(2)}% → ${marginCurr?.toFixed(2)}%${marginNext !== null ? ` → ${marginNext.toFixed(2)}%` : ''})${marginStablePrev && marginStableNext ? '' : ' (check margin note)'}. If the source unit were actually "crores", ${curr.record.originalRevenue} Cr would sit cleanly between FY ${prev.financialYear} and FY ${next?.financialYear ?? 'next year'}. This is a suspected reporting error — NOT conclusively verified without source PDF/AOC-4 confirmation.`
          : `Revenue dropped ${curr.yoyRevenueGrowthPct.toFixed(2)}% YoY in FY ${curr.financialYear}. Investigate whether this reflects an actual business contraction or a filing error.`,
        recommendedHandling:
          'Do NOT overwrite or replace the reported value or unit. Keep 8.91 lakhs (₹8,91,000) as reported, prominently flag the record in charts and KPIs, and optionally offer a clearly labeled illustrative "what-if unit check" in the UI only if explicitly separated from reported data.',
      });
    } else if (isExtremeJump && (!prev || prev.yoyRevenueGrowthPct === null || prev.yoyRevenueGrowthPct >= SUSPICIOUS_REVENUE_DROP_PCT)) {
      issues.push({
        id: nextId(),
        title: `Extreme revenue jump in FY ${curr.financialYear} (${curr.record.id})`,
        category: 'suspicious-movement',
        severity: 'high',
        verification: 'suspicious',
        affectedFilingIds: [prev.record.id, curr.record.id],
        affectedRowIndices: [prev.record.rowIndex, curr.record.rowIndex],
        affectedFinancialYears: [prev.financialYear, curr.financialYear],
        originalValues: {
          prevRevenueInr: prev.revenueInr,
          currRevenueInr: curr.revenueInr,
          yoyGrowthPct: curr.yoyRevenueGrowthPct,
        },
        explanation: `Reported revenue jumped +${curr.yoyRevenueGrowthPct.toFixed(2)}% YoY from ${formatInr(prev.revenueInr, 'lakhs')} to ${formatInr(curr.revenueInr, 'lakhs')}.`,
        recommendedHandling:
          'Verify unit labels and base-year values against original filings before citing this growth rate.',
      });
    }
  }

  // 8. Loan registration & repayment chronology
  const loansByKey = new Map<string, LoanSummaryEvent[]>();
  for (const event of ctx.loanEvents) {
    const key = `${event.lender.toLowerCase()}::${event.amountInr}`;
    const list = loansByKey.get(key) ?? [];
    list.push(event);
    loansByKey.set(key, list);
  }
  for (const events of loansByKey.values()) {
    const registered = events.filter((e) => e.form === 'Loan registered' && e.dateIso !== null);
    const repaid = events.filter((e) => e.form === 'Loan repaid' && e.dateIso !== null);
    if (registered.length === 1 && repaid.length === 1) {
      const reg = registered[0];
      const rep = repaid[0];
      const gapDays = diffDaysIso(reg.dateIso!, rep.dateIso!);
      if (gapDays !== null && gapDays < 0) {
        const idOrderSuggestsLater =
          reg.idSequenceNumber !== null &&
          rep.idSequenceNumber !== null &&
          rep.idSequenceNumber > reg.idSequenceNumber;
        issues.push({
          id: nextId(),
          title: `Loan repayment date precedes loan registration (${rep.filingId} vs ${reg.filingId})`,
          category: 'chronology',
          severity: 'high',
          verification: 'suspicious',
          affectedFilingIds: [reg.filingId, rep.filingId],
          affectedRowIndices: ctx.normalizedFilings
            .filter((f) => f.id === reg.filingId || f.id === rep.filingId)
            .map((f) => f.rowIndex),
          affectedFinancialYears: [],
          originalValues: {
            registered: {
              id: reg.filingId,
              filed: reg.filedOriginal,
              lender: reg.lender,
              amountInr: reg.amountInr,
            },
            repaid: {
              id: rep.filingId,
              filed: rep.filedOriginal,
              lender: rep.lender,
              amountInr: rep.amountInr,
            },
            daysDifference: gapDays,
          },
          explanation: `${rep.filingId} ("Loan repaid", ${rep.lender}, ${formatInr(rep.amountInr, 'crores')}) is dated ${rep.dateIso}, which is ${Math.abs(gapDays)} days BEFORE ${reg.filingId} ("Loan registered", ${reg.lender}, ${formatInr(reg.amountInr, 'crores')}) dated ${reg.dateIso}.${idOrderSuggestsLater ? ` However, the filing ID sequence places ${rep.filingId} after ${reg.filingId} (and in the raw array between late 2022 and late 2023), suggesting either a mis-entered date on ${rep.filingId} or an unrelated earlier loan whose registration is absent.` : ''}`,
          recommendedHandling:
            'Preserve both dates verbatim. Do not guess or rewrite the repayment year. Show a chronology warning badge wherever loan events appear on the timeline.',
        });
      }
    }
  }

  // 9. Raw array chronological disorder
  for (let i = 1; i < ctx.normalizedFilings.length; i += 1) {
    const prev = ctx.normalizedFilings[i - 1];
    const curr = ctx.normalizedFilings[i];
    if (prev.filedNormalized.isoDate && curr.filedNormalized.isoDate) {
      if (curr.filedNormalized.isoDate < prev.filedNormalized.isoDate) {
        issues.push({
          id: nextId(),
          title: `Out-of-order filing date in source array (${prev.id} → ${curr.id})`,
          category: 'array-order',
          severity: 'low',
          verification: 'confirmed',
          affectedFilingIds: [prev.id, curr.id],
          affectedRowIndices: [prev.rowIndex, curr.rowIndex],
          affectedFinancialYears: [prev.financialYear, curr.financialYear].filter(
            (v): v is string => v !== null,
          ),
          originalValues: {
            previousRow: { id: prev.id, form: prev.form, filed: prev.filedOriginal, rowIndex: prev.rowIndex },
            currentRow: { id: curr.id, form: curr.form, filed: curr.filedOriginal, rowIndex: curr.rowIndex },
          },
          explanation: `Row ${curr.rowIndex} (${curr.id}, ${curr.filedNormalized.isoDate}) appears after row ${prev.rowIndex} (${prev.id}, ${prev.filedNormalized.isoDate}) in filings.json despite having an earlier filing date.`,
          recommendedHandling:
            'Sort explicitly by normalized ISO date when building timeline views while keeping original rowIndex accessible for audit inspection.',
        });
      }
    }
  }

  // 10. Late Accounts filings (contextual timing observation)
  for (const acc of primaryAccounts) {
    if (!acc.isRevised && acc.daysAfterFyEnd !== null && acc.daysAfterFyEnd > LATE_FILING_THRESHOLD_DAYS) {
      issues.push({
        id: nextId(),
        title: `Later-than-usual Accounts filing date for FY ${acc.financialYear} (${acc.id})`,
        category: 'chronology',
        severity: 'info',
        verification: 'contextual',
        affectedFilingIds: [acc.id],
        affectedRowIndices: [acc.rowIndex],
        affectedFinancialYears: acc.financialYear ? [acc.financialYear] : [],
        originalValues: {
          filed: acc.filedOriginal,
          daysAfterFyEnd: acc.daysAfterFyEnd,
        },
        explanation: `FY ${acc.financialYear} Accounts were filed on ${acc.filedNormalized.isoDate} (${acc.daysAfterFyEnd} days after March 31, compared to the usual ~210–213 days in late October).${acc.financialYear === '2019-20' ? ' Note that FY 2019-20 overlapped with COVID-19 disruptions when statutory filing extensions were broadly granted in India; treat as timing context rather than wrongdoing.' : ''}`,
        recommendedHandling:
          'Display neutrally on the timeline as a later-than-typical filing date without implying non-compliance.',
      });
    }
  }

  // 11. Missing Annual return filings across the company's active FY span
  if (ctx.annualReturnFinancialYearsMissing.length > 0) {
    issues.push({
      id: nextId(),
      title: `Missing Annual return filings for ${ctx.annualReturnFinancialYearsMissing.length} financial year(s)`,
      category: 'filing-gap',
      severity: 'medium',
      verification: 'confirmed',
      affectedFilingIds: [],
      affectedRowIndices: [],
      affectedFinancialYears: [...ctx.annualReturnFinancialYearsMissing],
      originalValues: {
        presentYears: ctx.annualFinancials
          .filter((r) => r.annualReturnFilingId !== null)
          .map((r) => r.financialYear),
        missingYears: ctx.annualReturnFinancialYearsMissing,
      },
      explanation: `Annual return records (with shareholder counts) are absent for FY ${ctx.annualReturnFinancialYearsMissing.join(', ')}. As a result, the exact year shareholder count moved from 2 (FY 2017-18) to 5 (FY 2022-23) cannot be confirmed solely from Annual returns.`,
      recommendedHandling:
        'Do not interpolate shareholder counts for missing years; display only reported Annual return points.',
    });
  }

  // 12. Negative-profit years (business performance context, NOT a data error)
  const lossRows = ctx.annualFinancials.filter((r) => r.isLossYear && r.record);
  if (lossRows.length > 0) {
    issues.push({
      id: nextId(),
      title: `Negative-profit (loss) year(s): ${lossRows.map((r) => `FY ${r.financialYear}`).join(', ')}`,
      category: 'business-event',
      severity: 'info',
      verification: 'contextual',
      affectedFilingIds: lossRows.map((r) => r.record!.id),
      affectedRowIndices: lossRows.map((r) => r.record!.rowIndex),
      affectedFinancialYears: lossRows.map((r) => r.financialYear),
      originalValues: Object.fromEntries(
        lossRows.map((r) => [
          r.financialYear,
          {
            id: r.record!.id,
            revenueInr: r.revenueInr,
            profitInr: r.profitInr,
            profitMarginPct: r.profitMarginPct,
          },
        ]),
      ),
      explanation: `Reported profit was negative in ${lossRows
        .map((r) => `FY ${r.financialYear} (${formatInr(r.profitInr, 'lakhs')}, margin ${r.profitMarginPct?.toFixed(2)}%)`)
        .join(' and ')}. These are normal business/economic observations rather than data-quality errors.`,
      recommendedHandling:
        'Highlight clearly in profitability visuals and narrative as loss-making periods, separate from data-quality defects.',
    });
  }

  // 13. Share allotment implied valuation vs initial capital context
  for (const allot of ctx.capital.allotmentEvents) {
    if (ctx.capital.initialCapitalInr !== null && allot.raisedInr > ctx.capital.initialCapitalInr * 10) {
      issues.push({
        id: nextId(),
        title: `Share allotment ${allot.filingId} lacks face value / pre-allotment share count`,
        category: 'business-event',
        severity: 'info',
        verification: 'contextual',
        affectedFilingIds: [allot.filingId],
        affectedRowIndices: ctx.normalizedFilings
          .filter((f) => f.id === allot.filingId)
          .map((f) => f.rowIndex),
        affectedFinancialYears: [],
        originalValues: {
          shares: allot.shares,
          raisedInr: allot.raisedInr,
          impliedPricePerShareInr: allot.impliedPricePerShareInr,
          incorporationCapitalInr: ctx.capital.initialCapitalInr,
        },
        explanation: `${allot.filingId} raised ${formatInr(allot.raisedInr, 'lakhs')} across ${allot.shares.toLocaleString('en-IN')} shares (implied issue price ${formatInr(allot.impliedPricePerShareInr, 'full')}/share). Because Incorporation does not specify share count or face value, equity dilution and share premium cannot be derived without inventing missing data.`,
        recommendedHandling:
          'Report only total amount raised, share count, and implied issue price; do not fabricate face value or ownership percentages.',
      });
    }
  }

  return issues;
}
