import {
  ScenarioData,
  BusinessConfig,
  MonthlyPL,
  RevenueStream,
  CostItem,
  PersonnelItem,
} from './types.js';
import {
  RevenueStreamExtended,
  VariableCostExtended,
  FixedCostExtended,
  PersonnelExtended
} from './types-extended.js';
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
    
    // Aggregate activity metrics from all streams
    let totalMonthlyNewUsers = 0;
    let totalMonthlyActiveUsers = 0;
    let totalMonthlyOrders = 0;
    let totalMonthlyTransactions = 0;
    let totalMonthlyUnitsProduced = 0;

    for (const stream of scenario.revenueStreams as any) {
        if (stream.metrics) {
            if (stream.metrics.monthlyNewUsers) totalMonthlyNewUsers += stream.metrics.monthlyNewUsers[month - 1] || 0;
            if (stream.metrics.monthlyActiveUsers) totalMonthlyActiveUsers += stream.metrics.monthlyActiveUsers[month - 1] || 0;
            if (stream.metrics.monthlyOrders) totalMonthlyOrders += stream.metrics.monthlyOrders[month - 1] || 0;
            if (stream.metrics.monthlyTransactions) totalMonthlyTransactions += stream.metrics.monthlyTransactions[month - 1] || 0;
            if (stream.metrics.monthlyUnitsProduced) totalMonthlyUnitsProduced += stream.metrics.monthlyUnitsProduced[month - 1] || 0;
        }
    }

    // Function to calculate dynamic cost based on costMode
    const evaluateDynamicCost = (cost: any): number => {
        let amount = 0;
        const costMode = cost.costMode || 'fixed';
        const unitCost = cost.unitCost || cost.amount; // Use unitCost if provided, fallback to amount

        if (costMode === 'fixed') {
           if (cost.frequency === 'monthly') {
               amount = cost.amount;
           } else if (cost.frequency === 'one-time' && cost.occurrenceMonth === month) {
               amount = cost.amount;
           }
        } else if (costMode === 'percentRevenue') {
            amount = revenueNet * (unitCost / 100);
        } else if (costMode === 'perUser') {
            if (cost.driverSource === 'users') {
                amount = totalMonthlyActiveUsers * unitCost;
            } else {
                amount = totalMonthlyActiveUsers * unitCost; // default fallback
            }
        } else if (costMode === 'perOrder') {
            amount = totalMonthlyOrders * unitCost;
        } else if (costMode === 'perTransaction') {
            amount = totalMonthlyTransactions * unitCost;
        } else if (costMode === 'perUnit') {
            amount = totalMonthlyUnitsProduced * unitCost;
        }
        return amount;
    };

    // Calculate purchases (variable costs related to COGS)
    let purchases = 0;
    let purchasesVAT = 0;
    
    for (const purchase of scenario.purchases) {
        const amount = evaluateDynamicCost(purchase);
        purchases += amount;
        purchasesVAT += amount * (purchase.vatRate / 100);
    }
    
    const purchasesNet = purchases;
    
    // Calculate variable costs
    let variableCosts = 0;
    let variableCostsVAT = 0;
    
    for (const cost of scenario.costs) {
      if (cost.type === 'variable') {
        const amount = evaluateDynamicCost(cost);
        variableCosts += amount;
        variableCostsVAT += amount * (cost.vatRate / 100);
      }
    }
    
    const variableCostsNet = variableCosts;
    
    // Calculate fixed costs
    let fixedCosts = 0;
    let fixedCostsVAT = 0;
    
    for (const cost of scenario.costs) {
      if (cost.type === 'fixed') {
        const amount = evaluateDynamicCost(cost);
        fixedCosts += amount;
        fixedCostsVAT += amount * (cost.vatRate / 100);
      }
    }
    
    const fixedCostsNet = fixedCosts;
    
    // Calculate personnel costs
    let personnelCosts = 0;
    let personnelINPS = 0;
    let personnelTFR = 0;
    let personnel14th = 0;
    
    for (const person of scenario.personnel as any) {
      if (month >= person.startMonth) {
        let count = person.count || person.headcount || 1;

        // Evaluate scaling logic
        if (person.scalingDriver && person.ratio) {
            if (person.scalingDriver === 'users') {
                count = Math.ceil(totalMonthlyActiveUsers / person.ratio);
            } else if (person.scalingDriver === 'orders') {
                count = Math.ceil(totalMonthlyOrders / person.ratio);
            } else if (person.scalingDriver === 'revenue') {
                count = Math.ceil(revenueNet / person.ratio);
            }
            // Cannot be less than explicitly provided count if provided
            count = Math.max(count, person.count || 0);
        }

        const salary = person.salary || person.ral || 0;
        const monthlySalary = salary / 12;
        const inpsRate = person.inpsRate || person.employerINPSRate || 0;
        const tfrRate = person.tfrRate || 0;
        const has14th = person.has14th || false;

        personnelCosts += monthlySalary * count;
        personnelINPS += monthlySalary * count * (inpsRate / 100);
        personnelTFR += monthlySalary * count * (tfrRate / 100);
        
        // 14th month in June
        if (has14th && monthInYear === 6) {
          personnel14th += monthlySalary * count;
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
    
    // Calculate taxes (simplified - Italian corporate tax ~24% on profit)
    const taxRate = 0.24; // 24% corporate tax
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
