// Script to create a basic mapping from template blueprint
import * as fs from 'fs';
import * as path from 'path';
import ExcelJS from 'exceljs';

interface Blueprint {
  workbooks: Array<{
    workbookName: string;
    sheets: Array<{
      name: string;
      formulaCells: Array<{ address: string }>;
      numericCells: Array<{ address: string }>;
      textCells: Array<{ address: string; value: any }>;
    }>;
  }>;
}

/**
 * Creates a basic mapping by identifying empty cells or cells with placeholder values
 */
async function createBasicMapping(): Promise<void> {
  const blueprintPath = path.join('generated', 'template_blueprint.json');
  if (!fs.existsSync(blueprintPath)) {
    console.error('Blueprint not found. Run discovery first.');
    process.exit(1);
  }
  
  const blueprint: Blueprint = JSON.parse(fs.readFileSync(blueprintPath, 'utf-8'));
  const mapping: any = {
    templateVersion: 'v1',
    description: 'Basic mapping created from template discovery',
    workbooks: {},
  };
  
  // Process each workbook
  for (const workbook of blueprint.workbooks) {
    const workbookName = workbook.workbookName;
    mapping.workbooks[workbookName] = {
      description: `Mapping for ${workbookName}`,
      sheets: {},
    };
    
    // Load the actual workbook to check for empty cells
    const templatePath = path.join('templates', workbookName);
    if (!fs.existsSync(templatePath)) {
      console.warn(`Template not found: ${templatePath}`);
      continue;
    }
    
    const templateWorkbook = new ExcelJS.Workbook();
    await templateWorkbook.xlsx.readFile(templatePath);
    
    for (const sheetInfo of workbook.sheets) {
      const sheetName = sheetInfo.name;
      const worksheet = templateWorkbook.getWorksheet(sheetName);
      if (!worksheet) {
        console.warn(`Sheet not found: ${sheetName}`);
        continue;
      }
      
      const sheetMapping: Record<string, any> = {};
      const formulaAddresses = new Set(sheetInfo.formulaCells.map(c => c.address));
      
      // Find empty cells or cells with placeholder values
      worksheet.eachRow((row, rowNumber) => {
        row.eachCell((cell, colNumber) => {
          const address = cell.address;
          
          // Skip if it's a formula
          if (formulaAddresses.has(address)) {
            return;
          }
          
          const value = cell.value;
          const isEmpty = value === null || value === undefined || value === '';
          const isPlaceholder = typeof value === 'string' && (
            (value.includes('€') && value.includes('-')) ||
            value.trim() === '-' ||
            value.trim() === ''
          );
          
          if (isEmpty || isPlaceholder) {
            // Try to infer the key from nearby text
            const labelCell = row.getCell(colNumber - 1);
            let suggestedKey: string | undefined;
            
            if (labelCell && labelCell.value) {
              const label = String(labelCell.value).toLowerCase();
              
              // Map to our model keys
              if (label.includes('ricavi') || label.includes('vendite')) {
                suggestedKey = 'revenue';
              } else if (label.includes('costi') && !label.includes('personale')) {
                suggestedKey = 'costs';
              } else if (label.includes('personale')) {
                suggestedKey = 'personnel';
              } else if (label.includes('ammortamenti')) {
                suggestedKey = 'depreciation';
              } else if (label.includes('ebitda') || label.includes('mol')) {
                suggestedKey = 'ebitda';
              } else if (label.includes('ebit') || label.includes('ro')) {
                suggestedKey = 'ebit';
              } else if (label.includes('utile') || label.includes('perdita')) {
                suggestedKey = 'netIncome';
              } else if (label.includes('cash') || label.includes('liquidità') || label.includes('banca') || label.includes('cassa')) {
                suggestedKey = 'cash';
              } else if (label.includes('crediti') || label.includes('clienti')) {
                suggestedKey = 'receivables';
              } else if (label.includes('debiti') || label.includes('fornitori')) {
                suggestedKey = 'payables';
              } else if (label.includes('immobilizzazioni') || label.includes('attivo immobilizzato')) {
                suggestedKey = 'fixedAssets';
              } else if (label.includes('patrimonio') || label.includes('capitale')) {
                suggestedKey = 'equity';
              }
            }
            
            if (suggestedKey) {
              // Create a unique key for this cell
              const key = `${suggestedKey}_${sheetName}_${address}`;
              sheetMapping[key] = {
                cell: address,
                type: 'number',
                notes: `Inferred from label: ${labelCell?.value || 'unknown'}`,
              };
            }
          }
        });
      });
      
      if (Object.keys(sheetMapping).length > 0) {
        mapping.workbooks[workbookName].sheets[sheetName] = sheetMapping;
      }
    }
  }
  
  // Save mapping
  const outputPath = path.join('public', 'mapping.template.json');
  fs.writeFileSync(outputPath, JSON.stringify(mapping, null, 2));
  console.log(`✓ Created basic mapping: ${outputPath}`);
  console.log(`  Total mapped cells: ${Object.values(mapping.workbooks).reduce((sum: number, wb: any) => 
    sum + Object.values(wb.sheets).reduce((s: number, sh: any) => s + Object.keys(sh).length, 0), 0
  )}`);
}

createBasicMapping()
  .then(() => {
    console.log('Mapping creation completed!');
    process.exit(0);
  })
  .catch((error) => {
    console.error('Error creating mapping:', error);
    process.exit(1);
  });
