import * as fs from 'fs';
import * as path from 'path';
import { analyzeAllTemplates } from './comprehensiveAnalyzer.js';
import { generateComprehensiveMapping } from './intelligentMapper.js';
import { ModelOutput } from '../finance/types.js';
import { TemplateMapping } from './filler.js';

/**
 * Generates a comprehensive mapping file from template analysis
 * This can be used as a reference or for manual mapping adjustments
 */
export async function generateMappingFile(
  templateDir: string = 'templates',
  outputPath: string = 'public/mapping.template.json',
  sampleModelOutput?: ModelOutput
): Promise<TemplateMapping> {
  console.log('Analyzing templates to generate mapping...');
  
  // Analyze all templates
  const analysis = await analyzeAllTemplates(templateDir);
  
  // If we have a sample model output, use it to generate mapping
  // Otherwise, create a basic mapping structure
  let mapping: TemplateMapping;
  
  if (sampleModelOutput) {
    mapping = generateComprehensiveMapping(analysis, sampleModelOutput);
  } else {
    // Create basic mapping structure from analysis
    mapping = {
      templateVersion: '2.0.0',
      workbooks: {},
    };
    
    for (const workbook of analysis.workbooks) {
      mapping.workbooks[workbook.workbookName] = {
        sheets: {},
      };
      
      for (const sheet of workbook.sheets) {
        const sheetMapping: Record<string, any> = {};
        
        for (const inputCell of sheet.inputCells) {
          // Generate a suggested key based on context
          const context = inputCell.context;
          const rowLabel = context.rowLabel?.toLowerCase() || '';
          const colLabel = context.colLabel?.toLowerCase() || '';
          
          // Create a key based on context
          let suggestedKey = '';
          if (rowLabel) {
            // Use row label as base
            const baseKey = rowLabel
              .replace(/[^a-z0-9]/g, '_')
              .replace(/_+/g, '_')
              .replace(/^_|_$/g, '');
            suggestedKey = baseKey;
            
            // Add time period if detected
            if (context.timePeriod) {
              if (context.timePeriod.type === 'monthly') {
                suggestedKey += `_month_${context.timePeriod.period}`;
              } else {
                suggestedKey += `_year${context.timePeriod.period}`;
              }
            }
          } else if (colLabel) {
            const baseKey = colLabel
              .replace(/[^a-z0-9]/g, '_')
              .replace(/_+/g, '_')
              .replace(/^_|_$/g, '');
            suggestedKey = baseKey;
          } else {
            // Fallback to cell address
            suggestedKey = `cell_${inputCell.address.toLowerCase()}`;
          }
          
          // Make key unique if needed
          let uniqueKey = suggestedKey;
          let counter = 1;
          while (sheetMapping[uniqueKey]) {
            uniqueKey = `${suggestedKey}_${counter}`;
            counter++;
          }
          
          sheetMapping[uniqueKey] = {
            cell: inputCell.address,
            sheet: sheet.name,
            type: 'number',
            notes: `Auto-generated from context: ${context.rowLabel || context.colLabel || 'unknown'}`,
          };
        }
        
        if (Object.keys(sheetMapping).length > 0) {
          mapping.workbooks[workbook.workbookName].sheets[sheet.name] = sheetMapping;
        }
      }
    }
  }
  
  // Ensure output directory exists
  const outputDir = path.dirname(outputPath);
  if (!fs.existsSync(outputDir)) {
    fs.mkdirSync(outputDir, { recursive: true });
  }
  
  // Write mapping file
  fs.writeFileSync(outputPath, JSON.stringify(mapping, null, 2));
  console.log(`Mapping file generated: ${outputPath}`);
  
  // Print summary
  let totalMappings = 0;
  for (const workbook of Object.values(mapping.workbooks)) {
    for (const sheet of Object.values(workbook.sheets)) {
      totalMappings += Object.keys(sheet).length;
    }
  }
  console.log(`Generated ${totalMappings} mappings across ${Object.keys(mapping.workbooks).length} workbooks`);
  
  return mapping;
}

/**
 * Updates existing mapping file with new mappings from analysis
 */
export async function updateMappingFile(
  templateDir: string = 'templates',
  mappingPath: string = 'public/mapping.template.json',
  sampleModelOutput?: ModelOutput
): Promise<TemplateMapping> {
  // Load existing mapping if it exists
  let existingMapping: TemplateMapping | null = null;
  if (fs.existsSync(mappingPath)) {
    try {
      const content = fs.readFileSync(mappingPath, 'utf-8');
      existingMapping = JSON.parse(content) as TemplateMapping;
    } catch (error) {
      console.warn(`Could not load existing mapping: ${error}`);
    }
  }
  
  // Generate new mapping
  const newMapping = await generateMappingFile(templateDir, mappingPath, sampleModelOutput);
  
  // Merge with existing if available
  if (existingMapping) {
    // Merge workbooks
    for (const [workbookName, workbook] of Object.entries(newMapping.workbooks)) {
      if (existingMapping.workbooks[workbookName]) {
        // Merge sheets
        for (const [sheetName, sheet] of Object.entries(workbook.sheets)) {
          if (existingMapping.workbooks[workbookName].sheets[sheetName]) {
            // Merge mappings, keeping existing ones
            const existingSheet = existingMapping.workbooks[workbookName].sheets[sheetName];
            Object.assign(existingSheet, sheet);
          } else {
            existingMapping.workbooks[workbookName].sheets[sheetName] = sheet;
          }
        }
      } else {
        existingMapping.workbooks[workbookName] = workbook;
      }
    }
    
    // Write merged mapping
    fs.writeFileSync(mappingPath, JSON.stringify(existingMapping, null, 2));
    return existingMapping;
  }
  
  return newMapping;
}
