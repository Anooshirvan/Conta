import type { BusinessConfig } from '../types';
import type { BusinessConfig as FinanceBusinessConfig, RevenueStream } from '../../finance/types';

export interface BenchmarkRange {
  low: number;
  high: number;
}

export interface BusinessModelBenchmarks {
  grossMargin: BenchmarkRange;
  ebitdaMargin: BenchmarkRange;
  marketingToRevenue?: BenchmarkRange;
}

export const BENCHMARKS_BY_BUSINESS_MODEL: Record<BusinessConfig['businessModel'], BusinessModelBenchmarks> = {
  users: { grossMargin: { low: 0.65, high: 0.9 }, ebitdaMargin: { low: 0.1, high: 0.35 }, marketingToRevenue: { low: 0.2, high: 0.6 } },
  traffic: { grossMargin: { low: 0.25, high: 0.55 }, ebitdaMargin: { low: 0.05, high: 0.2 }, marketingToRevenue: { low: 0.08, high: 0.25 } },
  transactions: { grossMargin: { low: 0.6, high: 0.9 }, ebitdaMargin: { low: 0.08, high: 0.3 }, marketingToRevenue: { low: 0.15, high: 0.45 } },
  clients: { grossMargin: { low: 0.35, high: 0.7 }, ebitdaMargin: { low: 0.1, high: 0.3 }, marketingToRevenue: { low: 0.03, high: 0.12 } },
  units: { grossMargin: { low: 0.2, high: 0.45 }, ebitdaMargin: { low: 0.08, high: 0.22 } },
  capacity: { grossMargin: { low: 0.55, high: 0.75 }, ebitdaMargin: { low: 0.03, high: 0.15 } },
};

export const BUSINESS_MODELS = [
  { value: 'users', icon: '👤', label: 'Users / Customers', desc: 'SaaS, abbonamenti, app' },
  { value: 'traffic', icon: '🌐', label: 'Traffic → Conversions', desc: 'E-commerce, digital products' },
  { value: 'transactions', icon: '🔄', label: 'Transactions / Volume', desc: 'Marketplace, fintech, booking' },
  { value: 'clients', icon: '🤝', label: 'Clients / Contracts', desc: 'Consulenza, agenzie, B2B' },
  { value: 'units', icon: '📦', label: 'Units Sold', desc: 'Manifattura, retail, wholesale' },
  { value: 'capacity', icon: '🏨', label: 'Capacity / Utilization', desc: 'Ristoranti, hotel, palestre' },
] as const;

export const ITALY_REGIONS = [
  'Abruzzo', 'Basilicata', 'Calabria', 'Campania', 'Emilia-Romagna', 'Friuli Venezia Giulia',
  'Lazio', 'Liguria', 'Lombardia', 'Marche', 'Molise', 'Piemonte', 'Puglia',
  'Sardegna', 'Sicilia', 'Toscana', 'Trentino-Alto Adige', 'Umbria', "Valle d'Aosta", 'Veneto',
];

const defaultVolumeType: Record<string, RevenueStream['volumeType']> = {
  users: 'users',
  traffic: 'orders',
  transactions: 'gmv',
  clients: 'hours',
  units: 'units',
  capacity: 'covers',
};

export function getStep2Defaults(business: FinanceBusinessConfig): Partial<RevenueStream> {
  const stage = business.businessStage ?? 'pre-launch';
  const model = business.businessModel ?? 'units';
  const growthRate = stage === 'pre-launch' ? 4 : stage === 'early' ? 3 : 1.5;
  const churnRate = ['users', 'transactions'].includes(model) ? 2.5 : 0;
  return {
    name: 'Flusso principale',
    type: 'Recurring',
    volumeType: defaultVolumeType[model] ?? 'units',
    basePrice: 49,
    baseVolume: stage === 'existing' ? 40 : 10,
    growthRate,
    churnRate,
    vatRate: business.vatRateDefault ?? 22,
    paymentTerms: { p0: 100, p30: 0, p60: 0, p90: 0 },
  };
}

export async function mockAISuggest(label: string): Promise<string> {
  await new Promise((resolve) => globalThis.setTimeout(resolve, 1500));
  return `Suggerimento AI per ${label}: usa un valore prudente basato sul tuo modello e poi verifica con i dati reali.`;
}
