import type { MonthlyRow, WizardData, WizardWarning } from '../types';
import {
  ruleBurnRate,
  ruleCashNegative,
  ruleChurnHigherThanGrowth,
  ruleFiscalITOutsideItaly,
  ruleForfettarioMultipleOwners,
  ruleForfettarioThreshold,
  ruleHardwareMissingStreams,
  ruleIrapZeroOrdinario,
  ruleLoanServiceCoverage,
  ruleNegativeEbitdaYear2Year3,
  ruleNoRevenueStreams,
  rulePaymentTermsSum,
  ruleSaasGrossMargin,
  ruleServiziUtilisation,
  ruleTfrProvisionFunded,
} from './rules';

export function runValidationRules(data: WizardData, monthly: MonthlyRow[]): WizardWarning[] {
  const all = [
    ruleChurnHigherThanGrowth(data),
    ruleServiziUtilisation(data),
    ruleHardwareMissingStreams(data),
    ruleForfettarioThreshold(data),
    ruleBurnRate(monthly),
    ruleSaasGrossMargin(monthly, data),
    ruleNoRevenueStreams(data),
    rulePaymentTermsSum(data),
    ruleCashNegative(monthly),
    ruleLoanServiceCoverage(monthly),
    ruleTfrProvisionFunded(monthly),
    ruleForfettarioMultipleOwners(data),
    ruleIrapZeroOrdinario(data),
    ruleFiscalITOutsideItaly(data),
    ruleNegativeEbitdaYear2Year3(monthly),
  ];
  return all.filter((item): item is WizardWarning => item !== null);
}
