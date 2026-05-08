import type { RevenueStream } from '../types';

const PERCENT_DIVISOR = 100;
const MONTHS_IN_YEAR = 12;

export interface RevenueMonthResult {
  streamId: string;
  grossRevenue: number;
  vatCollected: number;
  netRevenue: number;
  cashReceived: number;
  arCarriedForward: { p30: number; p60: number; p90: number };
}

export function computeRevenue(
  streams: RevenueStream[],
  month: number,
  priorMonthRevenues: Map<string, number[]>,
  calendarStartMonth: number,
): RevenueMonthResult[] {
  const startMonthIndex = calendarStartMonth - 1;

  return streams
    .filter((stream) => stream.active && month >= stream.startMonth)
    .map((stream) => {
      const elapsedMonths = month - stream.startMonth;
      const growthFactor = (1 + stream.growthRate / PERCENT_DIVISOR) ** elapsedMonths;
      const churnFactor = (1 - stream.churnRate / PERCENT_DIVISOR) ** elapsedMonths;
      const volumeAtMonth = stream.baseVolume * growthFactor * churnFactor;
      const seasonalityIndex = stream.seasonalityIndex[(startMonthIndex + month) % MONTHS_IN_YEAR] ?? 1;

      let grossRevenue =
        stream.volumeType === 'gmv'
          ? volumeAtMonth * stream.basePrice
          : stream.basePrice * volumeAtMonth * seasonalityIndex;

      if (stream.historicalMonthlyRevenue !== undefined && month === stream.startMonth) {
        grossRevenue = stream.historicalMonthlyRevenue * seasonalityIndex;
      }

      const vatCollected = grossRevenue * stream.vatRate;
      const netRevenue = grossRevenue;
      const cashReceived = grossRevenue * stream.paymentTerms.p0;
      const result: RevenueMonthResult = {
        streamId: stream.id,
        grossRevenue,
        vatCollected,
        netRevenue,
        cashReceived,
        arCarriedForward: {
          p30: grossRevenue * stream.paymentTerms.p30,
          p60: grossRevenue * stream.paymentTerms.p60,
          p90: grossRevenue * stream.paymentTerms.p90,
        },
      };

      const history = priorMonthRevenues.get(stream.id) ?? [];
      history[month] = grossRevenue;
      priorMonthRevenues.set(stream.id, history);
      return result;
    });
}
