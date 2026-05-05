import type { AnnualBalanceSheet, BusinessConfig, ModelOutput, MonthlyCashflow, MonthlyPL, ScenarioData } from './types.js';
import { calculateAllDepreciations, getTotalMonthlyDepreciation } from './depreciation-browser.js';
import { calculateKPIs } from './kpis.js';
import { generateRevenueFromDrivers } from './driverEngine.js';

interface MonthlyLoanEntry {
  month: number;
  interestExpense: number;
  principalRepayment: number;
  remainingPrincipal: number;
}

function toRate(value: number | undefined, fallback: number) {
  if (value == null || Number.isNaN(value)) return fallback;
  return value > 1 ? value / 100 : value;
}

function computeMonthRevenue(stream: any, monthIndex: number, calendarMonth: number): number {
  const seasonality = stream.seasonalityIndex?.[calendarMonth] ?? 1.0;
  const growthFactor = Math.pow(1 + (stream.growthRate ?? 0) / 100, monthIndex);
  const churnFactor = Math.pow(1 - (stream.churnRate ?? 0) / 100, monthIndex);

  if (stream.volumeType === 'gmv') {
    const gmv = (stream.baseVolume ?? 0) * growthFactor * seasonality;
    const commissionRate = (stream.basePrice ?? 0) / 100;
    return gmv * commissionRate;
  }

  if (stream.historicalMonthlyRevenue != null) {
    if (monthIndex === 0) return stream.historicalMonthlyRevenue * seasonality;
    return stream.historicalMonthlyRevenue * growthFactor * churnFactor * seasonality;
  }

  // Explicit legacy fallback for old saved data.
  if (!stream.volumeType || (stream.baseVolume ?? 0) <= 0) {
    return (stream.basePrice ?? 0) * growthFactor * churnFactor * seasonality;
  }

  const volume = (stream.baseVolume ?? 1) * growthFactor * churnFactor;
  return (stream.basePrice ?? 0) * volume * seasonality;
}

function buildLoanSchedule(loan: any, totalProjectionMonths: number): MonthlyLoanEntry[] {
  const schedule: MonthlyLoanEntry[] = [];
  const monthlyRate = (loan.interestRate ?? 0) / 100 / 12;
  let remaining = loan.principal ?? 0;

  for (let m = 0; m < totalProjectionMonths; m++) {
    if (m < (loan.startMonth ?? 1) - 1 || remaining <= 0) {
      schedule.push({ month: m, interestExpense: 0, principalRepayment: 0, remainingPrincipal: remaining });
      continue;
    }

    const interest = remaining * monthlyRate;
    let principal = 0;
    const term = Math.max(1, loan.term ?? 1);
    if (loan.repaymentType === 'french') {
      const factor = Math.pow(1 + monthlyRate, term);
      const monthlyPayment = monthlyRate === 0 ? (loan.principal ?? 0) / term : (loan.principal ?? 0) * ((monthlyRate * factor) / (factor - 1));
      principal = Math.max(0, monthlyPayment - interest);
    } else if (loan.repaymentType === 'linear') {
      principal = (loan.principal ?? 0) / term;
    } else if (loan.repaymentType === 'bullet') {
      principal = m === (loan.startMonth ?? 1) - 1 + term - 1 ? (loan.principal ?? 0) : 0;
    }

    principal = Math.min(principal, remaining);
    remaining = Math.max(0, remaining - principal);
    schedule.push({ month: m, interestExpense: interest, principalRepayment: principal, remainingPrincipal: remaining });
  }

  return schedule;
}

