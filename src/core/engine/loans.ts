import type { LoanItem } from '../types';

const MONTHS_IN_YEAR = 12;

export function computeLoans(
  loans: LoanItem[],
  month: number,
): { interestExpense: number; principalRepayment: number; loanDrawdowns: number; remainingBalance: Map<string, number> } {
  let interestExpense = 0;
  let principalRepayment = 0;
  let loanDrawdowns = 0;
  const remainingBalance = new Map<string, number>();

  loans.forEach((loan) => {
    const monthlyRate = loan.annualInterestRate / MONTHS_IN_YEAR;
    const elapsed = month - loan.startMonth;

    if (month === loan.startMonth) loanDrawdowns += loan.principal;
    if (elapsed < 0) {
      remainingBalance.set(loan.id, loan.principal);
      return;
    }

    let remainingPrincipal = loan.principal;
    let monthInterest = 0;
    let monthPrincipal = 0;

    const amortizingMonths = Math.max(1, loan.termMonths - loan.gracePeriodMonths);
    const frenchPMT =
      monthlyRate === 0
        ? loan.principal / amortizingMonths
        : loan.principal * ((monthlyRate * (1 + monthlyRate) ** amortizingMonths) / ((1 + monthlyRate) ** amortizingMonths - 1));

    for (let m = 0; m <= elapsed && m < loan.termMonths; m += 1) {
      monthInterest = 0;
      monthPrincipal = 0;
      if (loan.repaymentType === 'french') {
        monthInterest = remainingPrincipal * monthlyRate;
        if (m >= loan.gracePeriodMonths) {
          monthPrincipal = Math.min(remainingPrincipal, Math.max(0, frenchPMT - monthInterest));
          remainingPrincipal -= monthPrincipal;
        }
      } else if (loan.repaymentType === 'linear') {
        monthInterest = remainingPrincipal * monthlyRate;
        monthPrincipal = Math.min(remainingPrincipal, loan.principal / loan.termMonths);
        remainingPrincipal -= monthPrincipal;
      } else {
        monthInterest = loan.principal * monthlyRate;
        if (m === loan.termMonths - 1) {
          monthPrincipal = remainingPrincipal;
          remainingPrincipal = 0;
        }
      }
    }

    if (elapsed < loan.termMonths) {
      interestExpense += monthInterest;
      principalRepayment += monthPrincipal;
    }
    remainingBalance.set(loan.id, Math.max(0, remainingPrincipal));
  });

  return { interestExpense, principalRepayment, loanDrawdowns, remainingBalance };
}
