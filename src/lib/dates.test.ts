import { describe, expect, it } from 'vitest';
import {
  diffDaysIso,
  enumerateFinancialYears,
  getFinancialYearEndIso,
  isAdjacentFinancialYear,
  isValidFinancialYear,
  normalizeDate,
} from '@/lib/dates';

describe('date normalization', () => {
  it('accepts valid ISO YYYY-MM-DD dates', () => {
    const result = normalizeDate('2019-10-29');
    expect(result.isValid).toBe(true);
    expect(result.format).toBe('iso');
    expect(result.isoDate).toBe('2019-10-29');
    expect(result.error).toBeNull();
  });

  it('normalizes valid DD/MM/YYYY dates to ISO while preserving original', () => {
    const result = normalizeDate('29/10/2019');
    expect(result.isValid).toBe(true);
    expect(result.format).toBe('dmy-slash');
    expect(result.isoDate).toBe('2019-10-29');
    expect(result.original).toBe('29/10/2019');
  });

  it('rejects impossible calendar dates and leap-year errors', () => {
    expect(normalizeDate('2021-02-29').isValid).toBe(false);
    expect(normalizeDate('2020-02-29').isValid).toBe(true);
    expect(normalizeDate('32/01/2020').isValid).toBe(false);
    expect(normalizeDate('2022-13-01').isValid).toBe(false);
    expect(normalizeDate('not-a-date').isValid).toBe(false);
    expect(normalizeDate('').format).toBe('missing');
    expect(normalizeDate(null).isValid).toBe(false);
  });

  it('validates and enumerates financial years accurately', () => {
    expect(isValidFinancialYear('2016-17')).toBe(true);
    expect(isValidFinancialYear('2099-00')).toBe(true);
    expect(isValidFinancialYear('2016-18')).toBe(false);
    expect(isValidFinancialYear('invalid')).toBe(false);
    expect(getFinancialYearEndIso('2019-20')).toBe('2020-03-31');
    expect(enumerateFinancialYears('2018-19', '2021-22')).toEqual([
      '2018-19',
      '2019-20',
      '2020-21',
      '2021-22',
    ]);
    expect(isAdjacentFinancialYear('2019-20', '2020-21')).toBe(true);
    expect(isAdjacentFinancialYear('2019-20', '2021-22')).toBe(false);
  });

  it('computes exact UTC day differences', () => {
    expect(diffDaysIso('2020-01-20', '2019-06-30')).toBe(-204);
    expect(diffDaysIso('2020-03-31', '2021-01-12')).toBe(287);
  });
});
