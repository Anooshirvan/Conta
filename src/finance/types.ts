// Types matching the wizard input structure

export interface PaymentTerms {
  p0: number; // % immediate
  p30: number; // % after 30 days
  p60: number; // % after 60 days
  p90: number; // % after 90 days
}

export type DriverType = 'users' | 'traffic' | 'transactions' | 'clients' | 'units' | 'capacity';

export type DriverConfig = UsersDrivers | TrafficDrivers | TransactionsDrivers | ClientsDrivers | UnitsDrivers | CapacityDrivers | SaaSDrivers | EcommerceDrivers;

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

// Legacy for compatibility

export interface SaaSDrivers {
  model: 'saas';
  monthlyNewUsers: number;
  churnRate: number;
  plans: {
    name: string;
    price: number;
    share: number;
  }[];
  annualGrowthRate?: number;
}

export interface EcommerceDrivers {
  model: 'ecommerce';
  monthlyTraffic: number;
  conversionRate: number;
  averageOrderValue: number;
  annualGrowthRate?: number;
}

export interface RevenueStream {
  id: string;
  name: string;
  type: string; // Typically legacy usage, but kept for compatibility
  calculationSource?: 'manual' | 'drivers';
  modelType?: DriverType | 'saas' | 'ecommerce';
  drivers?: DriverConfig;
  basePrice?: number;
  growthRate?: number; // Monthly growth rate as percentage
  churnRate?: number; // Monthly churn rate as percentage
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


export interface DriverOverrides {
  growthRate?: number;
  churnRate?: number;
  traffic?: number;
  conversionRate?: number;
  price?: number;
  marketingSpend?: number;
}

export interface ScenarioData {
  name: string;
  driverOverrides?: DriverOverrides;
  revenueStreams: RevenueStream[];
  costs: CostItem[];
  purchases: CostItem[];
  personnel: PersonnelItem[];
  capex: CapexItem[];
}

export interface BusinessConfig {
  name: string;
  industry: string;
  businessModel: string;
  legalForm: string;
  regime: string;
  region: string;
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
  loans?: any[];
  grants?: any[];
  // Taxes (Step 10)
  taxes?: {
    iresRate?: number; // Default 24
    irapRate?: number; // Default 3.9
    ires?: number; // Legacy compat
    irap?: number; // Legacy compat
    lossCarryForward: boolean;
    paymentTiming: 'monthly-accrual' | 'annual-settlement';
  };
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
  taxes: number;
  netIncome: number;
}

export interface MonthlyCashflow {
  month: number;
  year: number;
  operatingCashflow: number;
  investingCashflow: number;
  financingCashflow: number;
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
  // Unit Economics
  cac?: number;
  ltv?: number;
  paybackPeriod?: number;
  contributionMargin?: number;
}

export interface ModelOutput {
  monthlyPL: MonthlyPL[];
  monthlyCashflow: MonthlyCashflow[];
  annualBalanceSheet: AnnualBalanceSheet[];
  kpis: KPIs;
  depreciation: import('./depreciation').DepreciationSchedule[]; // Keep relative import as is or fix
  narrative?: string;
}
