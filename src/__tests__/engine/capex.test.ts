import { computeCapex } from '@/src/core/engine/capex';
import type { AssetItem } from '@/src/core/types';

const asset: AssetItem = {
  id: '55555555-5555-5555-5555-555555555555',
  name: 'Laptop',
  category: 'computer',
  purchaseCost: 12000,
  residualValue: 2000,
  purchaseMonth: 0,
  usefulLifeYears: 5,
  depreciationMethod: 'straight-line',
  vatRate: 0.22,
  paymentTerms: { p0: 1, p30: 0, p60: 0, p90: 0 },
};

describe('computeCapex', () => {
  it('subtracts residual in straight-line', () => {
    const result = computeCapex([asset], 1);
    expect(result.depreciation).toBeCloseTo((12000 - 2000) / 5 / 12, 6);
  });

  it('does not depreciate in purchase month', () => {
    const result = computeCapex([asset], 0);
    expect(result.depreciation).toBe(0);
  });

  it('does not go below residual value', () => {
    const result = computeCapex([asset], 200);
    expect(result.nbvByAsset.get(asset.id)).toBe(2000);
  });

  it('uses fiscal IT computer rate', () => {
    const result = computeCapex([{ ...asset, depreciationMethod: 'fiscal-IT', residualValue: 0 }], 1);
    expect(result.depreciation).toBeCloseTo((12000 * 0.2) / 12, 6);
  });

  it('has capex cash outflow only on purchase month', () => {
    expect(computeCapex([asset], 0).capexCashOut).toBe(12000);
    expect(computeCapex([asset], 1).capexCashOut).toBe(0);
  });
});
