import ExcelJS from 'exceljs';
import * as fs from 'fs';
import * as path from 'path';
import {
  DepreciationCoefficient,
  DepreciationSchedule,
} from '../finance/depreciation.js';
import {
  WorkbookAnalysis,
  InputCell,
  CellContext,
} from './comprehensiveAnalyzer.js';
import { mapItalianTermToDataKey } from './intelligentMapper.js';

/**
 * Reads depreciation coefficients from the Excel template
 */
export async function readDepreciationCoefficientsFromTemplate(
  templatePath: string
): Promise<DepreciationCoefficient[]> {
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.readFile(templatePath);

  const coefficients: DepreciationCoefficient[] = [];

  // Process all sheets in the template
  for (const worksheet of workbook.worksheets) {
    // Look for coefficient data in the sheet
    // Typically organized as: Category | ATECO Code | Coefficient | Description
    worksheet.eachRow((row, rowNumber) => {
      // Skip header rows (usually first 1-3 rows)
      if (rowNumber <= 3) return;

      const cells: any[] = [];
      row.eachCell((cell, colNumber) => {
        cells[colNumber] = cell.value;
      });

      // Try to extract coefficient data
      // Look for pattern: category, atecoCode (optional), coefficient, description (optional)
      let category: string | undefined;
      let atecoCode: string | undefined;
      let coefficient: number | undefined;
      let description: string | undefined;

      // Common patterns:
      // Pattern 1: Category | Coefficient | Description
      // Pattern 2: Category | ATECO | Coefficient | Description
      // Pattern 3: ATECO | Category | Coefficient

      // Try to find category (usually first text column)
      for (let i = 1; i <= Math.min(10, cells.length); i++) {
        const value = cells[i];
        if (typeof value === 'string' && value.trim().length > 0) {
          const lower = value.toLowerCase();
          // Check if it's a known category
          if (isKnownCategory(lower) && !category) {
            category = value.trim();
          }
        }
      }

      // Try to find coefficient (numeric value, usually percentage)
      for (let i = 1; i <= Math.min(10, cells.length); i++) {
        const value = cells[i];
        if (typeof value === 'number' && value > 0 && value <= 100) {
          coefficient = value;
          break;
        }
        if (typeof value === 'string') {
          const numMatch = value.match(/(\d+([.,]\d+)?)/);
          if (numMatch) {
            const num = parseFloat(numMatch[1].replace(',', '.'));
            if (num > 0 && num <= 100) {
              coefficient = num;
              break;
            }
          }
        }
      }

      // Try to find ATECO code (usually 5-6 digit code or format like XX.XX.XX)
      for (let i = 1; i <= Math.min(10, cells.length); i++) {
        const value = cells[i];
        if (typeof value === 'string') {
          const atecoMatch = value.match(/^(\d{2}[.]?\d{2}[.]?\d{2}|\d{5,6})$/);
          if (atecoMatch && !atecoCode) {
            atecoCode = value.trim();
          }
        }
      }

      // Try to find description (usually last text column)
      for (let i = cells.length; i >= 1; i--) {
        const value = cells[i];
        if (typeof value === 'string' && value.trim().length > 0 && value !== category) {
          description = value.trim();
          break;
        }
      }

      // If we found at least category and coefficient, add it
      if (category && coefficient !== undefined) {
        coefficients.push({
          category,
          atecoCode,
          coefficient,
          description,
        });
      }
    });
  }

  return coefficients;
}

/**
 * Checks if a string is a known depreciation category
 */
function isKnownCategory(text: string): boolean {
  const knownCategories = [
    'immobili',
    'impianti',
    'macchinari',
    'attrezzature',
    'autoveicoli',
    'arredamenti',
    'software',
    'hardware',
    'altro',
    'buildings',
    'plant',
    'machinery',
    'equipment',
    'vehicles',
    'furniture',
  ];

  return knownCategories.some(cat => text.includes(cat));
}

/**
 * Maps depreciation schedules to template cells
 */
export function mapDepreciationSchedulesToCells(
  schedules: DepreciationSchedule[],
  analysis: WorkbookAnalysis
): Map<string, number> {
  const cellValues = new Map<string, number>();

  // Group schedules by category/asset type
  const schedulesByCategory = new Map<string, DepreciationSchedule[]>();
  for (const schedule of schedules) {
    // Try to infer category from asset name
    const category = inferCategoryFromAssetName(schedule.assetName);
    if (!schedulesByCategory.has(category)) {
      schedulesByCategory.set(category, []);
    }
    schedulesByCategory.get(category)!.push(schedule);
  }

  // Find input cells in the depreciation template that match categories
  for (const sheet of analysis.sheets) {
    for (const inputCell of sheet.inputCells) {
      const context = inputCell.context;
      
      // Try to match cell context to depreciation data
      const category = inferCategoryFromContext(context);
      if (category) {
        const matchingSchedules = schedulesByCategory.get(category);
        if (matchingSchedules && matchingSchedules.length > 0) {
          // Use the first matching schedule's rate
          const schedule = matchingSchedules[0];
          
          // Check what the cell should contain
          if (context.rowLabel?.toLowerCase().includes('coefficiente') ||
              context.rowLabel?.toLowerCase().includes('tasso') ||
              context.colLabel?.toLowerCase().includes('coefficiente') ||
              context.colLabel?.toLowerCase().includes('tasso')) {
            // Cell should contain the depreciation rate
            cellValues.set(`${sheet.name}!${inputCell.address}`, schedule.depreciationRate);
          } else if (context.rowLabel?.toLowerCase().includes('ammortamento') ||
                     context.colLabel?.toLowerCase().includes('ammortamento')) {
            // Cell should contain depreciation amount
            // Use annual depreciation for the first year
            if (schedule.annualDepreciation.length > 0) {
              cellValues.set(`${sheet.name}!${inputCell.address}`, schedule.annualDepreciation[0]);
            }
          } else if (context.rowLabel?.toLowerCase().includes('valore') ||
                     context.colLabel?.toLowerCase().includes('valore')) {
            // Cell should contain asset value
            cellValues.set(`${sheet.name}!${inputCell.address}`, schedule.purchaseAmount);
          }
        }
      }
    }
  }

  return cellValues;
}

