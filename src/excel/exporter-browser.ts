// Browser-compatible version of exporter (uses ExcelJS, no Node.js fs)
import ExcelJS from 'exceljs';
import {
  ScenarioData,
  BusinessConfig,
} from '../finance/types.js';
import { generateFinancialModel } from '../finance/engine-browser.js';
import { adaptToTemplateValues, TemplateMapping } from './toTemplateValues.js';
import { analyzeWorkbookBrowser, analyzeAllTemplatesBrowser } from './comprehensiveAnalyzer-browser.js';
import { fillAllInputCellsBrowser, FillReport } from './filler-browser.js';
import { generateDepreciationDataKeys } from './depreciationMapper.js';
import { copySheetExactlyBrowser } from './exactSheetCopier.js';
// Browser-compatible versions of filler functions
import type { TemplateMapping as FillerTemplateMapping } from './filler.js';

function cloneSheetForScenario(
  workbook: ExcelJS.Workbook,
  sourceSheetName: string,
  scenarioName: string
): ExcelJS.Worksheet {
  const sourceSheet = workbook.getWorksheet(sourceSheetName);
  if (!sourceSheet) {
    throw new Error(`Sheet not found: ${sourceSheetName}`);
  }
  
  const newSheetName = `${sourceSheetName} - ${scenarioName}`;
  
  if (workbook.getWorksheet(newSheetName)) {
    workbook.removeWorksheet(newSheetName);
  }
  
  const newSheet = workbook.addWorksheet(newSheetName);
  
  sourceSheet.eachRow((row, rowNumber) => {
    const newRow = newSheet.getRow(rowNumber);
    row.eachCell((cell, colNumber) => {
      const newCell = newRow.getCell(colNumber);
      
      if (cell.value !== null && cell.value !== undefined) {
        newCell.value = cell.value;
      }
      
      if (cell.formula) {
        newCell.formula = cell.formula;
      }
      
      if (cell.style) {
        newCell.style = JSON.parse(JSON.stringify(cell.style));
      }
      
      if (cell.numFmt) {
        newCell.numFmt = cell.numFmt;
      }
    });
    
    newRow.height = row.height;
  });
  
  sourceSheet.columns.forEach((column, index) => {
    if (column && column.width) {
      newSheet.getColumn(index + 1).width = column.width;
    }
  });
  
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

async function applyValuesByMapping(
  workbook: ExcelJS.Workbook,
  values: Record<string, number>,
  mapping: FillerTemplateMapping,
  workbookName: string,
  validate: boolean = false
): Promise<void> {
  const workbookMapping = mapping.workbooks[workbookName];
  if (!workbookMapping) {
    console.warn(`No mapping found for workbook: ${workbookName}`);
    return;
  }
  
  for (const [sheetName, sheetMapping] of Object.entries(workbookMapping.sheets)) {
    const worksheet = workbook.getWorksheet(sheetName);
    if (!worksheet) {
      console.warn(`Sheet not found: ${sheetName}, skipping`);
      continue;
    }
    
    for (const [key, entry] of Object.entries(sheetMapping)) {
      if (!values.hasOwnProperty(key)) {
        continue;
      }
      
      const cell = worksheet.getCell(entry.cell);
      const value = values[key];
      
      if (cell.formula && !entry.allowFormulaOverwrite) {
        console.warn(`Skipping ${sheetName}!${entry.cell} (key: ${key}) - contains formula`);
        continue;
      }
      
      if (entry.type === 'number') {
        cell.value = typeof value === 'number' ? value : parseFloat(String(value));
      } else {
        cell.value = String(value);
      }
    }
  }
}

// Exact pages to include in output Excel (as specified by user)
// 7 pages from templates + 1 analysis page = 8 total
const REQUIRED_PAGES = [
  {
    templateFile: 'Conto economico riclassificato.xlsx',
    sheetName: 'Foglio1',
    outputName: 'Conto Economico Riclassificato',
  },
  {
    templateFile: 'Stato patrimoniale e conto economico.xlsx',
    sheetName: 'Stato patrimoniale',
    outputName: 'Stato Patrimoniale',
  },
  {
    templateFile: 'Stato patrimoniale e conto economico.xlsx',
    sheetName: 'Conto economico',
    outputName: 'Conto Economico',
  },
  {
    templateFile: 'Stato patrimoniale riclassificato.xlsx',
    sheetName: 'Foglio1',
    outputName: 'Stato Patrimoniale Riclassificato - Foglio1',
  },
  {
    templateFile: 'Stato patrimoniale riclassificato.xlsx',
    sheetName: 'Foglio2',
    outputName: 'Stato Patrimoniale Riclassificato - Foglio2',
  },
  {
    templateFile: 'Indici e margini.xlsx',
    sheetName: 'Foglio1',
    outputName: 'Indici e Margini',
  },
  // Note: User specified 7 pages from templates
  // Currently 6 pages identified above
  // If 7th page is needed (e.g., from depreciation coefficients or another sheet),
  // it can be added here. The system will automatically process all pages in this array.
];

const TEMPLATE_FILES = [
  'Indici e margini.xlsx',
  'Stato patrimoniale e conto economico.xlsx',
  'Stato patrimoniale riclassificato.xlsx',
  'Conto economico riclassificato.xlsx',
];

/**
 * Loads template from URL (for browser)
 */
async function loadTemplateFromURL(url: string): Promise<ExcelJS.Workbook> {
  const response = await fetch(url);
  const arrayBuffer = await response.arrayBuffer();
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(arrayBuffer);
  return workbook;
}

/**
 * Creates comparative analysis sheet
 */
function createComparativeSheet(
  workbook: ExcelJS.Workbook,
  scenarios: Record<string, ScenarioData>,
  business: BusinessConfig,
  outputs: Record<string, import('../finance/types.js').ModelOutput>
): ExcelJS.Worksheet {
  const sheetName = 'Analisi Comparativa';
  if (workbook.getWorksheet(sheetName)) {
    workbook.removeWorksheet(sheetName);
  }
  
  const sheet = workbook.addWorksheet(sheetName);
  
  const headerRow = sheet.getRow(1);
  headerRow.values = ['KPI', ...Object.values(scenarios).map(s => s.name)];
  headerRow.font = { bold: true };
  headerRow.fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FFE0E0E0' },
  };
  
  let rowIndex = 2;
  
  const kpiRows = [
    { label: 'Ricavi Totali', key: 'totalRevenue' },
    { label: 'EBITDA Totale', key: 'totalEBITDA' },
    { label: 'EBIT Totale', key: 'totalEBIT' },
    { label: 'Utile Netto Totale', key: 'totalNetIncome' },
    { label: 'Margine EBITDA (%)', key: 'ebitdaMargin' },
    { label: 'Margine Netto (%)', key: 'netMargin' },
    { label: 'ROE (%)', key: 'roe' },
    { label: 'Current Ratio', key: 'currentRatio' },
    { label: 'Debt to Equity', key: 'debtToEquity' },
    { label: 'Mese Break-Even', key: 'breakEvenMonth' },
    { label: 'Cash Finale', key: 'cashAtEnd' },
  ];
  
  for (const kpiRow of kpiRows) {
    const row = sheet.getRow(rowIndex);
    const values: any[] = [kpiRow.label];
    
    for (const scenarioId of Object.keys(scenarios)) {
      const output = outputs[scenarioId];
      if (output && output.kpis) {
        const value = (output.kpis as any)[kpiRow.key];
        values.push(value !== null && value !== undefined ? value : '');
      } else {
        values.push('');
      }
    }
    
    row.values = values;
    rowIndex++;
  }
  
  sheet.columns.forEach((column, index) => {
    if (index === 0) {
      column.width = 25;
    } else {
      column.width = 20;
    }
  });
  
  return sheet;
}

