import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { normalizeDataset } from '@/lib/normalizeFilings';
import type { RawDataset } from '@/types/filings';

function loadActualDataset(): RawDataset {
  const filePath = path.resolve(process.cwd(), 'public/data/filings.json');
  return JSON.parse(fs.readFileSync(filePath, 'utf8')) as RawDataset;
}

describe('normalizeDataset — real Tarangini dataset', () => {
  const dataset = loadActualDataset();
  const summary = normalizeDataset(dataset);

  it('produces accurate dataset inventory counts', () => {
    expect(summary.inventory.company).toBe('Tarangini Packaging Private Limited');
    expect(summary.inventory.totalRawRecords).toBe(19);
    expect(summary.inventory.uniqueFilingIds).toBe(18);
    expect(summary.inventory.duplicateRecordCount).toBe(1);
    expect(summary.inventory.supersededRecordCount).toBe(1);
    expect(summary.inventory.invalidRecordCount).toBe(0);
    expect(Object.keys(summary.inventory.formCounts)).toHaveLength(8);
  });

  it('deduplicates S1081 keeping the ISO-dated copy as primary and preserving the DD/MM/YYYY copy', () => {
    const s1081Records = summary.normalizedFilings.filter((f) => f.id === 'S1081');
    expect(s1081Records).toHaveLength(2);
    const primary = s1081Records.find((f) => f.status === 'primary');
    const duplicate = s1081Records.find((f) => f.status === 'duplicate');
    expect(primary?.filedOriginal).toBe('2019-10-29');
    expect(duplicate?.filedOriginal).toBe('29/10/2019');
    expect(duplicate?.filedNormalized.isoDate).toBe('2019-10-29');
  });

  it('selects revised filing S1171 for FY 2021-22 and preserves S1166 as superseded without summing', () => {
    const fy2122 = summary.annualFinancials.find((r) => r.financialYear === '2021-22');
    expect(fy2122).toBeDefined();
    expect(fy2122?.record?.id).toBe('S1171');
    expect(fy2122?.revenueInr).toBe(41_290_000);
    expect(fy2122?.profitInr).toBe(2_980_000);
    expect(fy2122?.supersededRecords.map((r) => r.id)).toEqual(['S1166']);
  });

  it('identifies missing FY 2020-21 and blocks YoY growth calculation across the gap', () => {
    expect(summary.inventory.accountsFinancialYearsMissing).toEqual(['2020-21']);
    const fy2021 = summary.annualFinancials.find((r) => r.financialYear === '2020-21');
    const fy2122 = summary.annualFinancials.find((r) => r.financialYear === '2021-22');
    expect(fy2021?.isMissing).toBe(true);
    expect(fy2021?.revenueInr).toBeNull();
    expect(fy2122?.yoyRevenueGrowthPct).toBeNull();
    expect(fy2122?.yoyRevenueChangeInr).toBeNull();
    expect(fy2122?.yoyComparisonBlockedReason).toContain('2020-21');
  });

  it('calculates exact unrounded profit margins and valid adjacent YoY revenue growth', () => {
    const fy1718 = summary.annualFinancials.find((r) => r.financialYear === '2017-18');
    const fy1819 = summary.annualFinancials.find((r) => r.financialYear === '2018-19');
    const fy1920 = summary.annualFinancials.find((r) => r.financialYear === '2019-20');
    const fy2223 = summary.annualFinancials.find((r) => r.financialYear === '2022-23');
    const fy2324 = summary.annualFinancials.find((r) => r.financialYear === '2023-24');
    const fy2425 = summary.annualFinancials.find((r) => r.financialYear === '2024-25');

    // Exact unrounded margins
    expect(fy1819?.profitMarginPct).toBeCloseTo((1_820_000 / 21_470_000) * 100, 10);
    expect(fy2223?.profitMarginPct).toBeCloseTo((5_400_000 / 63_800_000) * 100, 10);
    expect(fy2324?.profitMarginPct).toBeCloseTo((77_000 / 891_000) * 100, 10);
    expect(fy2425?.profitMarginPct).toBeCloseTo((10_230_000 / 112_460_000) * 100, 10);

    // Adjacent YoY revenue growth
    expect(fy1819?.yoyRevenueGrowthPct).toBeCloseTo(((21_470_000 - 9_640_000) / 9_640_000) * 100, 10);
    expect(fy1920?.yoyRevenueGrowthPct).toBeCloseTo(((19_830_000 - 21_470_000) / 21_470_000) * 100, 10);
    // Prior year profit negative -> absolute change kept, percentage suppressed
    expect(fy1718?.yoyProfitChangeInr).toBe(720_000);
    expect(fy1718?.yoyProfitGrowthPct).toBeNull();
    expect(fy1718?.yoyProfitGrowthBlockedReason).toBeTruthy();

    // Loss years
    expect(summary.inventory.negativeProfitYears).toEqual(['2016-17', '2019-20']);
  });

  it('never silently overwrites suspicious S1239 (8.91 lakhs) and flags it as suspicious', () => {
    const fy2324 = summary.annualFinancials.find((r) => r.financialYear === '2023-24');
    expect(fy2324?.record?.originalUnit).toBe('lakhs');
    expect(fy2324?.revenueInr).toBe(891_000);
    expect(fy2324?.profitInr).toBe(77_000);

    const issue = summary.issues.find(
      (i) => i.category === 'suspicious-movement' && i.affectedFilingIds.includes('S1239'),
    );
    expect(issue).toBeDefined();
    expect(issue?.severity).toBe('critical');
    expect(issue?.verification).toBe('suspicious');
  });

  it('flags loan repayment preceding loan registration without mutating dates', () => {
    const rep = summary.loanEvents.find((e) => e.filingId === 'S1190');
    expect(rep?.dateIso).toBe('2019-06-30');
    const issue = summary.issues.find(
      (i) => i.category === 'chronology' && i.affectedFilingIds.includes('S1190'),
    );
    expect(issue).toBeDefined();
    expect(issue?.severity).toBe('high');
    expect(issue?.verification).toBe('suspicious');
  });

  it('tracks director turnover accurately in chronological order', () => {
    expect(summary.currentDirectors).toEqual(['Meera Joshi', 'Farah Khan']);
  });
});

