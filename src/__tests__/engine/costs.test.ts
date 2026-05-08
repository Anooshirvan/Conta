import { computeCosts } from '@/src/core/engine/costs';
import type { CostItem } from '@/src/core/types';

const item: CostItem = {
  id: '22222222-2222-2222-2222-222222222222',
  name: 'Rent',
  costLayer: 'opex',
  category: 'rent',
  amount: 1000,
  frequency: 'monthly',
  costType: 'fixed',
  vatRate: 0.22,
  paymentTerms: { p0: 1, p30: 0, p60: 0, p90: 0 },
  startMonth: 0,
  isCashItem: true,
};

describe('computeCosts', () => {
  it('computes opex totals', () => {
    const result = computeCosts([item], 0, 1000, 1000);
    expect(result.opexTotal).toBe(1000);
    expect(result.cashPaid).toBe(1000);
  });
});
