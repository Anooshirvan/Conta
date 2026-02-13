import ExcelJS from 'exceljs';
import * as fs from 'fs';
import * as path from 'path';

export interface CellInfo {
  address: string;
  value: any;
  formula?: string;
  type: 'formula' | 'number' | 'text' | 'empty';
}

export interface SheetAnalysis {
  name: string;
  usedRange: {
    startRow: number;
    endRow: number;
    startCol: number;
    endCol: number;
  };
  formulaCells: CellInfo[];
  numericCells: CellInfo[];
  textCells: CellInfo[];
  mergedCells: Array<{
    range: string;
    master: string;
  }>;
  namedRanges: Array<{
    name: string;
    range: string;
  }>;
}

export interface WorkbookBlueprint {
  workbookName: string;
  sheets: SheetAnalysis[];
  inputZones: Array<{
    sheet: string;
    cells: string[];
    description: string;
  }>;
}

export interface TemplateBlueprint {
  version: string;
  generatedAt: string;
  workbooks: WorkbookBlueprint[];
}

/**
 * Discovers the structure of an Excel workbook
 */
export async function discoverWorkbook(filePath: string): Promise<WorkbookBlueprint> {
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.readFile(filePath);
  
  const workbookName = path.basename(filePath);
  const sheets: SheetAnalysis[] = [];
  
  // Get workbook-level named ranges
  const workbookNamedRanges = new Map<string, string>();
  if (workbook.model && workbook.model.names) {
    for (const name of workbook.model.names) {
      if (name.formula) {
        workbookNamedRanges.set(name.name, name.formula);
      }
    }
  }
  
  for (const worksheet of workbook.worksheets) {
    const analysis = await analyzeSheet(worksheet, workbookNamedRanges);
    sheets.push(analysis);
  }
  
  // Detect input zones (numeric cells that are not formulas)
  const inputZones = detectInputZones(sheets);
  
  return {
    workbookName,
    sheets,
    inputZones,
  };
}

/**
 * Analyzes a single worksheet
 */
async function analyzeSheet(
  worksheet: ExcelJS.Worksheet,
  workbookNamedRanges: Map<string, string> = new Map()
): Promise<SheetAnalysis> {
  const formulaCells: CellInfo[] = [];
  const numericCells: CellInfo[] = [];
  const textCells: CellInfo[] = [];
  
  let startRow = Infinity;
  let endRow = 0;
  let startCol = Infinity;
  let endCol = 0;
  
  // Iterate through all cells
  worksheet.eachRow((row, rowNumber) => {
    row.eachCell((cell, colNumber) => {
      const address = cell.address;
      
      // Update used range
      startRow = Math.min(startRow, rowNumber);
      endRow = Math.max(endRow, rowNumber);
      startCol = Math.min(startCol, colNumber);
      endCol = Math.max(endCol, colNumber);
      
      const cellInfo: CellInfo = {
        address,
        value: cell.value,
        type: 'empty',
      };
      
      // Check if cell has formula
      if (cell.formula) {
        cellInfo.formula = cell.formula;
        cellInfo.type = 'formula';
        formulaCells.push(cellInfo);
      } else if (cell.value !== null && cell.value !== undefined) {
        // Check value type
        if (typeof cell.value === 'number') {
          cellInfo.type = 'number';
          numericCells.push(cellInfo);
        } else if (typeof cell.value === 'string') {
          cellInfo.type = 'text';
          textCells.push(cellInfo);
        } else if (cell.value instanceof Date) {
          cellInfo.type = 'number'; // Dates are stored as numbers in Excel
          numericCells.push(cellInfo);
        }
      }
    });
  });
  
  // Extract merged cells
  const mergedCells: Array<{ range: string; master: string }> = [];
  if (worksheet.model && worksheet.model.merges) {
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
        console.warn(`Skipping invalid merge cell: ${JSON.stringify(merge)}`);
      }
    }
  }
  
  // Extract named ranges that reference this sheet
  const namedRanges: Array<{ name: string; range: string }> = [];
  for (const [name, formula] of workbookNamedRanges.entries()) {
    // Check if the named range references this sheet
    if (formula.includes(`'${worksheet.name}'`) || formula.includes(worksheet.name)) {
      namedRanges.push({ name, range: formula });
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
    formulaCells,
    numericCells,
    textCells,
    mergedCells,
    namedRanges,
  };
}

/**
 * Detects potential input zones (numeric cells that are not formulas)
 */
function detectInputZones(sheets: SheetAnalysis[]): Array<{
  sheet: string;
  cells: string[];
  description: string;
}> {
  const inputZones: Array<{ sheet: string; cells: string[]; description: string }> = [];
  
  for (const sheet of sheets) {
    // Find numeric cells that are not formulas
    const formulaAddresses = new Set(sheet.formulaCells.map(c => c.address));
    const inputCells = sheet.numericCells
      .filter(c => !formulaAddresses.has(c.address))
      .map(c => c.address);
    
    if (inputCells.length > 0) {
      // Group consecutive cells (simple heuristic)
      const groups = groupConsecutiveCells(inputCells);
      
      for (const group of groups) {
        inputZones.push({
          sheet: sheet.name,
          cells: group,
          description: `Potential input zone with ${group.length} numeric cells`,
        });
      }
    }
  }
  
  return inputZones;
}

/**
 * Groups consecutive cells (simple heuristic)
 */
