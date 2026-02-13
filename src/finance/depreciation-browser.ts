// Browser-compatible version of depreciation module (no Node.js dependencies)

export interface DepreciationCoefficient {
  category: string;
  atecoCode?: string;
  coefficient: number;
  description?: string;
}

export interface DepreciationSchedule {
  assetId: string;
  assetName: string;
  purchaseMonth: number;
  purchaseAmount: number;
  depreciationRate: number;
  monthlyDepreciation: number[];
  annualDepreciation: number[];
  netBookValue: number[];
  cumulativeDepreciation: number[];
}

export interface CapexItem {
  id: string;
  name: string;
  amount: number;
  usefulLife: number;
  depreciationRate?: number;
  purchaseMonth: number;
  category?: string;
  atecoCode?: string;
}

// Default coefficients (in-memory, no file system)
const DEFAULT_COEFFICIENTS: DepreciationCoefficient[] = [
  { category: 'Immobili', coefficient: 3.0, description: 'Buildings' },
  { category: 'Impianti e macchinari', coefficient: 12.5, description: 'Plant and machinery' },
  { category: 'Attrezzature', coefficient: 20.0, description: 'Equipment' },
  { category: 'Autoveicoli', coefficient: 25.0, description: 'Vehicles' },
  { category: 'Arredamenti', coefficient: 10.0, description: 'Furniture' },
  { category: 'Software', coefficient: 33.3, description: 'Software' },
  { category: 'Hardware', coefficient: 20.0, description: 'Hardware' },
  { category: 'Altro', coefficient: 10.0, description: 'Other' },
];

export function lookupDepreciationRate(
  item: CapexItem,
  coefficients: DepreciationCoefficient[] = DEFAULT_COEFFICIENTS
): number {
  if (item.depreciationRate !== undefined && item.depreciationRate > 0) {
    return item.depreciationRate;
  }
  
  if (item.atecoCode && item.category) {
    const match = coefficients.find(
      c => c.atecoCode === item.atecoCode && c.category.toLowerCase() === item.category.toLowerCase()
    );
    if (match) return match.coefficient;
  }
  
  if (item.category) {
    const match = coefficients.find(
      c => c.category.toLowerCase() === item.category.toLowerCase()
    );
    if (match) return match.coefficient;
  }
  
  if (item.usefulLife > 0) {
    return (1 / item.usefulLife) * 100;
  }
  
  return 10.0;
}

export function calculateDepreciation(
  item: CapexItem,
  totalMonths: number = 36,
  coefficients: DepreciationCoefficient[] = DEFAULT_COEFFICIENTS
): DepreciationSchedule {
  const annualRate = lookupDepreciationRate(item, coefficients);
  const monthlyRate = annualRate / 12;
  
  const monthlyDepreciation: number[] = [];
  const annualDepreciation: number[] = [];
  const netBookValue: number[] = [];
  const cumulativeDepreciation: number[] = [];
  
  let cumulative = 0;
  let annualTotal = 0;
  let monthsInYear = 0;
  
  for (let month = 1; month <= totalMonths; month++) {
    if (month < item.purchaseMonth) {
      monthlyDepreciation.push(0);
      netBookValue.push(0);
      cumulativeDepreciation.push(0);
      continue;
    }
    
    const monthlyAmount = (item.amount * monthlyRate) / 100;
    monthlyDepreciation.push(monthlyAmount);
    
    cumulative += monthlyAmount;
    annualTotal += monthlyAmount;
    monthsInYear++;
    
    const currentBookValue = Math.max(0, item.amount - cumulative);
    netBookValue.push(currentBookValue);
    cumulativeDepreciation.push(cumulative);
    
    if (monthsInYear === 12) {
      annualDepreciation.push(annualTotal);
      annualTotal = 0;
      monthsInYear = 0;
    }
  }
  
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

export function calculateAllDepreciations(
  items: CapexItem[],
  totalMonths: number = 36,
  coefficients: DepreciationCoefficient[] = DEFAULT_COEFFICIENTS
): DepreciationSchedule[] {
  return items.map(item => calculateDepreciation(item, totalMonths, coefficients));
}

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

export function getTotalAnnualDepreciation(
  schedules: DepreciationSchedule[],
  year: number
): number {
  return schedules.reduce((sum, schedule) => {
    const yearIndex = year - 1;
    if (yearIndex < schedule.annualDepreciation.length) {
      return sum + schedule.annualDepreciation[yearIndex];
    }
    return sum;
  }, 0);
}
