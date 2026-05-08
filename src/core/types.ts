import { z } from 'zod';

export const BusinessConfigSchema = z.object({
  id: z.string().uuid().describe('Unique project ID, set once on creation'),
  businessModel: z
    .enum([
      'SaaS',
      'Ecommerce',
      'Servizi',
      'Manifattura',
      'Ristorante',
      'Marketplace',
      'HardwareSW',
      'Retail',
      'Altro',
    ])
    .describe('Primary business model used for assumptions and benchmark ranges'),
  businessStage: z
    .enum(['pre-launch', 'early', 'existing'])
    .describe('pre-launch = idea/planning; early = 0-18 months revenue; existing = established'),
  countryCode: z.string().length(2).default('IT').describe('ISO 3166-1 alpha-2 country code'),
  currencyCode: z.string().length(3).default('EUR').describe('ISO 4217 currency code'),
  legalForm: z.string().describe('Legal entity type, valid values depend on countryCode'),
  ownerCount: z.number().int().min(1).default(1).describe('Number of owners/partners in the legal entity'),
  region: z.string().optional().describe('Region/state within country — affects IRAP rate for Italy'),
  vatRateDefault: z.number().min(0).max(1).default(0.22).describe('Default VAT rate as decimal (0.22 = 22%)'),
  regime: z
    .enum(['forfettario', 'ordinario'])
    .default('ordinario')
    .describe('Tax regime — forfettario only valid for Italian sole traders below €85k'),
  startMonth: z.number().int().min(1).max(12).default(1).describe('Calendar month where projection starts (1 = January)'),
  startYear: z.number().int().min(2020).max(2040).default(2025).describe('Calendar year where projection starts'),
  projectionMonths: z
    .number()
    .int()
    .min(12)
    .max(60)
    .default(36)
    .describe('Number of months to project — 12, 24, 36, 48, or 60'),
  initialCash: z.number().min(0).default(0).describe('Opening cash balance in currency units'),
  locale: z.string().default('it-IT').describe('BCP 47 locale tag for number/date formatting'),
});
export type BusinessConfig = z.infer<typeof BusinessConfigSchema>;

export const VolumeTypeSchema = z
  .enum(['users', 'orders', 'hours', 'covers', 'units', 'gmv', 'licenses', 'projects', 'custom'])
  .describe('Revenue volume driver category used to interpret unit economics');

export const PaymentTermsSchema = z
  .object({
    p0: z.number().min(0).max(1).default(1).describe('Fraction paid immediately'),
    p30: z.number().min(0).max(1).default(0).describe('Fraction paid net 30'),
    p60: z.number().min(0).max(1).default(0).describe('Fraction paid net 60'),
    p90: z.number().min(0).max(1).default(0).describe('Fraction paid net 90'),
  })
  .refine((d) => Math.abs(d.p0 + d.p30 + d.p60 + d.p90 - 1) < 0.001, {
    message: 'Payment term fractions must sum to 1.0',
  })
  .describe('Payment collection/disbursement split across immediate and deferred buckets');
export type PaymentTerms = z.infer<typeof PaymentTermsSchema>;

export const RevenueStreamSchema = z.object({
  id: z.string().uuid().describe('Unique stream identifier'),
  name: z.string().min(1).describe('Display name of the revenue stream'),
  volumeType: VolumeTypeSchema.default('units').describe('Type of volume measured by this stream'),
  baseVolume: z.number().min(0).default(1).describe('Starting quantity at month 0'),
  basePrice: z
    .number()
    .min(0)
    .describe('Price per unit. For GMV streams: commission rate as decimal (0.15 = 15%)'),
  growthRate: z.number().default(0).describe('Monthly growth rate as percentage (3 = 3% per month)'),
  churnRate: z.number().min(0).max(100).default(0).describe('Monthly churn/attrition rate as percentage'),
  vatRate: z.number().min(0).max(1).default(0.22).describe('VAT rate applied to this stream as decimal'),
  paymentTerms: PaymentTermsSchema.default({ p0: 1, p30: 0, p60: 0, p90: 0 }).describe('Collection schedule for invoices'),
  seasonalityIndex: z
    .array(z.number().describe('Month multiplier where 1.0 is baseline'))
    .length(12)
    .default([1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1])
    .describe('12-element multiplier array [Jan…Dec], baseline 1.0'),
  historicalMonthlyRevenue: z.number().optional().describe('Existing businesses: month-0 anchor revenue'),
  startMonth: z.number().int().min(0).default(0).describe('Month offset from model start (0 = from day one)'),
  active: z.boolean().default(true).describe('Whether this stream is enabled in the active scenario'),
});
export type RevenueStream = z.infer<typeof RevenueStreamSchema>;

