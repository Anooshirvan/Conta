// Types matching the wizard input structure

export interface PaymentTerms {
  p0: number; // % immediate
  p30: number; // % after 30 days
  p60: number; // % after 60 days
  p90: number; // % after 90 days
}

export type DriverType = 'users' | 'traffic' | 'transactions' | 'clients' | 'units' | 'capacity';

export type DriverConfig = UsersDrivers | TrafficDrivers | TransactionsDrivers | ClientsDrivers | UnitsDrivers | CapacityDrivers;

// Universal Drivers

export interface UsersDrivers {
  model: 'users';
  startingUsers?: number;
  monthlyNewUsers: number;
  churnRate: number;
  pricePerUser: number;
  annualGrowthRate?: number;
}

export interface TrafficDrivers {
  model: 'traffic';
  monthlyTraffic: number;
  conversionRate: number; // percentage
  averageOrderValue: number;
  annualGrowthRate?: number;
}

export interface TransactionsDrivers {
  model: 'transactions';
  monthlyTransactions: number;
  averageTransactionValue: number;
  takeRate: number; // percentage
  annualGrowthRate?: number;
}

export interface ClientsDrivers {
  model: 'clients';
  startingClients?: number;
  newClientsPerMonth: number;
  retentionRate: number; // percentage
  averageContractValue: number;
  annualGrowthRate?: number;
}

export interface UnitsDrivers {
  model: 'units';
  unitsSoldPerMonth: number;
  unitPrice: number;
  annualGrowthRate?: number;
}

export interface CapacityDrivers {
  model: 'capacity';
  capacity: number; // total available capacity
  utilizationRate: number; // percentage
  price: number;
  annualGrowthRate?: number; // grows capacity or price? usually growth means more capacity or higher price, here let's assume it grows revenue
}

export interface RevenueStream {
  id: string;
  name: string;
  type: string; // Typically legacy usage, but kept for compatibility
  calculationSource?: 'manual' | 'drivers';
  modelType?: DriverType;
  drivers?: DriverConfig;
  basePrice?: number;
  volumeType?: 'users' | 'orders' | 'hours' | 'covers' | 'units' | 'gmv' | 'custom';
  baseVolume?: number;
  growthRate?: number; // Monthly growth rate as percentage
  churnRate?: number; // Monthly churn rate as percentage
  historicalMonthlyRevenue?: number;
  seasonalityIndex?: number[];
  vatRate: number;
  paymentTerms: PaymentTerms;
  yearlyRevenue?: number[];
  monthlyRevenue?: number[];
}

export interface CostItem {
  id: string;
  name: string;
  amount: number;
  type: 'fixed' | 'variable' | 'purchase';
  frequency: 'monthly' | 'one-time';
  occurrenceMonth?: number;
  category: string;
  vatRate: number;
  paymentTerms: PaymentTerms;
  stockVariation?: number;
}

export interface PersonnelItem {
  id: string;
  role: string;
  salary: number; // Annual salary
  count: number;
  startMonth: number; // Month when personnel starts (1-indexed)
  has14th: boolean; // 14th month salary
  inpsRate: number; // INPS rate as percentage
  tfrRate: number; // TFR rate as percentage
  employerCostMultiplier?: number;
  bonusMonths?: number;
}

export interface CapexItem {
  id: string;
  name: string;
  amount: number;
  usefulLife: number; // in years
  depreciationRate?: number; // Optional explicit rate (annual %)
  purchaseMonth: number;
  category?: string;
  atecoCode?: string;
}

export interface LoanItem {
  id?: string;
  name?: string;
  principal: number;
  interestRate: number;
  term: number;
  startMonth: number;
  repaymentType: 'french' | 'linear' | 'bullet';
}

export interface GrantItem {
  id?: string;
  name?: string;
  amount: number;
  month: number;
  accountingTreatment?: 'income' | 'deferred';
  usefulPeriod?: number;
}

