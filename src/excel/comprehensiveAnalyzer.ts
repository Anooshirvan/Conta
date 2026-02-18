import ExcelJS from 'exceljs';
import * as fs from 'fs';
import * as path from 'path';

export type CellCategory = 'input' | 'formula' | 'label' | 'empty' | 'merged' | 'calculated';

export interface CellContext {
  address: string;
  sheet: string;
  workbook: string;
  row: number;
  col: number;
  rowLabel?: string; // Text from row header (usually column A or nearby)
  colLabel?: string; // Text from column header (usually row 1 or nearby)
  nearbyText: string[]; // Text from nearby cells for context
  isInNumericColumn: boolean; // Whether this column typically contains numbers
  isInNumericRow: boolean; // Whether this row typically contains numbers
  timePeriod?: {
    type: 'monthly' | 'annual' | 'yearly';
    period: number; // Month number (1-12) or year number (1, 2, 3, etc.)
  };
}

export interface InputCell {
  address: string;
  sheet: string;
  workbook: string;
  category: CellCategory;
  currentValue: any;
  context: CellContext;
  suggestedDataKey?: string; // Suggested mapping key based on context
  isPlaceholder: boolean; // True if cell contains placeholder like "€ -", "-", "0"
  numberFormat?: string; // Excel number format
  style?: Partial<ExcelJS.Style>;
}

export interface CellRelationship {
  source: { workbook: string; sheet: string; cell: string };
  target: { workbook: string; sheet: string; cell: string };
  type: 'formula_reference' | 'named_range' | 'cross_sheet' | 'cross_workbook';
}

export interface SheetAnalysis {
  name: string;
  usedRange: {
    startRow: number;
    endRow: number;
    startCol: number;
    endCol: number;
  };
  inputCells: InputCell[];
  formulaCells: Array<{
    address: string;
    formula: string;
    references: string[]; // Cells referenced by this formula
  }>;
  labelCells: Array<{
    address: string;
    value: string;
  }>;
  mergedCells: Array<{
    range: string;
    master: string;
  }>;
}

export interface WorkbookAnalysis {
  workbookName: string;
  filePath: string;
  sheets: SheetAnalysis[];
  relationships: CellRelationship[];
  inputCellCount: number;
  formulaCellCount: number;
}

export interface ComprehensiveTemplateAnalysis {
  version: string;
  generatedAt: string;
  workbooks: WorkbookAnalysis[];
  totalInputCells: number;
  totalFormulaCells: number;
}

/**
 * Analyzes all templates in a directory
 */
export async function analyzeAllTemplates(
  templateDir: string = 'templates'
): Promise<ComprehensiveTemplateAnalysis> {
  const templateFiles = [
    'Indici e margini.xlsx',
    'Stato patrimoniale e conto economico.xlsx',
    'Stato patrimoniale riclassificato.xlsx',
    'Conto economico riclassificato.xlsx',
    'Coefficienti-ammortamento-DM-31-12-88-MaurizioBianco.it_-1 (1).xlsx',
  ];

  const workbooks: WorkbookAnalysis[] = [];
  let totalInputCells = 0;
  let totalFormulaCells = 0;

  for (const templateFile of templateFiles) {
    const templatePath = path.join(templateDir, templateFile);
    if (!fs.existsSync(templatePath)) {
      console.warn(`Template not found: ${templatePath}, skipping`);
      continue;
    }

    try {
      const analysis = await analyzeWorkbook(templatePath);
      workbooks.push(analysis);
      totalInputCells += analysis.inputCellCount;
      totalFormulaCells += analysis.formulaCellCount;
    } catch (error) {
      console.error(`Error analyzing ${templateFile}:`, error);
    }
  }

  return {
    version: '1.0.0',
    generatedAt: new Date().toISOString(),
    workbooks,
    totalInputCells,
    totalFormulaCells,
  };
}

/**
 * Analyzes a single workbook
 */
export async function analyzeWorkbook(filePath: string): Promise<WorkbookAnalysis> {
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.readFile(filePath);

  const workbookName = path.basename(filePath);
  const sheets: SheetAnalysis[] = [];

  // Analyze each sheet
  for (const worksheet of workbook.worksheets) {
    const sheetAnalysis = await analyzeSheet(worksheet, workbookName);
    sheets.push(sheetAnalysis);
  }

  // Detect relationships
  const relationships = detectCellRelationships(workbook, workbookName);

  const inputCellCount = sheets.reduce((sum, sheet) => sum + sheet.inputCells.length, 0);
  const formulaCellCount = sheets.reduce((sum, sheet) => sum + sheet.formulaCells.length, 0);

  return {
    workbookName,
    filePath,
    sheets,
    relationships,
    inputCellCount,
    formulaCellCount,
  };
}