export function generateFinancialModel(scenario: ScenarioData, business: BusinessConfig, totalMonths: number = 36): ModelOutput {
  const projectionYears = Math.ceil(totalMonths / 12);
  const processedScenario: ScenarioData = {
    ...scenario,
    revenueStreams: generateRevenueFromDrivers(scenario.revenueStreams, projectionYears),
  };
  const depreciationSchedules = calculateAllDepreciations(processedScenario.capex, totalMonths);

  const loanSchedules = (business.loans ?? []).map((loan) => buildLoanSchedule(loan, totalMonths));
  const monthlyInterest = new Array(totalMonths).fill(0);
  const monthlyPrincipal = new Array(totalMonths).fill(0);
  const monthlyRemainingDebt = new Array(totalMonths).fill(0);
  for (const schedule of loanSchedules) {
    schedule.forEach((entry, i) => {
      monthlyInterest[i] += entry.interestExpense;
      monthlyPrincipal[i] += entry.principalRepayment;
      monthlyRemainingDebt[i] += entry.remainingPrincipal;
    });
  }

  const grantCashInflows = new Array(totalMonths).fill(0);
  const grantOtherIncome = new Array(totalMonths).fill(0);
  const deferredIncomeBalance = new Array(totalMonths).fill(0);
  let deferredBalanceRunning = 0;
  for (let m = 0; m < totalMonths; m++) {
    for (const grant of business.grants ?? []) {
      const grantMonth = (grant.month ?? 1) - 1;
      if (grantMonth !== m) continue;
      const amount = grant.amount ?? 0;
      grantCashInflows[m] += amount;
      if ((grant.accountingTreatment ?? 'income') === 'income') {
        grantOtherIncome[m] += amount;
      } else {
        deferredBalanceRunning += amount;
        const amortPeriod = Math.max(1, grant.usefulPeriod ?? 12);
        const monthlyAmort = amount / amortPeriod;
        for (let k = m; k < m + amortPeriod && k < totalMonths; k++) {
          grantOtherIncome[k] += monthlyAmort;
        }
      }
    }
    deferredBalanceRunning -= grantOtherIncome[m];
    deferredIncomeBalance[m] = Math.max(0, deferredBalanceRunning);
  }

  const monthlyPLBase: MonthlyPL[] = [];
  for (let month = 1; month <= totalMonths; month++) {
    const monthIndex = month - 1;
    const year = business.startYear + Math.floor(monthIndex / 12);
    const calendarMonth = ((business.startMonth ?? 1) - 1 + monthIndex) % 12;
    let revenueNet = 0;
    let revenueVAT = 0;
    for (const stream of processedScenario.revenueStreams) {
      const streamRevenue = stream.monthlyRevenue?.[monthIndex] ?? computeMonthRevenue(stream, monthIndex, calendarMonth);
      revenueNet += streamRevenue;
      revenueVAT += streamRevenue * ((stream.vatRate ?? 0) / 100);
    }

    let purchases = 0;
    let purchasesVAT = 0;
    for (const purchase of processedScenario.purchases) {
      if (purchase.frequency === 'monthly' || (purchase.frequency === 'one-time' && purchase.occurrenceMonth === month)) {
        purchases += purchase.amount;
        purchasesVAT += purchase.amount * ((purchase.vatRate ?? 0) / 100);
      }
    }
    let variableCosts = 0;
    let variableCostsVAT = 0;
    let fixedCosts = 0;
    let fixedCostsVAT = 0;
    for (const cost of processedScenario.costs) {
      if (cost.frequency !== 'monthly' && !(cost.frequency === 'one-time' && cost.occurrenceMonth === month)) continue;
      if (cost.type === 'variable') {
        variableCosts += cost.amount;
        variableCostsVAT += cost.amount * ((cost.vatRate ?? 0) / 100);
      } else if (cost.type === 'fixed') {
        fixedCosts += cost.amount;
        fixedCostsVAT += cost.amount * ((cost.vatRate ?? 0) / 100);
      }
    }

    let personnelTotal = 0;
    let personnelCosts = 0;
    for (const person of processedScenario.personnel) {
      if (month < person.startMonth) continue;
      const inpsRate = person.inpsRate ?? 0;
      const tfrRate = person.tfrRate ?? 6.86;
      const employerCostMultiplier = person.employerCostMultiplier ?? (1 + inpsRate / 100 + tfrRate / 100);
      const bonusMonths = person.bonusMonths ?? (person.has14th ? 14 : 13);
      const monthlyGross = (person.salary ?? 0) / 12;
      const annualEmployerCost = monthlyGross * bonusMonths * employerCostMultiplier;
      const monthlyEmployerCost = (annualEmployerCost / 12) * (person.count ?? 1);
      personnelCosts += (monthlyGross * (person.count ?? 1));
      personnelTotal += monthlyEmployerCost;
    }

    const depreciation = getTotalMonthlyDepreciation(depreciationSchedules, month);
    const otherIncome = grantOtherIncome[monthIndex];
    const ebitda = revenueNet + otherIncome - purchases - variableCosts - fixedCosts - personnelTotal;
    const ebit = ebitda - depreciation;
    const interestExpense = monthlyInterest[monthIndex];
    const ebt = ebit - interestExpense;
    monthlyPLBase.push({
      month,
      year,
      revenue: revenueNet + revenueVAT,
      revenueVAT,
      revenueNet,
      otherIncome,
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
      personnelINPS: 0,
      personnelTFR: 0,
      personnel14th: 0,
      personnelTotal,
      depreciation,
      ebitda,
      ebit,
      interestExpense,
      ebt,
      corporateTax: 0,
      additionalLevy: 0,
      taxes: 0,
      netIncome: ebt,
      taxRegimeApplied: business.regime,
      forfettarioTaxBase: null,
    });
  }

  let previousYearLoss = 0;
  const monthlyTaxPayments = new Array(totalMonths).fill(0);
  for (let yearIdx = 0; yearIdx < Math.ceil(totalMonths / 12); yearIdx++) {
    const start = yearIdx * 12;
    const end = Math.min(totalMonths, start + 12);
    const yearEntries = monthlyPLBase.slice(start, end);
    const totalAnnualRevenue = yearEntries.reduce((s, row) => s + row.revenueNet + (row.otherIncome ?? 0), 0);
    const annualEBT = yearEntries.reduce((s, row) => s + (row.ebt ?? 0), 0);
    const annualEBITDA = yearEntries.reduce((s, row) => s + row.ebitda, 0);

    let corporateTax = 0;
    let additionalLevy = 0;
    let forfettarioTaxBase: number | null = null;
    if (business.regime === 'Forfettario') {
      const coeff = business.taxes?.forfettarioCoefficient ?? 0.67;
      const subRate = business.taxes?.forfettarioSubstitutiveRate ?? 0.15;
      forfettarioTaxBase = totalAnnualRevenue * coeff;
      corporateTax = forfettarioTaxBase * subRate;
      additionalLevy = 0;
    } else {
      const iresRate = business.taxes?.corporateTaxRate ?? toRate(business.taxes?.iresRate ?? business.taxes?.ires, 0.24);
      const irapRate = business.taxes?.additionalLevyRate ?? toRate(business.taxes?.irapRate ?? business.taxes?.irap, 0.039);
      let taxableProfit = annualEBT;
      if (business.taxes?.lossCarryForward && previousYearLoss > 0) {
        taxableProfit = Math.max(0, annualEBT - previousYearLoss);
        previousYearLoss = Math.max(0, previousYearLoss - annualEBT);
      }
      if (annualEBT < 0) previousYearLoss += Math.abs(annualEBT);
      corporateTax = Math.max(0, taxableProfit * iresRate);
      additionalLevy = Math.max(0, annualEBITDA * irapRate);
    }

    const annualTax = corporateTax + additionalLevy;
    const monthsInYear = Math.max(1, end - start);
    const corporateTaxMonthly = corporateTax / monthsInYear;
    const additionalLevyMonthly = additionalLevy / monthsInYear;
    const taxPerMonth = annualTax / monthsInYear;
    for (let m = start; m < end; m++) {
      monthlyPLBase[m].corporateTax = corporateTaxMonthly;
      monthlyPLBase[m].additionalLevy = additionalLevyMonthly;
      monthlyPLBase[m].taxes = taxPerMonth;
      monthlyPLBase[m].netIncome = (monthlyPLBase[m].ebt ?? 0) - taxPerMonth;
      monthlyPLBase[m].forfettarioTaxBase = forfettarioTaxBase;
      monthlyPLBase[m].taxRegimeApplied = business.regime;
    }

    const paymentTiming = business.taxes?.paymentTiming ?? 'annual-settlement';
    const firstPayMonth = (business.taxes?.paymentCalendar?.firstPaymentMonth ?? 6) - 1;
    const secondPayMonth = business.taxes?.paymentCalendar?.secondPaymentMonth != null ? business.taxes.paymentCalendar.secondPaymentMonth - 1 : null;
    if (paymentTiming === 'monthly-accrual') {
      for (let m = start; m < end; m++) monthlyTaxPayments[m] += taxPerMonth;
    } else {
      if (start + firstPayMonth < totalMonths) {
        if (secondPayMonth != null && start + secondPayMonth < totalMonths) {
          monthlyTaxPayments[start + firstPayMonth] += annualTax * 0.4;
          monthlyTaxPayments[start + secondPayMonth] += annualTax * 0.6;
        } else {
          monthlyTaxPayments[start + firstPayMonth] += annualTax;
        }
      }
    }
  }

  const receivables = new Array(totalMonths + 3).fill(0);
  const payables = new Array(totalMonths + 3).fill(0);
  const monthlyCashflow: MonthlyCashflow[] = [];
  let openingCash = business.initialCash;
  for (let month = 1; month <= totalMonths; month++) {
    const idx = month - 1;
    const pl = monthlyPLBase[idx];
    const revTerms = processedScenario.revenueStreams[0]?.paymentTerms ?? { p0: 100, p30: 0, p60: 0, p90: 0 };
    const costTerms = processedScenario.purchases[0]?.paymentTerms ?? processedScenario.costs[0]?.paymentTerms ?? { p0: 100, p30: 0, p60: 0, p90: 0 };
    let revenueCollected = pl.revenue * (revTerms.p0 / 100);
    if (idx + 1 < receivables.length) receivables[idx + 1] += pl.revenue * (revTerms.p30 / 100);
    if (idx + 2 < receivables.length) receivables[idx + 2] += pl.revenue * (revTerms.p60 / 100);
    if (idx + 3 < receivables.length) receivables[idx + 3] += pl.revenue * (revTerms.p90 / 100);
    revenueCollected += receivables[idx] ?? 0;
    receivables[idx] = 0;

    const grossCosts = pl.purchases + pl.variableCosts + pl.fixedCosts;
    let costsPaid = grossCosts * (costTerms.p0 / 100);
    if (idx + 1 < payables.length) payables[idx + 1] += grossCosts * (costTerms.p30 / 100);
    if (idx + 2 < payables.length) payables[idx + 2] += grossCosts * (costTerms.p60 / 100);
    if (idx + 3 < payables.length) payables[idx + 3] += grossCosts * (costTerms.p90 / 100);
    costsPaid += payables[idx] ?? 0;
    payables[idx] = 0;

    const taxPayments = monthlyTaxPayments[idx] ?? 0;
    const personnelPaid = pl.personnelTotal;
    const operatingCashflow = revenueCollected - costsPaid - personnelPaid - taxPayments;
    let investingCashflow = 0;
    for (const capex of processedScenario.capex) {
      if (capex.purchaseMonth === month) investingCashflow -= capex.amount;
    }
    const financingInflows = grantCashInflows[idx] + ((business.loans ?? []).filter((l) => (l.startMonth ?? 1) === month).reduce((s, l) => s + (l.principal ?? 0), 0));
    const financingOutflows = monthlyPrincipal[idx];
    const financingCashflow = financingInflows - financingOutflows;
    const netCashflow = operatingCashflow + investingCashflow + financingCashflow;
    const closingCash = openingCash + netCashflow;
    monthlyCashflow.push({
      month,
      year: pl.year,
      operatingCashflow,
      investingCashflow,
      financingCashflow,
      financingInflows,
      financingOutflows,
      taxPayments,
      netCashflow,
      openingCash,
      closingCash,
    });
    openingCash = closingCash;
  }

  const annualBalanceSheet: AnnualBalanceSheet[] = [];
  for (let yearIdx = 0; yearIdx < Math.ceil(totalMonths / 12); yearIdx++) {
    const end = Math.min(totalMonths, (yearIdx + 1) * 12);
    const endIdx = end - 1;
    const cash = monthlyCashflow[endIdx]?.closingCash ?? 0;
    const recv = receivables.slice(endIdx + 1).reduce((s, v) => s + v, 0);
    const pay = payables.slice(endIdx + 1).reduce((s, v) => s + v, 0);
    const gross = depreciationSchedules.filter((d) => d.purchaseMonth <= end).reduce((s, d) => s + d.purchaseAmount, 0);
    const dep = monthlyPLBase.slice(0, end).reduce((s, row) => s + row.depreciation, 0);
    const netFixed = Math.max(0, gross - dep);
    const totalAssets = cash + recv + netFixed;
    const totalIncome = monthlyPLBase.slice(0, end).reduce((s, row) => s + row.netIncome, 0);
    const debt = monthlyRemainingDebt[endIdx] ?? 0;
    const defIncome = deferredIncomeBalance[endIdx] ?? 0;
    const currentLiab = pay;
    const longTermLoans = Math.max(0, debt);
    annualBalanceSheet.push({
      year: business.startYear + yearIdx,
      assets: {
        currentAssets: { cash, receivables: recv, inventory: 0, other: 0, total: cash + recv },
        fixedAssets: { gross, depreciation: dep, net: netFixed },
        totalAssets,
      },
      liabilities: {
        currentLiabilities: { payables: pay, taxesPayable: 0, other: 0, total: currentLiab },
        longTermLiabilities: { loans: longTermLoans, deferredIncome: defIncome, other: 0, total: longTermLoans + defIncome },
        totalLiabilities: currentLiab + longTermLoans + defIncome,
      },
      equity: {
        capital: business.initialCash,
        retainedEarnings: totalIncome,
        total: business.initialCash + totalIncome,
      },
      totalLiabilitiesAndEquity: currentLiab + longTermLoans + defIncome + business.initialCash + totalIncome,
    });
  }

  const kpis = calculateKPIs(monthlyPLBase, monthlyCashflow, annualBalanceSheet);
  return {
    monthlyPL: monthlyPLBase,
    monthlyCashflow,
    annualBalanceSheet,
    kpis,
    depreciation: depreciationSchedules,
    metadata: {
      taxRegimeApplied: business.regime,
      forfettarioTaxBase: business.regime === 'Forfettario' ? monthlyPLBase[0]?.forfettarioTaxBase ?? null : null,
    },
  };
}

export function generateMultipleScenarios(scenarios: Record<string, ScenarioData>, business: BusinessConfig, totalMonths: number = 36): Record<string, ModelOutput> {
  const outputs: Record<string, ModelOutput> = {};
  for (const [scenarioId, scenario] of Object.entries(scenarios)) {
    outputs[scenarioId] = generateFinancialModel(scenario, business, totalMonths);
  }
  return outputs;
}
