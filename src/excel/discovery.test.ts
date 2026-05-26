import { describe, it, expect } from 'vitest';
import { discoverWorkbook, generateBlueprint, generateReport } from './discovery.js';
import * as fs from 'fs';
import * as path from 'path';

describe('Discovery', () => {
  it.skip('should discover workbook structure', async () => {
    // Check if templates exist
    const templatePath = path.join('templates', 'Indici e margini.xlsx');
    
    if (!fs.existsSync(templatePath)) {
      console.warn('Templates not found, skipping discovery test');
      return;
    }
    
    const blueprint = await discoverWorkbook(templatePath);
    
    expect(blueprint).toBeDefined();
    expect(blueprint.workbookName).toBe('Indici e margini.xlsx');
    expect(blueprint.sheets).toBeInstanceOf(Array);
    expect(blueprint.sheets.length).toBeGreaterThan(0);
    
    // Check sheet structure
    for (const sheet of blueprint.sheets) {
      expect(sheet.name).toBeDefined();
      expect(sheet.usedRange).toBeDefined();
      expect(sheet.formulaCells).toBeInstanceOf(Array);
      expect(sheet.numericCells).toBeInstanceOf(Array);
      expect(sheet.textCells).toBeInstanceOf(Array);
      expect(sheet.mergedCells).toBeInstanceOf(Array);
      expect(sheet.namedRanges).toBeInstanceOf(Array);
    }
  });
  
  it('should generate blueprint for all templates', async () => {
    const blueprint = await generateBlueprint('templates');
    
    expect(blueprint).toBeDefined();
    expect(blueprint.version).toBeDefined();
    expect(blueprint.generatedAt).toBeDefined();
    expect(blueprint.workbooks).toBeInstanceOf(Array);
  });
  
  it('should generate markdown report', async () => {
    const blueprint = await generateBlueprint('templates');
    const report = generateReport(blueprint);
    
    expect(report).toBeDefined();
    expect(typeof report).toBe('string');
    expect(report.length).toBeGreaterThan(0);
    expect(report).toContain('# Template Discovery Report');
  });
});
