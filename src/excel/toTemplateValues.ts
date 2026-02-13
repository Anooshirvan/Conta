import { ModelOutput } from '../finance/types.js';
import { generateDepreciationDataKeys } from './depreciationMapper.js';

export interface MappingEntry {
  cell: string;
  sheet?: string;
  type: 'number' | 'text';
  notes?: string;
}

export interface TemplateMapping {
  templateVersion: string;
  workbooks: Record<string, {
    sheets: Record<string, Record<string, MappingEntry>>;
  }>;
}

/**
 * Converts ModelOutput to template input values
 * Returns a flat Record<string, number> where keys match mapping keys
 * Now generates ALL possible data key combinations for comprehensive filling
 */
export function adaptToTemplateValues(
  modelOutput: ModelOutput,
  mapping?: TemplateMapping
): Record<string, number> {
  const values: Record<string, number> = {};
  
  // Map monthly P&L data
  for (let i = 0; i < modelOutput.monthlyPL.length; i++) {
    const pl = modelOutput.monthlyPL[i];
    const month = i + 1;
    
    values[`revenue_month_${month}`] = pl.revenueNet;
    values[`revenueVAT_month_${month}`] = pl.revenueVAT;
    values[`purchases_month_${month}`] = pl.purchasesNet;
    values[`purchasesVAT_month_${month}`] = pl.purchasesVAT;
    values[`variableCosts_month_${month}`] = pl.variableCostsNet;
    values[`variableCostsVAT_month_${month}`] = pl.variableCostsVAT;
    values[`fixedCosts_month_${month}`] = pl.fixedCostsNet;
    values[`fixedCostsVAT_month_${month}`] = pl.fixedCostsVAT;
    values[`personnelCosts_month_${month}`] = pl.personnelCosts;
    values[`personnelINPS_month_${month}`] = pl.personnelINPS;
    values[`personnelTFR_month_${month}`] = pl.personnelTFR;
    values[`personnel14th_month_${month}`] = pl.personnel14th;
    values[`personnelTotal_month_${month}`] = pl.personnelTotal;
    values[`depreciation_month_${month}`] = pl.depreciation;
    values[`ebitda_month_${month}`] = pl.ebitda;
    values[`ebit_month_${month}`] = pl.ebit;
    values[`taxes_month_${month}`] = pl.taxes;
    values[`netIncome_month_${month}`] = pl.netIncome;
  }
  
  // Map monthly cashflow data
  for (let i = 0; i < modelOutput.monthlyCashflow.length; i++) {
    const cf = modelOutput.monthlyCashflow[i];
    const month = i + 1;
    
    values[`operatingCashflow_month_${month}`] = cf.operatingCashflow;
    values[`investingCashflow_month_${month}`] = cf.investingCashflow;
    values[`financingCashflow_month_${month}`] = cf.financingCashflow;
    values[`netCashflow_month_${month}`] = cf.netCashflow;
    values[`openingCash_month_${month}`] = cf.openingCash;
    values[`closingCash_month_${month}`] = cf.closingCash;
  }
  
  // Map annual balance sheet data
  for (const bs of modelOutput.annualBalanceSheet) {
    const year = bs.year;
    
    values[`cash_year_${year}`] = bs.assets.currentAssets.cash;
    values[`receivables_year_${year}`] = bs.assets.currentAssets.receivables;
    values[`inventory_year_${year}`] = bs.assets.currentAssets.inventory;
    values[`currentAssetsOther_year_${year}`] = bs.assets.currentAssets.other;
    values[`currentAssetsTotal_year_${year}`] = bs.assets.currentAssets.total;
    
    values[`fixedAssetsGross_year_${year}`] = bs.assets.fixedAssets.gross;
    values[`fixedAssetsDepreciation_year_${year}`] = bs.assets.fixedAssets.depreciation;
    values[`fixedAssetsNet_year_${year}`] = bs.assets.fixedAssets.net;
    values[`totalAssets_year_${year}`] = bs.assets.totalAssets;
    
    values[`payables_year_${year}`] = bs.liabilities.currentLiabilities.payables;
    values[`taxesPayable_year_${year}`] = bs.liabilities.currentLiabilities.taxesPayable;
    values[`currentLiabilitiesOther_year_${year}`] = bs.liabilities.currentLiabilities.other;
    values[`currentLiabilitiesTotal_year_${year}`] = bs.liabilities.currentLiabilities.total;
    
    values[`loans_year_${year}`] = bs.liabilities.longTermLiabilities.loans;
    values[`longTermLiabilitiesOther_year_${year}`] = bs.liabilities.longTermLiabilities.other;
    values[`longTermLiabilitiesTotal_year_${year}`] = bs.liabilities.longTermLiabilities.total;
    values[`totalLiabilities_year_${year}`] = bs.liabilities.totalLiabilities;
    
    values[`equityCapital_year_${year}`] = bs.equity.capital;
    values[`retainedEarnings_year_${year}`] = bs.equity.retainedEarnings;
    values[`equityTotal_year_${year}`] = bs.equity.total;
    values[`totalLiabilitiesAndEquity_year_${year}`] = bs.totalLiabilitiesAndEquity;
  }
  
  // Map KPIs
  const kpis = modelOutput.kpis;
  values['totalRevenue'] = kpis.totalRevenue;
  values['totalEBITDA'] = kpis.totalEBITDA;
  values['totalEBIT'] = kpis.totalEBIT;
  values['totalNetIncome'] = kpis.totalNetIncome;
  values['averageMonthlyRevenue'] = kpis.averageMonthlyRevenue;
  values['averageMonthlyEBITDA'] = kpis.averageMonthlyEBITDA;
  values['ebitdaMargin'] = kpis.ebitdaMargin;
  values['netMargin'] = kpis.netMargin;
  values['roe'] = kpis.roe;
  values['currentRatio'] = kpis.currentRatio;
  values['debtToEquity'] = kpis.debtToEquity;
  values['breakEvenMonth'] = kpis.breakEvenMonth || 0;
  values['cashAtEnd'] = kpis.cashAtEnd;
  
  // Map annual aggregations (for templates that need annual P&L)
  const years = new Set(modelOutput.monthlyPL.map(pl => pl.year));
  const sortedYears = Array.from(years).sort();
  
  for (const year of sortedYears) {
    const yearPL = modelOutput.monthlyPL.filter(pl => pl.year === year);
    const yearIndex = sortedYears.indexOf(year) + 1; // 1, 2, 3 for Year 1, 2, 3
    
    // Annual totals - multiple key formats for flexible matching
    const annualRevenue = yearPL.reduce((sum, pl) => sum + pl.revenueNet, 0);
    values[`revenue_annual_${year}`] = annualRevenue;
    values[`revenue_annual_year${yearIndex}`] = annualRevenue;
    values[`revenue_year${yearIndex}`] = annualRevenue;
    values[`revenue_year_${yearIndex}`] = annualRevenue;
    
    const annualPurchases = yearPL.reduce((sum, pl) => sum + pl.purchasesNet, 0);
    values[`purchases_annual_${year}`] = annualPurchases;
    values[`purchases_annual_year${yearIndex}`] = annualPurchases;
    values[`purchases_year${yearIndex}`] = annualPurchases;
    
    const annualVariableCosts = yearPL.reduce((sum, pl) => sum + pl.variableCostsNet, 0);
    values[`variableCosts_annual_${year}`] = annualVariableCosts;
    values[`variableCosts_annual_year${yearIndex}`] = annualVariableCosts;
    values[`variableCosts_year${yearIndex}`] = annualVariableCosts;
    
    const annualFixedCosts = yearPL.reduce((sum, pl) => sum + pl.fixedCostsNet, 0);
    values[`fixedCosts_annual_${year}`] = annualFixedCosts;
    values[`fixedCosts_annual_year${yearIndex}`] = annualFixedCosts;
    values[`fixedCosts_year${yearIndex}`] = annualFixedCosts;
    
    const annualPersonnel = yearPL.reduce((sum, pl) => sum + pl.personnelTotal, 0);
    values[`personnelTotal_annual_${year}`] = annualPersonnel;
    values[`personnel_annual_${year}`] = annualPersonnel;
    values[`personnel_annual_year${yearIndex}`] = annualPersonnel;
    values[`personnel_year${yearIndex}`] = annualPersonnel;
    values[`personnelTotal_year${yearIndex}`] = annualPersonnel;
    
    const annualDepreciation = yearPL.reduce((sum, pl) => sum + pl.depreciation, 0);
    values[`depreciation_annual_${year}`] = annualDepreciation;
    values[`depreciation_annual_year${yearIndex}`] = annualDepreciation;
    values[`depreciation_year${yearIndex}`] = annualDepreciation;
    
    const annualEBITDA = yearPL.reduce((sum, pl) => sum + pl.ebitda, 0);
    values[`ebitda_annual_${year}`] = annualEBITDA;
    values[`ebitda_annual_year${yearIndex}`] = annualEBITDA;
    values[`ebitda_year${yearIndex}`] = annualEBITDA;
    
    const annualEBIT = yearPL.reduce((sum, pl) => sum + pl.ebit, 0);
    values[`ebit_annual_${year}`] = annualEBIT;
    values[`ebit_annual_year${yearIndex}`] = annualEBIT;
    values[`ebit_year${yearIndex}`] = annualEBIT;
    
    const annualTaxes = yearPL.reduce((sum, pl) => sum + pl.taxes, 0);
    values[`taxes_annual_${year}`] = annualTaxes;
    values[`taxes_annual_year${yearIndex}`] = annualTaxes;
    values[`taxes_year${yearIndex}`] = annualTaxes;
    
    const annualNetIncome = yearPL.reduce((sum, pl) => sum + pl.netIncome, 0);
    values[`netIncome_annual_${year}`] = annualNetIncome;
    values[`netIncome_annual_year${yearIndex}`] = annualNetIncome;
    values[`netIncome_year${yearIndex}`] = annualNetIncome;
    
    // Combined costs
    const annualCosts = annualPurchases + annualVariableCosts + annualFixedCosts;
    values[`costs_year${yearIndex}`] = annualCosts;
    values[`costs_annual_${year}`] = annualCosts;
    values[`costs_annual_year${yearIndex}`] = annualCosts;
    
    // Value added (revenue - purchases - variable costs - fixed costs)
    const valueAdded = annualRevenue - annualPurchases - annualVariableCosts - annualFixedCosts;
    values[`valueAdded_year${yearIndex}`] = valueAdded;
    values[`valueAdded_annual_${year}`] = valueAdded;
  }
  
  // Add depreciation data keys
  if (modelOutput.depreciation && modelOutput.depreciation.length > 0) {
    const depKeys = generateDepreciationDataKeys(modelOutput.depreciation);
    Object.assign(values, depKeys);
  }
  
  // Add more granular balance sheet keys for detailed templates
  for (const bs of modelOutput.annualBalanceSheet) {
    const year = bs.year;
    const yearIndex = sortedYears.indexOf(year) + 1;
    
    // Assets - more granular
    values[`assets_current_cash_year${yearIndex}`] = bs.assets.currentAssets.cash;
    values[`assets_current_receivables_year${yearIndex}`] = bs.assets.currentAssets.receivables;
    values[`assets_current_inventory_year${yearIndex}`] = bs.assets.currentAssets.inventory;
    values[`assets_current_other_year${yearIndex}`] = bs.assets.currentAssets.other;
    values[`assets_current_total_year${yearIndex}`] = bs.assets.currentAssets.total;
    
    values[`assets_fixed_gross_year${yearIndex}`] = bs.assets.fixedAssets.gross;
    values[`assets_fixed_depreciation_year${yearIndex}`] = bs.assets.fixedAssets.depreciation;
    values[`assets_fixed_net_year${yearIndex}`] = bs.assets.fixedAssets.net;
    values[`assets_total_year${yearIndex}`] = bs.assets.totalAssets;
    
    // Liabilities - more granular
    values[`liabilities_current_payables_year${yearIndex}`] = bs.liabilities.currentLiabilities.payables;
    values[`liabilities_current_taxes_year${yearIndex}`] = bs.liabilities.currentLiabilities.taxesPayable;
    values[`liabilities_current_other_year${yearIndex}`] = bs.liabilities.currentLiabilities.other;
    values[`liabilities_current_total_year${yearIndex}`] = bs.liabilities.currentLiabilities.total;
    
    values[`liabilities_longterm_loans_year${yearIndex}`] = bs.liabilities.longTermLiabilities.loans;
    values[`liabilities_longterm_other_year${yearIndex}`] = bs.liabilities.longTermLiabilities.other;
    values[`liabilities_longterm_total_year${yearIndex}`] = bs.liabilities.longTermLiabilities.total;
    values[`liabilities_total_year${yearIndex}`] = bs.liabilities.totalLiabilities;
    
    // Equity - more granular
    values[`equity_capital_year${yearIndex}`] = bs.equity.capital;
    values[`equity_retained_year${yearIndex}`] = bs.equity.retainedEarnings;
    values[`equity_total_year${yearIndex}`] = bs.equity.total;
    
    // Alternative naming for Italian templates
    values[`attivo_circolante_year${yearIndex}`] = bs.assets.currentAssets.total;
    values[`attivo_immobilizzato_year${yearIndex}`] = bs.assets.fixedAssets.net;
    values[`attivo_totale_year${yearIndex}`] = bs.assets.totalAssets;
    
    values[`passivo_corrente_year${yearIndex}`] = bs.liabilities.currentLiabilities.total;
    values[`passivo_consolidato_year${yearIndex}`] = bs.liabilities.longTermLiabilities.total;
    values[`passivo_totale_year${yearIndex}`] = bs.liabilities.totalLiabilities;
    
    values[`patrimonio_netto_year${yearIndex}`] = bs.equity.total;
  }
  
  // Add calculated ratios that might be needed
  if (modelOutput.annualBalanceSheet.length > 0) {
    const lastBS = modelOutput.annualBalanceSheet[modelOutput.annualBalanceSheet.length - 1];
    const yearIndex = sortedYears.indexOf(lastBS.year) + 1;
    
    // Working capital
    const workingCapital = lastBS.assets.currentAssets.total - lastBS.liabilities.currentLiabilities.total;
    values[`workingCapital_year${yearIndex}`] = workingCapital;
    values[`capitaleCircolante_year${yearIndex}`] = workingCapital;
    
    // Capital employed
    const capitalEmployed = lastBS.assets.totalAssets - lastBS.liabilities.currentLiabilities.total;
    values[`capitalEmployed_year${yearIndex}`] = capitalEmployed;
    values[`capitaleInvestito_year${yearIndex}`] = capitalEmployed;
  }
  
  return values;
}

