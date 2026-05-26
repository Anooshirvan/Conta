import { describe, it, expect } from 'vitest';
import { validateNoFormulaOverwrite, TemplateMapping } from './filler.js';
import ExcelJS from 'exceljs';

describe('Mapping Validation', () => {
  it('should validate mapping structure', () => {
    const mapping: TemplateMapping = {
      templateVersion: 'v1',
      workbooks: {
        'test.xlsx': {
          sheets: {
            'Sheet1': {
              'test_key': {
                cell: 'A1',
                type: 'number',
                notes: 'Test cell',
              },
            },
          },
        },
      },
    };
    
    expect(mapping.templateVersion).toBe('v1');
    expect(mapping.workbooks['test.xlsx']).toBeDefined();
    expect(mapping.workbooks['test.xlsx'].sheets['Sheet1']).toBeDefined();
  });
  
  it('should detect formula overwrite attempts', async () => {
    // Create a test workbook with a formula
    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet('Test');
    sheet.getCell('A1').value = { formula: '=SUM(B1:B10)' };
    sheet.getCell('A2').value = 100; // Regular value
    
    const mapping: TemplateMapping = {
      templateVersion: 'v1',
      workbooks: {
        'test.xlsx': {
          sheets: {
            'Test': {
              'key1': {
                cell: 'A1', // Formula cell
                type: 'number',
                allowFormulaOverwrite: false,
              },
              'key2': {
                cell: 'A2', // Value cell
                type: 'number',
              },
            },
          },
        },
      },
    };
    
    const values = {
      key1: 50,
      key2: 200,
    };
    
    const validation = validateNoFormulaOverwrite(workbook, mapping, values);
    
    // Should fail because A1 has a formula
    expect(validation.valid).toBe(false);
    expect(validation.errors.length).toBeGreaterThan(0);
    expect(validation.errors[0]).toContain('A1');
  });
  
  it('should allow overwrite when explicitly permitted', async () => {
    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet('Test');
    sheet.getCell('A1').value = { formula: '=SUM(B1:B10)' };
    
    const mapping: TemplateMapping = {
      templateVersion: 'v1',
      workbooks: {
        'test.xlsx': {
          sheets: {
            'Test': {
              'key1': {
                cell: 'A1',
                type: 'number',
                allowFormulaOverwrite: true, // Explicitly allowed
              },
            },
          },
        },
      },
    };
    
    const values = {
      key1: 50,
    };
    
    const validation = validateNoFormulaOverwrite(workbook, mapping, values);
    
    // Should pass because overwrite is allowed
    expect(validation.valid).toBe(true);
    expect(validation.errors.length).toBe(0);
  });
});
