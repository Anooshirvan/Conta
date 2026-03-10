// Extended types for 12-step wizard & driver-based modeling

export interface PaymentTerms {
  p0: number; // % immediate
  p30: number; // % after 30 days
  p60: number; // % after 60 days
  p90: number; // % after 90 days
}

// --- DRIVER MODELS ---

export interface SaaSDriversExtended {
  model: 'saas';
  initialUsers: number;
  newUsersPerMonth: number;
  subscriptionPrice: number;
  retentionCurve?: number[]; // [1.0, 0.92, 0.88, ...] -> percentage retained at month N
  churnRate?: number; // Fallback if retentionCurve is missing
  planDistribution?: {
    name: string;
    price: number;
    share: number;
  }[];
  traffic?: number;
  signupConversion?: number;
  trialConversionRate?: number;
  seasonalityMultiplier?: number[]; // [1, 1, 1, ...] length 12
}

export interface EcommerceDriversExtended {
  model: 'ecommerce';
  traffic: number;
  conversionRate: number; // percentage
  averageOrderValue: number;
  returnRate?: number; // percentage
  ordersPerCustomer?: number;
  seasonalityMultiplier?: number[];
}

export interface MarketplaceDriversExtended {
  model: 'marketplace';
  sellerCount: number;
  buyerCount: number;
  transactionsPerUser: number;
  averageTransactionValue: number;
  takeRate: number; // percentage
  seasonalityMultiplier?: number[];
}

export interface ServicesDriversExtended {
  model: 'services';
  billableHours: number;
  utilizationRate: number; // percentage
  billableRate: number;
  seasonalityMultiplier?: number[];
}

export interface ManufacturingDriversExtended {
  model: 'manufacturing';
  unitsProduced: number;
  unitsSold: number;
  capacityUtilization?: number; // percentage
  unitPrice: number;
  machines?: number;
  unitsPerMachine?: number;
  hoursPerDay?: number;
  daysPerMonth?: number;
  seasonalityMultiplier?: number[];
}

export interface RestaurantDriversExtended {
  model: 'restaurant';
  seats: number;
  tableTurnover: number;
  coversPerDay?: number;
  averageTicket: number;
  daysOpen: number;
  seasonalityMultiplier?: number[];
}

export type DriverModel =
  | SaaSDriversExtended
  | EcommerceDriversExtended
  | MarketplaceDriversExtended
  | ServicesDriversExtended
  | ManufacturingDriversExtended
  | RestaurantDriversExtended;

// --- BUSINESS CONFIG ---

export interface BusinessConfigExtended {
  // Step 1: Company Identity
  name: string;
  businessModel: string;
  legalForm: string;
  region: string;
  startYear: number;
  startMonth: number; // 1-12
  projectionHorizon: number; // years: 3, 5, or custom
  currency: string; // default "EUR"
  vatStatus: boolean;
  taxRegime: string; // "Ordinario", "Forfettario", etc.
  atecoCode?: string; // For depreciation coefficients
  initialCash: number;
  
  // Accounting conventions
  monthlyTaxBooking: boolean; // vs yearly
  vatSettlementFrequency: 'monthly' | 'quarterly';
  
  // Step 8: Working Capital Rules
  workingCapital: {
    ar: {
      defaultPaymentTerms: PaymentTerms;
      badDebtAllowance?: number; // % of revenues or AR
    };
    ap: {
      defaultPaymentTerms: PaymentTerms;
    };
    inventory: {
      enabled: boolean;
      model: 'none' | 'simple';
      stockDays?: number; // Days Inventory Outstanding (DIO)
      inventoryPercentOfCOGS?: number;
    };
    vat: {
      settlement: 'monthly' | 'quarterly';
      paymentDelay: number; // months (e.g., 1 = pay next month)
      creditCarryForward: boolean;
    };
  };
  
  // Step 9: Financing & Equity
  equity: {
    initialInjection: number;
    injectionDate: number; // month
    additionalInjections?: Array<{
      amount: number;
      month: number;
    }>;
    shareCapital?: number;
    sharePremium?: number;
  };
  
  loans: Array<{
    id: string;
    name: string;
    principal: number;
    startMonth: number;
    term: number; // months
    interestRate: number; // annual %
    repaymentType: 'interest-only' | 'amortizing' | 'custom';
    fees?: number;
  }>;
  
  grants?: Array<{
    id: string;
    name: string;
    amount: number;
    month: number;
    accountingTreatment: 'income' | 'deferred';
  }>;
  
  // Step 10: Taxes
  taxes: {
    ires: number; // default 24%
    irap: number; // default 3.9%
    lossCarryForward: boolean;
    paymentTiming: 'monthly-accrual' | 'annual-settlement';
  };
  
