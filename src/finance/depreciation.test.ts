import { describe, it, expect } from 'vitest';
import {
  lookupDepreciationRate,
  calculateDepreciation,
  calculateAllDepreciations,
  getTotalMonthlyDepreciation,
  getTotalAnnualDepreciation,
  CapexItem,
} from './depreciation.js';

describe('Depreciation', () => {
  describe('lookupDepreciationRate', () => {
    it('should use explicit rate when provided', () => {
      const item: CapexItem = {
        id: 'test1',
        name: 'Test Asset',
        amount: 10000,
        usefulLife: 5,
        depreciationRate: 25.0, // Explicit rate
        purchaseMonth: 1,
      };
      
      const rate = lookupDepreciationRate(item);
      expect(rate).toBe(25.0);
    });
    
    it('should fallback to useful life when no explicit rate', () => {
      const item: CapexItem = {
        id: 'test2',
        name: 'Test Asset',
        amount: 10000,
        usefulLife: 5, // 5 years = 20% per year
        purchaseMonth: 1,
      };
      
      const rate = lookupDepreciationRate(item);
      expect(rate).toBeCloseTo(20.0, 1); // 1/5 * 100 = 20%
    });
    
    it('should use category lookup when available', () => {
      const item: CapexItem = {
        id: 'test3',
        name: 'Test Asset',
        amount: 10000,
        usefulLife: 5,
        purchaseMonth: 1,
        category: 'Software', // Should match default coefficient
      };
      
      const rate = lookupDepreciationRate(item);
      expect(rate).toBe(33.3); // Default Software rate
    });
    
    it('should use default when nothing matches', () => {
      const item: CapexItem = {
        id: 'test4',
        name: 'Test Asset',
        amount: 10000,
        usefulLife: 0, // Invalid
        purchaseMonth: 1,
        category: 'UnknownCategory',
      };
      
      const rate = lookupDepreciationRate(item);
      expect(rate).toBe(10.0); // Ultimate fallback
    });
  });
  
  describe('calculateDepreciation', () => {
    it('should calculate monthly depreciation schedule', () => {
      const item: CapexItem = {
        id: 'test1',
        name: 'Test Asset',
        amount: 12000,
        usefulLife: 3,
        depreciationRate: 33.3, // 33.3% per year
        purchaseMonth: 1,
      };
      
      const schedule = calculateDepreciation(item, 36);
      
      expect(schedule).toBeDefined();
      expect(schedule.assetId).toBe('test1');
      expect(schedule.purchaseAmount).toBe(12000);
      expect(schedule.depreciationRate).toBe(33.3);
      expect(schedule.monthlyDepreciation.length).toBe(36);
      expect(schedule.annualDepreciation.length).toBe(3);
      expect(schedule.netBookValue.length).toBe(36);
      
      // First month should have depreciation
      expect(schedule.monthlyDepreciation[0]).toBeGreaterThan(0);
      
      // Net book value should decrease
      expect(schedule.netBookValue[0]).toBeLessThan(12000);
      expect(schedule.netBookValue[35]).toBeLessThan(schedule.netBookValue[0]);
    });
    
    it('should not depreciate before purchase month', () => {
      const item: CapexItem = {
        id: 'test2',
        name: 'Test Asset',
        amount: 10000,
        usefulLife: 3,
        depreciationRate: 33.3,
        purchaseMonth: 3, // Purchased in month 3
      };
      
      const schedule = calculateDepreciation(item, 36);
      
      // Months 1 and 2 should have zero depreciation
      expect(schedule.monthlyDepreciation[0]).toBe(0);
      expect(schedule.monthlyDepreciation[1]).toBe(0);
      expect(schedule.monthlyDepreciation[2]).toBeGreaterThan(0); // Month 3
    });
  });
  
  describe('getTotalMonthlyDepreciation', () => {
    it('should sum depreciation across all assets', () => {
      const items: CapexItem[] = [
        {
          id: 'a1',
          name: 'Asset 1',
          amount: 10000,
          usefulLife: 3,
          depreciationRate: 33.3,
          purchaseMonth: 1,
        },
        {
          id: 'a2',
          name: 'Asset 2',
          amount: 5000,
          usefulLife: 5,
          depreciationRate: 20.0,
          purchaseMonth: 1,
        },
      ];
      
      const schedules = calculateAllDepreciations(items, 36);
      const total = getTotalMonthlyDepreciation(schedules, 1);
      
      expect(total).toBeGreaterThan(0);
      expect(total).toBe(
        schedules[0].monthlyDepreciation[0] + schedules[1].monthlyDepreciation[0]
      );
    });
  });
  
  describe('getTotalAnnualDepreciation', () => {
    it('should sum annual depreciation across all assets', () => {
      const items: CapexItem[] = [
        {
          id: 'a1',
          name: 'Asset 1',
          amount: 10000,
          usefulLife: 3,
          depreciationRate: 33.3,
          purchaseMonth: 1,
        },
      ];
      
      const schedules = calculateAllDepreciations(items, 36);
      const total = getTotalAnnualDepreciation(schedules, 1);
      
      expect(total).toBeGreaterThan(0);
      expect(total).toBe(schedules[0].annualDepreciation[0]);
    });
  });
});
