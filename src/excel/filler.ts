import ExcelJS from 'exceljs';
import * as fs from 'fs';
import * as path from 'path';
import {
  WorkbookAnalysis,
  InputCell,
} from './comprehensiveAnalyzer.js';
import {
  findBestDataKey,
  inferDataKeyFromContext,
} from './intelligentMapper.js';
import { findBestMatchingValue } from './toTemplateValues.js';

export interface MappingEntry {
  cell: string;
  sheet?: string;
  type: 'number' | 'text';
  notes?: string;
  allowFormulaOverwrite?: boolean; // Default: false
}

export interface TemplateMapping {
  templateVersion: string;
  workbooks: Record<string, {
    sheets: Record<string, Record<string, MappingEntry>>;
  }>;
}

// Re-export for convenience
export type { TemplateMapping as FillerTemplateMapping };

/**
 * Loads an Excel template workbook
 */
export async function loadTemplate(templatePath: string): Promise<ExcelJS.Workbook> {
  if (!fs.existsSync(templatePath)) {
    throw new Error(`Template not found: ${templatePath}`);
  }
  
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.readFile(templatePath);
  return workbook;
}

/**
 * Clones a sheet for a scenario (adds scenario suffix to name)
 */
export function cloneSheetForScenario(
  workbook: ExcelJS.Workbook,
  sourceSheetName: string,
  scenarioName: string
): ExcelJS.Worksheet {
  const sourceSheet = workbook.getWorksheet(sourceSheetName);
  if (!sourceSheet) {
    throw new Error(`Sheet not found: ${sourceSheetName}`);
  }
  
  const newSheetName = `${sourceSheetName} - ${scenarioName}`;
  
  // Check if sheet already exists
  if (workbook.getWorksheet(newSheetName)) {
    workbook.removeWorksheet(newSheetName);
  }
  
  // Clone the sheet
  const newSheet = workbook.addWorksheet(newSheetName);
  
  // Copy all rows and cells
  sourceSheet.eachRow((row, rowNumber) => {
    const newRow = newSheet.getRow(rowNumber);
    row.eachCell((cell, colNumber) => {
      const newCell = newRow.getCell(colNumber);
      
      // Copy value
      if (cell.value !== null && cell.value !== undefined) {
        newCell.value = cell.value;
      }
      
      // Copy formula
      if (cell.formula) {
        newCell.formula = cell.formula;
      }
      
      // Copy style
      if (cell.style) {
        newCell.style = JSON.parse(JSON.stringify(cell.style));
      }
      
      // Copy number format
      if (cell.numFmt) {
        newCell.numFmt = cell.numFmt;
      }
    });
    
    // Copy row height
    newRow.height = row.height;
  });
  
  // Copy column widths
  sourceSheet.columns.forEach((column, index) => {
    if (column && column.width) {
      newSheet.getColumn(index + 1).width = column.width;
    }
  });
  
  // Copy merged cells
  if (sourceSheet.model && sourceSheet.model.merges) {
    for (const merge of sourceSheet.model.merges) {
      newSheet.mergeCells(
        merge.top,
        merge.left,
        merge.bottom,
        merge.right
      );
    }
  }
  
  return newSheet;
}

/**
 * Validates that we won't overwrite formulas (unless explicitly allowed)
 */
export function validateNoFormulaOverwrite(
  workbook: ExcelJS.Workbook,
  mapping: TemplateMapping,
  values: Record<string, number>
): { valid: boolean; errors: string[] } {
  const errors: string[] = [];
  
  for (const [workbookName, workbookMapping] of Object.entries(mapping.workbooks)) {
    for (const [sheetName, sheetMapping] of Object.entries(workbookMapping.sheets)) {
      const worksheet = workbook.getWorksheet(sheetName);
      if (!worksheet) {
        errors.push(`Sheet not found: ${sheetName} in ${workbookName}`);
        continue;
      }
      
      for (const [key, entry] of Object.entries(sheetMapping)) {
        if (!values.hasOwnProperty(key)) continue;
        
        const cell = worksheet.getCell(entry.cell);
        
        // Check if cell has formula
        if (cell.formula && !entry.allowFormulaOverwrite) {
          errors.push(
            `Cannot overwrite formula in ${sheetName}!${entry.cell} (key: ${key}). ` +
            `Set allowFormulaOverwrite: true if intentional.`
          );
        }
      }
    }
  }
  
  return {
    valid: errors.length === 0,
    errors,
  };
}

