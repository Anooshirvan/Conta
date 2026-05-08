import { computeLoans } from '@/src/core/engine/loans';
import type { LoanItem } from '@/src/core/types';

const loan: LoanItem = {
  id: '66666666-6666-6666-6666-666666666666',
  name: 'Loan',
  principal: 12000,
  annualInterestRate: 0.12,
  termMonths: 12,
  startMonth: 0,
  repaymentType: 'french',
  gracePeriodMonths: 0,
};

describe('computeLoans', () => {
  it('computes french first payment', () => {
    const result = computeLoans([loan], 0);
    expect(result.interestExpense).toBeCloseTo(12000 * 0.12 / 12, 6);
  });

  it('linear method repays equal principal', () => {
    const r1 = computeLoans([{ ...loan, repaymentType: 'linear' }], 0);
    const r2 = computeLoans([{ ...loan, repaymentType: 'linear' }], 1);
    expect(r1.principalRepayment).toBeCloseTo(r2.principalRepayment, 6);
  });

  it('bullet repays at final month', () => {
    const early = computeLoans([{ ...loan, repaymentType: 'bullet' }], 1);
    const final = computeLoans([{ ...loan, repaymentType: 'bullet' }], 11);
    expect(early.principalRepayment).toBe(0);
    expect(final.principalRepayment).toBe(12000);
  });

  it('grace period has no principal repayment', () => {
    const result = computeLoans([{ ...loan, gracePeriodMonths: 3 }], 1);
    expect(result.principalRepayment).toBe(0);
  });

  it('drawdown appears at startMonth', () => {
    expect(computeLoans([loan], 0).loanDrawdowns).toBe(12000);
  });
});
