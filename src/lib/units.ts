import type { FinancialUnit } from '@/types/filings';

export const UNIT_MULTIPLIERS: Record<FinancialUnit, number> = {
  rupees: 1,
  lakhs: 100000,
  crores: 10000000,
};

const UNIT_EXPONENTS: Record<FinancialUnit, number> = {
  rupees: 0,
  lakhs: 5,
  crores: 7,
};

export function isFinancialUnit(value: unknown): value is FinancialUnit {
  return value === 'rupees' || value === 'lakhs' || value === 'crores';
}

export function getUnitMultiplier(unit: unknown): number | null {
  if (!isFinancialUnit(unit)) {
    return null;
  }
  return UNIT_MULTIPLIERS[unit];
}

/**
 * Scales a numeric value by 10^exponent using decimal string manipulation
 * so values like 4.1 lakhs become exactly 410000 instead of 409999.99999999994.
 * Never rounds intermediate or output values.
 */
function scaleByPowerOfTenExact(value: number, exponent: number): number {
  if (value === 0) return 0;

  const isNegative = value < 0;
  const absStr = Math.abs(value).toString();

  let digits: string;
  let decimalPlaces: number;

  if (absStr.includes('e') || absStr.includes('E')) {
    const [mantissa, expPart] = absStr.split(/[eE]/);
    const parsedExp = Number.parseInt(expPart, 10);
    const dotIndex = mantissa.indexOf('.');
    const mantissaDigits = dotIndex === -1 ? mantissa : mantissa.replace('.', '');
    const mantissaDecimals = dotIndex === -1 ? 0 : mantissa.length - dotIndex - 1;
    digits = mantissaDigits;
    decimalPlaces = mantissaDecimals - parsedExp;
  } else {
    const dotIndex = absStr.indexOf('.');
    digits = dotIndex === -1 ? absStr : absStr.replace('.', '');
    decimalPlaces = dotIndex === -1 ? 0 : absStr.length - dotIndex - 1;
  }

  const netShift = exponent - decimalPlaces;
  let resultStr: string;

  if (netShift >= 0) {
    resultStr = digits + '0'.repeat(netShift);
  } else {
    const splitPos = digits.length + netShift;
    if (splitPos > 0) {
      resultStr = `${digits.slice(0, splitPos)}.${digits.slice(splitPos)}`;
    } else {
      resultStr = `0.${'0'.repeat(-splitPos)}${digits}`;
    }
  }

  const numeric = Number(isNegative ? `-${resultStr}` : resultStr);
  return Object.is(numeric, -0) ? 0 : numeric;
}

/**
 * Converts a raw financial amount into exact INR using explicit unit mappings.
 * Returns null if value or unit is missing, non-finite, or unrecognized.
 */
export function convertToInr(value: unknown, unit: unknown): number | null {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return null;
  }
  if (!isFinancialUnit(unit)) {
    return null;
  }
  return scaleByPowerOfTenExact(value, UNIT_EXPONENTS[unit]);
}

export type InrDisplayStyle = 'full' | 'compact' | 'lakhs' | 'crores';

/**
 * Display-only formatter. Never use formatted output inside calculations.
 */
export function formatInr(valueInr: number | null, style: InrDisplayStyle = 'full'): string {
  if (valueInr === null || !Number.isFinite(valueInr)) {
    return 'N/A';
  }

  const sign = valueInr < 0 ? '-' : '';
  const abs = Math.abs(valueInr);

  if (style === 'full') {
    const formatted = new Intl.NumberFormat('en-IN', {
      maximumFractionDigits: 2,
    }).format(abs);
    return `${sign}₹${formatted}`;
  }

  if (style === 'crores') {
    const formatted = new Intl.NumberFormat('en-IN', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(abs / UNIT_MULTIPLIERS.crores);
    return `${sign}₹${formatted} Cr`;
  }

  if (style === 'lakhs') {
    const formatted = new Intl.NumberFormat('en-IN', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(abs / UNIT_MULTIPLIERS.lakhs);
    return `${sign}₹${formatted} L`;
  }

  if (abs >= UNIT_MULTIPLIERS.crores) {
    return `${sign}₹${(abs / UNIT_MULTIPLIERS.crores).toFixed(2)} Cr`;
  }
  if (abs >= UNIT_MULTIPLIERS.lakhs) {
    return `${sign}₹${(abs / UNIT_MULTIPLIERS.lakhs).toFixed(2)} L`;
  }
  return `${sign}₹${new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2 }).format(abs)}`;
}