/**
 * Analyzes a single worksheet comprehensively
 */
async function analyzeSheet(
  worksheet: ExcelJS.Worksheet,
  workbookName: string
): Promise<SheetAnalysis> {
  const inputCells: InputCell[] = [];
  const formulaCells: Array<{ address: string; formula: string; references: string[] }> = [];
  const labelCells: Array<{ address: string; value: string }> = [];

  let startRow = Infinity;
  let endRow = 0;
  let startCol = Infinity;
  let endCol = 0;

  // First pass: identify column types and row types
  const columnTypes = new Map<number, 'numeric' | 'text' | 'mixed'>();
  const rowTypes = new Map<number, 'header' | 'data' | 'label'>();

  // Determine column types by analyzing first few rows
  worksheet.eachRow((row, rowNumber) => {
    if (rowNumber <= 5) {
      // Analyze first 5 rows to determine column types
      row.eachCell((cell, colNumber) => {
        const currentType = columnTypes.get(colNumber) || 'mixed';
        if (cell.value !== null && cell.value !== undefined) {
          if (typeof cell.value === 'number' || (typeof cell.value === 'string' && /^-?\d+([.,]\d+)?$/.test(cell.value))) {
            if (currentType === 'text') {
              columnTypes.set(colNumber, 'mixed');
            } else if (currentType === 'mixed') {
              columnTypes.set(colNumber, 'numeric');
            }
          } else if (typeof cell.value === 'string') {
            if (currentType === 'numeric') {
              columnTypes.set(colNumber, 'mixed');
            } else if (currentType === 'mixed') {
              columnTypes.set(colNumber, 'text');
            }
          }
        }
      });
    }
  });

  // Second pass: analyze all cells
  worksheet.eachRow((row, rowNumber) => {
    // Update used range
    startRow = Math.min(startRow, rowNumber);
    endRow = Math.max(endRow, rowNumber);

    row.eachCell((cell, colNumber) => {
      startCol = Math.min(startCol, colNumber);
      endCol = Math.max(endCol, colNumber);

      const address = cell.address;
      const value = cell.value;

      // Check if cell is merged
      const isMerged = worksheet.model?.merges?.some(merge => {
        const cellRow = cell.row;
        const cellCol = cell.col;
        return (
          cellRow >= merge.top &&
          cellRow <= merge.bottom &&
          cellCol >= merge.left &&
          cellCol <= merge.right
        );
      });

      if (isMerged) {
        // Skip merged cells (only process master cell)
        const merge = worksheet.model?.merges?.find(m => {
          const cellRow = cell.row;
          const cellCol = cell.col;
          return (
            cellRow >= merge.top &&
            cellRow <= merge.bottom &&
            cellCol >= merge.left &&
            cellCol <= merge.right &&
            cellRow === merge.top &&
            cellCol === merge.left
          );
        });
        if (!merge || cell.row !== merge.top || cell.col !== merge.left) {
          return; // Skip non-master merged cells
        }
      }

      // Check if cell has formula
      if (cell.formula) {
        const references = extractFormulaReferences(cell.formula);
        formulaCells.push({
          address,
          formula: cell.formula,
          references,
        });
        return;
      }

      // Check if cell is text/label
      if (typeof value === 'string' && value.trim().length > 0) {
        // Check if it's a placeholder
        const isPlaceholder = isPlaceholderValue(value);
        if (!isPlaceholder) {
          labelCells.push({
            address,
            value: value.trim(),
          });
        }
      }

      // Identify input cells
      const isInput = identifyInputCell(cell, value, colNumber, columnTypes);
      if (isInput) {
        const context = extractCellContext(worksheet, rowNumber, colNumber, workbookName);
        const isPlaceholder = value !== null && value !== undefined && isPlaceholderValue(String(value));

        inputCells.push({
          address,
          sheet: worksheet.name,
          workbook: workbookName,
          category: isPlaceholder ? 'input' : (typeof value === 'number' ? 'input' : 'empty'),
          currentValue: value,
          context,
          isPlaceholder,
          numberFormat: cell.numFmt,
          style: cell.style ? JSON.parse(JSON.stringify(cell.style)) : undefined,
        });
      }
    });
  });

  // Extract merged cells info
  const mergedCells: Array<{ range: string; master: string }> = [];
  if (worksheet.model?.merges) {
    for (const merge of worksheet.model.merges) {
      try {
        const masterCell = worksheet.getCell(merge.top, merge.left);
        const endCell = worksheet.getCell(merge.bottom, merge.right);
        if (masterCell && endCell) {
          const master = masterCell.address;
          const range = `${master}:${endCell.address}`;
          mergedCells.push({ range, master });
        }
      } catch (error) {
        // Skip invalid merge cells
      }
    }
  }

  return {
    name: worksheet.name,
    usedRange: {
      startRow: startRow === Infinity ? 1 : startRow,
      endRow: endRow || 1,
      startCol: startCol === Infinity ? 1 : startCol,
      endCol: endCol || 1,
    },
    inputCells,
    formulaCells,
    labelCells,
    mergedCells,
  };
}