export interface BusinessTaxes {
  iresRate?: number;
  irapRate?: number;
  ires?: number;
  irap?: number;
  countryCode?: string;
  corporateTaxRate?: number;
  additionalLevyRate?: number;
  additionalLevyName?: string;
  forfettarioCoefficient?: number;
  forfettarioSubstitutiveRate?: number;
  paymentCalendar?: {
    firstPaymentMonth: number;
    secondPaymentMonth?: number;
  };
  lossCarryForward: boolean;
  paymentTiming: 'monthly-accrual' | 'annual-settlement';
}

export interface ScenarioData {
  name: string;
  revenueStreams: RevenueStream[];
  costs: CostItem[];
  purchases: CostItem[];
  personnel: PersonnelItem[];
  capex: CapexItem[];
}

export interface BusinessConfig {
  id?: string;
  name: string;
  industry: string;
  businessModel: string;
  businessStage?: 'pre-launch' | 'early' | 'existing';
  legalForm: string;
  regime: string;
  region: string;
  regionOrState?: string;
  countryCode?: string;
  currencyCode?: string;
  vatRateDefault?: number;
  vatStatus: boolean;
  initialCash: number;
  startYear: number;
  startMonth?: number;
  projectionHorizon?: number;
  currency?: string;
  atecoCode?: string;
  monthlyTaxBooking?: boolean;
  vatSettlementFrequency?: 'monthly' | 'quarterly';
  inventoryDays?: number;
  inventoryPercentOfCOGS?: number;
  shareCapital?: number;
  sharePremium?: number;
  // Working Capital (Step 8)
  workingCapital?: {
    ar: {
      defaultPaymentTerms: PaymentTerms;
      badDebtAllowance: number;
    };
    ap: {
      defaultPaymentTerms: PaymentTerms;
    };
    inventory: {
      enabled: boolean;
      model: 'none' | 'simple';
      stockDays: number;
      inventoryPercentOfCOGS: number;
    };
    vat: {
      settlement: 'monthly' | 'quarterly';
      paymentDelay: number;
      creditCarryForward: boolean;
    };
  };
  // Financing & Equity (Step 9)
  equity?: {
    initialInjection: number;
    injectionDate: number;
    additionalInjections: any[];
  };
  loans?: LoanItem[];
  grants?: GrantItem[];
  // Taxes (Step 10)
  taxes?: BusinessTaxes;
  provisions?: any[];
  extraordinaryItems?: any[];
}

// Engine output types

export interface MonthlyPL {
  month: number;
  year: number;
  revenue: number;
  revenueVAT: number;
  revenueNet: number;
  otherIncome?: number;
  purchases: number;
  purchasesVAT: number;
  purchasesNet: number;
  variableCosts: number;
  variableCostsVAT: number;
  variableCostsNet: number;
  fixedCosts: number;
  fixedCostsVAT: number;
  fixedCostsNet: number;
  personnelCosts: number;
  personnelINPS: number;
  personnelTFR: number;
  personnel14th: number;
  personnelTotal: number;
  depreciation: number;
  ebitda: number;
  ebit: number;
  interestExpense?: number;
  ebt?: number;
  corporateTax?: number;
  additionalLevy?: number;
  taxes: number;
  netIncome: number;
  taxRegimeApplied?: string;
  forfettarioTaxBase?: number | null;
}

export interface MonthlyCashflow {
  month: number;
  year: number;
  operatingCashflow: number;
  investingCashflow: number;
  financingCashflow: number;
  financingInflows?: number;
  financingOutflows?: number;
  taxPayments?: number;
  netCashflow: number;
  openingCash: number;
  closingCash: number;
}

export interface AnnualBalanceSheet {
  year: number;
  assets: {
    currentAssets: {
      cash: number;
      receivables: number;
      inventory: number;
      other: number;
      total: number;
    };
    fixedAssets: {
      gross: number;
      depreciation: number;
      net: number;
    };
    totalAssets: number;
  };
  liabilities: {
    currentLiabilities: {
      payables: number;
      taxesPayable: number;
      other: number;
      total: number;
    };
    longTermLiabilities: {
      loans: number;
      deferredIncome?: number;
      other: number;
      total: number;
    };
    totalLiabilities: number;
  };
  equity: {
    capital: number;
    retainedEarnings: number;
    total: number;
  };
  totalLiabilitiesAndEquity: number;
}

