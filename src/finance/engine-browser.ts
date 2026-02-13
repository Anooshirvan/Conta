// Browser-compatible version of financial engine
import type {
  ScenarioData,
  BusinessConfig,
  ModelOutput,
  MonthlyPL,
  MonthlyCashflow,
  AnnualBalanceSheet,
  KPIs,
} from './types.js';
import {
  calculateAllDepreciations,
  getTotalMonthlyDepreciation,
  type CapexItem,
} from './depreciation-browser.js';

// Import calculation functions (they should be browser-compatible)
function calculateMonthlyPL(
  scenario: ScenarioData,
  business: BusinessConfig,
  totalMonths: number,
  depreciationSchedules: import('./depreciation-browser.js').DepreciationSchedule[]
): MonthlyPL[] {
  const pl: MonthlyPL[] = [];
  const customerBases = new Map<string, number>();
  
  for (let month = 1; month <= totalMonths; month++) {
    const year = business.startYear + Math.floor((month - 1) / 12);
    
    let revenue = 0;
    let revenueVAT = 0;
    
    for (const stream of scenario.revenueStreams) {
      let streamRevenue = 0;
      
      if (stream.type === 'Recurring') {
        if (!customerBases.has(stream.id)) {
          customerBases.set(stream.id, 0);
        }
        
        let customers = customerBases.get(stream.id)!;
        if (month > 1) {
          customers = customers * (1 + stream.growthRate / 100);
        }
        customers = customers * (1 - stream.churnRate / 100);
        streamRevenue = customers * stream.basePrice;
        customerBases.set(stream.id, customers);
      } else {
        streamRevenue = stream.basePrice;
      }
      
      revenue += streamRevenue;
      revenueVAT += streamRevenue * (stream.vatRate / 100);
    }
    
    const revenueNet = revenue;
    
    let purchases = 0;
    let purchasesVAT = 0;
    for (const purchase of scenario.purchases) {
      if (purchase.frequency === 'monthly' || (purchase.frequency === 'one-time' && purchase.occurrenceMonth === month)) {
        purchases += purchase.amount;
        purchasesVAT += purchase.amount * (purchase.vatRate / 100);
      }
    }
    
    let variableCosts = 0;
    let variableCostsVAT = 0;
    for (const cost of scenario.costs) {
      if (cost.type === 'variable' && (cost.frequency === 'monthly' || (cost.frequency === 'one-time' && cost.occurrenceMonth === month))) {
        variableCosts += cost.amount;
        variableCostsVAT += cost.amount * (cost.vatRate / 100);
      }
    }
    
    let fixedCosts = 0;
    let fixedCostsVAT = 0;
    for (const cost of scenario.costs) {
      if (cost.type === 'fixed' && (cost.frequency === 'monthly' || (cost.frequency === 'one-time' && cost.occurrenceMonth === month))) {
        fixedCosts += cost.amount;
        fixedCostsVAT += cost.amount * (cost.vatRate / 100);
      }
    }
    
    let personnelCosts = 0;
    let personnelINPS = 0;
    let personnelTFR = 0;
    let personnel14th = 0;
    const monthInYear = ((month - 1) % 12) + 1;
    
    for (const person of scenario.personnel) {
      if (month >= person.startMonth) {
        const monthlySalary = person.salary / 12;
        personnelCosts += monthlySalary * person.count;
        personnelINPS += monthlySalary * person.count * (person.inpsRate / 100);
        personnelTFR += monthlySalary * person.count * (person.tfrRate / 100);
        if (person.has14th && monthInYear === 6) {
          personnel14th += monthlySalary * person.count;
        }
      }
    }
    
    const personnelTotal = personnelCosts + personnelINPS + personnelTFR + personnel14th;
    const depreciation = getTotalMonthlyDepreciation(depreciationSchedules, month);
    const ebitda = revenueNet - purchases - variableCosts - fixedCosts - personnelTotal;
    const ebit = ebitda - depreciation;
    const taxRate = 0.24;
    const taxableIncome = Math.max(0, ebit);
    const taxes = taxableIncome * taxRate;
    const netIncome = ebit - taxes;
    
    pl.push({
      month,
      year,
      revenue: revenue + revenueVAT,
      revenueVAT,
      revenueNet,
      purchases: purchases + purchasesVAT,
      purchasesVAT,
      purchasesNet: purchases,
      variableCosts: variableCosts + variableCostsVAT,
      variableCostsVAT,
      variableCostsNet: variableCosts,
      fixedCosts: fixedCosts + fixedCostsVAT,
      fixedCostsVAT,
      fixedCostsNet: fixedCosts,
      personnelCosts,
      personnelINPS,
      personnelTFR,
      personnel14th,
      personnelTotal,
      depreciation,
      ebitda,
      ebit,
      taxes,
      netIncome,
    });
  }
  
  return pl;
}

