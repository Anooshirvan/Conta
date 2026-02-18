
import ExcelJS from 'exceljs';
import {
  ScenarioData,
  BusinessConfig,
  ModelOutput
} from '../finance/types.js';
import { generateFinancialModel, generateAdvisorNarrative } from '../finance/engine-browser.js';

// --- Styles ---

const COLORS = {
  primary: '3E2723', // Coffee
  secondary: 'C5A065', // Gold
  accent: 'E6D5B8', // Light Gold
  surface: 'FDFCF8', // Cream
  text: '3E2723',
  white: 'FFFFFF',
  border: 'E0E0E0'
};

const STYLES = {
  header: {
    font: { name: 'Arial', size: 12, bold: true, color: { argb: COLORS.white } },
    fill: { type: 'pattern', pattern: 'solid', fgColor: { argb: COLORS.primary } } as ExcelJS.Fill,
    alignment: { horizontal: 'center', vertical: 'middle' } as Partial<ExcelJS.Alignment>,
    border: {
        top: { style: 'thin' },
        left: { style: 'thin' },
        bottom: { style: 'thin' },
        right: { style: 'thin' }
    } as Partial<ExcelJS.Borders>
  },
  subHeader: {
    font: { name: 'Arial', size: 11, bold: true, color: { argb: COLORS.text } },
    fill: { type: 'pattern', pattern: 'solid', fgColor: { argb: COLORS.accent } } as ExcelJS.Fill,
    border: { bottom: { style: 'thin' } } as Partial<ExcelJS.Borders>
  },
  cellText: {
    font: { name: 'Arial', size: 10, color: { argb: COLORS.text } },
    alignment: { horizontal: 'left' } as Partial<ExcelJS.Alignment>
  },
  cellNumber: {
    font: { name: 'Arial', size: 10, color: { argb: COLORS.text } },
    alignment: { horizontal: 'right' } as Partial<ExcelJS.Alignment>,
    numFmt: '#,##0.00'
  },
  title: {
    font: { name: 'Arial', size: 24, bold: true, color: { argb: COLORS.primary } }
  }
};

// --- Helper Functions ---

function addTitle(sheet: ExcelJS.Worksheet, title: string, subtitle?: string) {
    sheet.mergeCells('B2:H2');
    const titleCell = sheet.getCell('B2');
    titleCell.value = title;
    titleCell.font = STYLES.title.font;
    titleCell.alignment = { horizontal: 'left' };

    if (subtitle) {
        sheet.mergeCells('B3:H3');
        const subCell = sheet.getCell('B3');
        subCell.value = subtitle;
        subCell.font = { name: 'Arial', size: 14, italic: true, color: { argb: COLORS.secondary } };
    }
    sheet.addRow([]); // Spacer
}

function applyStyle(cell: ExcelJS.Cell, styleName: keyof typeof STYLES) {
    const style = STYLES[styleName];
    if (style.font) cell.font = style.font;
    if (style.fill) cell.fill = style.fill;
    if (style.alignment) cell.alignment = style.alignment;
    if (style.border) cell.border = style.border;
    if (style.numFmt) cell.numFmt = style.numFmt;
}

// --- Sheet Generators ---

function createCoverSheet(workbook: ExcelJS.Workbook, business: BusinessConfig, logoImageId?: number) {
    const sheet = workbook.addWorksheet('Copertina', { properties: { tabColor: { argb: COLORS.primary } } });

    // Logo
    if (logoImageId !== undefined) {
        sheet.addImage(logoImageId, {
            tl: { col: 2, row: 7 }, // C8
            ext: { width: 300, height: 100 }
        });
    } else {
        // Fallback text
        sheet.mergeCells('C8:G10');
        const logoCell = sheet.getCell('C8');
        logoCell.value = "CONTA";
        logoCell.font = { name: 'Arial', size: 48, bold: true, color: { argb: COLORS.secondary } };
        logoCell.alignment = { horizontal: 'center', vertical: 'middle' };
    }

    sheet.mergeCells('C11:G11');
    const taglineCell = sheet.getCell('C11');
    taglineCell.value = "by Contabile S.r.l.";
    taglineCell.font = { name: 'Arial', size: 14, color: { argb: COLORS.primary } };
    taglineCell.alignment = { horizontal: 'center' };

    // Report Details
    sheet.mergeCells('C15:G15');
    const titleCell = sheet.getCell('C15');
    titleCell.value = "BUSINESS PLAN & ANALISI FINANZIARIA";
    titleCell.font = { name: 'Arial', size: 20, bold: true };
    titleCell.alignment = { horizontal: 'center' };

    sheet.mergeCells('C17:G17');
    const companyCell = sheet.getCell('C17');
    companyCell.value = business.name.toUpperCase();
    companyCell.font = { name: 'Arial', size: 16, bold: true, color: { argb: '555555' } };
    companyCell.alignment = { horizontal: 'center' };

    sheet.mergeCells('C19:G19');
    const dateCell = sheet.getCell('C19');
    dateCell.value = `Data: ${new Date().toLocaleDateString('it-IT')}`;
    dateCell.alignment = { horizontal: 'center' };

    sheet.getColumn('A').width = 5;
    sheet.getColumn('B').width = 5;
}

