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
  SaaS: { grossMargin: { low: 0.65, high: 0.9 }, ebitdaMargin: { low: 0.1, high: 0.35 }, marketingToRevenue: { low: 0.2, high: 0.6 } },
  Ecommerce: { grossMargin: { low: 0.25, high: 0.55 }, ebitdaMargin: { low: 0.05, high: 0.2 }, marketingToRevenue: { low: 0.08, high: 0.25 } },
  Servizi: { grossMargin: { low: 0.35, high: 0.7 }, ebitdaMargin: { low: 0.1, high: 0.3 }, marketingToRevenue: { low: 0.03, high: 0.12 } },
  Manifattura: { grossMargin: { low: 0.2, high: 0.45 }, ebitdaMargin: { low: 0.08, high: 0.22 } },
  Ristorante: { grossMargin: { low: 0.55, high: 0.75 }, ebitdaMargin: { low: 0.03, high: 0.15 } },
  Marketplace: { grossMargin: { low: 0.6, high: 0.9 }, ebitdaMargin: { low: 0.08, high: 0.3 }, marketingToRevenue: { low: 0.15, high: 0.45 } },
  HardwareSW: { grossMargin: { low: 0.35, high: 0.65 }, ebitdaMargin: { low: 0.05, high: 0.2 }, marketingToRevenue: { low: 0.08, high: 0.25 } },
  Retail: { grossMargin: { low: 0.25, high: 0.5 }, ebitdaMargin: { low: 0.03, high: 0.12 }, marketingToRevenue: { low: 0.02, high: 0.1 } },
  Altro: { grossMargin: { low: 0.2, high: 0.75 }, ebitdaMargin: { low: 0.02, high: 0.25 } },
};

export const BUSINESS_MODELS = [
  { value: 'SaaS', icon: '⚡', label: 'SaaS', desc: 'Software in abbonamento' },
  { value: 'Ecommerce', icon: '🛍️', label: 'E-commerce', desc: 'Vendita prodotti online' },
  { value: 'Servizi', icon: '🤝', label: 'Servizi', desc: 'Consulenza e prestazioni' },
  { value: 'Manifattura', icon: '🏭', label: 'Manifattura', desc: 'Produzione fisica' },
  { value: 'Ristorante', icon: '🍽️', label: 'Ristorazione', desc: 'Food & beverage' },
  { value: 'Marketplace', icon: '🔄', label: 'Marketplace', desc: 'Piattaforma multi-vendor' },
  { value: 'HardwareSW', icon: '🔧', label: 'Hardware + SW', desc: 'Prodotto + software' },
  { value: 'Retail', icon: '🏪', label: 'Retail', desc: 'Negozio fisico o ibrido' },
  { value: 'Altro', icon: '✦', label: 'Altro', desc: 'Modello personalizzato' },
] as const;

export const ITALY_REGIONS = [
  'Abruzzo', 'Basilicata', 'Calabria', 'Campania', 'Emilia-Romagna', 'Friuli Venezia Giulia',
  'Lazio', 'Liguria', 'Lombardia', 'Marche', 'Molise', 'Piemonte', 'Puglia',
  'Sardegna', 'Sicilia', 'Toscana', 'Trentino-Alto Adige', 'Umbria', "Valle d'Aosta", 'Veneto',
];

const defaultVolumeType: Record<string, RevenueStream['volumeType']> = {
  SaaS: 'users',
  Ecommerce: 'orders',
  Servizi: 'hours',
  Manifattura: 'units',
  Ristorante: 'covers',
  Marketplace: 'gmv',
  'Hardware+SW': 'units',
  Retail: 'units',
  Altro: 'units',
};

export function getStep2Defaults(business: FinanceBusinessConfig): Partial<RevenueStream> {
  const stage = business.businessStage ?? 'pre-launch';
  const model = business.businessModel ?? 'Altro';
  const growthRate = stage === 'pre-launch' ? 4 : stage === 'early' ? 3 : 1.5;
  const churnRate = ['SaaS', 'Marketplace', 'Hardware+SW'].includes(model) ? 2.5 : 0;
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
