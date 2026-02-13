import {
  ComprehensiveTemplateAnalysis,
  WorkbookAnalysis,
  CellRelationship,
} from './comprehensiveAnalyzer.js';
import { ModelOutput } from '../finance/types.js';

export interface TemplateDataFlow {
  source: {
    workbook: string;
    sheet: string;
    cell: string;
    dataKey: string;
  };
  target: {
    workbook: string;
    sheet: string;
    cell: string;
    dataKey: string;
  };
  relationshipType: 'direct' | 'calculated' | 'derived';
}

export interface TemplateRelationshipMap {
  flows: TemplateDataFlow[];
  dependencies: Map<string, string[]>; // Maps target data key to source data keys
}

/**
 * Analyzes relationships between templates
 */
export function analyzeTemplateRelationships(
  analysis: ComprehensiveTemplateAnalysis
): TemplateRelationshipMap {
  const flows: TemplateDataFlow[] = [];
  const dependencies = new Map<string, string[]>();

  // Identify common relationships:
  // 1. Balance sheet data → used in ratios template
  // 2. Income statement data → used in ratios template
  // 3. Standard statements → reclassified statements
  // 4. Depreciation data → balance sheet and income statement

  // Find balance sheet template
  const balanceSheetTemplate = analysis.workbooks.find(w =>
    w.workbookName.includes('Stato patrimoniale') && !w.workbookName.includes('riclassificato')
  );

  // Find income statement template
  const incomeStatementTemplate = analysis.workbooks.find(w =>
    w.workbookName.includes('conto economico') && !w.workbookName.includes('riclassificato')
  );

  // Find reclassified balance sheet
  const reclassifiedBalanceSheet = analysis.workbooks.find(w =>
    w.workbookName.includes('Stato patrimoniale riclassificato')
  );

  // Find reclassified income statement
  const reclassifiedIncomeStatement = analysis.workbooks.find(w =>
    w.workbookName.includes('Conto economico riclassificato')
  );

  // Find ratios template
  const ratiosTemplate = analysis.workbooks.find(w =>
    w.workbookName.includes('Indici e margini')
  );

  // Find depreciation template
  const depreciationTemplate = analysis.workbooks.find(w =>
    w.workbookName.includes('Coefficienti-ammortamento')
  );

  // Map balance sheet → ratios
  if (balanceSheetTemplate && ratiosTemplate) {
    const bsFlows = mapBalanceSheetToRatios(balanceSheetTemplate, ratiosTemplate);
    flows.push(...bsFlows);
    addDependencies(dependencies, bsFlows);
  }

  // Map income statement → ratios
  if (incomeStatementTemplate && ratiosTemplate) {
    const isFlows = mapIncomeStatementToRatios(incomeStatementTemplate, ratiosTemplate);
    flows.push(...isFlows);
    addDependencies(dependencies, isFlows);
  }

  // Map standard → reclassified balance sheet
  if (balanceSheetTemplate && reclassifiedBalanceSheet) {
    const reclassFlows = mapStandardToReclassifiedBalanceSheet(
      balanceSheetTemplate,
      reclassifiedBalanceSheet
    );
    flows.push(...reclassFlows);
    addDependencies(dependencies, reclassFlows);
  }

  // Map standard → reclassified income statement
  if (incomeStatementTemplate && reclassifiedIncomeStatement) {
    const reclassFlows = mapStandardToReclassifiedIncomeStatement(
      incomeStatementTemplate,
      reclassifiedIncomeStatement
    );
    flows.push(...reclassFlows);
    addDependencies(dependencies, reclassFlows);
  }

  // Map depreciation → balance sheet and income statement
  if (depreciationTemplate) {
    if (balanceSheetTemplate) {
      const depFlows = mapDepreciationToBalanceSheet(depreciationTemplate, balanceSheetTemplate);
      flows.push(...depFlows);
      addDependencies(dependencies, depFlows);
    }
    if (incomeStatementTemplate) {
      const depFlows = mapDepreciationToIncomeStatement(depreciationTemplate, incomeStatementTemplate);
      flows.push(...depFlows);
      addDependencies(dependencies, depFlows);
    }
  }

  return {
    flows,
    dependencies,
  };
}

