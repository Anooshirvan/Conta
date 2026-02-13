// Create mapping by analyzing template structure and identifying input cells
import * as fs from 'fs';
import * as path from 'path';
import ExcelJS from 'exceljs';

/**
 * Creates mapping by loading templates and finding empty/placeholder cells
 */
async function createMappingFromTemplates(): Promise<void> {
  const templateFiles = [
    'Indici e margini.xlsx',
    'Stato patrimoniale e conto economico.xlsx',
    'Stato patrimoniale riclassificato.xlsx',
    'Conto economico riclassificato.xlsx',
  ];
  
  const mapping: any = {
    templateVersion: 'v1',
    description: 'Mapping created by analyzing template structure',
    workbooks: {},
  };
  
  for (const templateFile of templateFiles) {
    const templatePath = path.join('templates', templateFile);
    if (!fs.existsSync(templatePath)) {
      console.warn(`Template not found: ${templatePath}`);
      continue;
    }
    
    console.log(`Processing ${templateFile}...`);
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.readFile(templatePath);
    
    mapping.workbooks[templateFile] = {
      description: `Mapping for ${templateFile}`,
      sheets: {},
    };
    
    for (const worksheet of workbook.worksheets) {
      const sheetMapping: Record<string, any> = {};
      const formulaAddresses = new Set<string>();
      
      // First pass: collect all formula addresses
      worksheet.eachRow((row) => {
        row.eachCell((cell) => {
          if (cell.formula) {
            formulaAddresses.add(cell.address);
          }
        });
      });
      
      // Second pass: find input cells (empty or placeholder)
      worksheet.eachRow((row, rowNumber) => {
        row.eachCell((cell, colNumber) => {
          const address = cell.address;
          
          // Skip formulas
          if (formulaAddresses.has(address)) {
            return;
          }
          
          const value = cell.value;
          let isInputCell = false;
          let suggestedKey: string | undefined;
          
          // Check if empty
          if (value === null || value === undefined || value === '') {
            isInputCell = true;
          }
          // Check if placeholder string
          else if (typeof value === 'string') {
            const str = String(value).trim();
            if (str === '-' || str === '€ -' || str === '€-' || str.match(/^€\s*-?\s*$/)) {
              isInputCell = true;
            }
          }
          // Check if zero (might be placeholder)
          else if (typeof value === 'number' && value === 0) {
            // Only consider zero as input if it's in a column that typically has values
            // (we'll be conservative and include it)
            isInputCell = true;
          }
          
          if (isInputCell) {
            // Try to infer key from nearby cells
            const labelCell = row.getCell(colNumber - 1);
            const labelAbove = rowNumber > 1 ? worksheet.getRow(rowNumber - 1).getCell(colNumber) : null;
            
            let label = '';
            if (labelCell && labelCell.value) {
              label = String(labelCell.value).toLowerCase();
            } else if (labelAbove && labelAbove.value) {
              label = String(labelAbove.value).toLowerCase();
            }
            
            // Map Italian financial terms to our model keys
            if (label.includes('ricavi') || label.includes('vendite') || label.includes('prestazioni')) {
              suggestedKey = 'revenue';
            } else if ((label.includes('costi') || label.includes('spese')) && !label.includes('personale')) {
              suggestedKey = 'costs';
            } else if (label.includes('personale') || label.includes('salari') || label.includes('stipendi')) {
              suggestedKey = 'personnel';
            } else if (label.includes('ammortamenti') || label.includes('svalutazioni')) {
              suggestedKey = 'depreciation';
            } else if (label.includes('ebitda') || label.includes('mol') || label.includes('margine operativo')) {
              suggestedKey = 'ebitda';
            } else if (label.includes('ebit') || label.includes('ro') || label.includes('reddito operativo')) {
              suggestedKey = 'ebit';
            } else if (label.includes('utile') || label.includes('perdita') || label.includes('esercizio')) {
              suggestedKey = 'netIncome';
            } else if (label.includes('cash') || label.includes('liquidità') || label.includes('banca') || label.includes('cassa') || label.includes('disponibilità')) {
              suggestedKey = 'cash';
            } else if (label.includes('crediti') || label.includes('clienti')) {
              suggestedKey = 'receivables';
            } else if (label.includes('debiti') || label.includes('fornitori') || label.includes('passività')) {
              suggestedKey = 'payables';
            } else if (label.includes('immobilizzazioni') || label.includes('attivo immobilizzato')) {
              suggestedKey = 'fixedAssets';
            } else if (label.includes('patrimonio') || label.includes('capitale') || label.includes('pn')) {
              suggestedKey = 'equity';
            } else if (label.includes('rimanenze') || label.includes('inventario')) {
              suggestedKey = 'inventory';
            } else if (label.includes('imposte') || label.includes('tasse')) {
              suggestedKey = 'taxes';
            }
            
            if (suggestedKey) {
              // Create mapping key
              const key = `${suggestedKey}_${worksheet.name}_${address}`.replace(/\s+/g, '_');
              sheetMapping[key] = {
                cell: address,
                type: 'number',
                notes: `Inferred from: ${label || 'empty cell'}`,
              };
            }
          }
        });
      });
      
      if (Object.keys(sheetMapping).length > 0) {
        mapping.workbooks[templateFile].sheets[worksheet.name] = sheetMapping;
        console.log(`  Found ${Object.keys(sheetMapping).length} input cells in ${worksheet.name}`);
      }
    }
  }
  
  // Save mapping
  const outputPath = path.join('public', 'mapping.template.json');
  fs.writeFileSync(outputPath, JSON.stringify(mapping, null, 2));
  
  const totalCells = Object.values(mapping.workbooks).reduce((sum: number, wb: any) => 
    sum + Object.values(wb.sheets).reduce((s: number, sh: any) => s + Object.keys(sh).length, 0), 0
  );
  
  console.log(`\n✓ Created mapping: ${outputPath}`);
  console.log(`  Total mapped cells: ${totalCells}`);
  console.log(`\nNote: This is an initial mapping. You may need to refine it manually based on your template structure.`);
}

createMappingFromTemplates()
  .then(() => {
    process.exit(0);
  })
  .catch((error) => {
    console.error('Error:', error);
    process.exit(1);
  });
