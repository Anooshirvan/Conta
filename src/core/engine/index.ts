import type { AnnualSummary, EngineOutput, Scenario, WizardData } from '../types';
import { computeKpis } from './kpis';
import { buildMonthlyStatements } from './statements';
import { runValidationRules } from '../validation/engine';

const MONTHS_IN_YEAR = 12;

function buildAnnual(monthly: EngineOutput['monthly'], startYear: number): AnnualSummary[] {
  const years = Math.ceil(monthly.length / MONTHS_IN_YEAR);
  const annual: AnnualSummary[] = [];
  for (let y = 0; y < years; y += 1) {
    const rows = monthly.slice(y * MONTHS_IN_YEAR, (y + 1) * MONTHS_IN_YEAR);
    if (rows.length === 0) continue;
    const revenue = rows.reduce((acc, row) => acc + row.netRevenue, 0);
    const grossProfit = rows.reduce((acc, row) => acc + row.grossProfit, 0);
    const ebitda = rows.reduce((acc, row) => acc + row.ebitda, 0);
    const netIncome = rows.reduce((acc, row) => acc + row.netIncome, 0);
    const operatingCashflow = rows.reduce((acc, row) => acc + row.operatingCashflow, 0);
    annual.push({
      year: startYear + y,
      revenue,
      grossProfit,
      grossMargin: revenue > 0 ? grossProfit / revenue : 0,
      ebitda,
      ebitdaMargin: revenue > 0 ? ebitda / revenue : 0,
      netIncome,
      netMargin: revenue > 0 ? netIncome / revenue : 0,
      operatingCashflow,
      closingCash: rows[rows.length - 1].closingCash,
      headcount: rows.reduce((acc, row) => acc + row.personnel, 0) / Math.max(1, rows.length),
    });
  }
  return annual;
}

export function runEngine(data: WizardData, scenarioId: string): EngineOutput {
  const scenario: Scenario | undefined = data.scenarios.find((item) => item.id === scenarioId);
  if (!scenario) {
    throw new Error(`Scenario not found: ${scenarioId}`);
  }

  const built = buildMonthlyStatements(
    {
      startMonth: data.business.startMonth,
      startYear: data.business.startYear,
      initialCash: data.business.initialCash,
      projectionMonths: data.business.projectionMonths,
      countryCode: data.business.countryCode,
    },
    scenario,
  );
  const annual = buildAnnual(built.monthly, data.business.startYear);
  const kpis = computeKpis(built.monthly, scenario, data.business.businessModel);
  const validationWarnings = runValidationRules(data, built.monthly);
  return {
    monthly: built.monthly,
    annual,
    kpis,
    warnings: [...validationWarnings, ...built.warnings],
    computedAt: new Date().toISOString(),
  };
}