function calculateMonthlyCashflow(
  scenario: ScenarioData,
  business: BusinessConfig,
  monthlyPL: MonthlyPL[],
  totalMonths: number
): MonthlyCashflow[] {
  const cashflow: MonthlyCashflow[] = [];
  const receivables: number[] = new Array(totalMonths + 3).fill(0);
  const payables: number[] = new Array(totalMonths + 3).fill(0);
  const taxPayables: number[] = new Array(totalMonths + 1).fill(0);
  
  let openingCash = business.initialCash;
  
  for (let month = 1; month <= totalMonths; month++) {
    const pl = monthlyPL[month - 1];
    
    let revenueCollected = 0;
    for (const stream of scenario.revenueStreams) {
      const revenueAmount = pl.revenueNet;
      const share = revenueAmount / scenario.revenueStreams.length;
      
      if (month <= totalMonths) {
        revenueCollected += share * (stream.paymentTerms.p0 / 100);
        if (month + 1 <= totalMonths) receivables[month] += share * (stream.paymentTerms.p30 / 100);
        if (month + 2 <= totalMonths) receivables[month + 1] += share * (stream.paymentTerms.p60 / 100);
        if (month + 3 <= totalMonths) receivables[month + 2] += share * (stream.paymentTerms.p90 / 100);
      }
    }
    
    revenueCollected += receivables[month - 1] || 0;
    receivables[month - 1] = 0;
    
    let costsPaid = 0;
    for (const purchase of scenario.purchases) {
      if (purchase.frequency === 'monthly' || (purchase.frequency === 'one-time' && purchase.occurrenceMonth === month)) {
        const costAmount = purchase.amount + (purchase.amount * purchase.vatRate / 100);
        costsPaid += costAmount * (purchase.paymentTerms.p0 / 100);
        if (month + 1 <= totalMonths) payables[month] += costAmount * (purchase.paymentTerms.p30 / 100);
        if (month + 2 <= totalMonths) payables[month + 1] += costAmount * (purchase.paymentTerms.p60 / 100);
        if (month + 3 <= totalMonths) payables[month + 2] += costAmount * (purchase.paymentTerms.p90 / 100);
      }
    }
    
    for (const cost of scenario.costs) {
      if (cost.frequency === 'monthly' || (cost.frequency === 'one-time' && cost.occurrenceMonth === month)) {
        const costAmount = cost.amount + (cost.amount * cost.vatRate / 100);
        costsPaid += costAmount * (cost.paymentTerms.p0 / 100);
        if (month + 1 <= totalMonths) payables[month] += costAmount * (cost.paymentTerms.p30 / 100);
        if (month + 2 <= totalMonths) payables[month + 1] += costAmount * (cost.paymentTerms.p60 / 100);
        if (month + 3 <= totalMonths) payables[month + 2] += costAmount * (cost.paymentTerms.p90 / 100);
      }
    }
    
    costsPaid += payables[month - 1] || 0;
    payables[month - 1] = 0;
    
    const personnelPaid = pl.personnelTotal;
    let taxesPaid = 0;
    if (month > 1) {
      taxesPaid = taxPayables[month - 1] || 0;
    }
    taxPayables[month] = pl.taxes;
    
    const operatingCashflow = revenueCollected - costsPaid - personnelPaid - taxesPaid;
    
    let investingCashflow = 0;
    for (const capex of scenario.capex) {
      if (capex.purchaseMonth === month) {
        investingCashflow -= capex.amount;
      }
    }
    
    const netCashflow = operatingCashflow + investingCashflow;
    const closingCash = openingCash + netCashflow;
    
    cashflow.push({
      month,
      year: pl.year,
      operatingCashflow,
      investingCashflow,
      financingCashflow: 0,
      netCashflow,
      openingCash,
      closingCash,
    });
    
    openingCash = closingCash;
  }
  
  return cashflow;
}