export const CostCategorySchema = z
  .enum([
    'raw_materials',
    'packaging',
    'logistics',
    'platform_fees',
    'subcontracting',
    'rent',
    'utilities',
    'software_subscriptions',
    'marketing',
    'professional_services',
    'insurance',
    'travel',
    'maintenance',
    'other_cogs',
    'other_opex',
  ])
  .describe('Cost classification used for analysis and validation rules');

export const CostItemSchema = z.object({
  id: z.string().uuid().describe('Unique cost item identifier'),
  name: z.string().min(1).describe('Display name of the cost item'),
  costLayer: z.enum(['cogs', 'opex']).describe('cogs = variable/direct; opex = fixed overhead'),
  category: CostCategorySchema.default('other_opex').describe('Detailed cost category'),
  amount: z.number().min(0).describe('Monthly amount in currency units'),
  frequency: z.enum(['monthly', 'quarterly', 'annual', 'one-time']).default('monthly').describe('Posting frequency for this cost item'),
  costType: z.enum(['fixed', 'variable']).default('fixed').describe('Whether amount is fixed or scales with activity'),
  variableDriver: z.enum(['revenue', 'volume', 'units']).optional().describe('What this variable cost scales with'),
  vatRate: z.number().min(0).max(1).default(0.22).describe('VAT rate applied to this cost item'),
  paymentTerms: PaymentTermsSchema.default({ p0: 1, p30: 0, p60: 0, p90: 0 }).describe('Payment schedule split for AP'),
  startMonth: z.number().int().min(0).default(0).describe('Month offset when this cost starts'),
  endMonth: z.number().int().optional().describe('If set, cost stops after this month offset'),
  isCashItem: z.boolean().default(true).describe('False for provisions/accruals (hit P&L but not cashflow)'),
});
export type CostItem = z.infer<typeof CostItemSchema>;

export const PersonnelItemSchema = z.object({
  id: z.string().uuid().describe('Unique personnel line identifier'),
  role: z.string().min(1).describe('Role name used in hiring plan'),
  headcount: z.number().min(0.1).default(1).describe('FTE count — supports decimals for part-time (0.5 = half-time)'),
  annualGrossSalary: z.number().min(0).describe('Annual gross salary per person in currency units'),
  employerCostMultiplier: z
    .number()
    .min(1)
    .max(3)
    .default(1.3)
    .describe('Multiplier covering employer social contributions. Italy: ~1.30, UK: 1.138, DE: 1.21, FR: 1.45'),
  bonusMonths: z.number().min(12).max(16).default(13).describe('Effective months of salary per year. Italy/Spain: 13 or 14, UK/US: 12'),
  startMonth: z.number().int().min(0).default(0).describe('Month offset when this role becomes active'),
  endMonth: z.number().int().optional().describe('Month offset when this role ends'),
  tfrAccrualRate: z
    .number()
    .min(0)
    .max(0.1)
    .default(0.0691)
    .describe('Italian TFR accrual: 6.91% of gross. Balance sheet accrual only, NOT monthly cash cost'),
});
export type PersonnelItem = z.infer<typeof PersonnelItemSchema>;

export const DepreciationMethodSchema = z
  .enum(['straight-line', 'fiscal-IT', 'manual'])
  .describe('Depreciation methodology applied to the asset');

export const AssetItemSchema = z.object({
  id: z.string().uuid().describe('Unique asset identifier'),
  name: z.string().min(1).describe('Asset display name'),
  category: z
    .enum(['computer', 'machinery', 'furniture', 'vehicle', 'intangible', 'building', 'other'])
    .describe('Asset category used for fiscal depreciation coefficients'),
  purchaseCost: z.number().min(0).describe('Gross purchase value paid for the asset'),
  residualValue: z.number().min(0).default(0).describe('Residual/salvage value at end of useful life. Depreciable base = cost − residual'),
  purchaseMonth: z.number().int().min(0).default(0).describe('Projection month offset when the asset is purchased'),
  usefulLifeYears: z.number().min(1).max(50).default(5).describe('Economic useful life used by straight-line depreciation'),
  depreciationMethod: DepreciationMethodSchema.default('straight-line').describe('Selected depreciation method'),
  manualAnnualRate: z.number().min(0).max(1).optional().describe('Only used when depreciationMethod = manual'),
  vatRate: z.number().min(0).max(1).default(0.22).describe('VAT rate on the asset purchase'),
  paymentTerms: PaymentTermsSchema.default({ p0: 1, p30: 0, p60: 0, p90: 0 }).describe('CAPEX payment split across immediate and deferred AP'),
});
export type AssetItem = z.infer<typeof AssetItemSchema>;

