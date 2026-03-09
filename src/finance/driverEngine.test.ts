import { expect, test, describe } from "bun:test";
import { generateRevenueFromDrivers } from "./driverEngine.js";
import { RevenueStream } from "./types.js";

describe("Driver Engine", () => {
  test("should correctly calculate SaaS revenue based on active users and churn", () => {
    const stream: RevenueStream = {
      id: "1",
      name: "SaaS App",
      type: "generated",
      calculationSource: "drivers",
      modelType: "saas",
      vatRate: 22,
      paymentTerms: { p0: 100, p30: 0, p60: 0, p90: 0 },
      drivers: {
        model: "saas",
        monthlyNewUsers: 100,
        churnRate: 10, // 10%
        plans: [
          { name: "Basic", price: 10, share: 100 }
        ]
      }
    };

    const streams = generateRevenueFromDrivers([stream], 1);
    const result = streams[0];

    expect(result.monthlyRevenue).toBeDefined();

    // Month 0: 100 new users = 1000 MRR
    expect(result.monthlyRevenue![0]).toBe(1000);

    // Month 1: 100 * 0.9 = 90 retained + 100 new = 190 users = 1900 MRR
    expect(result.monthlyRevenue![1]).toBe(1900);

    // Month 2: 190 * 0.9 = 171 retained + 100 new = 271 users = 2710 MRR
    expect(result.monthlyRevenue![2]).toBe(2710);
  });

  test("should correctly calculate Ecommerce revenue based on traffic, conversion, AOV", () => {
    const stream: RevenueStream = {
      id: "2",
      name: "Online Store",
      type: "generated",
      calculationSource: "drivers",
      modelType: "ecommerce",
      vatRate: 22,
      paymentTerms: { p0: 100, p30: 0, p60: 0, p90: 0 },
      drivers: {
        model: "ecommerce",
        monthlyTraffic: 1000,
        conversionRate: 5, // 5%
        averageOrderValue: 50
      }
    };

    const streams = generateRevenueFromDrivers([stream], 1);
    const result = streams[0];

    expect(result.monthlyRevenue).toBeDefined();

    // 1000 traffic * 5% = 50 orders * $50 = $2500
    expect(result.monthlyRevenue![0]).toBe(2500);
  });

  test("should not modify manual streams", () => {
    const stream: RevenueStream = {
      id: "3",
      name: "Consulting",
      type: "manual",
      basePrice: 5000,
      growthRate: 0,
      churnRate: 0,
      vatRate: 22,
      paymentTerms: { p0: 100, p30: 0, p60: 0, p90: 0 }
    };

    const streams = generateRevenueFromDrivers([stream], 1);
    const result = streams[0];

    expect(result.monthlyRevenue).toBeUndefined();
    expect(result.basePrice).toBe(5000);
  });
});
