import {
  ScenarioData,
  BusinessConfig,
  MonthlyPL,
  RevenueStream,
  CostItem,
  PersonnelItem,
} from './types.js';
import { DepreciationSchedule, getTotalMonthlyDepreciation } from './depreciation.js';

/**
 * Calculates monthly P&L statements
 */
export function calculateMonthlyPL(
  scenario: ScenarioData,
  business: BusinessConfig,
  totalMonths: number = 36,
  depreciationSchedules: DepreciationSchedule[]
): MonthlyPL[] {
  const pl: MonthlyPL[] = [];
  
  // Track customer base for recurring revenue
  const customerBases = new Map<string, number>();
  
  for (let month = 1; month <= totalMonths; month++) {
    const year = business.startYear + Math.floor((month - 1) / 12);
    const monthInYear = ((month - 1) % 12) + 1;
    
    // Calculate revenue
    let revenue = 0;
    let revenueVAT = 0;
    
    for (const stream of scenario.revenueStreams) {
      let streamRevenue = 0;
      
      if (stream.type === 'Recurring') {
        // Get or initialize customer base
        if (!customerBases.has(stream.id)) {
          customerBases.set(stream.id, 0);
        }
        
        let customers = customerBases.get(stream.id)!;
        
        // Apply growth
        if (month > 1) {
          customers = customers * (1 + stream.growthRate / 100);
        }
        
        // Apply churn
        customers = customers * (1 - stream.churnRate / 100);
        
        // Calculate revenue
        streamRevenue = customers * stream.basePrice;
        customerBases.set(stream.id, customers);
      } else if (stream.type === 'One-time') {
        // One-time revenue (simplified - could be more complex)
        streamRevenue = stream.basePrice;
      } else {
        // Other types
        streamRevenue = stream.basePrice;
      }
      
      revenue += streamRevenue;
      revenueVAT += streamRevenue * (stream.vatRate / 100);
    }
    
    const revenueNet = revenue;
    const revenueGross = revenue + revenueVAT;
    
    // Calculate purchases (variable costs related to COGS)
    let purchases = 0;
    let purchasesVAT = 0;
    
    for (const purchase of scenario.purchases) {
      if (purchase.frequency === 'monthly') {
        purchases += purchase.amount;
        purchasesVAT += purchase.amount * (purchase.vatRate / 100);
      } else if (purchase.frequency === 'one-time' && purchase.occurrenceMonth === month) {
        purchases += purchase.amount;
        purchasesVAT += purchase.amount * (purchase.vatRate / 100);
      }
    }
    
    const purchasesNet = purchases;
    
    // Calculate variable costs
    let variableCosts = 0;
    let variableCostsVAT = 0;
    
    for (const cost of scenario.costs) {
      if (cost.type === 'variable') {
        if (cost.frequency === 'monthly') {
          variableCosts += cost.amount;
          variableCostsVAT += cost.amount * (cost.vatRate / 100);
        } else if (cost.frequency === 'one-time' && cost.occurrenceMonth === month) {
          variableCosts += cost.amount;
          variableCostsVAT += cost.amount * (cost.vatRate / 100);
        }
      }
    }
    
    const variableCostsNet = variableCosts;
    
    // Calculate fixed costs
    let fixedCosts = 0;
    let fixedCostsVAT = 0;
    
    for (const cost of scenario.costs) {
      if (cost.type === 'fixed') {
        if (cost.frequency === 'monthly') {
          fixedCosts += cost.amount;
          fixedCostsVAT += cost.amount * (cost.vatRate / 100);
        } else if (cost.frequency === 'one-time' && cost.occurrenceMonth === month) {
          fixedCosts += cost.amount;
          fixedCostsVAT += cost.amount * (cost.vatRate / 100);
        }
      }
    }
    
    const fixedCostsNet = fixedCosts;
    
    // Calculate personnel costs
    let personnelCosts = 0;
    let personnelINPS = 0;
    let personnelTFR = 0;
    let personnel14th = 0;
    
    for (const person of scenario.personnel) {
      if (month >= person.startMonth) {
        const monthlySalary = person.salary / 12;
        personnelCosts += monthlySalary * person.count;
        personnelINPS += monthlySalary * person.count * (person.inpsRate / 100);
        personnelTFR += monthlySalary * person.count * (person.tfrRate / 100);
        
        // 14th month in June
        if (person.has14th && monthInYear === 6) {
          personnel14th += monthlySalary * person.count;
        }
      }
    }
    
    const personnelTotal = personnelCosts + personnelINPS + personnelTFR + personnel14th;
    
    // Get depreciation
    const depreciation = getTotalMonthlyDepreciation(depreciationSchedules, month);
    
    // Calculate EBITDA (before depreciation, interest, taxes)
    const ebitda = revenueNet - purchasesNet - variableCostsNet - fixedCostsNet - personnelTotal;
    
    // Calculate EBIT (after depreciation)
    const ebit = ebitda - depreciation;
    
    // Calculate taxes (still simplified, but allow overrides from BusinessConfig.taxes)
    const configuredRate =
      (business.taxes && (business.taxes.corporateTaxRate ?? business.taxes.iresRate ?? business.taxes.ires ?? null)) ??
      null;
    const taxRate = configuredRate !== null ? (configuredRate > 1 ? configuredRate / 100 : configuredRate) : 0.24;
    const taxableIncome = Math.max(0, ebit); // Only tax on positive income
    const taxes = taxableIncome * taxRate;
    
    // Calculate net income
    const netIncome = ebit - taxes;
    
    pl.push({
      month,
      year,
      revenue: revenueGross,
      revenueVAT,
      revenueNet,
      purchases: purchases + purchasesVAT,
      purchasesVAT,
      purchasesNet,
      variableCosts: variableCosts + variableCostsVAT,
      variableCostsVAT,
      variableCostsNet,
      fixedCosts: fixedCosts + fixedCostsVAT,
      fixedCostsVAT,
      fixedCostsNet,
      personnelCosts,
      personnelINPS,
      personnelTFR,
      personnel14th,
      personnelTotal,
      depreciation,
      ebitda,
      ebit,
      taxes,
      netIncome,
    });
  }
  
  return pl;
}
