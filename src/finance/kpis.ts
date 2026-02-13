import {
  KPIs,
  MonthlyPL,
  MonthlyCashflow,
  AnnualBalanceSheet,
} from './types.js';

/**
 * Calculates KPIs from financial statements
 */
export function calculateKPIs(
  monthlyPL: MonthlyPL[],
  monthlyCashflow: MonthlyCashflow[],
  annualBalanceSheet: AnnualBalanceSheet[]
): KPIs {
  // Total revenue
  const totalRevenue = monthlyPL.reduce((sum, pl) => sum + pl.revenueNet, 0);
  
  // Total EBITDA
  const totalEBITDA = monthlyPL.reduce((sum, pl) => sum + pl.ebitda, 0);
  
  // Total EBIT
  const totalEBIT = monthlyPL.reduce((sum, pl) => sum + pl.ebit, 0);
  
  // Total net income
  const totalNetIncome = monthlyPL.reduce((sum, pl) => sum + pl.netIncome, 0);
  
  // Average monthly revenue
  const averageMonthlyRevenue = totalRevenue / monthlyPL.length;
  
  // Average monthly EBITDA
  const averageMonthlyEBITDA = totalEBITDA / monthlyPL.length;
  
  // Break-even month (when cumulative cashflow becomes positive)
  let breakEvenMonth: number | null = null;
  let cumulativeCashflow = 0;
  for (let i = 0; i < monthlyCashflow.length; i++) {
    cumulativeCashflow += monthlyCashflow[i].netCashflow;
    if (cumulativeCashflow > 0 && breakEvenMonth === null) {
      breakEvenMonth = i + 1;
    }
  }
  
  // Cash at end
  const cashAtEnd = monthlyCashflow.length > 0
    ? monthlyCashflow[monthlyCashflow.length - 1].closingCash
    : 0;
  
  // EBITDA margin
  const ebitdaMargin = totalRevenue > 0 ? (totalEBITDA / totalRevenue) * 100 : 0;
  
  // Net margin
  const netMargin = totalRevenue > 0 ? (totalNetIncome / totalRevenue) * 100 : 0;
  
  // Return on equity (ROE)
  const lastBalanceSheet = annualBalanceSheet[annualBalanceSheet.length - 1];
  const roe = lastBalanceSheet && lastBalanceSheet.equity.total > 0
    ? (totalNetIncome / lastBalanceSheet.equity.total) * 100
    : 0;
  
  // Current ratio
  const currentRatio = lastBalanceSheet && lastBalanceSheet.liabilities.currentLiabilities.total > 0
    ? lastBalanceSheet.assets.currentAssets.total / lastBalanceSheet.liabilities.currentLiabilities.total
    : 0;
  
  // Debt to equity
  const debtToEquity = lastBalanceSheet && lastBalanceSheet.equity.total > 0
    ? lastBalanceSheet.liabilities.totalLiabilities / lastBalanceSheet.equity.total
    : 0;
  
  return {
    totalRevenue,
    totalEBITDA,
    totalEBIT,
    totalNetIncome,
    averageMonthlyRevenue,
    averageMonthlyEBITDA,
    breakEvenMonth,
    cashAtEnd,
    ebitdaMargin,
    netMargin,
    roe,
    currentRatio,
    debtToEquity,
  };
}
