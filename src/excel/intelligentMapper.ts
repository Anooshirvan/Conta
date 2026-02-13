import {
  ComprehensiveTemplateAnalysis,
  InputCell,
  CellContext,
} from './comprehensiveAnalyzer.js';
import { ModelOutput } from '../finance/types.js';
import { TemplateMapping, MappingEntry } from './filler.js';

/**
 * Maps Italian financial terms to data keys
 */
export function mapItalianTermToDataKey(term: string): string | null {
  const normalized = term.toLowerCase().trim();

  // Revenue terms
  if (normalized.includes('ricavi') || normalized.includes('vendite') || normalized.includes('fatturato')) {
    return 'revenue';
  }
  if (normalized.includes('valore della produzione')) {
    return 'revenue'; // Total production value
  }

  // Cost terms
  if (normalized.includes('costi') && !normalized.includes('personale')) {
    if (normalized.includes('variabili')) {
      return 'variableCosts';
    }
    if (normalized.includes('fissi')) {
      return 'fixedCosts';
    }
    if (normalized.includes('produzione')) {
      return 'costs'; // Production costs
    }
    return 'costs';
  }
  if (normalized.includes('acquisti') || normalized.includes('compr')) {
    return 'purchases';
  }
  if (normalized.includes('materie prime') || normalized.includes('sussidiarie')) {
    return 'purchases'; // Raw materials
  }
  if (normalized.includes('servizi')) {
    return 'variableCosts'; // Services costs
  }

  // Personnel terms
  if (normalized.includes('personale') || normalized.includes('salari') || normalized.includes('stipendi')) {
    return 'personnel';
  }
  if (normalized.includes('oneri sociali') || normalized.includes('inps')) {
    return 'personnelINPS';
  }
  if (normalized.includes('tfr') || normalized.includes('trattamento fine rapporto')) {
    return 'personnelTFR';
  }
  if (normalized.includes('14') && normalized.includes('mese')) {
    return 'personnel14th';
  }
  if (normalized.includes('costo del personale')) {
    return 'personnelTotal';
  }

  // Depreciation terms
  if (normalized.includes('ammortamenti') || normalized.includes('ammortamento')) {
    return 'depreciation';
  }
  if (normalized.includes('svalutazioni')) {
    return 'depreciation'; // Depreciation/write-downs
  }

  // EBITDA/EBIT terms
  if (normalized.includes('ebitda') || normalized.includes('mol') || normalized.includes('margine operativo lordo')) {
    return 'ebitda';
  }
  if (normalized.includes('ebit') || normalized.includes('ro') || normalized.includes('reddito operativo')) {
    return 'ebit';
  }
  if (normalized.includes('margine operativo')) {
    return 'ebitda'; // Operating margin usually refers to EBITDA
  }

  // Net income terms
  if (normalized.includes('utile') || normalized.includes('perdita') || normalized.includes('risultato')) {
    if (normalized.includes('netto') || normalized.includes('esercizio')) {
      return 'netIncome';
    }
    return 'netIncome';
  }
  if (normalized.includes('risultato economico')) {
    return 'netIncome';
  }

  // Balance sheet - Assets
  if (normalized.includes('attivo')) {
    if (normalized.includes('immobilizzato')) {
      return 'fixedAssets';
    }
    if (normalized.includes('circolante') || normalized.includes('corrente')) {
      return 'currentAssets';
    }
    if (normalized.includes('totale')) {
      return 'totalAssets';
    }
    return 'assets';
  }
  if (normalized.includes('immobilizzazioni')) {
    if (normalized.includes('immateriali')) {
      return 'fixedAssetsIntangible';
    }
    if (normalized.includes('materiali')) {
      return 'fixedAssetsTangible';
    }
    if (normalized.includes('finanziarie')) {
      return 'fixedAssetsFinancial';
    }
    return 'fixedAssets';
  }

  // Cash and liquidity
  if (normalized.includes('liquidità') || normalized.includes('disponibilità') || normalized.includes('cassa')) {
    if (normalized.includes('immediate')) {
      return 'cash';
    }
    return 'cash';
  }
  if (normalized.includes('depositi bancari') || normalized.includes('banca')) {
    return 'cash';
  }

  // Receivables
  if (normalized.includes('crediti')) {
    if (normalized.includes('clienti')) {
      return 'receivables';
    }
    return 'receivables';
  }

  // Inventory
  if (normalized.includes('rimanenze') || normalized.includes('magazzino') || normalized.includes('inventario')) {
    return 'inventory';
  }
  if (normalized.includes('materie prime') && normalized.includes('rimanenze')) {
    return 'inventory';
  }
  if (normalized.includes('prodotti finiti')) {
    return 'inventory';
  }

  // Balance sheet - Liabilities
  if (normalized.includes('passivo')) {
    if (normalized.includes('corrente') || normalized.includes('breve termine')) {
      return 'currentLiabilities';
    }
    if (normalized.includes('consolidato') || normalized.includes('lungo termine')) {
      return 'longTermLiabilities';
    }
    return 'liabilities';
  }
  if (normalized.includes('debiti')) {
    if (normalized.includes('fornitori')) {
      return 'payables';
    }
    if (normalized.includes('banche') || normalized.includes('finanziari')) {
      return 'loans';
    }
    if (normalized.includes('breve termine') || normalized.includes('corrente')) {
      return 'currentLiabilities';
    }
    if (normalized.includes('lungo termine') || normalized.includes('m/l termine')) {
      return 'longTermLiabilities';
    }
    return 'liabilities';
  }

  // Equity
  if (normalized.includes('patrimonio netto') || normalized.includes('capitale proprio') || normalized.includes('equity')) {
    return 'equity';
  }
  if (normalized.includes('capitale sociale')) {
    return 'equityCapital';
  }
  if (normalized.includes('riserve')) {
    return 'equityReserves';
  }
  if (normalized.includes('utile portato a nuovo') || normalized.includes('retained earnings')) {
    return 'retainedEarnings';
  }

  // Financial ratios
  if (normalized.includes('roi') || normalized.includes('return on investment')) {
    return 'roi';
  }
  if (normalized.includes('roe') || normalized.includes('return on equity')) {
    return 'roe';
  }
  if (normalized.includes('ros') || normalized.includes('return on sales')) {
    return 'ros';
  }
  if (normalized.includes('margine') && normalized.includes('ebitda')) {
    return 'ebitdaMargin';
  }
  if (normalized.includes('margine') && normalized.includes('netto')) {
    return 'netMargin';
  }
  if (normalized.includes('current ratio') || normalized.includes('indice di liquidità')) {
    return 'currentRatio';
  }
  if (normalized.includes('debt to equity') || normalized.includes('indebitamento')) {
    return 'debtToEquity';
  }

  // Taxes
  if (normalized.includes('imposte') || normalized.includes('tasse') || normalized.includes('tax')) {
    return 'taxes';
  }

  // Value added
  if (normalized.includes('valore aggiunto')) {
    return 'valueAdded';
  }

  return null;
}