function groupConsecutiveCells(cells: string[]): string[][] {
  if (cells.length === 0) return [];
  
  // Sort cells by row then column
  const sorted = [...cells].sort((a, b) => {
    const [rowA, colA] = parseAddress(a);
    const [rowB, colB] = parseAddress(b);
    if (rowA !== rowB) return rowA - rowB;
    return colA - colB;
  });
  
  const groups: string[][] = [];
  let currentGroup: string[] = [sorted[0]];
  
  for (let i = 1; i < sorted.length; i++) {
    const [prevRow, prevCol] = parseAddress(sorted[i - 1]);
    const [currRow, currCol] = parseAddress(sorted[i]);
    
    // If adjacent (same row, consecutive column OR same column, consecutive row)
    if (
      (prevRow === currRow && currCol === prevCol + 1) ||
      (prevCol === currCol && currRow === prevRow + 1)
    ) {
      currentGroup.push(sorted[i]);
    } else {
      groups.push(currentGroup);
      currentGroup = [sorted[i]];
    }
  }
  
  if (currentGroup.length > 0) {
    groups.push(currentGroup);
  }
  
  return groups;
}

/**
 * Parses Excel address to [row, col] (1-indexed)
 */
function parseAddress(address: string): [number, number] {
  const match = address.match(/^([A-Z]+)(\d+)$/);
  if (!match) throw new Error(`Invalid address: ${address}`);
  
  const colStr = match[1];
  const row = parseInt(match[2], 10);
  
  // Convert column letters to number (A=1, B=2, ..., Z=26, AA=27, etc.)
  let col = 0;
  for (let i = 0; i < colStr.length; i++) {
    col = col * 26 + (colStr.charCodeAt(i) - 64);
  }
  
  return [row, col];
}

/**
 * Generates blueprint JSON for all templates
 */
export async function generateBlueprint(templateDir: string = 'templates'): Promise<TemplateBlueprint> {
  const templateFiles = [
    'Indici e margini.xlsx',
    'Stato patrimoniale e conto economico.xlsx',
    'Stato patrimoniale riclassificato.xlsx',
    'Conto economico riclassificato.xlsx',
  ];
  
  const workbooks: WorkbookBlueprint[] = [];
  
  for (const file of templateFiles) {
    const filePath = path.join(templateDir, file);
    if (fs.existsSync(filePath)) {
      try {
        const blueprint = await discoverWorkbook(filePath);
        workbooks.push(blueprint);
      } catch (error) {
        console.error(`Error discovering ${file}:`, error);
      }
    }
  }
  
  return {
    version: '1.0.0',
    generatedAt: new Date().toISOString(),
    workbooks,
  };
}

/**
 * Generates human-readable markdown report
 */
export function generateReport(blueprint: TemplateBlueprint): string {
  let report = '# Template Discovery Report\n\n';
  report += `Generated: ${blueprint.generatedAt}\n\n`;
  
  for (const workbook of blueprint.workbooks) {
    report += `## ${workbook.workbookName}\n\n`;
    
    for (const sheet of workbook.sheets) {
      report += `### Sheet: ${sheet.name}\n\n`;
      report += `- **Used Range**: Row ${sheet.usedRange.startRow}-${sheet.usedRange.endRow}, Col ${sheet.usedRange.startCol}-${sheet.usedRange.endCol}\n`;
      report += `- **Formulas**: ${sheet.formulaCells.length} cells\n`;
      report += `- **Numeric Values**: ${sheet.numericCells.length} cells\n`;
      report += `- **Text Values**: ${sheet.textCells.length} cells\n`;
      report += `- **Merged Cells**: ${sheet.mergedCells.length} ranges\n`;
      report += `- **Named Ranges**: ${sheet.namedRanges.length}\n\n`;
      
      // List some example formulas
      if (sheet.formulaCells.length > 0) {
        report += `#### Sample Formulas:\n\n`;
        for (const cell of sheet.formulaCells.slice(0, 10)) {
          report += `- ${cell.address}: \`${cell.formula}\`\n`;
        }
        if (sheet.formulaCells.length > 10) {
          report += `- ... and ${sheet.formulaCells.length - 10} more\n`;
        }
        report += `\n`;
      }
    }
    
    // Input zones
    if (workbook.inputZones.length > 0) {
      report += `### Candidate Input Zones\n\n`;
      for (const zone of workbook.inputZones) {
        report += `- **${zone.sheet}**: ${zone.description}\n`;
        report += `  - Cells: ${zone.cells.slice(0, 10).join(', ')}${zone.cells.length > 10 ? '...' : ''}\n`;
      }
      report += `\n`;
    }
  }
  
  return report;
}

/**
 * Main function to run discovery and generate outputs
 */
export async function runDiscovery(
  templateDir: string = 'templates',
  outputDir: string = 'generated'
): Promise<void> {
  console.log('Starting template discovery...');
  
  // Ensure output directory exists
  if (!fs.existsSync(outputDir)) {
    fs.mkdirSync(outputDir, { recursive: true });
  }
  
  // Generate blueprint
  const blueprint = await generateBlueprint(templateDir);
  
  // Write JSON blueprint
  const blueprintPath = path.join(outputDir, 'template_blueprint.json');
  fs.writeFileSync(blueprintPath, JSON.stringify(blueprint, null, 2));
  console.log(`✓ Generated ${blueprintPath}`);
  
  // Generate markdown report
  const report = generateReport(blueprint);
  const reportPath = path.join(outputDir, 'template_report.md');
  fs.writeFileSync(reportPath, report);
  console.log(`✓ Generated ${reportPath}`);
  
  console.log('Discovery complete!');
}