/**
 * Maps balance sheet data to ratios template
 */
function mapBalanceSheetToRatios(
  balanceSheet: WorkbookAnalysis,
  ratios: WorkbookAnalysis
): TemplateDataFlow[] {
  const flows: TemplateDataFlow[] = [];

  // Common mappings:
  // - Total assets → ROI denominator
  // - Current assets → Current ratio numerator
  // - Current liabilities → Current ratio denominator
  // - Equity → ROE denominator, independence ratio
  // - Total liabilities → Debt to equity

  for (const bsSheet of balanceSheet.sheets) {
    for (const ratioSheet of ratios.sheets) {
      // Find cells that might need balance sheet data
      for (const inputCell of ratioSheet.inputCells) {
        const context = inputCell.context;
        const rowLabel = context.rowLabel?.toLowerCase() || '';
        const colLabel = context.colLabel?.toLowerCase() || '';

        // Map based on context
        if (rowLabel.includes('attivo') || rowLabel.includes('totale impieghi')) {
          flows.push({
            source: {
              workbook: balanceSheet.workbookName,
              sheet: bsSheet.name,
              cell: 'B65', // Total assets (typical location)
              dataKey: 'totalAssets',
            },
            target: {
              workbook: ratios.workbookName,
              sheet: ratioSheet.name,
              cell: inputCell.address,
              dataKey: 'totalAssets',
            },
            relationshipType: 'direct',
          });
        }

        if (rowLabel.includes('attivo circolante') || rowLabel.includes('current assets')) {
          flows.push({
            source: {
              workbook: balanceSheet.workbookName,
              sheet: bsSheet.name,
              cell: 'B63', // Current assets (typical location)
              dataKey: 'currentAssets',
            },
            target: {
              workbook: ratios.workbookName,
              sheet: ratioSheet.name,
              cell: inputCell.address,
              dataKey: 'currentAssets',
            },
            relationshipType: 'direct',
          });
        }

        if (rowLabel.includes('passivo corrente') || rowLabel.includes('current liabilities')) {
          flows.push({
            source: {
              workbook: balanceSheet.workbookName,
              sheet: bsSheet.name,
              cell: 'D41', // Current liabilities (typical location)
              dataKey: 'currentLiabilities',
            },
            target: {
              workbook: ratios.workbookName,
              sheet: ratioSheet.name,
              cell: inputCell.address,
              dataKey: 'currentLiabilities',
            },
            relationshipType: 'direct',
          });
        }

        if (rowLabel.includes('patrimonio netto') || rowLabel.includes('equity')) {
          flows.push({
            source: {
              workbook: balanceSheet.workbookName,
              sheet: bsSheet.name,
              cell: 'D14', // Equity (typical location)
              dataKey: 'equity',
            },
            target: {
              workbook: ratios.workbookName,
              sheet: ratioSheet.name,
              cell: inputCell.address,
              dataKey: 'equity',
            },
            relationshipType: 'direct',
          });
        }
      }
    }
  }

  return flows;
}

/**
 * Maps income statement data to ratios template
 */