function createExecutiveSummary(
    workbook: ExcelJS.Workbook,
    business: BusinessConfig,
    scenarios: Record<string, ScenarioData>,
    outputs: Record<string, ModelOutput>
) {
    const sheet = workbook.addWorksheet('Executive Summary', { properties: { tabColor: { argb: COLORS.secondary } } });
    addTitle(sheet, 'Executive Summary', `Analisi comparativa per ${business.name}`);

    // Narrative Section
    const primaryScenarioId = Object.keys(scenarios)[0];
    const narrative = generateAdvisorNarrative(outputs[primaryScenarioId], business, scenarios[primaryScenarioId].name);

    sheet.mergeCells('B5:J5');
    sheet.getCell('B5').value = "Sintesi Strategica";
    applyStyle(sheet.getCell('B5'), 'subHeader');

    // Split narrative by newlines and add rows
    const lines = narrative.split('\n').filter(l => l.trim() !== '');
    let currentRow = 6;
    lines.forEach(line => {
        // Strip markdown headers simplified
        const cleanLine = line.replace(/#/g, '').replace(/\*\*/g, '');
        sheet.mergeCells(`B${currentRow}:J${currentRow}`);
        const cell = sheet.getCell(`B${currentRow}`);
        cell.value = cleanLine;
        cell.alignment = { wrapText: true, vertical: 'top' };
        sheet.getRow(currentRow).height = 25; // Estimate height
        currentRow++;
    });

    currentRow += 2;

    // KPI Comparison Table
    sheet.mergeCells(`B${currentRow}:J${currentRow}`);
    const kpiHeader = sheet.getCell(`B${currentRow}`);
    kpiHeader.value = "Confronto Scenari - Indicatori Chiave (KPI)";
    applyStyle(kpiHeader, 'subHeader');
    currentRow++;

    // Table Header
    const tableStartRow = currentRow;
    sheet.getCell(`B${currentRow}`).value = "Indicatore";
    applyStyle(sheet.getCell(`B${currentRow}`), 'header');

    let colIndex = 3; // C
    Object.values(scenarios).forEach(s => {
        const cell = sheet.getCell(currentRow, colIndex);
        cell.value = s.name;
        applyStyle(cell, 'header');
        sheet.getColumn(colIndex).width = 20;
        colIndex++;
    });
    currentRow++;

    // Rows
    const kpis = [
        { label: 'Ricavi Totali (€)', key: 'totalRevenue', format: '#,##0' },
        { label: 'EBITDA Totale (€)', key: 'totalEBITDA', format: '#,##0' },
        { label: 'EBITDA Margin (%)', key: 'ebitdaMargin', format: '0.0%' },
        { label: 'Utile Netto (€)', key: 'totalNetIncome', format: '#,##0' },
        { label: 'Cash Finale (€)', key: 'cashAtEnd', format: '#,##0' },
        { label: 'Mese Break-Even', key: 'breakEvenMonth', format: '0' }
    ];

    kpis.forEach(kpi => {
        sheet.getCell(`B${currentRow}`).value = kpi.label;
        applyStyle(sheet.getCell(`B${currentRow}`), 'cellText');

        let cIdx = 3;
        Object.keys(scenarios).forEach(id => {
            const val = (outputs[id].kpis as any)[kpi.key];
            const cell = sheet.getCell(currentRow, cIdx);

            if (kpi.key === 'ebitdaMargin') {
                cell.value = val / 100;
            } else {
                cell.value = val;
            }

            applyStyle(cell, 'cellNumber');
            cell.numFmt = kpi.format;
            cIdx++;
        });
        currentRow++;
    });

    sheet.getColumn('B').width = 30;
}

function createPLSheet(
    workbook: ExcelJS.Workbook,
    scenarioName: string,
    output: ModelOutput
) {
    const sheet = workbook.addWorksheet(`P&L - ${scenarioName}`);
    addTitle(sheet, 'Conto Economico', `Dettaglio mensile e annuale - ${scenarioName}`);

    // Headers
    let row = 5;
    sheet.getCell(`B${row}`).value = "Voce (€)";
    applyStyle(sheet.getCell(`B${row}`), 'header');

    const totalMonths = output.monthlyPL.length;
    // Columns: Year 1 Tot, M1, M2... then Year 2 Tot...
    // For simplicity: List all months then Yearly Totals at end?
    // Professional format: Yearly Columns first (Year 1, Year 2, Year 3), then collapse monthly?
    // Let's do: B=Labels, C=Year 1, D=Year 2, E=Year 3, ... then spacer, then Monthly breakdown.
    // Actually, user wants "All pages".
    // Let's do Monthly Horizontal: Jan-24, Feb-24 ...

    for (let i = 0; i < totalMonths; i++) {
        const cell = sheet.getCell(row, 3 + i);
        cell.value = `Mese ${i + 1}`;
        applyStyle(cell, 'header');
        sheet.getColumn(3 + i).width = 12;
    }

    // Total Column
    const totalCol = 3 + totalMonths;
    const totalHeader = sheet.getCell(row, totalCol);
    totalHeader.value = "TOTALE";
    applyStyle(totalHeader, 'header');
    sheet.getColumn(totalCol).width = 15;

    row++;

    const addRow = (label: string, dataKey: keyof typeof output.monthlyPL[0], style: 'normal' | 'bold' = 'normal', indent = 0) => {
        const labelCell = sheet.getCell(row, 2);
        labelCell.value = "  ".repeat(indent) + label;
        applyStyle(labelCell, 'cellText');
        if (style === 'bold') labelCell.font = { bold: true };

        let total = 0;
        for (let i = 0; i < totalMonths; i++) {
            const val = output.monthlyPL[i][dataKey] as number;
            total += val;
            const cell = sheet.getCell(row, 3 + i);
            cell.value = val;
            applyStyle(cell, 'cellNumber');
            if (style === 'bold') cell.font = { bold: true };
        }

        const sumCell = sheet.getCell(row, totalCol);
        sumCell.value = total;
        applyStyle(sumCell, 'cellNumber');
        if (style === 'bold') sumCell.font = { bold: true };

        row++;
    };

    addRow("RICAVI", 'revenueNet', 'bold');
    addRow("Costi Variabili", 'variableCostsNet', 'normal', 1);
    addRow("Acquisti", 'purchasesNet', 'normal', 1);

    // Gross Margin Row (Calculated)
    const gmRow = row;
    sheet.getCell(gmRow, 2).value = "MARGINE LORDO";
    applyStyle(sheet.getCell(gmRow, 2), 'cellText');
    sheet.getCell(gmRow, 2).font = { bold: true, color: { argb: COLORS.secondary } };

    let totalGM = 0;
    for (let i = 0; i < totalMonths; i++) {
        const pl = output.monthlyPL[i];
        const gm = pl.revenueNet - pl.variableCostsNet - pl.purchasesNet;
        totalGM += gm;
        const cell = sheet.getCell(gmRow, 3 + i);
        cell.value = gm;
        applyStyle(cell, 'cellNumber');
        cell.font = { bold: true };
        cell.border = { top: { style: 'thin' } };
    }
    sheet.getCell(gmRow, totalCol).value = totalGM;
    applyStyle(sheet.getCell(gmRow, totalCol), 'cellNumber');
    sheet.getCell(gmRow, totalCol).font = { bold: true };
    row++;

    addRow("Costi Fissi", 'fixedCostsNet', 'normal', 1);
    addRow("Personale", 'personnelTotal', 'normal', 1);

    addRow("EBITDA", 'ebitda', 'bold');
    addRow("Ammortamenti", 'depreciation', 'normal', 1);
    addRow("EBIT", 'ebit', 'bold');
    addRow("Tasse (IRES/IRAP)", 'taxes', 'normal', 1);
    addRow("UTILE NETTO", 'netIncome', 'bold');

    sheet.getColumn('B').width = 30;
}

function createBalanceSheet(
    workbook: ExcelJS.Workbook,
    scenarioName: string,
    output: ModelOutput
) {
    const sheet = workbook.addWorksheet(`SP - ${scenarioName}`);
    addTitle(sheet, 'Stato Patrimoniale', `Previsionale Annuale - ${scenarioName}`);

    let row = 5;
    sheet.getCell(`B${row}`).value = "Voce (€)";
    applyStyle(sheet.getCell(`B${row}`), 'header');

    output.annualBalanceSheet.forEach((bs, i) => {
        const cell = sheet.getCell(row, 3 + i);
        cell.value = `Anno ${bs.year}`;
        applyStyle(cell, 'header');
        sheet.getColumn(3 + i).width = 18;
    });
    row++;

    const addBSRow = (label: string, valueAccessor: (bs: any) => number, style: 'normal' | 'bold' = 'normal', indent = 0) => {
        const labelCell = sheet.getCell(row, 2);
        labelCell.value = "  ".repeat(indent) + label;
        applyStyle(labelCell, 'cellText');
        if (style === 'bold') labelCell.font = { bold: true };

        output.annualBalanceSheet.forEach((bs, i) => {
            const val = valueAccessor(bs);
            const cell = sheet.getCell(row, 3 + i);
            cell.value = val;
            applyStyle(cell, 'cellNumber');
            if (style === 'bold') cell.font = { bold: true };
        });
        row++;
    };

    sheet.getCell(row, 2).value = "ATTIVITÀ";
    applyStyle(sheet.getCell(row, 2), 'subHeader');
    row++;

    addBSRow("Liquidità (Cash)", bs => bs.assets.currentAssets.cash, 'normal', 1);
    addBSRow("Crediti vs Clienti", bs => bs.assets.currentAssets.receivables, 'normal', 1);
    addBSRow("Rimanenze", bs => bs.assets.currentAssets.inventory, 'normal', 1);
    addBSRow("Totale Attività Correnti", bs => bs.assets.currentAssets.total, 'bold', 0);

    row++; // Spacer

    addBSRow("Immobilizzazioni Lorde", bs => bs.assets.fixedAssets.gross, 'normal', 1);
    addBSRow("Fondo Ammortamento", bs => -bs.assets.fixedAssets.depreciation, 'normal', 1);
    addBSRow("Immobilizzazioni Nette", bs => bs.assets.fixedAssets.net, 'bold', 0);

    row++;
    addBSRow("TOTALE ATTIVITÀ", bs => bs.assets.totalAssets, 'bold');

    row++;
    sheet.getCell(row, 2).value = "PASSIVITÀ E NETTO";
    applyStyle(sheet.getCell(row, 2), 'subHeader');
    row++;

    addBSRow("Debiti vs Fornitori", bs => bs.liabilities.currentLiabilities.payables, 'normal', 1);
    addBSRow("Debiti Tributari", bs => bs.liabilities.currentLiabilities.taxesPayable, 'normal', 1);
    addBSRow("Altri Debiti", bs => bs.liabilities.currentLiabilities.other, 'normal', 1);
    addBSRow("Totale Passività Correnti", bs => bs.liabilities.currentLiabilities.total, 'bold', 0);

    addBSRow("Debiti a M/L Termine", bs => bs.liabilities.longTermLiabilities.total, 'normal', 1);

    row++;
    addBSRow("Capitale Sociale", bs => bs.equity.capital, 'normal', 1);
    addBSRow("Utili Portati a Nuovo", bs => bs.equity.retainedEarnings, 'normal', 1);
    addBSRow("Totale Patrimonio Netto", bs => bs.equity.total, 'bold', 0);

    row++;
    addBSRow("TOTALE A PAREGGIO", bs => bs.totalLiabilitiesAndEquity, 'bold');

    sheet.getColumn('B').width = 30;
}

function createCashFlowSheet(
    workbook: ExcelJS.Workbook,
    scenarioName: string,
    output: ModelOutput
) {
    const sheet = workbook.addWorksheet(`Cash Flow - ${scenarioName}`);
    addTitle(sheet, 'Rendiconto Finanziario', `Flussi di cassa mensili - ${scenarioName}`);

    // Headers similar to PL
    let row = 5;
    sheet.getCell(`B${row}`).value = "Voce (€)";
    applyStyle(sheet.getCell(`B${row}`), 'header');

    output.monthlyCashflow.forEach((cf, i) => {
        const cell = sheet.getCell(row, 3 + i);
        cell.value = `M${cf.month}`;
        applyStyle(cell, 'header');
        sheet.getColumn(3 + i).width = 11;
    });
    row++;

    const addCFRow = (label: string, dataKey: keyof typeof output.monthlyCashflow[0], style: 'normal' | 'bold' = 'normal') => {
        sheet.getCell(row, 2).value = label;
        applyStyle(sheet.getCell(row, 2), 'cellText');
        if (style === 'bold') sheet.getCell(row, 2).font = { bold: true };

        output.monthlyCashflow.forEach((cf, i) => {
            const cell = sheet.getCell(row, 3 + i);
            cell.value = cf[dataKey];
            applyStyle(cell, 'cellNumber');
            if (style === 'bold') cell.font = { bold: true };
        });
        row++;
    };

    addCFRow("Cassa Iniziale", 'openingCash', 'normal');
    row++; // Spacer
    addCFRow("Flusso Operativo", 'operatingCashflow', 'normal');
    addCFRow("Flusso Investimenti", 'investingCashflow', 'normal');
    addCFRow("Flusso Finanziario", 'financingCashflow', 'normal');
    row++;
    addCFRow("Flusso Netto", 'netCashflow', 'bold');
    row++;
    addCFRow("Cassa Finale", 'closingCash', 'bold');

    sheet.getColumn('B').width = 30;
}

// --- Main Export Function ---

export async function exportScenariosBrowser(
  scenarios: Record<string, ScenarioData>,
  business: BusinessConfig,
  templateBaseURL: string, // Unused but kept for signature compatibility
  mapping: any, // Unused
  totalMonths: number = 36,
  useComprehensiveFilling: boolean = true // Unused
): Promise<ExcelJS.Workbook> {

    // 1. Generate Models
    const outputs: Record<string, ModelOutput> = {};
    for (const [id, s] of Object.entries(scenarios)) {
        outputs[id] = generateFinancialModel(s, business, totalMonths);
    }

    // 2. Create Workbook
    const workbook = new ExcelJS.Workbook();
    workbook.creator = 'Contabile S.r.l.';
    workbook.lastModifiedBy = 'CONTA Strategy Studio';
    workbook.created = new Date();

    // Fetch Logo
    let logoImageId: number | undefined;
    try {
        const response = await fetch('/logo-full.png');
        if (response.ok) {
            const blob = await response.blob();
            const buffer = await blob.arrayBuffer();
            logoImageId = workbook.addImage({
                buffer: buffer,
                extension: 'png',
            });
        }
    } catch (error) {
        console.warn('Could not load logo for Excel export', error);
    }

    // 3. Create Sheets
    createCoverSheet(workbook, business, logoImageId);
    createExecutiveSummary(workbook, business, scenarios, outputs);

    // Create detailed sheets for each scenario (or just the primary/active one to avoid bloat?)
    // User said "All pages... whole economic analysis".
    // Usually one main scenario is detailed, others are summary.
    // Let's export ALL scenarios as separate sheet sets or just the first one?
    // "Comparison" is already in Executive Summary.
    // Let's do detailed sheets for the FIRST scenario (Active/Base) to keep file manageable,
    // OR loop through all.
    // Let's loop through all but maybe group them? Excel doesn't support grouping tabs well.
    // Let's export all.

    for (const [id, s] of Object.entries(scenarios)) {
        createPLSheet(workbook, s.name, outputs[id]);
        createBalanceSheet(workbook, s.name, outputs[id]);
        createCashFlowSheet(workbook, s.name, outputs[id]);
    }

    return workbook;
}

// Helper to download (same as before)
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
