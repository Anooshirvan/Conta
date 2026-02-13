// Browser-compatible version of comprehensive filler
import ExcelJS from 'exceljs';
import type {
  WorkbookAnalysis,
  InputCell,
} from './comprehensiveAnalyzer.js';
import {
  findBestDataKey,
  inferDataKeyFromContext,
} from './intelligentMapper.js';
import { findBestMatchingValue } from './toTemplateValues.js';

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
 * Fills ALL input cells in a workbook using analysis and intelligent mapping (browser version)
 * Fills unmapped cells with "-" to ensure no empty cells
 */
export async function fillAllInputCellsBrowser(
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
        preserveCellFormattingBrowser(cell, value);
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
 * Preserves cell formatting when filling with value (browser version)
 */
export function preserveCellFormattingBrowser(cell: ExcelJS.Cell, value: number): void {
  // Number format is already preserved by ExcelJS when we set the value
  // But we can ensure it's set correctly
  if (!cell.numFmt) {
    // Set default number format if none exists
    cell.numFmt = '#,##0.00';
  }

  // If cell had a currency format, preserve it
  if (cell.numFmt && (cell.numFmt.includes('€') || cell.numFmt.includes('$') || cell.numFmt.includes('£'))) {
    // Format is already preserved
  }
}
