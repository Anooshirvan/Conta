import type { TaxConfig, WizardWarning } from '../../types';

const ITALIAN_IRES_RATE = 0.24; // Italian IRES 24% per art. 77 TUIR
const JUNE_MONTH = 6;
const NOVEMBER_MONTH = 11;
const JUNE_ADVANCE_SHARE = 0.4;
const NOVEMBER_ADVANCE_SHARE = 0.6;

export interface ITTaxResult {
  regime: 'forfettario' | 'ordinario';
  iresBase: number;
  iresAmount: number;
  irapBase: number;
  irapAmount: number;
  totalTaxAccrued: number;
  taxCashPayment: number;
  deferredTaxLiability: number;
  forfettarioTaxableBase: number;
  forfettarioTax: number;
  lossCarriedForward: number;
  lossUsedThisYear: number;
  warnings: WizardWarning[];
}

export function computeItalianTax(
  taxConfig: TaxConfig,
  yearlyEBT: number,
  yearlyEBITDA: number,
  yearlyRevenue: number,
  yearlyPersonnelCost: number,
  yearlyInterestExpense: number,
  priorYearLoss: number,
  currentMonth: number,
  isMonthlyAccrual: boolean,
): ITTaxResult {
  const warnings: WizardWarning[] = [];

  if (taxConfig.regime === 'forfettario') {
    if (yearlyRevenue > taxConfig.forfettarioRevenueThreshold) {
      warnings.push({
        id: `forfettario-threshold-${currentMonth}`,
        step: 7,
        severity: 'error',
        title: 'Soglia forfettario superata',
        message:
          'Ricavi superiori a €85.000: non è possibile applicare il regime forfettario. Passa al regime ordinario per continuare.',
      });
      return {
        regime: 'forfettario',
        iresBase: 0,
        iresAmount: 0,
        irapBase: 0,
        irapAmount: 0,
        totalTaxAccrued: 0,
        taxCashPayment: 0,
        deferredTaxLiability: 0,
        forfettarioTaxableBase: 0,
        forfettarioTax: 0,
        lossCarriedForward: priorYearLoss,
        lossUsedThisYear: 0,
        warnings,
      };
    }
    const taxableBase = yearlyRevenue * taxConfig.forfettarioCoefficient;
    const forfettarioTax = taxableBase * taxConfig.forfettarioSubstitutiveRate;
    const monthNumber = (currentMonth % 12) + 1;
    const taxCashPayment = taxConfig.taxPaymentMonths.includes(monthNumber) ? forfettarioTax / taxConfig.taxPaymentMonths.length : 0;
    const totalTaxAccrued = isMonthlyAccrual ? forfettarioTax / 12 : taxCashPayment;
    return {
      regime: 'forfettario',
      iresBase: 0,
      iresAmount: 0,
      irapBase: 0,
      irapAmount: 0,
      totalTaxAccrued,
      taxCashPayment,
      deferredTaxLiability: Math.max(0, forfettarioTax - taxCashPayment),
      forfettarioTaxableBase: taxableBase,
      forfettarioTax,
      lossCarriedForward: priorYearLoss,
      lossUsedThisYear: 0,
      warnings,
    };
  }

  let iresBase = 0;
  let lossUsedThisYear = 0;
  let lossCarriedForward = priorYearLoss;
  if (yearlyEBT > 0 && priorYearLoss > 0 && taxConfig.lossCarryForwardEnabled) {
    const maxOffset = yearlyEBT * taxConfig.lossCarryForwardCap;
    lossUsedThisYear = Math.min(priorYearLoss, maxOffset);
    iresBase = yearlyEBT - lossUsedThisYear;
    lossCarriedForward = priorYearLoss - lossUsedThisYear;
  } else if (yearlyEBT <= 0) {
    iresBase = 0;
    lossCarriedForward = priorYearLoss + Math.abs(yearlyEBT);
  } else {
    iresBase = yearlyEBT;
  }

  const iresRate = taxConfig.corporateTaxRate || ITALIAN_IRES_RATE;
  const iresAmount = iresBase * iresRate;

  // Simplified IRAP approximation accepted for planning disclosures.
  const irapBase = Math.max(0, yearlyEBITDA + yearlyPersonnelCost - yearlyInterestExpense);
  const irapAmount = irapBase * taxConfig.additionalLevyRate;
  const annualTax = iresAmount + irapAmount;
  const monthNumber = (currentMonth % 12) + 1;
  const junePayment = monthNumber === JUNE_MONTH ? annualTax * JUNE_ADVANCE_SHARE : 0;
  const novPayment = monthNumber === NOVEMBER_MONTH ? annualTax * NOVEMBER_ADVANCE_SHARE : 0;
  const taxCashPayment = junePayment + novPayment;
  const totalTaxAccrued = isMonthlyAccrual ? annualTax / 12 : taxCashPayment;

  return {
    regime: 'ordinario',
    iresBase,
    iresAmount,
    irapBase,
    irapAmount,
    totalTaxAccrued,
    taxCashPayment,
    deferredTaxLiability: Math.max(0, annualTax - taxCashPayment),
    forfettarioTaxableBase: 0,
    forfettarioTax: 0,
    lossCarriedForward,
    lossUsedThisYear,
    warnings,
  };
}
