import { expect, test, describe } from "bun:test";
import { calculateMonthlyPL } from "./pl.js";
import { ScenarioData, BusinessConfig } from "./types.js";

describe("P&L Engine", () => {
  const mockBusiness: BusinessConfig = {
    name: "Test",
    industry: "Test",
    businessModel: "Test",
    legalForm: "Test",
    regime: "Test",
    region: "Test",
    vatStatus: true,
    initialCash: 10000,
    startYear: 2024,
    startMonth: 1,
    projectionHorizon: 3
  };

  test("should calculate dynamic variable costs (percentRevenue)", () => {
    const scenario: ScenarioData = {
      name: "Test",
      revenueStreams: [
        {
          id: "1",
          name: "Rev",
          type: "One-time",
          basePrice: 1000,
          vatRate: 22,
          paymentTerms: { p0: 100, p30: 0, p60: 0, p90: 0 }
        }
      ],
      purchases: [],
      costs: [
        {
          id: "2",
          name: "Comm",
          type: "variable",
          amount: 0,
          frequency: "monthly",
          category: "Sales",
          vatRate: 22,
          paymentTerms: { p0: 100, p30: 0, p60: 0, p90: 0 },
          costMode: "percentRevenue",
          unitCost: 10 // 10%
        } as any
      ],
      personnel: [],
      capex: []
    };

    const result = calculateMonthlyPL(scenario, mockBusiness, 1, []);
    expect(result[0].revenueNet).toBe(1000);
    expect(result[0].variableCostsNet).toBe(100); // 10% of 1000
  });

  test("should calculate dynamic scaling personnel", () => {
    const scenario: ScenarioData = {
      name: "Test",
      revenueStreams: [
        {
          id: "1",
          name: "Rev",
          type: "subscription",
          basePrice: 0,
          vatRate: 22,
          paymentTerms: { p0: 100, p30: 0, p60: 0, p90: 0 },
          metrics: {
             monthlyActiveUsers: [2500]
          }
        } as any
      ],
      purchases: [],
      costs: [],
      personnel: [
        {
          id: "p1",
          role: "Support",
          salary: 12000, // 1000/month
          count: 1,
          startMonth: 1,
          has14th: false,
          inpsRate: 0,
          tfrRate: 0,
          scalingDriver: "users",
          ratio: 1000
        } as any
      ],
      capex: []
    };

    const result = calculateMonthlyPL(scenario, mockBusiness, 1, []);
    // 2500 users / 1000 ratio = 2.5 -> ceil -> 3 employees.
    // 3 employees * 1000/month = 3000.
    expect(result[0].personnelCosts).toBe(3000);
  });
});
