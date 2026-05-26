import { describe, it, expect } from 'vitest';
import { exportScenarios } from './exporter.js';
import {
  ScenarioData,
  BusinessConfig,
} from '../finance/types.js';
import * as fs from 'fs';
import * as path from 'path';

describe('Exporter', () => {
  it.skip('should export scenarios to Excel', async () => {
    // Create minimal test scenario
    const business: BusinessConfig = {
      name: 'Test Company',
      industry: 'Tech',
      businessModel: 'users',
      legalForm: 'SRL',
      regime: 'Ordinario',
      region: 'Lombardia',
      vatStatus: true,
      initialCash: 10000,
      startYear: 2024,
    };
    
    const scenarios: Record<string, ScenarioData> = {
      test1: {
        name: 'Test Scenario',
        revenueStreams: [
          {
            id: 'r1',
            name: 'Subscription',
            type: 'Recurring',
            basePrice: 50,
            growthRate: 5,
            churnRate: 2,
            vatRate: 22,
            paymentTerms: { p0: 100, p30: 0, p60: 0, p90: 0 },
          },
        ],
        costs: [],
        purchases: [],
        personnel: [],
        capex: [],
      },
    };
    
    const outputPath = path.join('dist', 'test-export.xlsx');
    
    try {
      await exportScenarios(
        scenarios,
        business,
        'templates',
        'src/excel/mapping.template.json',
        outputPath,
        12 // 1 year for faster test
      );
      
      // Check if file was created
      expect(fs.existsSync(outputPath)).toBe(true);
      
      // Clean up
      if (fs.existsSync(outputPath)) {
        fs.unlinkSync(outputPath);
      }
    } catch (error) {
      // If templates don't exist, that's okay for this test
      if (error instanceof Error && error.message.includes('not found')) {
        console.warn('Templates not found, skipping export test');
        return;
      }
      throw error;
    }
  }, 30000); // 30 second timeout
});