/**
 * Merges sheets from source workbook into target workbook
 */
function mergeWorkbook(
  target: ExcelJS.Workbook,
  source: ExcelJS.Workbook,
  prefix: string = ''
): void {
  for (const sourceSheet of source.worksheets) {
    let targetSheetName = prefix ? `${prefix} - ${sourceSheet.name}` : sourceSheet.name;
    
    let counter = 1;
    const originalName = targetSheetName;
    while (target.getWorksheet(targetSheetName)) {
      targetSheetName = `${originalName} (${counter})`;
      counter++;
    }
    
    const newSheet = target.addWorksheet(targetSheetName);
    
    sourceSheet.eachRow((row, rowNumber) => {
      const newRow = newSheet.getRow(rowNumber);
      row.eachCell((cell, colNumber) => {
        const newCell = newRow.getCell(colNumber);
        
        if (cell.value !== null && cell.value !== undefined) {
          newCell.value = cell.value;
        }
        
        if (cell.formula) {
          newCell.formula = cell.formula;
        }
        
        if (cell.style) {
          newCell.style = JSON.parse(JSON.stringify(cell.style));
        }
        
        if (cell.numFmt) {
          newCell.numFmt = cell.numFmt;
        }
      });
      
      newRow.height = row.height;
    });
    
    sourceSheet.columns.forEach((column, index) => {
      if (column && column.width) {
        newSheet.getColumn(index + 1).width = column.width;
      }
    });
    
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
  }
}

