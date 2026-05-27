import {
  ScenarioData,
  BusinessConfig,
  MonthlyCashflow,
  MonthlyPL,
  RevenueStream,
  CostItem,
  PersonnelItem,
} from './types.js';
import { CapexItem } from './types.js';

/**
 * Calculates monthly cash flow based on payment terms
 */
export function calculateMonthlyCashflow(
  scenario: ScenarioData,
  business: BusinessConfig,
  monthlyPL: MonthlyPL[],
  totalMonths: number = 36
): MonthlyCashflow[] {
  const cashflow: MonthlyCashflow[] = [];
  
  // Track receivables and payables by month
  const receivables: number[] = new Array(totalMonths + 3).fill(0); // +3 for 90-day terms
  const payables: number[] = new Array(totalMonths + 3).fill(0);
  const personnelPayables: number[] = new Array(totalMonths + 1).fill(0);
  const taxPayables: number[] = new Array(totalMonths + 1).fill(0);
  
  let openingCash = business.initialCash;
  
  for (let month = 1; month <= totalMonths; month++) {
    const pl = monthlyPL[month - 1];
    
    // Operating cash flow - Revenue collection
    let revenueCollected = 0;
    for (const stream of scenario.revenueStreams) {
      const streamRevenueNet = stream.monthlyRevenue?.[month - 1] ?? stream.basePrice ?? 0;
      const streamRevenueGross = streamRevenueNet + (streamRevenueNet * (stream.vatRate / 100));
      
      // Apply payment terms
      if (month <= totalMonths) {
        revenueCollected += streamRevenueGross * (stream.paymentTerms.p0 / 100);
        if (month + 1 <= totalMonths) {
          receivables[month] += streamRevenueGross * (stream.paymentTerms.p30 / 100);
        }
        if (month + 2 <= totalMonths) {
          receivables[month + 1] += streamRevenueGross * (stream.paymentTerms.p60 / 100);
        }
        if (month + 3 <= totalMonths) {
          receivables[month + 2] += streamRevenueGross * (stream.paymentTerms.p90 / 100);
        }
      }
    }
    
    // Collect receivables from previous months
    revenueCollected += receivables[month - 1] || 0;
    receivables[month - 1] = 0;
    
    // Operating cash flow - Cost payments
    let costsPaid = 0;
    
    // Purchases
    for (const purchase of scenario.purchases) {
      if (purchase.frequency === 'monthly' || (purchase.frequency === 'one-time' && purchase.occurrenceMonth === month)) {
        const costAmount = purchase.amount + (purchase.amount * purchase.vatRate / 100);
        
        if (month <= totalMonths) {
          costsPaid += costAmount * (purchase.paymentTerms.p0 / 100);
          if (month + 1 <= totalMonths) {
            payables[month] += costAmount * (purchase.paymentTerms.p30 / 100);
          }
          if (month + 2 <= totalMonths) {
            payables[month + 1] += costAmount * (purchase.paymentTerms.p60 / 100);
          }
          if (month + 3 <= totalMonths) {
            payables[month + 2] += costAmount * (purchase.paymentTerms.p90 / 100);
          }
        }
      }
    }
    
    // Variable and fixed costs
    for (const cost of scenario.costs) {
      if (cost.frequency === 'monthly' || (cost.frequency === 'one-time' && cost.occurrenceMonth === month)) {
        const costAmount = cost.amount + (cost.amount * cost.vatRate / 100);
        
        if (month <= totalMonths) {
          costsPaid += costAmount * (cost.paymentTerms.p0 / 100);
          if (month + 1 <= totalMonths) {
            payables[month] += costAmount * (cost.paymentTerms.p30 / 100);
          }
          if (month + 2 <= totalMonths) {
            payables[month + 1] += costAmount * (cost.paymentTerms.p60 / 100);
          }
          if (month + 3 <= totalMonths) {
            payables[month + 2] += costAmount * (cost.paymentTerms.p90 / 100);
          }
        }
      }
    }
    
    // Pay previous payables
    costsPaid += payables[month - 1] || 0;
    payables[month - 1] = 0;
    
    // Personnel payments (typically paid in the same month)
    const personnelPaid = pl.personnelTotal;
    
    // Tax payments (timing can be monthly accrual or annual settlement)
    let taxesPaid = 0;
    const paymentTiming = (business.taxes && business.taxes.paymentTiming) || "annual-settlement";

    if (paymentTiming === "monthly-accrual") {
      // Pay last month, accrue this month
      if (month > 1) {
        taxesPaid = taxPayables[month - 1] || 0;
      }
      taxPayables[month] = pl.taxes;
    } else {
      // Annual settlement: accrue during the year, pay in the first month of next year
      const yearIndex = Math.floor((month - 1) / 12);
      const firstMonthOfNextYear = yearIndex * 12 + 13;

      taxPayables[month] = (taxPayables[month] || 0) + pl.taxes;

      if (month === firstMonthOfNextYear && month <= totalMonths) {
        taxesPaid = taxPayables[month] || 0;
        taxPayables[month] = 0;
      }
    }
    
    const operatingCashflow = revenueCollected - costsPaid - personnelPaid - taxesPaid;
    
    // Investing cash flow - CAPEX
    let investingCashflow = 0;
    for (const capex of scenario.capex) {
      if (capex.purchaseMonth === month) {
        investingCashflow -= capex.amount; // Outflow
      }
    }
    
    // Financing cash flow (simplified - no loans for now)
    const financingCashflow = 0;
    
    const netCashflow = operatingCashflow + investingCashflow + financingCashflow;
    const closingCash = openingCash + netCashflow;
    
    cashflow.push({
      month,
      year: pl.year,
      operatingCashflow,
      investingCashflow,
      financingCashflow,
      netCashflow,
      openingCash,
      closingCash,
    });
    
    openingCash = closingCash;
  }
  
  return cashflow;
}
