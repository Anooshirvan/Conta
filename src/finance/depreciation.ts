import * as fs from 'fs';
import * as path from 'path';

export interface DepreciationCoefficient {
  category: string;
  atecoCode?: string;
  coefficient: number; // Annual depreciation rate as percentage
  description?: string;
}

export interface DepreciationSchedule {
  assetId: string;
  assetName: string;
  purchaseMonth: number;
  purchaseAmount: number;
  depreciationRate: number; // Annual rate as percentage
  monthlyDepreciation: number[];
  annualDepreciation: number[];
  netBookValue: number[];
  cumulativeDepreciation: number[];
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

/**
 * Loads depreciation coefficients from JSON file
 */
export function loadCoefficients(): DepreciationCoefficient[] {
  const filePath = path.join('src', 'data', 'ammortamento_coefficients.json');
  
  if (!fs.existsSync(filePath)) {
    console.warn(`Coefficients file not found: ${filePath}, using defaults`);
    return getDefaultCoefficients();
  }
  
  try {
    const content = fs.readFileSync(filePath, 'utf-8');
    return JSON.parse(content) as DepreciationCoefficient[];
  } catch (error) {
    console.warn(`Error loading coefficients: ${error}, using defaults`);
    return getDefaultCoefficients();
  }
}

/**
 * Default coefficients if file is missing
 */
function getDefaultCoefficients(): DepreciationCoefficient[] {
  return [
    { category: 'Immobili', coefficient: 3.0, description: 'Buildings' },
    { category: 'Impianti e macchinari', coefficient: 12.5, description: 'Plant and machinery' },
    { category: 'Attrezzature', coefficient: 20.0, description: 'Equipment' },
    { category: 'Autoveicoli', coefficient: 25.0, description: 'Vehicles' },
    { category: 'Arredamenti', coefficient: 10.0, description: 'Furniture' },
    { category: 'Software', coefficient: 33.3, description: 'Software' },
    { category: 'Hardware', coefficient: 20.0, description: 'Hardware' },
    { category: 'Altro', coefficient: 10.0, description: 'Other' },
  ];
}

/**
 * Looks up depreciation rate based on priority:
 * 1. User-provided explicit rate
 * 2. ATECO code + category lookup
 * 3. Category-only lookup
 * 4. Fallback: 1 / usefulLifeYears
 */
export function lookupDepreciationRate(
  item: CapexItem,
  coefficients: DepreciationCoefficient[] = loadCoefficients()
): number {
  // Priority 1: Explicit rate provided
  if (item.depreciationRate !== undefined && item.depreciationRate > 0) {
    return item.depreciationRate;
  }
  
  // Priority 2: ATECO code + category lookup
  if (item.atecoCode && item.category) {
    const match = coefficients.find(
      c => c.atecoCode === item.atecoCode && c.category.toLowerCase() === item.category.toLowerCase()
    );
    if (match) {
      return match.coefficient;
    }
  }
  
  // Priority 3: Category-only lookup
  if (item.category) {
    const match = coefficients.find(
      c => c.category.toLowerCase() === item.category.toLowerCase()
    );
    if (match) {
      return match.coefficient;
    }
  }
  
  // Priority 4: Fallback to useful life
  if (item.usefulLife > 0) {
    return (1 / item.usefulLife) * 100; // Convert to percentage
  }
  
  // Ultimate fallback
  return 10.0; // 10% default
}

/**
 * Calculates depreciation schedule for a single asset
 */
export function calculateDepreciation(
  item: CapexItem,
  totalMonths: number = 36,
  coefficients: DepreciationCoefficient[] = loadCoefficients()
): DepreciationSchedule {
  const annualRate = lookupDepreciationRate(item, coefficients);
  const monthlyRate = annualRate / 12; // Monthly depreciation rate as percentage
  
  const monthlyDepreciation: number[] = [];
  const annualDepreciation: number[] = [];
  const netBookValue: number[] = [];
  const cumulativeDepreciation: number[] = [];
  
  let currentBookValue = item.amount;
  let cumulative = 0;
  let annualTotal = 0;
  let monthsInYear = 0;
  
  for (let month = 1; month <= totalMonths; month++) {
    // Check if asset has been purchased yet
    if (month < item.purchaseMonth) {
      monthlyDepreciation.push(0);
      netBookValue.push(0);
      cumulativeDepreciation.push(0);
      continue;
    }
    
    // Calculate monthly depreciation (straight-line)
    const monthlyAmount = (item.amount * monthlyRate) / 100;
    monthlyDepreciation.push(monthlyAmount);
    
    cumulative += monthlyAmount;
    annualTotal += monthlyAmount;
    monthsInYear++;
    
    currentBookValue = Math.max(0, item.amount - cumulative);
    netBookValue.push(currentBookValue);
    cumulativeDepreciation.push(cumulative);
    
    // Reset annual total at year end
    if (monthsInYear === 12) {
      annualDepreciation.push(annualTotal);
      annualTotal = 0;
      monthsInYear = 0;
    }
  }
  
  // Add remaining annual depreciation if not complete year
  if (monthsInYear > 0) {
    annualDepreciation.push(annualTotal);
  }
  
  return {
    assetId: item.id,
    assetName: item.name,
    purchaseMonth: item.purchaseMonth,
    purchaseAmount: item.amount,
    depreciationRate: annualRate,
    monthlyDepreciation,
    annualDepreciation,
    netBookValue,
    cumulativeDepreciation,
  };
}

/**
 * Calculates depreciation schedules for multiple assets
 */
export function calculateAllDepreciations(
  items: CapexItem[],
  totalMonths: number = 36,
  coefficients: DepreciationCoefficient[] = loadCoefficients()
): DepreciationSchedule[] {
  return items.map(item => calculateDepreciation(item, totalMonths, coefficients));
}

/**
 * Gets total monthly depreciation across all assets
 */
export function getTotalMonthlyDepreciation(
  schedules: DepreciationSchedule[],
  month: number
): number {
  return schedules.reduce((sum, schedule) => {
    if (month <= schedule.monthlyDepreciation.length) {
      return sum + schedule.monthlyDepreciation[month - 1];
    }
    return sum;
  }, 0);
}

/**
 * Gets total annual depreciation across all assets
 */
export function getTotalAnnualDepreciation(
  schedules: DepreciationSchedule[],
  year: number // 1-indexed
): number {
  return schedules.reduce((sum, schedule) => {
    const yearIndex = year - 1;
    if (yearIndex < schedule.annualDepreciation.length) {
      return sum + schedule.annualDepreciation[yearIndex];
    }
    return sum;
  }, 0);
}
