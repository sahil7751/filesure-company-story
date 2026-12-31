import type { NormalizedDate } from '@/types/filings';

const ISO_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const DMY_SLASH_RE = /^(\d{2})\/(\d{2})\/(\d{4})$/;
const FY_RE = /^(\d{4})-(\d{2})$/;
const MS_PER_DAY = 86_400_000;

function toValidUtcDate(year: number, month: number, day: number): { isoDate: string; timestampUtc: number } | null {
  if (year < 1900 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) {
    return null;
  }
  const timestampUtc = Date.UTC(year, month - 1, day);
  const check = new Date(timestampUtc);
  if (
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() !== month - 1 ||
    check.getUTCDate() !== day
  ) {
    return null;
  }
  const isoDate = `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  return { isoDate, timestampUtc };
}

export function normalizeDate(raw: unknown): NormalizedDate {
  if (typeof raw !== 'string' || raw.trim() === '') {
    return {
      original: typeof raw === 'string' ? raw : String(raw ?? ''),
      isoDate: null,
      format: 'missing',
      isValid: false,
      timestampUtc: null,
      error: 'Date value is missing or empty.',
    };
  }

  const trimmed = raw.trim();

  const isoMatch = ISO_DATE_RE.exec(trimmed);
  if (isoMatch) {
    const year = Number.parseInt(isoMatch[1], 10);
    const month = Number.parseInt(isoMatch[2], 10);
    const day = Number.parseInt(isoMatch[3], 10);
    const parsed = toValidUtcDate(year, month, day);
    if (!parsed) {
      return {
        original: raw,
        isoDate: null,
        format: 'invalid',
        isValid: false,
        timestampUtc: null,
        error: `Calendar date "${trimmed}" does not exist.`,
      };
    }
    return {
      original: raw,
      isoDate: parsed.isoDate,
      format: 'iso',
      isValid: true,
      timestampUtc: parsed.timestampUtc,
      error: null,
    };
  }

  const dmyMatch = DMY_SLASH_RE.exec(trimmed);
  if (dmyMatch) {
    const day = Number.parseInt(dmyMatch[1], 10);
    const month = Number.parseInt(dmyMatch[2], 10);
    const year = Number.parseInt(dmyMatch[3], 10);
    const parsed = toValidUtcDate(year, month, day);
    if (!parsed) {
      return {
        original: raw,
        isoDate: null,
        format: 'invalid',
        isValid: false,
        timestampUtc: null,
        error: `DD/MM/YYYY calendar date "${trimmed}" does not exist.`,
      };
    }
    return {
      original: raw,
      isoDate: parsed.isoDate,
      format: 'dmy-slash',
      isValid: true,
      timestampUtc: parsed.timestampUtc,
      error: null,
    };
  }

  return {
    original: raw,
    isoDate: null,
    format: 'invalid',
    isValid: false,
    timestampUtc: null,
    error: `Unrecognized date format "${trimmed}". Expected YYYY-MM-DD or DD/MM/YYYY.`,
  };
}

export function parseFinancialYearStart(fy: unknown): number | null {
  if (typeof fy !== 'string') return null;
  const match = FY_RE.exec(fy.trim());
  if (!match) return null;
  const startYear = Number.parseInt(match[1], 10);
  const endSuffix = Number.parseInt(match[2], 10);
  if ((startYear + 1) % 100 !== endSuffix) {
    return null;
  }
  return startYear;
}

export function isValidFinancialYear(fy: unknown): fy is string {
  return parseFinancialYearStart(fy) !== null;
}

export function formatFinancialYear(startYear: number): string {
  const endSuffix = String((startYear + 1) % 100).padStart(2, '0');
  return `${startYear}-${endSuffix}`;
}

export function getFinancialYearEndIso(fy: string): string | null {
  const startYear = parseFinancialYearStart(fy);
  if (startYear === null) return null;
  return `${startYear + 1}-03-31`;
}

export function diffDaysIso(fromIso: string, toIso: string): number | null {
  const from = normalizeDate(fromIso);
  const to = normalizeDate(toIso);
  if (!from.isValid || !to.isValid || from.timestampUtc === null || to.timestampUtc === null) {
    return null;
  }
  return Math.round((to.timestampUtc - from.timestampUtc) / MS_PER_DAY);
}

export function enumerateFinancialYears(startFy: string, endFy: string): string[] {
  const start = parseFinancialYearStart(startFy);
  const end = parseFinancialYearStart(endFy);
  if (start === null || end === null || end < start) {
    return [];
  }
  const result: string[] = [];
  for (let y = start; y <= end; y += 1) {
    result.push(formatFinancialYear(y));
  }
  return result;
}

export function isAdjacentFinancialYear(previousFy: string, currentFy: string): boolean {
  const prev = parseFinancialYearStart(previousFy);
  const curr = parseFinancialYearStart(currentFy);
  if (prev === null || curr === null) return false;
  return curr - prev === 1;
}

export function parseFilingIdSequence(id: string): number | null {
  const match = /^[A-Za-z]+(\d+)$/.exec(id.trim());
  if (!match) return null;
  return Number.parseInt(match[1], 10);
}
