import { computeWorkingCapital } from '@/src/core/engine/workingCapital';

describe('computeWorkingCapital', () => {
  it('computes AR AP inventory and VAT settlement', () => {
    const result = computeWorkingCapital(
      { stockDays: 30, safetyStockDays: 10, badDebtAllowance: 0.02, vatSettlementPeriod: 'quarterly' },
      2,
      [1000, 1000, 1000],
      [300, 300, 300],
      { p30: 100, p60: 50, p90: 20 },
      { p30: 80, p60: 40, p90: 10 },
      [220, 220, 220],
      [100, 100],
    );
    expect(result.accountsReceivable).toBeCloseTo((170 * 0.98), 6);
    expect(result.accountsPayable).toBe(130);
    expect(result.inventory).toBeGreaterThan(0);
    expect(result.vatCashPayment).toBeGreaterThan(0);
  });
});
