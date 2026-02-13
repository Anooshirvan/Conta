// Smart template mapper that identifies input cells and maps user data
import ExcelJS from 'exceljs';

export interface InputCell {
  address: string;
  sheet: string;
  workbook: string;
  suggestedKey?: string; // Suggested mapping key based on context
  currentValue?: any;
}

/**
 * Identifies potential input cells in a template
 * Looks for:
 * - Empty numeric cells
 * - Cells with placeholder values like "€ -", "-", "0", etc.
 * - Cells that are not formulas
 */
export function identifyInputCells(workbook: ExcelJS.Workbook, workbookName: string): InputCell[] {
  const inputCells: InputCell[] = [];
  
  for (const sheet of workbook.worksheets) {
    sheet.eachRow((row, rowNumber) => {
      row.eachCell((cell, colNumber) => {
        // Skip if cell has formula
        if (cell.formula) {
          return;
        }
        
        const value = cell.value;
        const address = cell.address;
        
        // Check if cell is empty or has placeholder value
        const isEmpty = value === null || value === undefined || value === '';
        const isPlaceholder = typeof value === 'string' && (
          value.includes('€') && value.includes('-') ||
          value === '-' ||
          value === '0' ||
          value.trim() === ''
        );
        const isZero = typeof value === 'number' && value === 0;
        
        if (isEmpty || isPlaceholder || isZero) {
          // Try to infer what this cell should contain based on nearby text
          const suggestedKey = inferMappingKey(sheet, rowNumber, colNumber);
          
          inputCells.push({
            address,
            sheet: sheet.name,
            workbook: workbookName,
            suggestedKey,
            currentValue: value,
          });
        }
      });
    });
  }
  
  return inputCells;
}

/**
 * Infers mapping key based on nearby text cells
 */
function inferMappingKey(sheet: ExcelJS.Worksheet, row: number, col: number): string | undefined {
  // Look at the cell to the left (usually contains the label)
  const labelCell = sheet.getRow(row).getCell(col - 1);
  if (labelCell && labelCell.value) {
    const label = String(labelCell.value).toLowerCase();
    
    // Map common Italian financial terms to our keys
    if (label.includes('ricavi') || label.includes('vendite')) {
      return 'revenue';
    }
    if (label.includes('costi') || label.includes('spese')) {
      return 'costs';
    }
    if (label.includes('personale') || label.includes('salari')) {
      return 'personnel';
    }
    if (label.includes('ammortamenti') || label.includes('svalutazioni')) {
      return 'depreciation';
    }
    if (label.includes('ebitda') || label.includes('mol')) {
      return 'ebitda';
    }
    if (label.includes('ebit') || label.includes('ro')) {
      return 'ebit';
    }
    if (label.includes('utile') || label.includes('perdita')) {
      return 'netIncome';
    }
    if (label.includes('cash') || label.includes('liquidità')) {
      return 'cash';
    }
    if (label.includes('attivo') || label.includes('immobilizzazioni')) {
      return 'assets';
    }
    if (label.includes('passivo') || label.includes('debiti')) {
      return 'liabilities';
    }
    if (label.includes('patrimonio') || label.includes('capitale')) {
      return 'equity';
    }
  }
  
  return undefined;
}

/**
 * Creates a mapping from identified input cells
 */
export function createMappingFromInputCells(
  inputCells: InputCell[],
  modelOutput: any
): Record<string, { cell: string; sheet: string; workbook: string; type: 'number' }> {
  const mapping: Record<string, any> = {};
  
  // Group by workbook and sheet
  const byWorkbook: Record<string, Record<string, InputCell[]>> = {};
  
  for (const cell of inputCells) {
    if (!byWorkbook[cell.workbook]) {
      byWorkbook[cell.workbook] = {};
    }
    if (!byWorkbook[cell.workbook][cell.sheet]) {
      byWorkbook[cell.workbook][cell.sheet] = [];
    }
    byWorkbook[cell.workbook][cell.sheet].push(cell);
  }
  
  // For now, return empty mapping - will be populated manually or through discovery
  return {};
}