export const WorkingCapitalConfigSchema = z.object({
  stockDays: z.number().min(0).default(0).describe('Average days of inventory on hand'),
  safetyStockDays: z.number().min(0).default(0).describe('Buffer stock days added to stockDays'),
  badDebtAllowance: z.number().min(0).max(0.5).default(0).describe('Fraction of AR written off as bad debt (0.02 = 2%)'),
  vatSettlementPeriod: z.enum(['monthly', 'quarterly']).default('quarterly').describe('Frequency of VAT settlement payments'),
});
export type WorkingCapitalConfig = z.infer<typeof WorkingCapitalConfigSchema>;

export const RepaymentTypeSchema = z.enum(['french', 'linear', 'bullet']).describe('Loan repayment pattern');

export const LoanItemSchema = z.object({
  id: z.string().uuid().describe('Unique loan identifier'),
  name: z.string().min(1).describe('Loan display name'),
  principal: z.number().min(0).describe('Initial loan amount drawn'),
  annualInterestRate: z.number().min(0).max(1).describe('Annual interest rate as decimal (0.05 = 5%)'),
  termMonths: z.number().int().min(1).describe('Total loan duration in months'),
  startMonth: z.number().int().min(0).default(0).describe('Projection month when loan is disbursed'),
  repaymentType: RepaymentTypeSchema.default('french').describe('Amortization schedule type'),
  gracePeriodMonths: z.number().int().min(0).default(0).describe('Months of interest-only before principal repayment starts'),
});
export type LoanItem = z.infer<typeof LoanItemSchema>;

export const GrantItemSchema = z.object({
  id: z.string().uuid().describe('Unique grant identifier'),
  name: z.string().min(1).describe('Grant display name'),
  amount: z.number().min(0).describe('Total grant amount awarded'),
  receivedMonth: z.number().int().min(0).describe('Projection month when cash is received'),
  accountingTreatment: z
    .enum(['income', 'deferred'])
    .describe('income = recognised immediately in P&L; deferred = amortised over usefulPeriod'),
  usefulPeriodMonths: z.number().int().min(1).optional().describe('Required when accountingTreatment = deferred'),
});
export type GrantItem = z.infer<typeof GrantItemSchema>;

export const TaxConfigSchema = z.object({
  regime: z.enum(['forfettario', 'ordinario']).default('ordinario').describe('Tax regime applied in calculations'),
  corporateTaxRate: z.number().min(0).max(1).default(0.24).describe('IRES rate for Italy (24%). Overridden per country by tax adapter'),
  additionalLevyRate: z.number().min(0).max(1).default(0.039).describe('IRAP rate for Italy (3.9%). Zero for non-Italian or forfettario'),
  lossCarryForwardEnabled: z.boolean().default(true).describe('Whether prior-year tax losses can be used against profits'),
  lossCarryForwardCap: z.number().min(0).max(1).default(0.8).describe('Max fraction of current profit offset by prior losses. Italy: 0.80 (80% rule)'),
  taxPaymentMonths: z.array(z.number().int().min(1).max(12).describe('Calendar month number when tax payment may occur')).default([6, 11]).describe('Months in which tax is settled. Italy: June (6) and November (11)'),
  forfettarioCoefficient: z.number().min(0.4).max(0.86).default(0.67).describe('Redditività coefficient per ATECO category. Default 0.67 (professional services)'),
  forfettarioSubstitutiveRate: z.number().min(0.05).max(0.15).default(0.15).describe('5% for first 5 years (startup), 15% standard'),
  forfettarioRevenueThreshold: z.number().default(85000).describe('€85,000 annual revenue threshold for forfettario eligibility'),
});
export type TaxConfig = z.infer<typeof TaxConfigSchema>;

export const EquityInjectionSchema = z.object({
  id: z.string().uuid().describe('Unique equity injection identifier'),
  label: z.string().min(1).describe('Human readable label for the funding event'),
  amount: z.number().min(0).describe('Cash amount injected as equity'),
  month: z.number().int().min(0).describe('Projection month of equity injection'),
  type: z.enum(['founder', 'investor', 'crowdfunding', 'other']).default('founder').describe('Source type of equity funding'),
});
export type EquityInjection = z.infer<typeof EquityInjectionSchema>;