/**
 * Filters values based on mapping - only returns values that have mappings
 * Now supports flexible matching (exact, partial, pattern)
 */
export function filterMappedValues(
  values: Record<string, number>,
  mapping: TemplateMapping
): Record<string, number> {
  const filtered: Record<string, number> = {};
  
  // Collect all mapping keys
  const mappingKeys = new Set<string>();
  for (const workbook of Object.values(mapping.workbooks)) {
    for (const sheet of Object.values(workbook.sheets)) {
      for (const key of Object.keys(sheet)) {
        mappingKeys.add(key);
      }
    }
  }
  
  // Only include values that have mappings (exact match)
  for (const [key, value] of Object.entries(values)) {
    if (mappingKeys.has(key)) {
      filtered[key] = value;
    }
  }
  
  return filtered;
}

/**
 * Finds best matching value for a key using flexible matching
 * Supports exact match, partial match, and pattern matching
 */
export function findBestMatchingValue(
  targetKey: string,
  values: Record<string, number>
): number | null {
  // Try exact match first
  if (values[targetKey] !== undefined) {
    return values[targetKey];
  }
  
  // Try case-insensitive match
  const lowerTarget = targetKey.toLowerCase();
  for (const [key, value] of Object.entries(values)) {
    if (key.toLowerCase() === lowerTarget) {
      return value;
    }
  }
  
  // Try partial match (target key contains value key or vice versa)
  const targetParts = targetKey.split('_');
  for (const [key, value] of Object.entries(values)) {
    const keyParts = key.split('_');
    
    // Check if all target parts are in key
    if (targetParts.every(part => keyParts.some(kp => kp.includes(part) || part.includes(kp)))) {
      return value;
    }
    
    // Check if key starts with target or vice versa
    if (key.startsWith(targetKey) || targetKey.startsWith(key)) {
      return value;
    }
  }
  
  // Try matching base key (without time period)
  const baseTarget = targetKey.replace(/_(month|year|annual)_?\d+$/, '').replace(/_year\d+$/, '');
  for (const [key, value] of Object.entries(values)) {
    const baseKey = key.replace(/_(month|year|annual)_?\d+$/, '').replace(/_year\d+$/, '');
    if (baseKey === baseTarget) {
      return value;
    }
  }
  
  return null;
}