/**
 * Infers data key from cell context
 */
export function inferDataKeyFromContext(context: CellContext): string | null {
  // Try row label first
  if (context.rowLabel) {
    const key = mapItalianTermToDataKey(context.rowLabel);
    if (key) return key;
  }

  // Try column label
  if (context.colLabel) {
    const key = mapItalianTermToDataKey(context.colLabel);
    if (key) return key;
  }

  // Try nearby text
  for (const text of context.nearbyText) {
    const key = mapItalianTermToDataKey(text);
    if (key) return key;
  }

  return null;
}

/**
 * Determines time period from context
 */
export function determineTimePeriod(context: CellContext): {
  type: 'monthly' | 'annual' | 'yearly';
  period: number;
} | null {
  if (context.timePeriod) {
    return context.timePeriod;
  }

  // Try to infer from column label
  if (context.colLabel) {
    const colLower = context.colLabel.toLowerCase();
    
    // Check for year indicators
    const yearMatch = colLower.match(/(?:anno|year)\s*(\d+)|(\d+)\s*(?:anno|year)|year\s*(\d+)/i);
    if (yearMatch) {
      const year = parseInt(yearMatch[1] || yearMatch[2] || yearMatch[3] || '1', 10);
      return { type: 'annual', period: year };
    }

    // Check for month names
    const months = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 
                    'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'];
    const monthIndex = months.findIndex(m => colLower.includes(m));
    if (monthIndex >= 0) {
      return { type: 'monthly', period: monthIndex + 1 };
    }

    // Check for month numbers
    const monthNumMatch = colLower.match(/(?:mese|month)\s*(\d+)|(\d+)\s*(?:mese|month)/i);
    if (monthNumMatch) {
      const month = parseInt(monthNumMatch[1] || monthNumMatch[2] || '1', 10);
      return { type: 'monthly', period: month };
    }
  }

  return null;
}

/**
 * Generates comprehensive mapping from analysis
 */
