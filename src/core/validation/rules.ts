import type { MonthlyRow, WizardData, WizardWarning } from '../types';

const FORFETTARIO_THRESHOLD = 85000;

function warning(id: string, title: string, message: string, step = 7, severity: WizardWarning['severity'] = 'warning'): WizardWarning {
  return { id, step, severity, title, message };
}

export function ruleChurnHigherThanGrowth(data: WizardData): WizardWarning | null {
  if (!['SaaS', 'Marketplace'].includes(data.business.businessModel)) return null;
  const found = data.scenarios.some((s) => s.revenueStreams.some((r) => r.churnRate > r.growthRate));
  return found ? warning('rule-1', 'Churn exceeds growth', 'Subscriber base is shrinking because churn is above growth.') : null;
}

export function ruleServiziUtilisation(data: WizardData): WizardWarning | null {
  if (data.business.businessModel !== 'Servizi') return null;
  const overload = data.scenarios.some((s) => s.revenueStreams.some((r) => r.volumeType === 'hours' && r.baseVolume > 180));
  return overload ? warning('rule-2', 'Utilisation too high', 'Utilisation above 90% indicates headcount may be insufficient.') : null;
}

export function ruleHardwareMissingStreams(data: WizardData): WizardWarning | null {
  if (data.business.businessModel !== 'HardwareSW') return null;
  const hasHardware = data.scenarios.some((s) => s.revenueStreams.some((r) => /hardware|device|unit/i.test(r.name)));
  const hasSoftware = data.scenarios.some((s) => s.revenueStreams.some((r) => /software|license|subscription/i.test(r.name)));
  return !hasHardware || !hasSoftware
    ? warning('rule-3', 'Missing HardwareSW split', 'HardwareSW model should include both hardware and software streams.')
    : null;
}

export function ruleForfettarioThreshold(data: WizardData): WizardWarning | null {
  if (data.business.regime !== 'forfettario') return null;
  const annualRevenue = data.scenarios.reduce((acc, s) => acc + s.revenueStreams.reduce((a, r) => a + r.basePrice * r.baseVolume * 12, 0), 0);
  return annualRevenue > FORFETTARIO_THRESHOLD
    ? warning('rule-4', 'Forfettario threshold exceeded', 'Revenue exceeds €85,000 threshold for forfettario regime.', 6, 'error')
    : null;
}

export function ruleNoRevenueStreams(data: WizardData): WizardWarning | null {
  const hasAny = data.scenarios.some((s) => s.revenueStreams.length > 0);
  return hasAny ? null : warning('rule-7', 'No revenue streams', 'At least one revenue stream is required.');
}

export function ruleBurnRate(monthly: MonthlyRow[]): WizardWarning | null {
  const subset = monthly.slice(3, 12);
  const triggered = subset.some((m) => {
    const burn = Math.max(0, -m.operatingCashflow);
    return m.netRevenue > 0 && burn > m.netRevenue * 3;
  });
  return triggered ? warning('rule-5', 'Excessive burn rate', 'Burn rate exceeds 3x revenue between months 3 and 12.') : null;
}

export function ruleSaasGrossMargin(monthly: MonthlyRow[], data: WizardData): WizardWarning | null {
  if (data.business.businessModel !== 'SaaS') return null;
  const low = monthly.some((m) => m.grossMargin < 0.1);
  return low ? warning('rule-6', 'Low SaaS gross margin', 'Gross margin below 10% is structurally unsustainable for SaaS.') : null;
}

export function rulePaymentTermsSum(data: WizardData): WizardWarning | null {
  const invalidRevenue = data.scenarios.some((s) =>
    s.revenueStreams.some((r) => Math.abs(r.paymentTerms.p0 + r.paymentTerms.p30 + r.paymentTerms.p60 + r.paymentTerms.p90 - 1) >= 0.001),
  );
  const invalidCosts = data.scenarios.some((s) =>
    s.costItems.some((c) => Math.abs(c.paymentTerms.p0 + c.paymentTerms.p30 + c.paymentTerms.p60 + c.paymentTerms.p90 - 1) >= 0.001),
  );
  return invalidRevenue || invalidCosts ? warning('rule-8', 'Invalid payment terms', 'Payment terms must sum to 1.0.') : null;
}

export function ruleCashNegative(monthly: MonthlyRow[]): WizardWarning | null {
  const hasNegative = monthly.some((m) => m.closingCash < 0);
  return hasNegative ? warning('rule-9', 'Negative cash', 'Cash becomes negative in at least one month.', 7, 'warning') : null;
}

export function ruleLoanServiceCoverage(monthly: MonthlyRow[]): WizardWarning | null {
  const overloaded = monthly.some((m) => m.netRevenue > 0 && m.loanRepayments > m.netRevenue * 0.4);
  return overloaded ? warning('rule-10', 'High debt service', 'Loan repayment exceeds 40% of revenue in at least one month.') : null;
}

export function ruleTfrProvisionFunded(monthly: MonthlyRow[]): WizardWarning | null {
  const bad = monthly.some((m) => m.tfrProvision > 0 && m.totalLiabilities < m.tfrProvision);
  return bad ? warning('rule-11', 'TFR not reflected', 'TFR provision appears unfunded on the balance sheet.') : null;
}

export function ruleForfettarioMultipleOwners(data: WizardData): WizardWarning | null {
  if (data.business.countryCode !== 'IT' || data.business.regime !== 'forfettario') return null;
  return data.business.ownerCount > 1
    ? warning('rule-12', 'Forfettario owner mismatch', 'Italian forfettario regime is not valid with multiple owners.', 6, 'error')
    : null;
}

export function ruleIrapZeroOrdinario(data: WizardData): WizardWarning | null {
  if (data.business.countryCode !== 'IT' || data.business.regime !== 'ordinario') return null;
  const hasZero = data.scenarios.some((s) => s.taxConfig.additionalLevyRate === 0);
  return hasZero ? warning('rule-13', 'IRAP set to zero', 'IRAP should generally be 3.9% for ordinario Italian companies.') : null;
}

export function ruleFiscalITOutsideItaly(data: WizardData): WizardWarning | null {
  if (data.business.countryCode === 'IT') return null;
  const used = data.scenarios.some((s) => s.assets.some((a) => a.depreciationMethod === 'fiscal-IT'));
  return used ? warning('rule-14', 'Fiscal-IT outside Italy', 'fiscal-IT depreciation method should not be used for non-Italian entities.') : null;
}

export function ruleNegativeEbitdaYear2Year3(monthly: MonthlyRow[]): WizardWarning | null {
  const year2And3 = monthly.slice(12, 36);
  if (year2And3.length === 0) return null;
  const alwaysNegative = year2And3.every((m) => m.ebitda < 0);
  return alwaysNegative ? warning('rule-15', 'No path to profitability', 'EBITDA is negative in every month of years 2 and 3.') : null;
}
