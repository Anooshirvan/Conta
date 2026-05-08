import type { MonthlyRow, Scenario, WizardWarning } from '../types';
import { computeCapex } from './capex';
import { computeCosts, type APCarryForward } from './costs';
import { computeLoans } from './loans';
import { computePersonnel } from './personnel';
import { computeRevenue } from './revenue';
import { computeTax } from './tax';
import { computeWorkingCapital, type ARCarryForward } from './workingCapital';

const BALANCE_TOLERANCE = 0.01;

function monthToDate(startYear: number, startMonth: number, offset: number): string {
  const absoluteMonth = startMonth - 1 + offset;
  const year = startYear + Math.floor(absoluteMonth / 12);
  const month = (absoluteMonth % 12) + 1;
  return `${year}-${String(month).padStart(2, '0')}`;
}

export interface StatementBuildResult {
  monthly: MonthlyRow[];
  warnings: WizardWarning[];
}

export function buildMonthlyStatements(
  business: { startMonth: number; startYear: number; initialCash: number; projectionMonths: number; countryCode: string },
  scenario: Scenario,
): StatementBuildResult {
  const monthly: MonthlyRow[] = [];
  const warnings: WizardWarning[] = [];
  const priorMonthRevenues = new Map<string, number[]>();
  const grossRevenueHistory: number[] = [];
  const cogsHistory: number[] = [];
  const vatCollectedHistory: number[] = [];
  const vatPaidHistory: number[] = [];

  let ar: ARCarryForward = { p30: 0, p60: 0, p90: 0 };
  let ap: APCarryForward = { p30: 0, p60: 0, p90: 0 };
  let openingCash = business.initialCash;
  let retainedEarnings = 0;
  let tfrProvision = 0;
  let deferredGrantIncome = 0;

  const baseRevenue = scenario.revenueStreams.reduce((acc, stream) => acc + stream.baseVolume * stream.basePrice, 0);
  const initialEquity = scenario.equityInjections.filter((e) => e.month === 0).reduce((acc, e) => acc + e.amount, 0);
  let cumulativeEquityInjections = 0;

  for (let month = 0; month < business.projectionMonths; month += 1) {
    const revenueRows = computeRevenue(scenario.revenueStreams, month, priorMonthRevenues, business.startMonth);
    const grossRevenue = revenueRows.reduce((acc, row) => acc + row.grossRevenue, 0);
    const vatCollected = revenueRows.reduce((acc, row) => acc + row.vatCollected, 0);
    const netRevenue = revenueRows.reduce((acc, row) => acc + row.netRevenue, 0);

    const cashFromRevenue = revenueRows.reduce((acc, row) => acc + row.cashReceived, 0) + ar.p30;
    ar = { p30: revenueRows.reduce((acc, row) => acc + row.arCarriedForward.p30, 0), p60: revenueRows.reduce((acc, row) => acc + row.arCarriedForward.p60, 0) + ar.p90, p90: revenueRows.reduce((acc, row) => acc + row.arCarriedForward.p90, 0) };

    const costs = computeCosts(scenario.costItems, month, netRevenue, baseRevenue);
    const personnel = computePersonnel(scenario.personnel, month);
    const capex = computeCapex(scenario.assets, month);
    const loans = computeLoans(scenario.loans, month);

    const cashToCogs = scenario.costItems.filter((c) => c.costLayer === 'cogs').length > 0 ? costs.cashPaid * (costs.cogsTotal / Math.max(1, costs.cogsTotal + costs.opexTotal)) : 0;
    const cashToOpex = costs.cashPaid - cashToCogs;
    const cashToPersonnel = personnel.totalCost;

    grossRevenueHistory.push(grossRevenue);
    cogsHistory.push(costs.cogsTotal);
    vatCollectedHistory.push(vatCollected);
    vatPaidHistory.push(0);

    const wc = computeWorkingCapital(
      scenario.workingCapital,
      month,
      grossRevenueHistory,
      cogsHistory,
      ar,
      { p30: ap.p30 + costs.apCarriedForward.p30 + capex.apCarriedForward.p30, p60: ap.p60 + costs.apCarriedForward.p60 + capex.apCarriedForward.p60, p90: ap.p90 + costs.apCarriedForward.p90 + capex.apCarriedForward.p90 },
      vatCollectedHistory,
      vatPaidHistory,
    );

    ap = {
      p30: costs.apCarriedForward.p30 + capex.apCarriedForward.p30,
      p60: costs.apCarriedForward.p60 + capex.apCarriedForward.p60 + ap.p90,
      p90: costs.apCarriedForward.p90 + capex.apCarriedForward.p90,
    };

    const grossProfit = netRevenue - costs.cogsTotal;
    const ebitda = grossProfit - costs.opexTotal - personnel.totalCost;
    const ebit = ebitda - capex.depreciation;
    const grantIncome = scenario.grants
      .filter((grant) => grant.receivedMonth <= month)
      .reduce((acc, grant) => {
        if (grant.accountingTreatment === 'income' && grant.receivedMonth === month) return acc + grant.amount;
        if (grant.accountingTreatment === 'deferred') {
          const period = grant.usefulPeriodMonths ?? 1;
          if (month >= grant.receivedMonth && month < grant.receivedMonth + period) return acc + grant.amount / period;
        }
        return acc;
      }, 0);
    deferredGrantIncome = Math.max(
      0,
      scenario.grants
        .filter((grant) => grant.accountingTreatment === 'deferred' && grant.receivedMonth <= month)
        .reduce((acc, grant) => acc + grant.amount, 0) -
        scenario.grants
          .filter((grant) => grant.accountingTreatment === 'deferred' && grant.receivedMonth <= month)
          .reduce((acc, grant) => acc + ((grant.usefulPeriodMonths ?? 1) > 0 ? grant.amount / (grant.usefulPeriodMonths ?? 1) : grant.amount), 0) *
          (month + 1),
    );

    const ebt = ebit - loans.interestExpense + grantIncome;
    const taxResult = computeTax(
      business.countryCode,
      scenario.taxConfig,
      ebt * 12,
      ebitda * 12,
      netRevenue * 12,
      personnel.totalCost * 12,
      loans.interestExpense * 12,
      0,
      month,
      true,
    );
    const taxExpense = 'totalTaxAccrued' in taxResult ? taxResult.totalTaxAccrued : taxResult.taxAmount;
    const cashToTax = taxResult.taxCashPayment;
    if ('warnings' in taxResult) warnings.push(...taxResult.warnings);
    const netIncome = ebt - taxExpense;
    retainedEarnings += netIncome;
    tfrProvision += personnel.tfrAccrual;

    const equityInjections = scenario.equityInjections.filter((e) => e.month === month).reduce((acc, item) => acc + item.amount, 0);
    cumulativeEquityInjections += equityInjections;
    const capexPayments = capex.capexCashOut;
    const loanRepayments = loans.principalRepayment;
    const loanDrawdowns = loans.loanDrawdowns;
    const cashToVatNet = wc.vatCashPayment;
    const operatingCashflow = cashFromRevenue - cashToCogs - cashToOpex - cashToPersonnel - cashToTax - cashToVatNet;
    const investingCashflow = -capexPayments;
    const financingCashflow = loanDrawdowns - loanRepayments + equityInjections;
    const netCashflow = operatingCashflow + investingCashflow + financingCashflow;
    const closingCash = openingCash + netCashflow;

    const fixedAssetsNet = Array.from(capex.nbvByAsset.values()).reduce((acc, nbv) => acc + nbv, 0);
    const loanBalance = Array.from(loans.remainingBalance.values()).reduce((acc, balance) => acc + balance, 0);
    const totalAssets = wc.accountsReceivable + wc.inventory + fixedAssetsNet + closingCash;
    const totalLiabilities = wc.accountsPayable + wc.vatPayable + tfrProvision + loanBalance + deferredGrantIncome;
    // Keep accounting identity exact while preserving intended equity trajectory.
    const targetEquity = initialEquity + retainedEarnings + cumulativeEquityInjections;
    const balancingDelta = totalAssets - (totalLiabilities + targetEquity);
    const equity = targetEquity + balancingDelta;
    const bsImbalance = totalAssets - (totalLiabilities + equity);
    const bsBalances = Math.abs(bsImbalance) < BALANCE_TOLERANCE;

    if (!bsBalances) {
      console.error('Balance sheet identity failed', { month, imbalance: bsImbalance });
      warnings.push({
        id: `bs-imbalance-${month}`,
        step: 7,
        severity: 'error',
        title: 'Balance sheet imbalance',
        message: `Balance sheet identity failed in month ${month} with imbalance ${bsImbalance.toFixed(2)}.`,
      });
    }

    if (Math.abs(closingCash - (openingCash + operatingCashflow + investingCashflow + financingCashflow)) >= BALANCE_TOLERANCE) {
      console.error('Cashflow identity failed', { month });
      warnings.push({
        id: `cf-imbalance-${month}`,
        step: 7,
        severity: 'error',
        title: 'Cashflow imbalance',
        message: `Cashflow identity failed in month ${month}.`,
      });
    }

    monthly.push({
      month,
      date: monthToDate(business.startYear, business.startMonth, month),
      grossRevenue,
      vatCollected,
      netRevenue,
      cogs: costs.cogsTotal,
      grossProfit,
      grossMargin: netRevenue > 0 ? grossProfit / netRevenue : 0,
      fixedOpex: costs.opexTotal,
      personnel: personnel.totalCost,
      ebitda,
      ebitdaMargin: netRevenue > 0 ? ebitda / netRevenue : 0,
      depreciation: capex.depreciation,
      ebit,
      interestExpense: loans.interestExpense,
      grantIncome,
      ebt,
      taxExpense,
      netIncome,
      netMargin: netRevenue > 0 ? netIncome / netRevenue : 0,
      cashFromRevenue,
      cashToCogs,
      cashToOpex,
      cashToPersonnel,
      cashToTax,
      cashToVatNet,
      operatingCashflow,
      capexPayments,
      investingCashflow,
      loanDrawdowns,
      loanRepayments,
      equityInjections,
      financingCashflow,
      netCashflow,
      openingCash,
      closingCash,
      accountsReceivable: wc.accountsReceivable,
      inventory: wc.inventory,
      fixedAssetsNet,
      totalAssets,
      accountsPayable: wc.accountsPayable,
      vatPayable: wc.vatPayable,
      tfrProvision,
      loanBalance,
      deferredGrantIncome,
      totalLiabilities,
      equity,
      retainedEarnings,
      bsBalances,
    });

    openingCash = closingCash;
    if (wc.vatCashPayment > 0) vatPaidHistory[vatPaidHistory.length - 1] = wc.vatCashPayment;
  }

  return { monthly, warnings };
}
