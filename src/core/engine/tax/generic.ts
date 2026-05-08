import type { TaxConfig } from '../../types';

const MONTHS_IN_YEAR = 12;

export function computeGenericTax(
  taxConfig: TaxConfig,
  yearlyEBT: number,
  priorYearLoss: number,
  currentMonth: number,
): { taxAmount: number; taxCashPayment: number } {
  let taxableBase = yearlyEBT;
  if (yearlyEBT > 0 && priorYearLoss > 0 && taxConfig.lossCarryForwardEnabled) {
    const offset = Math.min(priorYearLoss, yearlyEBT * taxConfig.lossCarryForwardCap);
    taxableBase = Math.max(0, yearlyEBT - offset);
  } else if (yearlyEBT <= 0) {
    taxableBase = 0;
  }

  const annualTax = taxableBase * taxConfig.corporateTaxRate;
  const monthNumber = (currentMonth % MONTHS_IN_YEAR) + 1;
  const taxCashPayment = taxConfig.taxPaymentMonths.includes(monthNumber) ? annualTax / taxConfig.taxPaymentMonths.length : 0;
  return { taxAmount: annualTax / MONTHS_IN_YEAR, taxCashPayment };
}