function calculateAnnualBalanceSheet(
  business: BusinessConfig,
  monthlyPL: MonthlyPL[],
  monthlyCashflow: MonthlyCashflow[],
  depreciationSchedules: import('./depreciation-browser.js').DepreciationSchedule[],
  totalMonths: number
): AnnualBalanceSheet[] {
  const balanceSheets: AnnualBalanceSheet[] = [];
  const years = Math.ceil(totalMonths / 12);
  
  let cumulativeDepreciation = 0;
  let cumulativeRetainedEarnings = 0;
  let cumulativeFixedAssetsGross = 0;
  
  for (let year = 1; year <= years; year++) {
    const startMonth = (year - 1) * 12 + 1;
    const endMonth = Math.min(year * 12, totalMonths);
    
    let yearDepreciation = 0;
    let yearCapex = 0;
    
    for (let month = startMonth; month <= endMonth; month++) {
      yearDepreciation += monthlyPL[month - 1].depreciation;
      for (const schedule of depreciationSchedules) {
        if (schedule.purchaseMonth >= startMonth && schedule.purchaseMonth <= endMonth) {
          yearCapex += schedule.purchaseAmount;
        }
      }
    }
    
    cumulativeFixedAssetsGross += yearCapex;
    cumulativeDepreciation += yearDepreciation;
    cumulativeRetainedEarnings += monthlyPL.slice(startMonth - 1, endMonth).reduce((sum, pl) => sum + pl.netIncome, 0);
    
    const endMonthCashflow = monthlyCashflow[endMonth - 1];
    const cash = endMonthCashflow.closingCash;
    
    const currentAssets = {
      cash,
      receivables: cash * 0.1,
      inventory: 0,
      other: 0,
      total: cash * 1.1,
    };
    
    const fixedAssets = {
      gross: cumulativeFixedAssetsGross,
      depreciation: cumulativeDepreciation,
      net: Math.max(0, cumulativeFixedAssetsGross - cumulativeDepreciation),
    };
    
    const totalAssets = currentAssets.total + fixedAssets.net;
    
    const currentLiabilities = {
      payables: cash * 0.15,
      taxesPayable: cumulativeRetainedEarnings > 0 ? cumulativeRetainedEarnings * 0.24 * 0.5 : 0,
      other: 0,
      total: cash * 0.15 + (cumulativeRetainedEarnings > 0 ? cumulativeRetainedEarnings * 0.24 * 0.5 : 0),
    };
    
    const longTermLiabilities = {
      loans: 0,
      other: 0,
      total: 0,
    };
    
    const totalLiabilities = currentLiabilities.total;
    
    const equity = {
      capital: business.initialCash,
      retainedEarnings: cumulativeRetainedEarnings,
      total: business.initialCash + cumulativeRetainedEarnings,
    };
    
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
      totalLiabilitiesAndEquity: totalLiabilities + equity.total,
    });
  }
  
  return balanceSheets;
}

function calculateKPIs(
  monthlyPL: MonthlyPL[],
  monthlyCashflow: MonthlyCashflow[],
  annualBalanceSheet: AnnualBalanceSheet[]
): KPIs {
  const totalRevenue = monthlyPL.reduce((sum, pl) => sum + pl.revenueNet, 0);
  const totalEBITDA = monthlyPL.reduce((sum, pl) => sum + pl.ebitda, 0);
  const totalEBIT = monthlyPL.reduce((sum, pl) => sum + pl.ebit, 0);
  const totalNetIncome = monthlyPL.reduce((sum, pl) => sum + pl.netIncome, 0);
  const averageMonthlyRevenue = totalRevenue / monthlyPL.length;
  const averageMonthlyEBITDA = totalEBITDA / monthlyPL.length;
  
  let breakEvenMonth: number | null = null;
  let cumulativeCashflow = 0;
  for (let i = 0; i < monthlyCashflow.length; i++) {
    cumulativeCashflow += monthlyCashflow[i].netCashflow;
    if (cumulativeCashflow > 0 && breakEvenMonth === null) {
      breakEvenMonth = i + 1;
    }
  }
  
  const cashAtEnd = monthlyCashflow.length > 0 ? monthlyCashflow[monthlyCashflow.length - 1].closingCash : 0;
  const ebitdaMargin = totalRevenue > 0 ? (totalEBITDA / totalRevenue) * 100 : 0;
  const netMargin = totalRevenue > 0 ? (totalNetIncome / totalRevenue) * 100 : 0;
  
  const lastBalanceSheet = annualBalanceSheet[annualBalanceSheet.length - 1];
  const roe = lastBalanceSheet && lastBalanceSheet.equity.total > 0
    ? (totalNetIncome / lastBalanceSheet.equity.total) * 100
    : 0;
  
  const currentRatio = lastBalanceSheet && lastBalanceSheet.liabilities.currentLiabilities.total > 0
    ? lastBalanceSheet.assets.currentAssets.total / lastBalanceSheet.liabilities.currentLiabilities.total
    : 0;
  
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

export function generateFinancialModel(
  scenario: ScenarioData,
  business: BusinessConfig,
  totalMonths: number = 36
): ModelOutput {
  const depreciationSchedules = calculateAllDepreciations(scenario.capex, totalMonths);
  const monthlyPL = calculateMonthlyPL(scenario, business, totalMonths, depreciationSchedules);
  const monthlyCashflow = calculateMonthlyCashflow(scenario, business, monthlyPL, totalMonths);
  const annualBalanceSheet = calculateAnnualBalanceSheet(business, monthlyPL, monthlyCashflow, depreciationSchedules, totalMonths);
  const kpis = calculateKPIs(monthlyPL, monthlyCashflow, annualBalanceSheet);
  
  return {
    monthlyPL,
    monthlyCashflow,
    annualBalanceSheet,
    kpis,
    depreciation: depreciationSchedules,
  };
}

export function generateMultipleScenarios(
  scenarios: Record<string, ScenarioData>,
  business: BusinessConfig,
  totalMonths: number = 36
): Record<string, ModelOutput> {
  const outputs: Record<string, ModelOutput> = {};
  for (const [scenarioId, scenario] of Object.entries(scenarios)) {
    outputs[scenarioId] = generateFinancialModel(scenario, business, totalMonths);
  }
  return outputs;
}
