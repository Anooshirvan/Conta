import {
  KPIs,
  MonthlyPL,
  MonthlyCashflow,
  AnnualBalanceSheet,
  ScenarioData,
  CostItem
} from './types.js';

/**
 * Calculates KPIs from financial statements
 */
export function calculateKPIs(
  monthlyPL: MonthlyPL[],
  monthlyCashflow: MonthlyCashflow[],
  annualBalanceSheet: AnnualBalanceSheet[],
  scenario?: ScenarioData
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
  
  // --- Unit Economics & SaaS KPIs ---
  let cac: number | undefined;
  let ltv: number | undefined;
  let paybackPeriod: number | undefined;
  let contributionMargin: number | undefined;

  if (scenario && monthlyPL.length > 0) {
    // 1. Calculate Marketing Spend (for CAC)
    let totalMarketingSpend = 0;
    for (const cost of scenario.costs) {
      if (cost.category && cost.category.toLowerCase() === 'marketing') {
        if (cost.frequency === 'monthly') {
           totalMarketingSpend += cost.amount * monthlyPL.length;
        } else if (cost.frequency === 'one-time') {
           totalMarketingSpend += cost.amount;
        }
      }
    }

    // 2. Determine New Customers & Churn (SaaS or Ecommerce)
    let totalNewCustomers = 0;
    let avgChurnRate = 0;
    let totalSubscribers = 0; // For weighted average churn

    for (const stream of scenario.revenueStreams) {
      if (stream.calculationSource === 'drivers' && stream.drivers) {
        if (stream.drivers.model === 'saas' || stream.drivers.model === 'users') {
           const saas = stream.drivers as any;
           const newUsersPM = saas.newUsersPerMonth || saas.monthlyNewUsers || 0;
           const initial = saas.initialUsers || saas.startingUsers || 0;
           totalNewCustomers += (newUsersPM * monthlyPL.length) + initial;

           const churn = saas.churnRate || 0;
           totalSubscribers += initial + (newUsersPM * monthlyPL.length);
           avgChurnRate += churn * (initial + (newUsersPM * monthlyPL.length));
        } else if (stream.drivers.model === 'ecommerce') {
           const ecom = stream.drivers as any;
           // Roughly estimate customers from traffic and conversion
           const traffic = ecom.traffic || ecom.monthlyTraffic || 0;
           const conv = (ecom.conversionRate || 0) / 100;
           totalNewCustomers += traffic * conv * monthlyPL.length;
        }
      }
    }

    if (totalSubscribers > 0) {
      avgChurnRate = avgChurnRate / totalSubscribers; // Weighted average
    }

    // 3. CAC Calculation
    if (totalNewCustomers > 0) {
      cac = totalMarketingSpend / totalNewCustomers;
    }

    // 4. Contribution Margin (%)
    // Revenue - Variable Costs
    const totalVariableCosts = monthlyPL.reduce((sum, pl) => sum + pl.variableCostsNet + pl.purchasesNet, 0);
    contributionMargin = totalRevenue > 0 ? ((totalRevenue - totalVariableCosts) / totalRevenue) * 100 : 0;

    // 5. LTV & Payback Period Calculation (Mainly for SaaS/Subscription)
    if (cac !== undefined && cac > 0 && totalSubscribers > 0 && avgChurnRate > 0) {
      // Average Revenue Per User (monthly)
      const arpu = (totalRevenue / monthlyPL.length) / (totalSubscribers / monthlyPL.length); // Very rough approximation

      const grossMarginPercent = contributionMargin / 100;

      // LTV = ARPU * Gross Margin / Churn Rate
      ltv = (arpu * grossMarginPercent) / (avgChurnRate / 100);

      // Payback Period (Months) = CAC / (ARPU * Gross Margin)
      const monthlyProfitPerUser = arpu * grossMarginPercent;
      if (monthlyProfitPerUser > 0) {
         paybackPeriod = cac / monthlyProfitPerUser;
      }
    }
  }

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
    cac,
    ltv,
    paybackPeriod,
    contributionMargin
  };
}
