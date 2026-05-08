export interface CountryConfig {
  code: string;
  name: string;
  currencyCode: string;
  locale: string;
  vatRates: { standard: number; reduced: number[]; zero: number };
  defaultVatRate: number;
  employerCostMultiplier: number;
  defaultBonusMonths: number;
  corporateTaxRate: number;
  surchargeRate: number;
  lossCarryForwardCap: number;
  taxPaymentMonths: number[];
  legalForms: string[];
  hasForFaitRegime: boolean;
  forFaitThreshold?: number;
}

export const COUNTRIES: Record<string, CountryConfig> = {
  IT: {
    code: 'IT',
    name: 'Italia',
    currencyCode: 'EUR',
    locale: 'it-IT',
    vatRates: { standard: 0.22, reduced: [0.1, 0.05, 0.04], zero: 0 },
    defaultVatRate: 0.22,
    employerCostMultiplier: 1.3,
    defaultBonusMonths: 13,
    corporateTaxRate: 0.24,
    surchargeRate: 0.039,
    lossCarryForwardCap: 0.8,
    taxPaymentMonths: [6, 11],
    legalForms: ['SRL', 'SRLS', 'SPA', 'SNC', 'SAS', 'Ditta individuale', 'Libero professionista'],
    hasForFaitRegime: true,
    forFaitThreshold: 85000,
  },
  _GENERIC: {
    code: '_GENERIC',
    name: 'Generic',
    currencyCode: 'EUR',
    locale: 'en-GB',
    vatRates: { standard: 0.2, reduced: [0.05], zero: 0 },
    defaultVatRate: 0.2,
    employerCostMultiplier: 1.15,
    defaultBonusMonths: 12,
    corporateTaxRate: 0.25,
    surchargeRate: 0,
    lossCarryForwardCap: 1,
    taxPaymentMonths: [3, 9],
    legalForms: ['Limited company', 'Sole trader', 'Partnership'],
    hasForFaitRegime: false,
  },
};

export function getCountry(code: string): CountryConfig {
  return COUNTRIES[code] ?? COUNTRIES._GENERIC;
}
