import type { TaxConfig } from '../../types';
import { computeItalianTax } from './IT';
import { computeGenericTax } from './generic';

export function computeTax(
  countryCode: string,
  taxConfig: TaxConfig,
  yearlyEBT: number,
  yearlyEBITDA: number,
  yearlyRevenue: number,
  yearlyPersonnelCost: number,
  yearlyInterestExpense: number,
  priorYearLoss: number,
  currentMonth: number,
  isMonthlyAccrual: boolean,
) {
  if (countryCode === 'IT') {
    return computeItalianTax(
      taxConfig,
      yearlyEBT,
      yearlyEBITDA,
      yearlyRevenue,
      yearlyPersonnelCost,
      yearlyInterestExpense,
      priorYearLoss,
      currentMonth,
      isMonthlyAccrual,
    );
  }
  return computeGenericTax(taxConfig, yearlyEBT, priorYearLoss, currentMonth);
}
