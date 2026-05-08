import { computePersonnel } from '@/src/core/engine/personnel';
import type { PersonnelItem } from '@/src/core/types';

const person: PersonnelItem = {
  id: '33333333-3333-3333-3333-333333333333',
  role: 'Dev',
  headcount: 1,
  annualGrossSalary: 48000,
  employerCostMultiplier: 1.3,
  bonusMonths: 12,
  startMonth: 0,
  tfrAccrualRate: 0.0691,
};

describe('computePersonnel', () => {
  it('calculates monthly employer cost', () => {
    const result = computePersonnel([person], 0);
    expect(result.totalCost).toBeCloseTo((48000 / 12) * 1.3, 6);
  });

  it('supports part-time headcount', () => {
    const result = computePersonnel([{ ...person, headcount: 0.5 }], 0);
    expect(result.headcount).toBe(0.5);
  });

  it('keeps TFR separate from total cost', () => {
    const result = computePersonnel([person], 0);
    expect(result.tfrAccrual).toBeGreaterThan(0);
    expect(result.totalCost).not.toBe(result.tfrAccrual);
  });

  it('handles inactive ranges', () => {
    expect(computePersonnel([{ ...person, startMonth: 3 }], 1).totalCost).toBe(0);
    expect(computePersonnel([{ ...person, endMonth: 1 }], 2).totalCost).toBe(0);
  });

  it('sums multiple personnel rows', () => {
    const result = computePersonnel([person, { ...person, id: '44444444-3333-3333-3333-333333333333', annualGrossSalary: 24000 }], 0);
    expect(result.headcount).toBe(2);
    expect(result.totalCost).toBeGreaterThan((48000 / 12) * 1.3);
  });
});