export function generateComprehensiveMapping(
  analysis: ComprehensiveTemplateAnalysis,
  modelOutput: ModelOutput
): TemplateMapping {
  const mapping: TemplateMapping = {
    templateVersion: '2.0.0',
    workbooks: {},
  };

  for (const workbook of analysis.workbooks) {
    mapping.workbooks[workbook.workbookName] = {
      sheets: {},
    };

    for (const sheet of workbook.sheets) {
      const sheetMapping: Record<string, MappingEntry> = {};

      for (const inputCell of sheet.inputCells) {
        // Try to infer data key from context
        const baseKey = inferDataKeyFromContext(inputCell.context);
        if (!baseKey) {
          // Skip if we can't infer a key
          continue;
        }

        // Determine time period
        const timePeriod = determineTimePeriod(inputCell.context);

        // Generate mapping key
        let mappingKey: string;
        if (timePeriod) {
          if (timePeriod.type === 'monthly') {
            mappingKey = `${baseKey}_month_${timePeriod.period}`;
          } else {
            // Annual - try to match year
            const year = modelOutput.monthlyPL[0]?.year || new Date().getFullYear();
            const yearIndex = timePeriod.period; // 1, 2, 3 for Year 1, 2, 3
            mappingKey = `${baseKey}_year${yearIndex}`;
            // Also create alternative keys
            const altKey = `${baseKey}_annual_year${yearIndex}`;
            if (!sheetMapping[altKey]) {
              sheetMapping[altKey] = {
                cell: inputCell.address,
                sheet: sheet.name,
                type: 'number',
                notes: `Auto-mapped from context: ${inputCell.context.rowLabel || inputCell.context.colLabel || 'unknown'}`,
              };
            }
          }
        } else {
          // No time period - use base key (likely KPI or total)
          mappingKey = baseKey;
        }

        // Create mapping entry
        if (!sheetMapping[mappingKey]) {
          sheetMapping[mappingKey] = {
            cell: inputCell.address,
            sheet: sheet.name,
            type: 'number',
            notes: `Auto-mapped from context: ${inputCell.context.rowLabel || inputCell.context.colLabel || 'unknown'}`,
          };
        } else {
          // If multiple cells map to same key, we need to handle this
          // For now, we'll create a unique key
          const uniqueKey = `${mappingKey}_${inputCell.address}`;
          sheetMapping[uniqueKey] = {
            cell: inputCell.address,
            sheet: sheet.name,
            type: 'number',
            notes: `Auto-mapped from context (duplicate key): ${inputCell.context.rowLabel || inputCell.context.colLabel || 'unknown'}`,
          };
        }
      }

      if (Object.keys(sheetMapping).length > 0) {
        mapping.workbooks[workbook.workbookName].sheets[sheet.name] = sheetMapping;
      }
    }
  }

  return mapping;
}

/**
 * Generates mapping key for a data value
 */
export function generateDataKey(
  baseKey: string,
  timePeriod?: { type: 'monthly' | 'annual' | 'yearly'; period: number },
  year?: number
): string {
  if (!timePeriod) {
    return baseKey;
  }

  if (timePeriod.type === 'monthly') {
    return `${baseKey}_month_${timePeriod.period}`;
  } else {
    // Annual
    const yearIndex = timePeriod.period;
    return `${baseKey}_year${yearIndex}`;
  }
}

/**
 * Finds best matching data key for an input cell
 */
export function findBestDataKey(
  inputCell: InputCell,
  availableKeys: string[]
): string | null {
  // First try exact match from suggested key
  if (inputCell.suggestedDataKey) {
    if (availableKeys.includes(inputCell.suggestedDataKey)) {
      return inputCell.suggestedDataKey;
    }
  }

  // Try to infer from context
  const inferredKey = inferDataKeyFromContext(inputCell.context);
  if (inferredKey) {
    // Try exact match
    if (availableKeys.includes(inferredKey)) {
      return inferredKey;
    }

    // Try with time period
    const timePeriod = determineTimePeriod(inputCell.context);
    if (timePeriod) {
      const keyWithPeriod = generateDataKey(inferredKey, timePeriod);
      if (availableKeys.includes(keyWithPeriod)) {
        return keyWithPeriod;
      }
    }

    // Try partial matches
    const matchingKeys = availableKeys.filter(key => 
      key.includes(inferredKey) || inferredKey.includes(key.split('_')[0])
    );
    if (matchingKeys.length > 0) {
      // Return the most specific match (longest key)
      return matchingKeys.sort((a, b) => b.length - a.length)[0];
    }
  }

  return null;
}
