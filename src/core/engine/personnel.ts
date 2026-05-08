import type { PersonnelItem } from '../types';

const MONTHS_IN_YEAR = 12;

export function computePersonnel(
  personnel: PersonnelItem[],
  month: number,
): { totalCost: number; tfrAccrual: number; headcount: number } {
  let totalCost = 0;
  let tfrAccrual = 0;
  let headcount = 0;

  personnel.forEach((person) => {
    const active = month >= person.startMonth && (person.endMonth === undefined || month <= person.endMonth);
    if (!active) return;

    const monthlyEmployerCost = (person.annualGrossSalary / person.bonusMonths) * person.employerCostMultiplier * person.headcount;
    const tfrMonthlyAccrual = (person.annualGrossSalary / MONTHS_IN_YEAR) * person.tfrAccrualRate * person.headcount;

    totalCost += monthlyEmployerCost;
    tfrAccrual += tfrMonthlyAccrual;
    headcount += person.headcount;
  });

  return { totalCost, tfrAccrual, headcount };
}