/**
 * Applies values to workbook based on mapping
 */
export async function applyValuesByMapping(
  workbook: ExcelJS.Workbook,
  values: Record<string, number>,
  mapping: TemplateMapping,
  workbookName: string,
  validate: boolean = true
): Promise<void> {
  const workbookMapping = mapping.workbooks[workbookName];
  if (!workbookMapping) {
    throw new Error(`No mapping found for workbook: ${workbookName}`);
  }
  
  // Validate before applying
  if (validate) {
    const validation = validateNoFormulaOverwrite(workbook, mapping, values);
    if (!validation.valid) {
      throw new Error(`Validation failed:\n${validation.errors.join('\n')}`);
    }
  }
  
  // Apply values
  for (const [sheetName, sheetMapping] of Object.entries(workbookMapping.sheets)) {
    const worksheet = workbook.getWorksheet(sheetName);
    if (!worksheet) {
      console.warn(`Sheet not found: ${sheetName}, skipping`);
      continue;
    }
    
    for (const [key, entry] of Object.entries(sheetMapping)) {
      if (!values.hasOwnProperty(key)) {
        continue; // Skip if value not provided
      }
      
      const cell = worksheet.getCell(entry.cell);
      const value = values[key];
      
      // Check if cell has formula and overwrite is not allowed
      if (cell.formula && !entry.allowFormulaOverwrite) {
        console.warn(
          `Skipping ${sheetName}!${entry.cell} (key: ${key}) - contains formula and overwrite not allowed`
        );
        continue;
      }
      
      // Write value based on type
      if (entry.type === 'number') {
        cell.value = typeof value === 'number' ? value : parseFloat(String(value));
      } else {
        cell.value = String(value);
      }
    }
  }
}

/**
 * Saves workbook to file
 */
export async function saveWorkbook(
  workbook: ExcelJS.Workbook,
  outputPath: string
): Promise<void> {
  const outputDir = path.dirname(outputPath);
  if (!fs.existsSync(outputDir)) {
    fs.mkdirSync(outputDir, { recursive: true });
  }
  
  await workbook.xlsx.writeFile(outputPath);
}

/**
 * Fill report showing what was filled
 */
export interface FillReport {
  totalCells: number;
  filledCells: number;
  skippedCells: number;
  unmappedCells: number;
  filled: Array<{
    workbook: string;
    sheet: string;
    cell: string;
    dataKey: string;
    value: number;
  }>;
  skipped: Array<{
    workbook: string;
    sheet: string;
    cell: string;
    reason: string;
  }>;
  unmapped: Array<{
    workbook: string;
    sheet: string;
    cell: string;
    context: string;
  }>;
}

/**
 * Fills ALL input cells in a workbook using analysis and intelligent mapping
 */