export interface KPIs {
  totalRevenue: number;
  totalEBITDA: number;
  totalEBIT: number;
  totalNetIncome: number;
  averageMonthlyRevenue: number;
  averageMonthlyEBITDA: number;
  breakEvenMonth: number | null; // Month when cumulative cashflow becomes positive
  cashAtEnd: number;
  ebitdaMargin: number; // Percentage
  netMargin: number; // Percentage
  roe: number; // Return on equity (percentage)
  currentRatio: number;
  debtToEquity: number;
}

export interface ModelOutput {
  monthlyPL: MonthlyPL[];
  monthlyCashflow: MonthlyCashflow[];
  annualBalanceSheet: AnnualBalanceSheet[];
  kpis: KPIs;
  depreciation: import('./depreciation').DepreciationSchedule[]; // Keep relative import as is or fix
  narrative?: string;
  metadata?: {
    taxRegimeApplied?: string;
    forfettarioTaxBase?: number | null;
  };
}

// ----- CREDITS & USAGE TYPES -----
export type CreditActionType =
  | 'ai_field_suggestion'
  | 'ai_advisor_step'
  | 'ai_benchmark_search'
  | 'engine_run'
  | 'scenario_generate'
  | 'export_excel'
  | 'export_pdf'
  | 'ai_narrative'
  | 'ai_sensitivity';

export interface UsageEvent {
  id: string;
  sessionId: string;
  userId?: string;
  projectId: string;
  action: CreditActionType;
  creditsConsumed: number;
  tokensUsed?: number;
  modelUsed?: string;
  stepNumber?: number;
  businessModel?: string;
  durationMs?: number;
  success: boolean;
  errorType?: string;
  timestamp: string;
  metadata?: Record<string, unknown>;
}

export interface UsageSummary {
  userId?: string;
  projectId?: string;
  periodStart: string;
  periodEnd: string;
  totalCreditsConsumed: number;
  totalTokensUsed: number;
  eventBreakdown: Record<
    CreditActionType,
    {
      count: number;
      creditsConsumed: number;
      tokensUsed: number;
    }
  >;
  mostExpensiveAction: CreditActionType;
  sessionsCount: number;
  projectsCount: number;
}

export const CREDIT_WEIGHTS: Record<CreditActionType, number> = {
  ai_field_suggestion: 1,
  ai_advisor_step: 3,
  ai_benchmark_search: 5,
  engine_run: 2,
  scenario_generate: 10,
  export_excel: 2,
  export_pdf: 2,
  ai_narrative: 5,
  ai_sensitivity: 8,
};

export interface CreditTier {
  id: string;
  name: string;
  monthlyCredits: number;
  overageAllowed: boolean;
  overagePricePerCredit?: number;
  features: string[];
}

export const CREDIT_TIERS: CreditTier[] = [
  {
    id: 'free',
    name: 'Free',
    monthlyCredits: 50,
    overageAllowed: false,
    features: ['1 progetto', '1 scenario', 'engine_run', 'export_excel'],
  },
  {
    id: 'starter',
    name: 'Starter',
    monthlyCredits: 300,
    overageAllowed: false,
    features: ['3 progetti', '3 scenari per progetto', 'ai_field_suggestion', 'ai_advisor_step', 'engine_run', 'export_excel'],
  },
  {
    id: 'pro',
    name: 'Pro',
    monthlyCredits: 1000,
    overageAllowed: true,
    overagePricePerCredit: 0.02,
    features: ['progetti illimitati', 'scenari illimitati', 'tutte le azioni AI', 'ai_benchmark_search', 'ai_narrative', 'ai_sensitivity'],
  },
  {
    id: 'business',
    name: 'Business',
    monthlyCredits: 5000,
    overageAllowed: true,
    overagePricePerCredit: 0.015,
    features: ['tutto Pro', 'multi-utente', 'white-label export', 'API access'],
  },
];
