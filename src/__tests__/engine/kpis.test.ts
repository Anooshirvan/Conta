import { computeKpis } from '@/src/core/engine/kpis';
import type { MonthlyRow, Scenario } from '@/src/core/types';

const monthly: MonthlyRow[] = Array.from({ length: 36 }, (_, month) => ({
  month,
  date: `2025-${String((month % 12) + 1).padStart(2, '0')}`,
  grossRevenue: 1000,
  vatCollected: 220,
  netRevenue: 1000,
  cogs: 400,
  grossProfit: 600,
  grossMargin: 0.6,
  fixedOpex: 200,
  personnel: 100,
  ebitda: 300,
  ebitdaMargin: 0.3,
  depreciation: 20,
  ebit: 280,
  interestExpense: 10,
  grantIncome: 0,
  ebt: 270,
  taxExpense: 50,
  netIncome: 220,
  netMargin: 0.22,
  cashFromRevenue: 1000,
  cashToCogs: 400,
  cashToOpex: 200,
  cashToPersonnel: 100,
  cashToTax: 50,
  cashToVatNet: 100,
  operatingCashflow: 150,
  capexPayments: 0,
  investingCashflow: 0,
  loanDrawdowns: 0,
  loanRepayments: 0,
  equityInjections: 0,
  financingCashflow: 0,
  netCashflow: 150,
  openingCash: month * 150,
  closingCash: (month + 1) * 150,
  accountsReceivable: 0,
  inventory: 0,
  fixedAssetsNet: 0,
  totalAssets: (month + 1) * 150,
  accountsPayable: 0,
  vatPayable: 0,
  tfrProvision: 0,
  loanBalance: 0,
  deferredGrantIncome: 0,
  totalLiabilities: 0,
  equity: (month + 1) * 150,
  retainedEarnings: 0,
  bsBalances: true,
}));

const scenario: Scenario = {
  id: 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
  name: 'Base',
  type: 'base',
  revenueStreams: [],
  costItems: [],
  personnel: [],
  assets: [],
  workingCapital: { stockDays: 0, safetyStockDays: 0, badDebtAllowance: 0, vatSettlementPeriod: 'monthly' },
  loans: [],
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

describe('computeKpis', () => {
  it('computes basic KPI set', () => {
    const kpis = computeKpis(monthly, scenario, 'SaaS');
    expect(kpis.year1Revenue).toBe(12000);
    expect(kpis.breakEvenMonth).toBe(0);
    expect(kpis.year3Revenue).toBe(36000);
  });
});