describe('normalizeDataset — synthetic edge cases & invalid records', () => {
  it('flags invalid dates, missing revenue/profit, unknown units, and conflicting duplicate IDs without dropping them', () => {
    const synthetic: RawDataset = {
      note: 'Synthetic unit test fixture',
      company: 'Test Co Pvt Ltd',
      filings: [
        {
          id: 'T1',
          form: 'Accounts',
          filed: '2022-02-30',
          financial_year: '2020-21',
          unit: 'lakhs',
          revenue: null,
          profit: 5,
        },
        {
          id: 'T2',
          form: 'Accounts',
          filed: '2023-10-15',
          financial_year: '2022-23',
          unit: 'millions',
          revenue: 10,
          profit: null,
        },
        {
          id: 'T3',
          form: 'Accounts',
          filed: '2024-10-15',
          financial_year: '2023-24',
          unit: 'lakhs',
          revenue: 100,
          profit: 10,
        },
        {
          id: 'T3',
          form: 'Accounts',
          filed: '2024-10-15',
          financial_year: '2023-24',
          unit: 'lakhs',
          revenue: 120,
          profit: 12,
        },
      ],
    };

    const summary = normalizeDataset(synthetic);
    expect(summary.inventory.totalRawRecords).toBe(4);
    expect(summary.inventory.invalidRecordCount).toBe(2);

    const invalidT1 = summary.normalizedFilings.find((f) => f.id === 'T1');
    expect(invalidT1?.status).toBe('invalid');
    expect(invalidT1?.validationErrors.length).toBeGreaterThanOrEqual(2);

    const conflictIssue = summary.issues.find(
      (i) => i.category === 'duplicate' && i.affectedFilingIds.includes('T3'),
    );
    expect(conflictIssue?.severity).toBe('critical');
    expect(conflictIssue?.verification).toBe('confirmed');
  });

  it('picks latest revised Accounts when multiple revisions exist on the same date', () => {
    const synthetic: RawDataset = {
      note: 'Synthetic revision fixture',
      company: 'Revision Co',
      filings: [
        {
          id: 'R1',
          form: 'Accounts',
          filed: '2023-10-20',
          financial_year: '2022-23',
          unit: 'lakhs',
          revenue: 100,
          profit: 10,
        },
        {
          id: 'R2',
          form: 'Accounts',
          filed: '2023-10-20',
          financial_year: '2022-23',
          unit: 'lakhs',
          revenue: 110,
          profit: 12,
          note: 'Revised',
        },
      ],
    };

    const summary = normalizeDataset(synthetic);
    const fy = summary.annualFinancials.find((r) => r.financialYear === '2022-23');
    expect(fy?.record?.id).toBe('R2');
    expect(fy?.supersededRecords.map((r) => r.id)).toEqual(['R1']);
  });

  it('handles non-object entries in filings array safely without crashing', () => {
    const synthetic = {
      note: 'Malformed array elements fixture',
      company: 'Guard Co',
      filings: [null, undefined, 123, {}],
    } as unknown as RawDataset;

    const summary = normalizeDataset(synthetic);
    expect(summary.inventory.totalRawRecords).toBe(4);
    expect(summary.inventory.invalidRecordCount).toBe(4);
    expect(summary.issues.length).toBeGreaterThanOrEqual(4);
  });
});
