import type { CostItem } from '../types';

export interface APCarryForward {
  p30: number;
  p60: number;
  p90: number;
}

export interface CostsResult {
  cogsTotal: number;
  opexTotal: number;
  cashPaid: number;
  apCarriedForward: APCarryForward;
}

function isCostActive(item: CostItem, month: number): boolean {
  const starts = month >= item.startMonth;
  const beforeEnd = item.endMonth === undefined || month <= item.endMonth;
  return starts && beforeEnd;
}

function frequencyMatches(item: CostItem, month: number): boolean {
  if (item.frequency === 'monthly') return true;
  if (item.frequency === 'quarterly') return month % 3 === 0;
  if (item.frequency === 'annual') return month % 12 === 0;
  return month === item.startMonth;
}

export function computeCosts(
  costItems: CostItem[],
  month: number,
  revenueAtMonth: number,
  baseRevenue: number,
): CostsResult {
  let cogsTotal = 0;
  let opexTotal = 0;
  let cashPaid = 0;
  let apP30 = 0;
  let apP60 = 0;
  let apP90 = 0;

  costItems.forEach((item) => {
    if (!isCostActive(item, month) || !frequencyMatches(item, month)) {
      return;
    }

    const scaledAmount = item.costType === 'variable' && baseRevenue > 0 ? item.amount * (revenueAtMonth / baseRevenue) : item.amount;

    if (item.costLayer === 'cogs') cogsTotal += scaledAmount;
    else opexTotal += scaledAmount;

    if (!item.isCashItem) return;

    cashPaid += scaledAmount * item.paymentTerms.p0;
    apP30 += scaledAmount * item.paymentTerms.p30;
    apP60 += scaledAmount * item.paymentTerms.p60;
    apP90 += scaledAmount * item.paymentTerms.p90;
  });

  return {
    cogsTotal,
    opexTotal,
    cashPaid,
    apCarriedForward: { p30: apP30, p60: apP60, p90: apP90 },
  };
}
