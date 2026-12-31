import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  buildCompanyNarrative,
  formatDisplayDate,
  formatFyLabel,
  formatSignedInr,
  formatSignedPercent,
  getFlaggedUnitIssueForFy,
  getLatestReportedRow,
} from '@/lib/narrative';
import { normalizeDataset } from '@/lib/normalizeFilings';
import type { RawDataset } from '@/types/filings';

function loadActualDataset(): RawDataset {
  const filePath = path.resolve(process.cwd(), 'public/data/filings.json');
  return JSON.parse(fs.readFileSync(filePath, 'utf8')) as RawDataset;
}

describe('narrative & display helpers', () => {
  const summary = normalizeDataset(loadActualDataset());

  it('formats dates, financial years, and signed values cleanly', () => {
    expect(formatDisplayDate('2016-07-11')).toBe('11 Jul 2016');
    expect(formatDisplayDate('29/10/2019')).toBe('29 Oct 2019');
    expect(formatFyLabel('2023-24')).toBe('FY 2023–24');
    expect(formatSignedPercent(54.5168)).toBe('+54.5%');
    expect(formatSignedPercent(-7.6386)).toBe('-7.6%');
    expect(formatSignedPercent(null)).toBe('—');
    expect(formatSignedInr(2_251_000, 'lakhs')).toBe('+₹22.51 L');
  });

  it('returns latest reported non-missing FY row accurately', () => {
    const latest = getLatestReportedRow(summary.annualFinancials);
    expect(latest?.financialYear).toBe('2024-25');
    expect(latest?.record?.id).toBe('S1266');
    expect(latest?.revenueInr).toBe(112_460_000);
    expect(latest?.profitInr).toBe(10_230_000);
  });

  it('builds deterministic narrative containing key facts without fabricating data', () => {
    const sections = buildCompanyNarrative(summary);
    const fullText = sections.map((s) => s.text).join(' ');
    expect(sections.length).toBeGreaterThanOrEqual(5);
    expect(fullText).toContain('11 Jul 2016');
    expect(fullText).toContain('Arvind Rao');
    expect(fullText).toContain('Farah Khan');
    expect(fullText).toContain('S1239');
    expect(fullText).toContain('S1190');
    expect(fullText).toContain('FY 2020–21');
    expect(fullText).toContain('₹11.25 Cr');
    expect(fullText).not.toMatch(/fraud/i);
  });

  it('flags only the actual subject FY (2023-24) for the unit-label mismatch issue', () => {
    expect(getFlaggedUnitIssueForFy(summary.issues, '2022-23')).toBeUndefined();
    expect(getFlaggedUnitIssueForFy(summary.issues, '2023-24')?.id).toBe('DQ-007');
    expect(getFlaggedUnitIssueForFy(summary.issues, '2024-25')).toBeUndefined();
  });
});
