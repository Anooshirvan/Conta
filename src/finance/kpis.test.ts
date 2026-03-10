import { expect, test, describe } from "bun:test";
import { calculateKPIs } from "./kpis.js";
import { MonthlyPL, MonthlyCashflow, AnnualBalanceSheet, ScenarioData } from "./types.js";

describe("KPIs Engine", () => {
  test("should correctly calculate unit economics", () => {
    const pl: MonthlyPL[] = Array(12).fill({
        month: 1,
        year: 2024,
        revenueNet: 1000,
        variableCostsNet: 200,
        purchasesNet: 0,
        ebitda: 500,
        ebit: 400,
        netIncome: 300,
    });

    const cf: MonthlyCashflow[] = Array(12).fill({ closingCash: 10000 } as any);
    const bs: AnnualBalanceSheet[] = [{ equity: { total: 1000 }, liabilities: { currentLiabilities: { total: 100 } }, assets: { currentAssets: { total: 200 } } } as any];

    const scenario: ScenarioData = {
        name: "Test",
        revenueStreams: [
            {
                id: "1",
                name: "SaaS",
                type: "subscription",
                calculationSource: "drivers",
                drivers: {
                    model: "saas",
                    initialUsers: 0,
                    newUsersPerMonth: 10,
                    churnRate: 5,
                    subscriptionPrice: 100
                }
            } as any
        ],
        costs: [
            {
                id: "2",
                name: "Ads",
                type: "fixed",
                amount: 500,
                frequency: "monthly",
                category: "Marketing",
                vatRate: 22,
                paymentTerms: { p0: 100, p30: 0, p60: 0, p90: 0 }
            }
        ],
        purchases: [],
        personnel: [],
        capex: []
    };

    const kpis = calculateKPIs(pl, cf, bs, scenario);

    // Total Marketing Spend = 500 * 12 = 6000
    // Total New Customers = 10 * 12 = 120
    // CAC = 6000 / 120 = 50
    expect(kpis.cac).toBe(50);

    // Total Revenue = 12000
    // Total Variable Costs = 2400
    // CM = (12000 - 2400) / 12000 = 80%
    expect(kpis.contributionMargin).toBe(80);

    // LTV & Payback calculation check
    expect(kpis.ltv).toBeGreaterThan(0);
    expect(kpis.paybackPeriod).toBeGreaterThan(0);
  });
});