  provisions?: Array<{
    id: string;
    name: string;
    type: 'warranty' | 'legal' | 'other';
    amount: number;
    month: number;
  }>;
  
  extraordinaryItems?: Array<{
    id: string;
    name: string;
    type: 'income' | 'expense';
    amount: number;
    month: number;
  }>;
}

// --- FINANCIAL ENTITIES EXTENDED ---

export interface RevenueStreamExtended {
  id: string;
  name: string;
  type: 'unit-based' | 'subscription' | 'project-based' | 'percentage';
  basePrice: number; // ARPU for subscription
  quantityDriver: {
    type: 'units-per-month' | 'initial-customers' | 'initial-users';
    value: number;
  };
  growthRate: number; // % monthly or annual (converted)
  growthRateType: 'monthly' | 'annual';
  churnRate?: number; // % monthly, for subscription
  seasonality?: number[]; // 12 monthly multipliers
  vatRate: number;
  paymentTerms: PaymentTerms;
  startMonth?: number;
  endMonth?: number;
  drivers?: DriverModel; // Integration of new driver logic
}

export type CostMode = 'fixed' | 'percentRevenue' | 'perUser' | 'perOrder' | 'perTransaction' | 'perUnit';
export type DriverSource = 'users' | 'orders' | 'transactions' | 'units';

export interface VariableCostExtended {
  id: string;
  name: string;
  type: 'fixed-per-month' | 'per-unit' | 'percent-of-revenue';
  amount: number; // or % value
  frequency: 'monthly' | 'one-time' | 'quarterly' | 'annual';
  occurrenceMonth?: number;
  vatRate: number;
  paymentTerms: PaymentTerms;
  linkedToRevenueStream?: string; // COGS per stream
  costMode?: CostMode;
  driverSource?: DriverSource;
  unitCost?: number;
  category?: string;
}

export interface FixedCostExtended {
  id: string;
  name: string;
  amount: number;
  frequency: 'monthly' | 'one-time' | 'quarterly' | 'annual';
  occurrenceMonth?: number;
  category: 'Admin' | 'Sales & Marketing' | 'Operations' | 'IT/Software' | 'Rent & Utilities' | 'Professional Services' | 'Other' | 'Marketing' | 'Infrastructure' | 'Shipping' | 'Payroll';
  vatRate: number;
  paymentTerms: PaymentTerms;
  costMode?: CostMode;
  driverSource?: DriverSource;
  unitCost?: number;
}

export type ScalingDriver = 'users' | 'orders' | 'revenue';

export interface PersonnelExtended {
  id: string;
  role: string;
  contractType?: 'employee' | 'consultant';
  headcount: number;
  startMonth: number;
  endMonth?: number;
  ral: number; // Annual gross salary
  has13th: boolean; // Default yes in Italy
  has14th: boolean;
  employerINPSRate: number; // %
  tfrRate: number; // % default ~7.41%
  bonuses?: {
    type: 'percent' | 'amount';
    value: number;
    month?: number; // If specific month
  };
  benefitCosts?: number; // Annual
  scalingDriver?: ScalingDriver;
  ratio?: number;
}

export interface CapexExtended {
  id: string;
  name: string;
  category: string; // Controlled list
  amount: number;
  purchaseMonth: number;
  vatRate: number;
  paymentTerms: PaymentTerms;
  depreciationMethod: 'straight-line' | 'declining-balance';
  depreciationRateSource: 'manual' | 'coefficient' | 'useful-life';
  depreciationRate?: number; // Manual override
  usefulLife?: number; // Years, if using useful-life method
  atecoCode?: string; // For coefficient lookup
}


export interface DriverOverrides {
  growthRate?: number;
  churnRate?: number;
  traffic?: number;
  conversionRate?: number;
  price?: number;
  marketingSpend?: number;
}

export interface ScenarioExtended {
  id: string;
  name: string;
  assumptions?: {
    preset?: 'conservative' | 'base' | 'aggressive';
    priceMultiplier?: number;
    volumeMultiplier?: number;
    costInflationMultiplier?: number;
  };
  driverOverrides?: DriverOverrides; // Used to override parameters in DriverModel
  revenueStreams: RevenueStreamExtended[];
  variableCosts: VariableCostExtended[];
  fixedCosts: FixedCostExtended[];
  personnel: PersonnelExtended[];
  capex: CapexExtended[];
}

export interface ReclassificationMapping {
  costCategory: string; // From FixedCostExtended.category
  reclassifiedBucket: string; // Maps to "Conto economico riclassificato" buckets
}

export interface TemplateMappingHealth {
  status: 'healthy' | 'warnings' | 'errors';
  requiredInputs: number;
  foundInputs: number;
  missingCells: string[];
  changedTemplateWarnings: string[];
}
