import ExcelJS from 'exceljs';
import * as fs from 'fs';
import * as path from 'path';
import {
  ScenarioData,
  BusinessConfig,
} from '../finance/types.js';
import { generateFinancialModel } from '../finance/engine.js';
import { adaptToTemplateValues, TemplateMapping } from './toTemplateValues.js';
import {
  loadTemplate,
  cloneSheetForScenario,
  applyValuesByMapping,
  saveWorkbook,
  fillAllInputCells,
  FillReport,
  TemplateMapping as FillerTemplateMapping,
} from './filler.js';
import { analyzeAllTemplates, analyzeWorkbook } from './comprehensiveAnalyzer.js';
import { generateComprehensiveMapping } from './intelligentMapper.js';
import { fillDepreciationCoefficientsTemplate, generateDepreciationDataKeys } from './depreciationMapper.js';
import { analyzeTemplateRelationships } from './templateRelationships.js';
import { copySheetExactly } from './exactSheetCopier.js';

// Exact pages to include in output Excel (as specified by user)
// User specified 7 pages from templates + 1 analysis page = 8 total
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
  // Note: User mentioned 7 pages, we have 6 identified above
  // If 7th page is needed, it can be added here
];

const TEMPLATE_FILES = [
  'Indici e margini.xlsx',
  'Stato patrimoniale e conto economico.xlsx',
  'Stato patrimoniale riclassificato.xlsx',
  'Conto economico riclassificato.xlsx',
  'Coefficienti-ammortamento-DM-31-12-88-MaurizioBianco.it_-1 (1).xlsx',
];

/**
 * Loads mapping from JSON file
 */
export function loadMapping(mappingPath: string = 'src/excel/mapping.template.json'): TemplateMapping {
  if (!fs.existsSync(mappingPath)) {
    throw new Error(`Mapping file not found: ${mappingPath}`);
  }
  
  const content = fs.readFileSync(mappingPath, 'utf-8');
  return JSON.parse(content) as TemplateMapping;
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
  // Remove existing sheet if present
  const sheetName = 'Analisi Comparativa';
  if (workbook.getWorksheet(sheetName)) {
    workbook.removeWorksheet(sheetName);
  }
  
  const sheet = workbook.addWorksheet(sheetName);
  
  // Header row
  const headerRow = sheet.getRow(1);
  headerRow.values = ['KPI', ...Object.values(scenarios).map(s => s.name)];
  headerRow.font = { bold: true };
  headerRow.fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FFE0E0E0' },
  };
  
  let rowIndex = 2;
  
  // KPI rows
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
  
  // Format columns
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
    
    // Avoid duplicate names
    let counter = 1;
    const originalName = targetSheetName;
    while (target.getWorksheet(targetSheetName)) {
      targetSheetName = `${originalName} (${counter})`;
      counter++;
    }
    
    // Clone sheet
    const newSheet = target.addWorksheet(targetSheetName);
    
    // Copy all rows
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
  }
}

/**
 * Main export function - generates Excel workbook with all scenarios
 * Now uses comprehensive analyzer to fill ALL input cells
 */