/**
 * Infers category from asset name
 */
function inferCategoryFromAssetName(assetName: string): string {
  const lower = assetName.toLowerCase();
  
  if (lower.includes('immobile') || lower.includes('edificio') || lower.includes('building')) {
    return 'Immobili';
  }
  if (lower.includes('impianto') || lower.includes('macchinario') || lower.includes('plant') || lower.includes('machinery')) {
    return 'Impianti e macchinari';
  }
  if (lower.includes('attrezzatura') || lower.includes('equipment')) {
    return 'Attrezzature';
  }
  if (lower.includes('auto') || lower.includes('veicolo') || lower.includes('vehicle') || lower.includes('car')) {
    return 'Autoveicoli';
  }
  if (lower.includes('arredamento') || lower.includes('furniture') || lower.includes('mobili')) {
    return 'Arredamenti';
  }
  if (lower.includes('software') || lower.includes('programma')) {
    return 'Software';
  }
  if (lower.includes('hardware') || lower.includes('computer') || lower.includes('server')) {
    return 'Hardware';
  }
  
  return 'Altro';
}

/**
 * Infers category from cell context
 */
function inferCategoryFromContext(context: CellContext): string | null {
  const allText = [
    context.rowLabel,
    context.colLabel,
    ...context.nearbyText,
  ]
    .filter(Boolean)
    .map(t => t?.toLowerCase() || '');

  const text = allText.join(' ');

  if (text.includes('immobile') || text.includes('edificio') || text.includes('building')) {
    return 'Immobili';
  }
  if (text.includes('impianto') || text.includes('macchinario') || text.includes('plant') || text.includes('machinery')) {
    return 'Impianti e macchinari';
  }
  if (text.includes('attrezzatura') || text.includes('equipment')) {
    return 'Attrezzature';
  }
  if (text.includes('auto') || text.includes('veicolo') || text.includes('vehicle')) {
    return 'Autoveicoli';
  }
  if (text.includes('arredamento') || text.includes('furniture') || text.includes('mobili')) {
    return 'Arredamenti';
  }
  if (text.includes('software') || text.includes('programma')) {
    return 'Software';
  }
  if (text.includes('hardware') || text.includes('computer') || text.includes('server')) {
    return 'Hardware';
  }

  return null;
}

/**
 * Fills depreciation coefficients template with data
 */
export async function fillDepreciationCoefficientsTemplate(
  templatePath: string,
  schedules: DepreciationSchedule[],
  analysis: WorkbookAnalysis
): Promise<ExcelJS.Workbook> {
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.readFile(templatePath);

  // Get cell values to fill
  const cellValues = mapDepreciationSchedulesToCells(schedules, analysis);

  // Fill the cells
  for (const [cellRef, value] of cellValues.entries()) {
    const [sheetName, address] = cellRef.split('!');
    const worksheet = workbook.getWorksheet(sheetName);
    if (worksheet) {
      const cell = worksheet.getCell(address);
      if (!cell.formula) {
        cell.value = value;
      }
    }
  }

  return workbook;
}

/**
 * Generates data keys for depreciation-related values
 */
export function generateDepreciationDataKeys(
  schedules: DepreciationSchedule[]
): Record<string, number> {
  const values: Record<string, number> = {};

  for (const schedule of schedules) {
    const category = inferCategoryFromAssetName(schedule.assetName);
    const categoryKey = category.toLowerCase().replace(/\s+/g, '_');

    // Depreciation rate
    values[`depreciation_rate_${categoryKey}`] = schedule.depreciationRate;
    
    // Purchase amount
    values[`depreciation_purchase_${categoryKey}`] = schedule.purchaseAmount;

    // Annual depreciation amounts
    for (let i = 0; i < schedule.annualDepreciation.length; i++) {
      values[`depreciation_annual_${categoryKey}_year${i + 1}`] = schedule.annualDepreciation[i];
    }

    // Cumulative depreciation
    if (schedule.cumulativeDepreciation.length > 0) {
      const lastCumulative = schedule.cumulativeDepreciation[schedule.cumulativeDepreciation.length - 1];
      values[`depreciation_cumulative_${categoryKey}`] = lastCumulative;
    }

    // Net book value
    if (schedule.netBookValue.length > 0) {
      const lastNetValue = schedule.netBookValue[schedule.netBookValue.length - 1];
      values[`depreciation_net_value_${categoryKey}`] = lastNetValue;
    }
  }

  return values;
}
