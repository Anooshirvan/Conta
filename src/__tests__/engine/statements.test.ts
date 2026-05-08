import { buildMonthlyStatements } from '@/src/core/engine/statements';
import type { Scenario } from '@/src/core/types';

const scenario: Scenario = {
  id: '77777777-7777-7777-7777-777777777777',
  name: 'Base',
  type: 'base',
  revenueStreams: [
    {
      id: '88888888-7777-7777-7777-777777777777',
      name: 'Sales',
      volumeType: 'units',
      baseVolume: 10,
      basePrice: 100,
      growthRate: 0,
      churnRate: 0,
      vatRate: 0.22,
      paymentTerms: { p0: 1, p30: 0, p60: 0, p90: 0 },
      seasonalityIndex: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
      startMonth: 0,
      active: true,
    },
  ],
  costItems: [],
  personnel: [],
  assets: [],
  workingCapital: { stockDays: 0, safetyStockDays: 0, badDebtAllowance: 0, vatSettlementPeriod: 'monthly' },
  loans: [
    {
      id: '99999999-7777-7777-7777-777777777777',
      name: 'Loan',
      principal: 1000,
      annualInterestRate: 0.12,
      termMonths: 12,
      startMonth: 0,
      repaymentType: 'linear',
      gracePeriodMonths: 0,
    },
  ],
  grants: [],
  equityInjections: [],
  taxConfig: {
    regime: 'ordinario',
    corporateTaxRate: 0.24,
    additionalLevyRate: 0.039,
    lossCarryForwardEnabled: true,
    lossCarryForwardCap: 0.8,
    taxPaymentMonths: [6, 11],
    forfettarioCoefficient: 0.67,
    forfettarioSubstitutiveRate: 0.15,
    forfettarioRevenueThreshold: 85000,
  },
};

describe('buildMonthlyStatements', () => {
  it('respects financial identities and statement formulas', () => {
    const result = buildMonthlyStatements(
      { startMonth: 1, startYear: 2025, initialCash: 0, projectionMonths: 12, countryCode: 'IT' },
      scenario,
    );
    result.monthly.forEach((row) => {
      expect(Math.abs(row.totalAssets - (row.totalLiabilities + row.equity))).toBeLessThan(0.011);
      expect(row.closingCash).toBeCloseTo(row.openingCash + row.operatingCashflow + row.investingCashflow + row.financingCashflow, 6);
      expect(row.grossProfit).toBeCloseTo(row.netRevenue - row.cogs, 6);
      expect(row.ebitda).toBeCloseTo(row.grossProfit - row.fixedOpex - row.personnel, 6);
      expect(row.ebit).toBeCloseTo(row.ebitda - row.depreciation, 6);
      expect(row.ebt).toBeCloseTo(row.ebit - row.interestExpense + row.grantIncome, 6);
      expect(row.netIncome).toBeCloseTo(row.ebt - row.taxExpense, 6);
    });
  });
});