/**
 * Identifies if a cell is an input cell
 */
function identifyInputCell(
  cell: ExcelJS.Cell,
  value: any,
  colNumber: number,
  columnTypes: Map<number, 'numeric' | 'text' | 'mixed'>
): boolean {
  // Skip if cell has formula
  if (cell.formula) {
    return false;
  }

  // Check if empty
  if (value === null || value === undefined || value === '') {
    // Empty cell in a numeric column is likely an input
    const colType = columnTypes.get(colNumber);
    return colType === 'numeric' || colType === 'mixed';
  }

  // Check if placeholder
  if (typeof value === 'string' && isPlaceholderValue(value)) {
    return true;
  }

  // Check if numeric value (not formula)
  if (typeof value === 'number') {
    return true;
  }

  // Check if string that looks like a number
  if (typeof value === 'string' && /^-?\d+([.,]\d+)?$/.test(value.trim())) {
    return true;
  }

  return false;
}

/**
 * Checks if a value is a placeholder
 */
function isPlaceholderValue(value: string): boolean {
  const normalized = value.trim().toLowerCase();
  return (
    normalized === '-' ||
    normalized === '€ -' ||
    normalized === '€-' ||
    normalized === '0' ||
    normalized === '' ||
    normalized.includes('€') && normalized.includes('-') ||
    /^[\s\-€0,.]*$/.test(normalized)
  );
}

/**
 * Extracts context from nearby cells
 */
function extractCellContext(
  worksheet: ExcelJS.Worksheet,
  row: number,
  col: number,
  workbookName: string
): CellContext {
  const nearbyText: string[] = [];
  let rowLabel: string | undefined;
  let colLabel: string | undefined;

  // Get row label (usually from column A or first text column)
  for (let c = 1; c <= Math.min(col, 5); c++) {
    const cell = worksheet.getCell(row, c);
    if (cell.value && typeof cell.value === 'string' && cell.value.trim().length > 0) {
      const text = cell.value.trim();
      if (c === 1 || (c < col && !rowLabel)) {
        rowLabel = text;
      }
      if (c !== col) {
        nearbyText.push(text);
      }
    }
  }

  // Get column label (usually from row 1 or first few rows)
  for (let r = 1; r <= Math.min(row, 5); r++) {
    const cell = worksheet.getCell(r, col);
    if (cell.value && typeof cell.value === 'string' && cell.value.trim().length > 0) {
      const text = cell.value.trim();
      if (r === 1 || (r < row && !colLabel)) {
        colLabel = text;
      }
      if (r !== row) {
        nearbyText.push(text);
      }
    }
  }

  // Get nearby cells (up to 2 cells in each direction)
  for (let r = Math.max(1, row - 2); r <= row + 2; r++) {
    for (let c = Math.max(1, col - 2); c <= col + 2; c++) {
      if (r === row && c === col) continue;
      const cell = worksheet.getCell(r, c);
      if (cell.value && typeof cell.value === 'string' && cell.value.trim().length > 0) {
        nearbyText.push(cell.value.trim());
      }
    }
  }

  // Determine if in numeric column/row
  let isInNumericColumn = false;
  let isInNumericRow = false;

  // Check column type by sampling cells
  let numericCount = 0;
  let totalCount = 0;
  for (let r = 1; r <= Math.min(worksheet.rowCount || 100, row + 10); r++) {
    const cell = worksheet.getCell(r, col);
    if (cell.value !== null && cell.value !== undefined) {
      totalCount++;
      if (typeof cell.value === 'number' || (typeof cell.value === 'string' && /^-?\d+([.,]\d+)?$/.test(cell.value))) {
        numericCount++;
      }
    }
  }
  isInNumericColumn = totalCount > 0 && numericCount / totalCount > 0.5;

  // Determine time period from context
  const timePeriod = determineTimePeriod(rowLabel, colLabel, nearbyText);

  return {
    address: worksheet.getCell(row, col).address,
    sheet: worksheet.name,
    workbook: workbookName,
    row,
    col,
    rowLabel,
    colLabel,
    nearbyText: Array.from(new Set(nearbyText)), // Remove duplicates
    isInNumericColumn,
    isInNumericRow,
    timePeriod,
  };
}