function mapIncomeStatementToRatios(
  incomeStatement: WorkbookAnalysis,
  ratios: WorkbookAnalysis
): TemplateDataFlow[] {
  const flows: TemplateDataFlow[] = [];

  // Common mappings:
  // - Revenue → ROS denominator, ROI turnover
  // - EBIT → ROI numerator, ROS numerator
  // - Net income → ROE numerator
  // - EBITDA → EBITDA margin

  for (const isSheet of incomeStatement.sheets) {
    for (const ratioSheet of ratios.sheets) {
      for (const inputCell of ratioSheet.inputCells) {
        const context = inputCell.context;
        const rowLabel = context.rowLabel?.toLowerCase() || '';

        if (rowLabel.includes('ricavi') || rowLabel.includes('revenue')) {
          flows.push({
            source: {
              workbook: incomeStatement.workbookName,
              sheet: isSheet.name,
              cell: 'B3', // Revenue (typical location)
              dataKey: 'revenue',
            },
            target: {
              workbook: ratios.workbookName,
              sheet: ratioSheet.name,
              cell: inputCell.address,
              dataKey: 'revenue',
            },
            relationshipType: 'direct',
          });
        }

        if (rowLabel.includes('ebit') || rowLabel.includes('reddito operativo')) {
          flows.push({
            source: {
              workbook: incomeStatement.workbookName,
              sheet: isSheet.name,
              cell: 'B29', // EBIT (typical location)
              dataKey: 'ebit',
            },
            target: {
              workbook: ratios.workbookName,
              sheet: ratioSheet.name,
              cell: inputCell.address,
              dataKey: 'ebit',
            },
            relationshipType: 'direct',
          });
        }

        if (rowLabel.includes('utile') || rowLabel.includes('net income')) {
          flows.push({
            source: {
              workbook: incomeStatement.workbookName,
              sheet: isSheet.name,
              cell: 'B54', // Net income (typical location)
              dataKey: 'netIncome',
            },
            target: {
              workbook: ratios.workbookName,
              sheet: ratioSheet.name,
              cell: inputCell.address,
              dataKey: 'netIncome',
            },
            relationshipType: 'direct',
          });
        }
      }
    }
  }

  return flows;
}

/**
 * Maps standard balance sheet to reclassified balance sheet
 */
function mapStandardToReclassifiedBalanceSheet(
  standard: WorkbookAnalysis,
  reclassified: WorkbookAnalysis
): TemplateDataFlow[] {
  const flows: TemplateDataFlow[] = [];

  // Reclassified balance sheet typically reorganizes standard balance sheet items
  // We'll create mappings based on cell context matching

  for (const stdSheet of standard.sheets) {
    if (!stdSheet.name.includes('Stato patrimoniale')) continue;

    for (const reclassSheet of reclassified.sheets) {
      for (const inputCell of reclassSheet.inputCells) {
        const context = inputCell.context;
        const rowLabel = context.rowLabel?.toLowerCase() || '';

        // Try to find matching cell in standard balance sheet
        for (const stdInputCell of stdSheet.inputCells) {
          const stdContext = stdInputCell.context;
          const stdRowLabel = stdContext.rowLabel?.toLowerCase() || '';

          // If labels match, create flow
          if (rowLabel === stdRowLabel || 
              (rowLabel.includes(stdRowLabel) && stdRowLabel.length > 5) ||
              (stdRowLabel.includes(rowLabel) && rowLabel.length > 5)) {
            flows.push({
              source: {
                workbook: standard.workbookName,
                sheet: stdSheet.name,
                cell: stdInputCell.address,
                dataKey: `bs_${stdInputCell.address}`,
              },
              target: {
                workbook: reclassified.workbookName,
                sheet: reclassSheet.name,
                cell: inputCell.address,
                dataKey: `bs_${inputCell.address}`,
              },
              relationshipType: 'derived',
            });
            break;
          }
        }
      }
    }
  }

  return flows;
}

/**
 * Maps standard income statement to reclassified income statement
 */