export async function fillAllInputCells(
  workbook: ExcelJS.Workbook,
  analysis: WorkbookAnalysis,
  values: Record<string, number>
): Promise<FillReport> {
  const report: FillReport = {
    totalCells: 0,
    filledCells: 0,
    skippedCells: 0,
    unmappedCells: 0,
    filled: [],
    skipped: [],
    unmapped: [],
  };

  for (const sheet of analysis.sheets) {
    const worksheet = workbook.getWorksheet(sheet.name);
    if (!worksheet) {
      continue;
    }

    for (const inputCell of sheet.inputCells) {
      report.totalCells++;

      const cell = worksheet.getCell(inputCell.address);

      // Skip if cell has formula (unless it's a placeholder that should be overwritten)
      if (cell.formula && !inputCell.isPlaceholder) {
        report.skippedCells++;
        report.skipped.push({
          workbook: analysis.workbookName,
          sheet: sheet.name,
          cell: inputCell.address,
          reason: 'Contains formula',
        });
        continue;
      }

      // Try to find matching value
      let value: number | null = null;
      let dataKey: string | null = null;

      // First, try to find best data key from context
      const inferredKey = inferDataKeyFromContext(inputCell.context);
      if (inferredKey) {
        // Try exact match
        if (values[inferredKey] !== undefined) {
          value = values[inferredKey];
          dataKey = inferredKey;
        } else {
          // Try flexible matching
          value = findBestMatchingValue(inferredKey, values);
          if (value !== null) {
            dataKey = inferredKey;
          }
        }
      }

      // If still no match, try finding best data key
      if (value === null) {
        const availableKeys = Object.keys(values);
        const bestKey = findBestDataKey(inputCell, availableKeys);
        if (bestKey) {
          value = values[bestKey];
          dataKey = bestKey;
        }
      }

      // If we found a value, fill the cell
      if (value !== null && dataKey !== null) {
        // Preserve formatting
        preserveCellFormatting(cell, value);
        cell.value = value;

        report.filledCells++;
        report.filled.push({
          workbook: analysis.workbookName,
          sheet: sheet.name,
          cell: inputCell.address,
          dataKey,
          value,
        });
      } else {
        // Could not map this cell - fill with "-" instead of leaving empty
        // Preserve ALL formatting when filling with "-"
        const originalNumFmt = cell.numFmt;
        const originalStyle = cell.style ? JSON.parse(JSON.stringify(cell.style)) : undefined;
        
        // Set the value
        cell.value = "-";
        
        // Restore formatting
        if (originalNumFmt) {
          cell.numFmt = originalNumFmt;
        } else if (inputCell.numberFormat) {
          cell.numFmt = inputCell.numberFormat;
        }
        
        // Restore style if it existed
        if (originalStyle) {
          cell.style = originalStyle;
        } else if (inputCell.style) {
          cell.style = JSON.parse(JSON.stringify(inputCell.style));
        }
        
        report.filledCells++; // Count as filled (with default value)
        report.unmappedCells++;
        report.unmapped.push({
          workbook: analysis.workbookName,
          sheet: sheet.name,
          cell: inputCell.address,
          context: inputCell.context.rowLabel || inputCell.context.colLabel || 'unknown',
        });
      }
    }
  }

  return report;
}

/**
 * Applies intelligent mapping to a cell
 */
export function applyIntelligentMapping(
  cell: InputCell,
  values: Record<string, number>,
  context: any
): number | null {
  // Try to infer data key from context
  const inferredKey = inferDataKeyFromContext(cell.context);
  if (inferredKey) {
    // Try exact match first
    if (values[inferredKey] !== undefined) {
      return values[inferredKey];
    }
    
    // Try flexible matching
    return findBestMatchingValue(inferredKey, values);
  }

  // Try finding best data key
  const availableKeys = Object.keys(values);
  const bestKey = findBestDataKey(cell, availableKeys);
  if (bestKey) {
    return values[bestKey];
  }

  return null;
}

/**
 * Preserves cell formatting when filling with value
 */
export function preserveCellFormatting(cell: ExcelJS.Cell, value: number): void {
  // Number format is already preserved by ExcelJS when we set the value
  // But we can ensure it's set correctly
  if (!cell.numFmt) {
    // Set default number format if none exists
    cell.numFmt = '#,##0.00';
  }

  // Preserve alignment if it was set
  // (ExcelJS preserves style automatically, but we ensure it's maintained)
  
  // If cell had a currency format, preserve it
  if (cell.numFmt && (cell.numFmt.includes('€') || cell.numFmt.includes('$') || cell.numFmt.includes('£'))) {
    // Format is already preserved
  }
}