/**
 * Determines time period from context
 */
function determineTimePeriod(
  rowLabel?: string,
  colLabel?: string,
  nearbyText?: string[]
): { type: 'monthly' | 'annual' | 'yearly'; period: number } | undefined {
  const allText = [
    rowLabel,
    colLabel,
    ...(nearbyText || []),
  ]
    .filter(Boolean)
    .map(t => t?.toLowerCase() || '');

  const text = allText.join(' ');

  // Check for year indicators
  const yearMatch = text.match(/(?:anno|year)\s*(\d+)|(\d+)\s*(?:anno|year)|year\s*(\d+)/i);
  if (yearMatch) {
    const year = parseInt(yearMatch[1] || yearMatch[2] || yearMatch[3] || '1', 10);
    return { type: 'annual', period: year };
  }

  // Check for month indicators
  const monthMatch = text.match(/(?:mese|month)\s*(\d+)|(\d+)\s*(?:mese|month)/i);
  if (monthMatch) {
    const month = parseInt(monthMatch[1] || monthMatch[2] || '1', 10);
    return { type: 'monthly', period: month };
  }

  // Check for column headers that might indicate periods
  if (colLabel) {
    const colLower = colLabel.toLowerCase();
    // Common Italian month names
    const months = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'];
    const monthIndex = months.findIndex(m => colLower.includes(m));
    if (monthIndex >= 0) {
      return { type: 'monthly', period: monthIndex + 1 };
    }

    // Check for year numbers in column
    const yearNum = parseInt(colLabel, 10);
    if (!isNaN(yearNum) && yearNum >= 2020 && yearNum <= 2100) {
      // This is a year, but we need to determine which year number (1, 2, 3)
      // This would need business context, so we'll return undefined for now
    }
  }

  return undefined;
}

/**
 * Extracts cell references from a formula
 */
function extractFormulaReferences(formula: string): string[] {
  const references: string[] = [];
  
  // Match cell references like A1, $A$1, Sheet1!A1, etc.
  const cellRefPattern = /(?:'?[^']*'?!)?\$?[A-Z]+\$?\d+/gi;
  const matches = formula.match(cellRefPattern);
  
  if (matches) {
    for (const match of matches) {
      // Clean up the reference
      let ref = match.trim();
      // Remove sheet name if present (we'll handle cross-sheet separately)
      ref = ref.replace(/^'?[^']*'?!/, '');
      references.push(ref);
    }
  }

  return Array.from(new Set(references)); // Remove duplicates
}

/**
 * Detects relationships between cells
 */
function detectCellRelationships(
  workbook: ExcelJS.Workbook,
  workbookName: string
): CellRelationship[] {
  const relationships: CellRelationship[] = [];

  for (const worksheet of workbook.worksheets) {
    worksheet.eachRow((row, rowNumber) => {
      row.eachCell((cell, colNumber) => {
        if (cell.formula) {
          const references = extractFormulaReferences(cell.formula);
          for (const ref of references) {
            // Check if reference is to another sheet
            const crossSheetMatch = cell.formula.match(new RegExp(`'?([^']+)'?!${ref.replace(/\$/g, '\\$')}`, 'i'));
            if (crossSheetMatch) {
              const targetSheet = crossSheetMatch[1];
              relationships.push({
                source: {
                  workbook: workbookName,
                  sheet: worksheet.name,
                  cell: cell.address,
                },
                target: {
                  workbook: workbookName,
                  sheet: targetSheet,
                  cell: ref,
                },
                type: 'cross_sheet',
              });
            } else {
              // Same sheet reference
              relationships.push({
                source: {
                  workbook: workbookName,
                  sheet: worksheet.name,
                  cell: cell.address,
                },
                target: {
                  workbook: workbookName,
                  sheet: worksheet.name,
                  cell: ref,
                },
                type: 'formula_reference',
              });
            }
          }
        }
      });
    });
  }

  return relationships;
}