function mapStandardToReclassifiedIncomeStatement(
  standard: WorkbookAnalysis,
  reclassified: WorkbookAnalysis
): TemplateDataFlow[] {
  const flows: TemplateDataFlow[] = [];

  // Similar to balance sheet mapping
  for (const stdSheet of standard.sheets) {
    if (!stdSheet.name.includes('Conto economico')) continue;

    for (const reclassSheet of reclassified.sheets) {
      for (const inputCell of reclassSheet.inputCells) {
        const context = inputCell.context;
        const rowLabel = context.rowLabel?.toLowerCase() || '';

        for (const stdInputCell of stdSheet.inputCells) {
          const stdContext = stdInputCell.context;
          const stdRowLabel = stdContext.rowLabel?.toLowerCase() || '';

          if (rowLabel === stdRowLabel || 
              (rowLabel.includes(stdRowLabel) && stdRowLabel.length > 5) ||
              (stdRowLabel.includes(rowLabel) && rowLabel.length > 5)) {
            flows.push({
              source: {
                workbook: standard.workbookName,
                sheet: stdSheet.name,
                cell: stdInputCell.address,
                dataKey: `is_${stdInputCell.address}`,
              },
              target: {
                workbook: reclassified.workbookName,
                sheet: reclassSheet.name,
                cell: inputCell.address,
                dataKey: `is_${inputCell.address}`,
              },
              relationshipType: 'derived',
            });
            break;
          }
        }
      }
    }
  }

  return flows;
}

/**
 * Maps depreciation data to balance sheet
 */
function mapDepreciationToBalanceSheet(
  depreciation: WorkbookAnalysis,
  balanceSheet: WorkbookAnalysis
): TemplateDataFlow[] {
  const flows: TemplateDataFlow[] = [];

  // Depreciation affects:
  // - Fixed assets (net value = gross - accumulated depreciation)
  // - Accumulated depreciation line item

  for (const bsSheet of balanceSheet.sheets) {
    for (const inputCell of bsSheet.inputCells) {
      const context = inputCell.context;
      const rowLabel = context.rowLabel?.toLowerCase() || '';

      if (rowLabel.includes('ammortamenti') || rowLabel.includes('depreciation')) {
        flows.push({
          source: {
            workbook: depreciation.workbookName,
            sheet: depreciation.sheets[0]?.name || '',
            cell: '', // Will be filled by depreciation mapper
            dataKey: 'depreciation',
          },
          target: {
            workbook: balanceSheet.workbookName,
            sheet: bsSheet.name,
            cell: inputCell.address,
            dataKey: 'depreciation',
          },
          relationshipType: 'calculated',
        });
      }
    }
  }

  return flows;
}

/**
 * Maps depreciation data to income statement
 */
function mapDepreciationToIncomeStatement(
  depreciation: WorkbookAnalysis,
  incomeStatement: WorkbookAnalysis
): TemplateDataFlow[] {
  const flows: TemplateDataFlow[] = [];

  // Depreciation is an expense in income statement

  for (const isSheet of incomeStatement.sheets) {
    for (const inputCell of isSheet.inputCells) {
      const context = inputCell.context;
      const rowLabel = context.rowLabel?.toLowerCase() || '';

      if (rowLabel.includes('ammortamenti') || rowLabel.includes('depreciation')) {
        flows.push({
          source: {
            workbook: depreciation.workbookName,
            sheet: depreciation.sheets[0]?.name || '',
            cell: '', // Will be filled by depreciation mapper
            dataKey: 'depreciation',
          },
          target: {
            workbook: incomeStatement.workbookName,
            sheet: isSheet.name,
            cell: inputCell.address,
            dataKey: 'depreciation',
          },
          relationshipType: 'calculated',
        });
      }
    }
  }

  return flows;
}

/**
 * Adds dependencies from flows
 */
function addDependencies(
  dependencies: Map<string, string[]>,
  flows: TemplateDataFlow[]
): void {
  for (const flow of flows) {
    const targetKey = flow.target.dataKey;
    if (!dependencies.has(targetKey)) {
      dependencies.set(targetKey, []);
    }
    dependencies.get(targetKey)!.push(flow.source.dataKey);
  }
}

/**
 * Ensures data consistency across templates
 */
export function ensureDataConsistency(
  modelOutput: ModelOutput,
  relationshipMap: TemplateRelationshipMap
): Record<string, number> {
  const values: Record<string, number> = {};

  // This function would ensure that related values are consistent
  // For example, if balance sheet total assets is used in ratios,
  // make sure the same value is used

  // For now, we'll rely on the data adapter to provide consistent values
  // This is a placeholder for future consistency checks

  return values;
}
