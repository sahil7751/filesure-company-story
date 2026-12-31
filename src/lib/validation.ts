import { isValidFinancialYear, normalizeDate } from '@/lib/dates';
import { isFinancialUnit } from '@/lib/units';
import type { FilingFormType, RawFiling } from '@/types/filings';

export const KNOWN_FILING_FORMS: ReadonlySet<FilingFormType> = new Set<FilingFormType>([
  'Incorporation',
  'Accounts',
  'Annual return',
  'Share allotment',
  'Loan registered',
  'Director left',
  'Director joined',
  'Loan repaid',
]);

export function isKnownFilingForm(form: string): form is FilingFormType {
  return KNOWN_FILING_FORMS.has(form as FilingFormType);
}

export function validateRawFiling(raw: RawFiling): string[] {
  const errors: string[] = [];

  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return ['Filing entry is not a valid JSON object.'];
  }

  if (typeof raw.id !== 'string' || raw.id.trim() === '') {
    errors.push('Missing or empty filing ID.');
  }

  if (typeof raw.form !== 'string' || raw.form.trim() === '') {
    errors.push('Missing or empty filing form type.');
  } else if (!isKnownFilingForm(raw.form)) {
    errors.push(`Unrecognized filing form type "${raw.form}".`);
  }

  const parsedDate = normalizeDate(raw.filed);
  if (!parsedDate.isValid && parsedDate.error) {
    errors.push(parsedDate.error);
  }

  if (raw.form === 'Accounts') {
    if (!isValidFinancialYear(raw.financial_year)) {
      errors.push(`Invalid or missing financial_year "${String(raw.financial_year)}" on Accounts filing.`);
    }
    if (!isFinancialUnit(raw.unit)) {
      errors.push(`Invalid or missing financial unit "${String(raw.unit)}" on Accounts filing.`);
    }
    if (typeof raw.revenue !== 'number' || !Number.isFinite(raw.revenue)) {
      errors.push('Missing or non-numeric revenue on Accounts filing.');
    }
    if (typeof raw.profit !== 'number' || !Number.isFinite(raw.profit)) {
      errors.push('Missing or non-numeric profit on Accounts filing.');
    }
  } else if (raw.form === 'Annual return') {
    if (!isValidFinancialYear(raw.financial_year)) {
      errors.push(`Invalid or missing financial_year "${String(raw.financial_year)}" on Annual return.`);
    }
    if (typeof raw.shareholders !== 'number' || !Number.isFinite(raw.shareholders) || raw.shareholders < 0) {
      errors.push('Missing or invalid shareholders count on Annual return.');
    }
  } else if (raw.form === 'Incorporation') {
    if (!Array.isArray(raw.directors) || raw.directors.length === 0) {
      errors.push('Incorporation filing is missing initial directors list.');
    }
    if (typeof raw.capital_inr !== 'number' || !Number.isFinite(raw.capital_inr) || raw.capital_inr < 0) {
      errors.push('Incorporation filing has missing or invalid capital_inr.');
    }
  } else if (raw.form === 'Share allotment') {
    if (typeof raw.shares !== 'number' || !Number.isFinite(raw.shares) || raw.shares <= 0) {
      errors.push('Share allotment has missing or invalid shares count.');
    }
    if (typeof raw.raised_inr !== 'number' || !Number.isFinite(raw.raised_inr) || raw.raised_inr < 0) {
      errors.push('Share allotment has missing or invalid raised_inr.');
    }
  } else if (raw.form === 'Loan registered' || raw.form === 'Loan repaid') {
    if (typeof raw.lender !== 'string' || raw.lender.trim() === '') {
      errors.push(`${raw.form} is missing lender name.`);
    }
    if (typeof raw.amount_inr !== 'number' || !Number.isFinite(raw.amount_inr) || raw.amount_inr <= 0) {
      errors.push(`${raw.form} has missing or invalid amount_inr.`);
    }
  } else if (raw.form === 'Director left' || raw.form === 'Director joined') {
    if (typeof raw.name !== 'string' || raw.name.trim() === '') {
      errors.push(`${raw.form} is missing director name.`);
    }
  }

  return errors;
}
