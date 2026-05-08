import type { BusinessConfig, KPIs, MonthlyRow, Scenario } from '../types';

const YEAR_1_MONTHS = 12;
const YEAR_3_MONTHS = 36;

function sum(values: number[]): number {
  return values.reduce((acc, value) => acc + value, 0);
}

export function computeKpis(monthly: MonthlyRow[], scenario: Scenario, businessModel: BusinessConfig['businessModel']): KPIs {
  const cumulativeNetIncome: number[] = [];
  monthly.reduce((acc, row, idx) => {
    const next = acc + row.netIncome;
    cumulativeNetIncome[idx] = next;
    return next;
  }, 0);

  const breakEvenMonth = cumulativeNetIncome.findIndex((value) => value >= 0);
  const firstNegativeCashIndex = monthly.findIndex((row) => row.closingCash <= 0);
  const year1Rows = monthly.slice(0, YEAR_1_MONTHS);
  const year3Rows = monthly.slice(0, YEAR_3_MONTHS);

  const year1Revenue = sum(year1Rows.map((row) => row.netRevenue));
  const year1GrossProfit = sum(year1Rows.map((row) => row.grossProfit));
  const year1Ebitda = sum(year1Rows.map((row) => row.ebitda));
  const year3Revenue = sum(year3Rows.map((row) => row.netRevenue));

  const marketingCost = sum(
    scenario.costItems.filter((item) => item.category === 'marketing').map((item) => item.amount),
  );
  const cac = marketingCost > 0 ? marketingCost / Math.max(1, year1Rows.length) : null;
  const ltv =
    businessModel === 'SaaS' || businessModel === 'Marketplace'
      ? year1Revenue > 0
        ? year1Revenue / Math.max(1, year1Rows.length) * 12
        : null
      : null;
  const ltvCacRatio = ltv !== null && cac !== null && cac > 0 ? ltv / cac : null;

  const finalRow = monthly[monthly.length - 1];
  const peakCashDeficit = monthly.reduce((minValue, row) => Math.min(minValue, row.closingCash), Number.POSITIVE_INFINITY);
  const totalFundingRequired = peakCashDeficit < 0 ? Math.abs(peakCashDeficit) : 0;
  const roe = finalRow && finalRow.equity !== 0 ? finalRow.netIncome / finalRow.equity : null;

  return {
    breakEvenMonth: breakEvenMonth >= 0 ? breakEvenMonth : null,
    runwayMonths: firstNegativeCashIndex >= 0 ? firstNegativeCashIndex : null,
    year1Revenue,
    year1GrossMargin: year1Revenue > 0 ? year1GrossProfit / year1Revenue : 0,
    year1EbitdaMargin: year1Revenue > 0 ? year1Ebitda / year1Revenue : 0,
    year3Revenue,
    peakCashDeficit: Number.isFinite(peakCashDeficit) ? peakCashDeficit : 0,
    totalFundingRequired,
    roe,
    ltv,
    cac,
    ltvCacRatio,
  };
}
