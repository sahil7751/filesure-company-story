import { describe, expect, it } from 'vitest';
import { convertToInr, formatInr, getUnitMultiplier, UNIT_MULTIPLIERS } from '@/lib/units';

describe('financial unit conversion', () => {
  it('exposes explicit INR multipliers', () => {
    expect(UNIT_MULTIPLIERS.rupees).toBe(1);
    expect(UNIT_MULTIPLIERS.lakhs).toBe(100_000);
    expect(UNIT_MULTIPLIERS.crores).toBe(10_000_000);
    expect(getUnitMultiplier('unknown')).toBeNull();
  });

  it('converts rupees, lakhs, and crores without floating-point drift', () => {
    expect(convertToInr(1840000, 'rupees')).toBe(1_840_000);
    expect(convertToInr(-310000, 'rupees')).toBe(-310_000);
    // Known IEEE-754 traps: 4.1 * 100000 = 409999.99999999994; 1124.6 * 100000 = 112459999.99999999
    expect(convertToInr(4.1, 'lakhs')).toBe(410_000);
    expect(convertToInr(1124.6, 'lakhs')).toBe(112_460_000);
    expect(convertToInr(8.91, 'lakhs')).toBe(891_000);
    expect(convertToInr(0.77, 'lakhs')).toBe(77_000);
    expect(convertToInr(6.38, 'crores')).toBe(63_800_000);
    expect(convertToInr(0.54, 'crores')).toBe(5_400_000);
    expect(convertToInr(0, 'crores')).toBe(0);
    expect(convertToInr(-22.6, 'lakhs')).toBe(-2_260_000);
  });

  it('preserves precision for sub-rupee decimals without rounding', () => {
    expect(convertToInr(1.234567, 'lakhs')).toBe(123_456.7);
  });

  it('returns null for missing, non-finite, or unknown units', () => {
    expect(convertToInr(null, 'lakhs')).toBeNull();
    expect(convertToInr(undefined, 'lakhs')).toBeNull();
    expect(convertToInr(Number.NaN, 'lakhs')).toBeNull();
    expect(convertToInr(Number.POSITIVE_INFINITY, 'crores')).toBeNull();
    expect(convertToInr(100, 'millions')).toBeNull();
    expect(convertToInr(100, null)).toBeNull();
  });

  it('formats INR for display without mutating underlying numbers', () => {
    expect(formatInr(112_460_000, 'full')).toBe('₹11,24,60,000');
    expect(formatInr(63_800_000, 'crores')).toBe('₹6.38 Cr');
    expect(formatInr(-2_260_000, 'lakhs')).toBe('-₹22.60 L');
    expect(formatInr(null)).toBe('N/A');
  });
});