export async function exportScenarios(
  scenarios: Record<string, ScenarioData>,
  business: BusinessConfig,
  templateDir: string = 'templates',
  mappingPath: string = 'src/excel/mapping.template.json',
  outputPath: string = 'dist/demo.xlsx',
  totalMonths: number = 36,
  useComprehensiveFilling: boolean = true
): Promise<{ fillReports: Record<string, FillReport> }> {
  console.log('Starting export process...');
  
  // Analyze all templates comprehensively
  console.log('Analyzing all templates...');
  const templateAnalysis = await analyzeAllTemplates(templateDir);
  console.log(`  Found ${templateAnalysis.totalInputCells} input cells across ${templateAnalysis.workbooks.length} templates`);
  
  // Analyze template relationships
  const relationshipMap = analyzeTemplateRelationships(templateAnalysis);
  console.log(`  Identified ${relationshipMap.flows.length} data flow relationships`);
  
  // Generate financial models for all scenarios
  console.log('Generating financial models...');
  const outputs: Record<string, import('../finance/types.js').ModelOutput> = {};
  for (const [scenarioId, scenario] of Object.entries(scenarios)) {
    console.log(`  Processing scenario: ${scenario.name}`);
    outputs[scenarioId] = generateFinancialModel(scenario, business, totalMonths);
  }
  
  // Create main workbook
  const mainWorkbook = new ExcelJS.Workbook();
  const fillReports: Record<string, FillReport> = {};
  
  // Use first scenario's output for filling the 7 template pages
  // (User wants single filled templates, not per-scenario)
  const primaryScenarioId = Object.keys(scenarios)[0];
  const primaryOutput = outputs[primaryScenarioId];
  const allValues = adaptToTemplateValues(primaryOutput);
  
  // Add depreciation data
  const depKeys = generateDepreciationDataKeys(primaryOutput.depreciation);
  Object.assign(allValues, depKeys);
  
  // Process exactly the 7 required pages
  const processedPages = new Set<string>();
  
  for (const pageSpec of REQUIRED_PAGES) {
    const key = `${pageSpec.templateFile}_${pageSpec.sheetName}`;
    if (processedPages.has(key)) {
      continue; // Skip if already processed
    }
    processedPages.add(key);
    
    const templatePath = path.join(templateDir, pageSpec.templateFile);
    
    if (!fs.existsSync(templatePath)) {
      console.warn(`Template not found: ${templatePath}, skipping page ${pageSpec.outputName}`);
      continue;
    }
    
    console.log(`Processing page: ${pageSpec.outputName}`);
    const templateWorkbook = await loadTemplate(templatePath);
    
    // Get the specific sheet
    const sourceSheet = templateWorkbook.getWorksheet(pageSpec.sheetName);
    if (!sourceSheet) {
      console.warn(`Sheet ${pageSpec.sheetName} not found in ${pageSpec.templateFile}, skipping`);
      continue;
    }
    
    // Get analysis for this workbook
    const workbookAnalysis = templateAnalysis.workbooks.find(w => w.workbookName === pageSpec.templateFile);
    
    // Copy sheet EXACTLY (preserves everything: all cells, formatting, formulas, etc.)
    const newSheet = copySheetExactly(sourceSheet, mainWorkbook, pageSpec.outputName);
    
    // Fill all input cells using comprehensive analysis
    if (useComprehensiveFilling && workbookAnalysis) {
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
        
        // Fill all input cells
        const report = await fillAllInputCells(mainWorkbook, newSheetAnalysis, allValues);
        const reportKey = `${pageSpec.outputName}`;
        fillReports[reportKey] = report;
        
        console.log(`  ✓ Filled ${report.filledCells}/${report.totalCells} cells in ${pageSpec.outputName} (${report.unmappedCells} filled with '-')`);
      }
    }
  }
  
  // Add comparative analysis sheet
  console.log('Creating comparative analysis sheet...');
  createComparativeSheet(mainWorkbook, scenarios, business, outputs);
  
  // Save workbook
  console.log(`Saving to ${outputPath}...`);
  await saveWorkbook(mainWorkbook, outputPath);
  
  // Print summary
  console.log('\n=== Fill Summary ===');
  let totalFilled = 0;
  let totalCells = 0;
  let totalUnmapped = 0;
  for (const [key, report] of Object.entries(fillReports)) {
    totalFilled += report.filledCells;
    totalCells += report.totalCells;
    totalUnmapped += report.unmappedCells;
    console.log(`${key}: ${report.filledCells}/${report.totalCells} filled, ${report.unmappedCells} unmapped`);
  }
  console.log(`\nTotal: ${totalFilled}/${totalCells} cells filled (${totalUnmapped} unmapped)`);
  
  console.log('Export completed successfully!');
  
  return { fillReports };
}
