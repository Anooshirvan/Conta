import { computeRevenue } from '@/src/core/engine/revenue';
import type { RevenueStream } from '@/src/core/types';

const baseStream: RevenueStream = {
  id: '11111111-1111-1111-1111-111111111111',
  name: 'Main',
  volumeType: 'units',
  baseVolume: 10,
  basePrice: 100,
  growthRate: 0,
  churnRate: 0,
  vatRate: 0.22,
  paymentTerms: { p0: 1, p30: 0, p60: 0, p90: 0 },
  seasonalityIndex: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
  startMonth: 0,
  active: true,
};

describe('computeRevenue', () => {
  it('computes basic price x volume', () => {
    const result = computeRevenue([baseStream], 0, new Map(), 1)[0];
    expect(result.grossRevenue).toBe(1000);
  });

  it('handles GMV commission stream', () => {
    const result = computeRevenue([{ ...baseStream, volumeType: 'gmv', baseVolume: 1000, basePrice: 0.1 }], 0, new Map(), 1)[0];
    expect(result.grossRevenue).toBe(100);
  });

  it('applies growth compounding', () => {
    const result = computeRevenue([{ ...baseStream, growthRate: 3 }], 12, new Map(), 1)[0];
    expect(result.grossRevenue).toBeCloseTo(1000 * 1.03 ** 12, 6);
  });

  it('applies churn reduction', () => {
    const result = computeRevenue([{ ...baseStream, churnRate: 2 }], 12, new Map(), 1)[0];
    expect(result.grossRevenue).toBeCloseTo(1000 * 0.98 ** 12, 6);
  });

  it('applies seasonality multiplier', () => {
    const seasonality = [2, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1];
    const result = computeRevenue([{ ...baseStream, seasonalityIndex: seasonality }], 0, new Map(), 1)[0];
    expect(result.grossRevenue).toBe(2000);
  });

  it('uses historicalMonthlyRevenue anchor at start month', () => {
    const result = computeRevenue([{ ...baseStream, historicalMonthlyRevenue: 5000 }], 0, new Map(), 1)[0];
    expect(result.grossRevenue).toBe(5000);
  });

  it('ignores stream before startMonth', () => {
    const result = computeRevenue([{ ...baseStream, startMonth: 3 }], 2, new Map(), 1);
    expect(result).toHaveLength(0);
  });

  it('splits payment terms to AR buckets', () => {
    const result = computeRevenue([{ ...baseStream, paymentTerms: { p0: 0.5, p30: 0.2, p60: 0.2, p90: 0.1 } }], 0, new Map(), 1)[0];
    expect(result.cashReceived).toBe(500);
    expect(result.arCarriedForward.p30).toBe(200);
    expect(result.arCarriedForward.p60).toBe(200);
    expect(result.arCarriedForward.p90).toBe(100);
  });

  it('handles zero base volume', () => {
    const result = computeRevenue([{ ...baseStream, baseVolume: 0 }], 0, new Map(), 1)[0];
    expect(result.grossRevenue).toBe(0);
  });
});
