import {
  ScenarioData,
  BusinessConfig,
  ModelOutput,
} from './types.js';
import { calculateMonthlyPL } from './pl.js';
import { calculateMonthlyCashflow } from './cashflow.js';
import { calculateAnnualBalanceSheet } from './balancesheet.js';
import { calculateKPIs } from './kpis.js';
import {
  calculateAllDepreciations,
  CapexItem,
} from './depreciation.js';
import { generateRevenueFromDrivers, applyScenarioOverrides } from './driverEngine.js';

/**
 * Main financial engine - generates all financial statements
 */
export function generateFinancialModel(
  scenario: ScenarioData,
  business: BusinessConfig,
  totalMonths: number = 36
): ModelOutput {
  // Pre-process scenario with drivers layer if any
  const projectionYears = Math.ceil(totalMonths / 12);
  // 1. Apply overrides
  const overriddenScenario = applyScenarioOverrides(scenario);

  // 2. Process drivers
  const processedScenario: ScenarioData = {
    ...overriddenScenario,
    revenueStreams: generateRevenueFromDrivers(overriddenScenario.revenueStreams, projectionYears)
  };

  // Calculate depreciation schedules first
  const depreciationSchedules = calculateAllDepreciations(
    processedScenario.capex,
    totalMonths
  );
  
  // Calculate monthly P&L
  const monthlyPL = calculateMonthlyPL(
    processedScenario,
    business,
    totalMonths,
    depreciationSchedules
  );
  
  // Calculate monthly cash flow
  const monthlyCashflow = calculateMonthlyCashflow(
    processedScenario,
    business,
    monthlyPL,
    totalMonths
  );
  
  // Calculate annual balance sheet
  const annualBalanceSheet = calculateAnnualBalanceSheet(
    business,
    monthlyPL,
    monthlyCashflow,
    depreciationSchedules,
    totalMonths
  );
  
  // Calculate KPIs
  const kpis = calculateKPIs(monthlyPL, monthlyCashflow, annualBalanceSheet);
  
  return {
    monthlyPL,
    monthlyCashflow,
    annualBalanceSheet,
    kpis,
    depreciation: depreciationSchedules,
  };
}

/**
 * Generates financial models for multiple scenarios
 */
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
