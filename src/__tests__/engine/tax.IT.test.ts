import { computeItalianTax } from '@/src/core/engine/tax/IT';
import type { TaxConfig } from '@/src/core/types';

const taxConfig: TaxConfig = {
  regime: 'ordinario',
  corporateTaxRate: 0.24,
  additionalLevyRate: 0.039,
  lossCarryForwardEnabled: true,
  lossCarryForwardCap: 0.8,
  taxPaymentMonths: [6, 11],
  forfettarioCoefficient: 0.67,
  forfettarioSubstitutiveRate: 0.15,
  forfettarioRevenueThreshold: 85000,
};

describe('computeItalianTax', () => {
  it('ordinario simple IRES', () => {
    const result = computeItalianTax(taxConfig, 100000, 100000, 100000, 0, 0, 0, 0, true);
    expect(result.iresAmount).toBeCloseTo(24000, 6);
  });

  it('loss carry-forward cap at 80%', () => {
    const result = computeItalianTax(taxConfig, 100000, 100000, 100000, 0, 0, 100000, 0, true);
    expect(result.lossUsedThisYear).toBe(80000);
    expect(result.iresBase).toBe(20000);
  });

  it('forfettario computes substitutive tax', () => {
    const result = computeItalianTax({ ...taxConfig, regime: 'forfettario' }, 0, 0, 50000, 0, 0, 0, 0, true);
    expect(result.forfettarioTax).toBeCloseTo(50000 * 0.67 * 0.15, 6);
    expect(result.iresAmount).toBe(0);
  });

  it('forfettario threshold emits warning', () => {
    const result = computeItalianTax({ ...taxConfig, regime: 'forfettario' }, 0, 0, 90000, 0, 0, 0, 0, true);
    expect(result.warnings.length).toBeGreaterThan(0);
    expect(result.forfettarioTax).toBe(0);
  });

  it('cash payments only in June and November', () => {
    const june = computeItalianTax(taxConfig, 100000, 100000, 100000, 0, 0, 0, 5, true);
    const november = computeItalianTax(taxConfig, 100000, 100000, 100000, 0, 0, 0, 10, true);
    const march = computeItalianTax(taxConfig, 100000, 100000, 100000, 0, 0, 0, 2, true);
    expect(june.taxCashPayment).toBeGreaterThan(0);
    expect(november.taxCashPayment).toBeGreaterThan(0);
    expect(march.taxCashPayment).toBe(0);
  });

  it('monthly accrual is spread', () => {
    const result = computeItalianTax(taxConfig, 120000, 120000, 120000, 0, 0, 0, 0, true);
    const total = result.iresAmount + result.irapAmount;
    expect(result.totalTaxAccrued).toBeCloseTo(total / 12, 6);
  });
});
