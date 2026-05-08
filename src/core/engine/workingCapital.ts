import type { APCarryForward } from './costs';

export interface ARCarryForward {
  p30: number;
  p60: number;
  p90: number;
}

export interface WCResult {
  accountsReceivable: number;
  badDebtExpense: number;
  accountsPayable: number;
  inventory: number;
  vatPayable: number;
  vatCashPayment: number;
}

export interface WorkingCapitalConfig {
  stockDays: number;
  safetyStockDays: number;
  badDebtAllowance: number;
  vatSettlementPeriod: 'monthly' | 'quarterly';
}

const DAYS_IN_YEAR = 365;
const MONTHS_IN_YEAR = 12;

function lastTwelveAverage(values: number[]): number {
  if (values.length === 0) return 0;
  const window = values.slice(Math.max(0, values.length - MONTHS_IN_YEAR));
  const sum = window.reduce((acc, value) => acc + value, 0);
  return sum / window.length;
}

export function computeWorkingCapital(
  config: WorkingCapitalConfig,
  month: number,
  revenueHistory: number[],
  cogsHistory: number[],
  arCarryForward: ARCarryForward,
  apCarryForward: APCarryForward,
  vatCollectedHistory: number[],
  vatPaidHistory: number[],
): WCResult {
  const grossAr = Math.max(0, arCarryForward.p30 + arCarryForward.p60 + arCarryForward.p90);
  const badDebtExpense = grossAr * config.badDebtAllowance;
  const accountsReceivable = Math.max(0, grossAr - badDebtExpense);
  const accountsPayable = Math.max(0, apCarryForward.p30 + apCarryForward.p60 + apCarryForward.p90);

  const annualCOGS = lastTwelveAverage(cogsHistory) * MONTHS_IN_YEAR;
  const inventoryDays = config.stockDays + config.safetyStockDays;
  const inventory = (annualCOGS / DAYS_IN_YEAR) * inventoryDays;

  const totalVatCollected = vatCollectedHistory.reduce((acc, value) => acc + value, 0);
  const totalVatPaid = vatPaidHistory.reduce((acc, value) => acc + value, 0);
  const vatPayable = totalVatCollected - totalVatPaid;

  const monthNumber = (month % MONTHS_IN_YEAR) + 1;
  const isQuarterlySettlementMonth = monthNumber % 3 === 0;
  const shouldSettle = config.vatSettlementPeriod === 'monthly' || isQuarterlySettlementMonth;
  const vatCashPayment = shouldSettle ? Math.max(0, vatPayable) : 0;

  return {
    accountsReceivable,
    badDebtExpense,
    accountsPayable,
    inventory,
    vatPayable: shouldSettle ? 0 : vatPayable,
    vatCashPayment,
  };
}
