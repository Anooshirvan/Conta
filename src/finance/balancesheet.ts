import {
  BusinessConfig,
  AnnualBalanceSheet,
  MonthlyPL,
  MonthlyCashflow,
} from './types.js';
import { DepreciationSchedule } from './depreciation.js';

/**
 * Calculates annual balance sheets
 */
export function calculateAnnualBalanceSheet(
  business: BusinessConfig,
  monthlyPL: MonthlyPL[],
  monthlyCashflow: MonthlyCashflow[],
  depreciationSchedules: DepreciationSchedule[],
  totalMonths: number = 36
): AnnualBalanceSheet[] {
  const balanceSheets: AnnualBalanceSheet[] = [];
  const years = Math.ceil(totalMonths / 12);
  
  // Track cumulative values
  let cumulativeReceivables = 0;
  let cumulativePayables = 0;
  let cumulativeInventory = 0;
  let cumulativeTaxPayable = 0;
  let cumulativeDepreciation = 0;
  let cumulativeRetainedEarnings = 0;
  let cumulativeFixedAssetsGross = 0;
  
  for (let year = 1; year <= years; year++) {
    const startMonth = (year - 1) * 12 + 1;
    const endMonth = Math.min(year * 12, totalMonths);
    
    // Calculate year totals
    let yearRevenue = 0;
    let yearCosts = 0;
    let yearNetIncome = 0;
    let yearCashflow = 0;
    let yearDepreciation = 0;
    let yearCapex = 0;
    
    for (let month = startMonth; month <= endMonth; month++) {
      const pl = monthlyPL[month - 1];
      const cf = monthlyCashflow[month - 1];
      
      yearRevenue += pl.revenueNet;
      yearCosts += pl.purchasesNet + pl.variableCostsNet + pl.fixedCostsNet + pl.personnelTotal;
      yearNetIncome += pl.netIncome;
      yearCashflow += cf.netCashflow;
      yearDepreciation += pl.depreciation;
      
      // Track CAPEX
      for (const schedule of depreciationSchedules) {
        if (schedule.purchaseMonth >= startMonth && schedule.purchaseMonth <= endMonth) {
          yearCapex += schedule.purchaseAmount;
        }
      }
    }
    
    // Update cumulative values
    cumulativeFixedAssetsGross += yearCapex;
    cumulativeDepreciation += yearDepreciation;
    cumulativeRetainedEarnings += yearNetIncome;
    
    // Simplified receivables/payables (based on payment terms)
    // In reality, these would be calculated from actual payment timing
    cumulativeReceivables = yearRevenue * 0.1; // Assume 10% of revenue outstanding
    cumulativePayables = yearCosts * 0.15; // Assume 15% of costs outstanding
    cumulativeTaxPayable = yearNetIncome > 0 ? yearNetIncome * 0.24 * 0.5 : 0; // 50% of tax payable
    
    // Get cash at end of year
    const endMonthCashflow = monthlyCashflow[endMonth - 1];
    const cash = endMonthCashflow.closingCash;
    
    // Current assets
    const currentAssets = {
      cash,
      receivables: cumulativeReceivables,
      inventory: cumulativeInventory,
      other: 0,
      total: cash + cumulativeReceivables + cumulativeInventory,
    };
    
    // Fixed assets
    const fixedAssets = {
      gross: cumulativeFixedAssetsGross,
      depreciation: cumulativeDepreciation,
      net: Math.max(0, cumulativeFixedAssetsGross - cumulativeDepreciation),
    };
    
    const totalAssets = currentAssets.total + fixedAssets.net;
    
    // Current liabilities
    const currentLiabilities = {
      payables: cumulativePayables,
      taxesPayable: cumulativeTaxPayable,
      other: 0,
      total: cumulativePayables + cumulativeTaxPayable,
    };
    
    // Long-term liabilities (simplified - no loans)
    const longTermLiabilities = {
      loans: 0,
      other: 0,
      total: 0,
    };
    
    const totalLiabilities = currentLiabilities.total + longTermLiabilities.total;
    
    // Equity
    const capital = business.initialCash; // Initial capital
    const retainedEarnings = cumulativeRetainedEarnings;
    
    const equity = {
      capital,
      retainedEarnings,
      total: capital + retainedEarnings,
    };
    
    const totalLiabilitiesAndEquity = totalLiabilities + equity.total;
    
    balanceSheets.push({
      year: business.startYear + year - 1,
      assets: {
        currentAssets,
        fixedAssets,
        totalAssets,
      },
      liabilities: {
        currentLiabilities,
        longTermLiabilities,
        totalLiabilities,
      },
      equity,
      totalLiabilitiesAndEquity,
    });
  }
  
  return balanceSheets;
}
