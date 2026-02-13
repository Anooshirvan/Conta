import ExcelJS from 'exceljs';
import * as fs from 'fs';
import * as path from 'path';

interface DepreciationCoefficient {
  category: string;
  atecoCode?: string;
  coefficient: number; // Annual depreciation rate as percentage
  description?: string;
}

/**
 * Imports depreciation coefficients from the official Excel template
 */
async function importCoefficients(): Promise<void> {
  const templatePath = path.join('templates', 'Coefficienti-ammortamento-DM-31-12-88-MaurizioBianco.it_-1 (1).xlsx');
  
  if (!fs.existsSync(templatePath)) {
    console.error(`Template not found: ${templatePath}`);
    process.exit(1);
  }
  
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.readFile(templatePath);
  
  const coefficients: DepreciationCoefficient[] = [];
  
  // Process each worksheet
  for (const worksheet of workbook.worksheets) {
    console.log(`Processing sheet: ${worksheet.name}`);
    
    // Try to detect the structure - typically:
    // Column A: Category/Description
    // Column B: ATECO Code (optional)
    // Column C: Coefficient/Rate
    
    worksheet.eachRow((row, rowNumber) => {
      // Skip header rows (first few rows)
      if (rowNumber <= 2) return;
      
      const categoryCell = row.getCell(1);
      const atecoCell = row.getCell(2);
      const coefficientCell = row.getCell(3);
      
      const category = categoryCell.value?.toString().trim();
      const atecoCode = atecoCell.value?.toString().trim();
      const coefficientValue = coefficientCell.value;
      
      // Skip empty rows
      if (!category && !coefficientValue) return;
      
      // Parse coefficient
      let coefficient: number | null = null;
      if (typeof coefficientValue === 'number') {
        coefficient = coefficientValue;
      } else if (typeof coefficientValue === 'string') {
        // Remove % sign and parse
        const cleaned = coefficientValue.replace('%', '').replace(',', '.').trim();
        coefficient = parseFloat(cleaned);
      }
      
      if (coefficient !== null && !isNaN(coefficient) && category) {
        coefficients.push({
          category,
          atecoCode: atecoCode || undefined,
          coefficient,
          description: category,
        });
      }
    });
  }
  
  // If no coefficients found, create a default set based on common Italian categories
  if (coefficients.length === 0) {
    console.log('No coefficients found in template, creating default set...');
    coefficients.push(
      { category: 'Immobili', coefficient: 3.0, description: 'Buildings' },
      { category: 'Impianti e macchinari', coefficient: 12.5, description: 'Plant and machinery' },
      { category: 'Attrezzature', coefficient: 20.0, description: 'Equipment' },
      { category: 'Autoveicoli', coefficient: 25.0, description: 'Vehicles' },
      { category: 'Arredamenti', coefficient: 10.0, description: 'Furniture' },
      { category: 'Software', coefficient: 33.3, description: 'Software' },
      { category: 'Hardware', coefficient: 20.0, description: 'Hardware' },
      { category: 'Altro', coefficient: 10.0, description: 'Other' },
    );
  }
  
  // Write JSON file
  const outputPath = path.join('src', 'data', 'ammortamento_coefficients.json');
  const outputDir = path.dirname(outputPath);
  
  if (!fs.existsSync(outputDir)) {
    fs.mkdirSync(outputDir, { recursive: true });
  }
  
  fs.writeFileSync(
    outputPath,
    JSON.stringify(coefficients, null, 2),
    'utf-8'
  );
  
  console.log(`✓ Imported ${coefficients.length} coefficients to ${outputPath}`);
}

importCoefficients()
  .then(() => {
    console.log('Import completed successfully!');
    process.exit(0);
  })
  .catch((error) => {
    console.error('Import failed:', error);
    process.exit(1);
  });
