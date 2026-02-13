import * as path from 'path';
import { exportScenarios } from '../src/excel/exporter.js';
import {
  ScenarioData,
  BusinessConfig,
} from '../src/finance/types.js';

/**
 * Demo script that creates fake scenarios and exports to Excel
 */
async function runDemo() {
  console.log('=== Demo Export Script ===\n');
  
  // Create business config
  const business: BusinessConfig = {
    name: 'Demo Azienda',
    industry: 'Tecnologia',
    businessModel: 'SaaS',
    legalForm: 'SRL',
    regime: 'Ordinario',
    region: 'Lombardia',
    vatStatus: true,
    initialCash: 50000,
    startYear: 2024,
  };
  
  // Create two demo scenarios
  const scenarios: Record<string, ScenarioData> = {
    s1: {
      name: 'Scenario Base',
      revenueStreams: [
        {
          id: 'r1',
          name: 'Abbonamento Mensile',
          type: 'Recurring',
          basePrice: 49,
          growthRate: 5, // 5% monthly growth
          churnRate: 2, // 2% monthly churn
          vatRate: 22,
          paymentTerms: { p0: 100, p30: 0, p60: 0, p90: 0 },
        },
      ],
      costs: [
        {
          id: 'c1',
          name: 'Marketing Ads',
          amount: 2000,
          type: 'variable',
          frequency: 'monthly',
          category: 'S&M',
          vatRate: 22,
          paymentTerms: { p0: 50, p30: 50, p60: 0, p90: 0 },
        },
        {
          id: 'c2',
          name: 'Server & Cloud',
          amount: 500,
          type: 'variable',
          frequency: 'monthly',
          category: 'Ops',
          vatRate: 22,
          paymentTerms: { p0: 100, p30: 0, p60: 0, p90: 0 },
        },
        {
          id: 'c3',
          name: 'Affitto Ufficio',
          amount: 1500,
          type: 'fixed',
          frequency: 'monthly',
          category: 'Admin',
          vatRate: 22,
          paymentTerms: { p0: 100, p30: 0, p60: 0, p90: 0 },
        },
      ],
      purchases: [],
      personnel: [
        {
          id: 'p1',
          role: 'Sviluppatore',
          salary: 40000,
          count: 1,
          startMonth: 1,
          has14th: true,
          inpsRate: 24,
          tfrRate: 7.41,
        },
      ],
      capex: [
        {
          id: 'i1',
          name: 'Laptops',
          amount: 8000,
          usefulLife: 3,
          depreciationRate: 33.3,
          purchaseMonth: 1,
          category: 'Hardware',
        },
      ],
    },
    s2: {
      name: 'Scenario Crescita',
      revenueStreams: [
        {
          id: 'r1',
          name: 'Abbonamento Mensile',
          type: 'Recurring',
          basePrice: 49,
          growthRate: 10, // 10% monthly growth (higher)
          churnRate: 3, // 3% monthly churn (slightly higher)
          vatRate: 22,
          paymentTerms: { p0: 100, p30: 0, p60: 0, p90: 0 },
        },
      ],
      costs: [
        {
          id: 'c1',
          name: 'Marketing Ads',
          amount: 4000, // Higher marketing spend
          type: 'variable',
          frequency: 'monthly',
          category: 'S&M',
          vatRate: 22,
          paymentTerms: { p0: 50, p30: 50, p60: 0, p90: 0 },
        },
        {
          id: 'c2',
          name: 'Server & Cloud',
          amount: 1000, // Higher infrastructure
          type: 'variable',
          frequency: 'monthly',
          category: 'Ops',
          vatRate: 22,
          paymentTerms: { p0: 100, p30: 0, p60: 0, p90: 0 },
        },
        {
          id: 'c3',
          name: 'Affitto Ufficio',
          amount: 2000, // Larger office
          type: 'fixed',
          frequency: 'monthly',
          category: 'Admin',
          vatRate: 22,
          paymentTerms: { p0: 100, p30: 0, p60: 0, p90: 0 },
        },
      ],
      purchases: [],
      personnel: [
        {
          id: 'p1',
          role: 'Sviluppatore',
          salary: 40000,
          count: 2, // Two developers
          startMonth: 1,
          has14th: true,
          inpsRate: 24,
          tfrRate: 7.41,
        },
        {
          id: 'p2',
          role: 'Sales Manager',
          salary: 45000,
          count: 1,
          startMonth: 3,
          has14th: true,
          inpsRate: 24,
          tfrRate: 7.41,
        },
      ],
      capex: [
        {
          id: 'i1',
          name: 'Laptops',
          amount: 16000, // More equipment
          usefulLife: 3,
          depreciationRate: 33.3,
          purchaseMonth: 1,
          category: 'Hardware',
        },
        {
          id: 'i2',
          name: 'Software Licenses',
          amount: 5000,
          usefulLife: 3,
          purchaseMonth: 2,
          category: 'Software',
        },
      ],
    },
  };
  
  // Export scenarios
  try {
    await exportScenarios(
      scenarios,
      business,
      'templates',
      'src/excel/mapping.template.json',
      'dist/demo.xlsx',
      36 // 3 years
    );
    
    console.log('\n✓ Demo export completed successfully!');
    console.log(`✓ Output file: ${path.resolve('dist/demo.xlsx')}`);
    console.log('\nNote: The mapping file may need to be populated with actual cell references');
    console.log('      after running discovery on the templates.');
  } catch (error) {
    console.error('\n✗ Demo export failed:', error);
    if (error instanceof Error) {
      console.error('Stack:', error.stack);
    }
    process.exit(1);
  }
}

runDemo()
  .then(() => {
    process.exit(0);
  })
  .catch((error) => {
    console.error('Fatal error:', error);
    process.exit(1);
  });