/**
 * Browser-compatible export function
 * Now uses comprehensive analyzer and filler to fill ALL cells
 * Creates exactly 7 template pages + 1 analysis page = 8 total pages
 */
export async function exportScenariosBrowser(
  scenarios: Record<string, ScenarioData>,
  business: BusinessConfig,
  templateBaseURL: string = '/templates/',
  mapping: TemplateMapping,
  totalMonths: number = 36,
  useComprehensiveFilling: boolean = true
): Promise<ExcelJS.Workbook> {
  console.log('Starting browser export with comprehensive filling...');
  
  // Generate financial models for all scenarios
  const outputs: Record<string, import('../finance/types.js').ModelOutput> = {};
  for (const [scenarioId, scenario] of Object.entries(scenarios)) {
    outputs[scenarioId] = generateFinancialModel(scenario, business, totalMonths);
  }
  
  // Use first scenario's output for filling the 7 template pages
  // (User wants single filled templates, not per-scenario)
  const primaryScenarioId = Object.keys(scenarios)[0];
  const primaryOutput = outputs[primaryScenarioId];
  
  // Generate comprehensive data values
  const allValues = adaptToTemplateValues(primaryOutput);
  
  // Add depreciation data
  const depKeys = generateDepreciationDataKeys(primaryOutput.depreciation);
  Object.assign(allValues, depKeys);
  
  // Create template URLs map for analysis
  const templateURLs: Record<string, string> = {};
  for (const pageSpec of REQUIRED_PAGES) {
    if (!templateURLs[pageSpec.templateFile]) {
      templateURLs[pageSpec.templateFile] = `${templateBaseURL}${pageSpec.templateFile}`;
    }
  }
  
  // Analyze all templates (browser version)
  let templateAnalysis;
  if (useComprehensiveFilling) {
    console.log('Analyzing templates comprehensively...');
    templateAnalysis = await analyzeAllTemplatesBrowser(templateURLs);
    console.log(`  Found ${templateAnalysis.totalInputCells} input cells across ${templateAnalysis.workbooks.length} templates`);
  }
  
  // Create main workbook
  const mainWorkbook = new ExcelJS.Workbook();
  const fillReports: Record<string, FillReport> = {};
  
  // Process exactly the required pages
  const processedPages = new Set<string>();
  
  for (const pageSpec of REQUIRED_PAGES) {
    const key = `${pageSpec.templateFile}_${pageSpec.sheetName}`;
    if (processedPages.has(key)) {
      continue; // Skip if already processed
    }
    processedPages.add(key);
    
    try {
      const templateURL = `${templateBaseURL}${pageSpec.templateFile}`;
      console.log(`Processing page: ${pageSpec.outputName} from ${pageSpec.templateFile}`);
      
      const templateWorkbook = await loadTemplateFromURL(templateURL);
      
      // Get the specific sheet
      const sourceSheet = templateWorkbook.getWorksheet(pageSpec.sheetName);
      if (!sourceSheet) {
        console.warn(`Sheet ${pageSpec.sheetName} not found in ${pageSpec.templateFile}, skipping`);
        continue;
      }
      
      // Copy sheet EXACTLY (preserves everything: all cells, formatting, formulas, etc.)
      const newSheet = copySheetExactlyBrowser(sourceSheet, mainWorkbook, pageSpec.outputName);
      
      // Fill all input cells using comprehensive analysis
      if (useComprehensiveFilling && templateAnalysis) {
        const workbookAnalysis = templateAnalysis.workbooks.find(w => w.workbookName === pageSpec.templateFile);
        if (workbookAnalysis) {
          const sheetAnalysis = workbookAnalysis.sheets.find(s => s.name === pageSpec.sheetName);
          if (sheetAnalysis) {
            // Create analysis for the new sheet
            const newSheetAnalysis = {
              ...workbookAnalysis,
              sheets: [{
                ...sheetAnalysis,
                name: pageSpec.outputName,
                inputCells: sheetAnalysis.inputCells.map(ic => ({
                  ...ic,
                  sheet: pageSpec.outputName,
                })),
              }],
            };
            
            // Fill all input cells (will fill with "-" if no data)
            const report = await fillAllInputCellsBrowser(mainWorkbook, newSheetAnalysis, allValues);
            fillReports[pageSpec.outputName] = report;
            
            console.log(`  ✓ Filled ${report.filledCells}/${report.totalCells} cells in ${pageSpec.outputName} (${report.unmappedCells} filled with '-')`);
          }
        }
      } else {
        // Fallback to mapping-based approach
        const workbookMapping = mapping.workbooks[pageSpec.templateFile];
        if (workbookMapping && workbookMapping.sheets[pageSpec.sheetName]) {
          const sheetMapping = workbookMapping.sheets[pageSpec.sheetName];
          for (const [key, entry] of Object.entries(sheetMapping)) {
            if (allValues.hasOwnProperty(key)) {
              const cell = newSheet.getCell(entry.cell);
              if (!cell.formula) {
                cell.value = allValues[key];
              }
            }
          }
        }
      }
    } catch (error) {
      console.error(`Error processing ${pageSpec.outputName}:`, error);
    }
  }
  
  // Add 8th page: Comparative analysis sheet
  console.log('Creating 8th page: Analisi Comparativa...');
  createComparativeSheet(mainWorkbook, scenarios, business, outputs);
  
  // Print summary
  if (useComprehensiveFilling) {
    console.log('\n=== Fill Summary ===');
    let totalFilled = 0;
    let totalCells = 0;
    let totalUnmapped = 0;
    for (const [key, report] of Object.entries(fillReports)) {
      totalFilled += report.filledCells;
      totalCells += report.totalCells;
      totalUnmapped += report.unmappedCells;
      console.log(`${key}: ${report.filledCells}/${report.totalCells} filled (${report.unmappedCells} with '-')`);
    }
    console.log(`\nTotal: ${totalFilled}/${totalCells} cells filled (${totalUnmapped} with '-' default)`);
  }
  
  console.log('Export completed!');
  return mainWorkbook;
}

/**
 * Downloads workbook as file in browser
 */
export async function downloadWorkbook(
  workbook: ExcelJS.Workbook,
  filename: string
): Promise<void> {
  const buffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  const url = window.URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.URL.revokeObjectURL(url);
}