export const ScenarioSchema = z.object({
  id: z.string().uuid().describe('Unique scenario identifier'),
  name: z.string().describe('Scenario display name'),
  description: z.string().optional().describe('Optional scenario description'),
  type: z.enum(['conservative', 'base', 'aggressive', 'custom']).describe('Scenario strategy type'),
  revenueStreams: z.array(RevenueStreamSchema).default([]).describe('Revenue streams used by this scenario'),
  costItems: z.array(CostItemSchema).default([]).describe('COGS and OPEX items for this scenario'),
  personnel: z.array(PersonnelItemSchema).default([]).describe('Hiring plan for this scenario'),
  assets: z.array(AssetItemSchema).default([]).describe('CAPEX assets for this scenario'),
  workingCapital: WorkingCapitalConfigSchema.default({
    stockDays: 0,
    safetyStockDays: 0,
    badDebtAllowance: 0,
    vatSettlementPeriod: 'quarterly',
  }).describe('Working capital assumptions'),
  loans: z.array(LoanItemSchema).default([]).describe('Debt instruments in this scenario'),
  grants: z.array(GrantItemSchema).default([]).describe('Grant funding entries'),
  equityInjections: z.array(EquityInjectionSchema).default([]).describe('Equity funding events'),
  taxConfig: TaxConfigSchema.default({
    regime: 'ordinario',
    corporateTaxRate: 0.24,
    additionalLevyRate: 0.039,
    lossCarryForwardEnabled: true,
    lossCarryForwardCap: 0.8,
    taxPaymentMonths: [6, 11],
    forfettarioCoefficient: 0.67,
    forfettarioSubstitutiveRate: 0.15,
    forfettarioRevenueThreshold: 85000,
  }).describe('Tax settings for this scenario'),
});
export type Scenario = z.infer<typeof ScenarioSchema>;

export const WizardDataSchema = z.object({
  business: BusinessConfigSchema.describe('Business-level configuration shared by all scenarios'),
  scenarios: z.array(ScenarioSchema).describe('All scenarios available in the wizard'),
  activeScenarioId: z.string().uuid().describe('Scenario ID currently selected by the user'),
  lastSaved: z.string().datetime().optional().describe('ISO datetime of last successful persistence'),
  version: z.string().default('2.0.0').describe('Wizard data schema version'),
});
export type WizardData = z.infer<typeof WizardDataSchema>;

export interface MonthlyRow {
  month: number;
  date: string;
  grossRevenue: number;
  vatCollected: number;
  netRevenue: number;
  cogs: number;
  grossProfit: number;
  grossMargin: number;
  fixedOpex: number;
  personnel: number;
  ebitda: number;
  ebitdaMargin: number;
  depreciation: number;
  ebit: number;
  interestExpense: number;
  grantIncome: number;
  ebt: number;
  taxExpense: number;
  netIncome: number;
  netMargin: number;
  cashFromRevenue: number;
  cashToCogs: number;
  cashToOpex: number;
  cashToPersonnel: number;
  cashToTax: number;
  cashToVatNet: number;
  operatingCashflow: number;
  capexPayments: number;
  investingCashflow: number;
  loanDrawdowns: number;
  loanRepayments: number;
  equityInjections: number;
  financingCashflow: number;
  netCashflow: number;
  openingCash: number;
  closingCash: number;
  accountsReceivable: number;
  inventory: number;
  fixedAssetsNet: number;
  totalAssets: number;
  accountsPayable: number;
  vatPayable: number;
  tfrProvision: number;
  loanBalance: number;
  deferredGrantIncome: number;
  totalLiabilities: number;
  equity: number;
  retainedEarnings: number;
  bsBalances: boolean;
}

export interface AnnualSummary {
  year: number;
  revenue: number;
  grossProfit: number;
  grossMargin: number;
  ebitda: number;
  ebitdaMargin: number;
  netIncome: number;
  netMargin: number;
  operatingCashflow: number;
  closingCash: number;
  headcount: number;
}

export interface KPIs {
  breakEvenMonth: number | null;
  runwayMonths: number | null;
  year1Revenue: number;
  year1GrossMargin: number;
  year1EbitdaMargin: number;
  year3Revenue: number;
  peakCashDeficit: number;
  totalFundingRequired: number;
  roe: number | null;
  ltv: number | null;
  cac: number | null;
  ltvCacRatio: number | null;
}

export interface WizardWarning {
  id: string;
  step: number;
  severity: 'error' | 'warning' | 'info';
  field?: string;
  title: string;
  message: string;
  suggestion?: string;
}

export interface EngineOutput {
  monthly: MonthlyRow[];
  annual: AnnualSummary[];
  kpis: KPIs;
  warnings: WizardWarning[];
  computedAt: string;
}
