// Browser-compatible version of comprehensive analyzer (no Node.js fs)
import ExcelJS from 'exceljs';
import type {
  CellCategory,
  CellContext,
  InputCell,
  SheetAnalysis,
  WorkbookAnalysis,
  ComprehensiveTemplateAnalysis,
} from './comprehensiveAnalyzer.js';

/**
 * Analyzes a single workbook (browser version - workbook already loaded)
 */
export async function analyzeWorkbookBrowser(
  workbook: ExcelJS.Workbook,
  workbookName: string
): Promise<WorkbookAnalysis> {
  const sheets: SheetAnalysis[] = [];

  // Analyze each sheet
  for (const worksheet of workbook.worksheets) {
    const sheetAnalysis = await analyzeSheetBrowser(worksheet, workbookName);
    sheets.push(sheetAnalysis);
  }

  // Detect relationships
  const relationships = detectCellRelationshipsBrowser(workbook, workbookName);

  const inputCellCount = sheets.reduce((sum, sheet) => sum + sheet.inputCells.length, 0);
  const formulaCellCount = sheets.reduce((sum, sheet) => sum + sheet.formulaCells.length, 0);

  return {
    workbookName,
    filePath: '', // Not applicable in browser
    sheets,
    relationships,
    inputCellCount,
    formulaCellCount,
  };
}

/**
 * Analyzes all templates from URLs (browser version)
 */
export async function analyzeAllTemplatesBrowser(
  templateURLs: Record<string, string>
): Promise<ComprehensiveTemplateAnalysis> {
  const workbooks: WorkbookAnalysis[] = [];
  let totalInputCells = 0;
  let totalFormulaCells = 0;

  for (const [templateName, url] of Object.entries(templateURLs)) {
    try {
      const response = await fetch(url);
      const arrayBuffer = await response.arrayBuffer();
      const workbook = new ExcelJS.Workbook();
      await workbook.xlsx.load(arrayBuffer);

      const analysis = await analyzeWorkbookBrowser(workbook, templateName);
      workbooks.push(analysis);
      totalInputCells += analysis.inputCellCount;
      totalFormulaCells += analysis.formulaCellCount;
    } catch (error) {
      console.error(`Error analyzing ${templateName}:`, error);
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
 * Analyzes a single worksheet (browser version)
 */
async function analyzeSheetBrowser(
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

  // First pass: identify column types
  const columnTypes = new Map<number, 'numeric' | 'text' | 'mixed'>();

  worksheet.eachRow((row, rowNumber) => {
    if (rowNumber <= 5) {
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
          return;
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
        const isPlaceholder = isPlaceholderValue(value);
        if (!isPlaceholder) {
          labelCells.push({
            address,
            value: value.trim(),
          });
        }
      }

      // Identify input cells
      const isInput = identifyInputCellBrowser(cell, value, colNumber, columnTypes);
      if (isInput) {
        const context = extractCellContextBrowser(worksheet, rowNumber, colNumber, workbookName);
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

function identifyInputCellBrowser(
  cell: ExcelJS.Cell,
  value: any,
  colNumber: number,
  columnTypes: Map<number, 'numeric' | 'text' | 'mixed'>
): boolean {
  if (cell.formula) {
    return false;
  }

  if (value === null || value === undefined || value === '') {
    const colType = columnTypes.get(colNumber);
    return colType === 'numeric' || colType === 'mixed';
  }

  if (typeof value === 'string' && isPlaceholderValue(value)) {
    return true;
  }

  if (typeof value === 'number') {
    return true;
  }

  if (typeof value === 'string' && /^-?\d+([.,]\d+)?$/.test(value.trim())) {
    return true;
  }

  return false;
}

function isPlaceholderValue(value: string): boolean {
  const normalized = value.trim().toLowerCase();
  return (
    normalized === '-' ||
    normalized === '€ -' ||
    normalized === '€-' ||
    normalized === '0' ||
    normalized === '' ||
    (normalized.includes('€') && normalized.includes('-')) ||
    /^[\s\-€0,.]*$/.test(normalized)
  );
}

function extractCellContextBrowser(
  worksheet: ExcelJS.Worksheet,
  row: number,
  col: number,
  workbookName: string
): CellContext {
  const nearbyText: string[] = [];
  let rowLabel: string | undefined;
  let colLabel: string | undefined;

  // Get row label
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

  // Get column label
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

  // Get nearby cells
  for (let r = Math.max(1, row - 2); r <= row + 2; r++) {
    for (let c = Math.max(1, col - 2); c <= col + 2; c++) {
      if (r === row && c === col) continue;
      const cell = worksheet.getCell(r, c);
      if (cell.value && typeof cell.value === 'string' && cell.value.trim().length > 0) {
        nearbyText.push(cell.value.trim());
      }
    }
  }

  // Determine if in numeric column
  let isInNumericColumn = false;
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

  // Determine time period
  const timePeriod = determineTimePeriodBrowser(rowLabel, colLabel, nearbyText);

  return {
    address: worksheet.getCell(row, col).address,
    sheet: worksheet.name,
    workbook: workbookName,
    row,
    col,
    rowLabel,
    colLabel,
    nearbyText: Array.from(new Set(nearbyText)),
    isInNumericColumn,
    isInNumericRow: false,
    timePeriod,
  };
}

function determineTimePeriodBrowser(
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

  const yearMatch = text.match(/(?:anno|year)\s*(\d+)|(\d+)\s*(?:anno|year)|year\s*(\d+)/i);
  if (yearMatch) {
    const year = parseInt(yearMatch[1] || yearMatch[2] || yearMatch[3] || '1', 10);
    return { type: 'annual', period: year };
  }

  const monthMatch = text.match(/(?:mese|month)\s*(\d+)|(\d+)\s*(?:mese|month)/i);
  if (monthMatch) {
    const month = parseInt(monthMatch[1] || monthMatch[2] || '1', 10);
    return { type: 'monthly', period: month };
  }

  if (colLabel) {
    const colLower = colLabel.toLowerCase();
    const months = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 
                    'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'];
    const monthIndex = months.findIndex(m => colLower.includes(m));
    if (monthIndex >= 0) {
      return { type: 'monthly', period: monthIndex + 1 };
    }
  }

  return undefined;
}

function extractFormulaReferences(formula: string): string[] {
  const references: string[] = [];
  const cellRefPattern = /(?:'?[^']*'?!)?\$?[A-Z]+\$?\d+/gi;
  const matches = formula.match(cellRefPattern);
  
  if (matches) {
    for (const match of matches) {
      let ref = match.trim();
      ref = ref.replace(/^'?[^']*'?!/, '');
      references.push(ref);
    }
  }

  return Array.from(new Set(references));
}

function detectCellRelationshipsBrowser(
  workbook: ExcelJS.Workbook,
  workbookName: string
): Array<{ source: { workbook: string; sheet: string; cell: string }; target: { workbook: string; sheet: string; cell: string }; type: string }> {
  const relationships: Array<{ source: { workbook: string; sheet: string; cell: string }; target: { workbook: string; sheet: string; cell: string }; type: string }> = [];

  for (const worksheet of workbook.worksheets) {
    worksheet.eachRow((row, rowNumber) => {
      row.eachCell((cell, colNumber) => {
        if (cell.formula) {
          const references = extractFormulaReferences(cell.formula);
          for (const ref of references) {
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
