import { expect, test, describe } from "bun:test";
import { generateRevenueFromDrivers } from "./driverEngine.js";
import { RevenueStream } from "./types.js";

describe("Driver Engine", () => {
  test("should correctly calculate Users revenue based on active users, churn, and price", () => {
    const stream: RevenueStream = {
      id: "users-1",
      name: "SaaS App Users",
      type: "generated",
      calculationSource: "drivers",
      modelType: "users",
      vatRate: 22,
      paymentTerms: { p0: 100, p30: 0, p60: 0, p90: 0 },
      drivers: {
        model: "users",
        startingUsers: 100,
        monthlyNewUsers: 50,
        churnRate: 10,
        pricePerUser: 10
      }
    };

    const streams = generateRevenueFromDrivers([stream], 1);
    const result = streams[0];

    expect(result.monthlyRevenue).toBeDefined();

    // Month 0: 100 * 0.9 + 50 = 140 users = 1400 MRR
    expect(result.monthlyRevenue![0]).toBe(1400);

    // Month 1: 140 * 0.9 + 50 = 126 + 50 = 176 users = 1760 MRR
    expect(result.monthlyRevenue![1]).toBe(1760);
  });

  test("should correctly calculate Traffic revenue based on traffic, conversion, and AOV", () => {
    const stream: RevenueStream = {
      id: "traffic-1",
      name: "Traffic Store",
      type: "generated",
      calculationSource: "drivers",
      modelType: "traffic",
      vatRate: 22,
      paymentTerms: { p0: 100, p30: 0, p60: 0, p90: 0 },
      drivers: {
        model: "traffic",
        monthlyTraffic: 1000,
        conversionRate: 5,
        averageOrderValue: 50
      }
    };

    const streams = generateRevenueFromDrivers([stream], 1);
    const result = streams[0];

    expect(result.monthlyRevenue).toBeDefined();
    // Month 0: 1000 * 5% = 50 orders * 50 AOV = 2500
    expect(result.monthlyRevenue![0]).toBe(2500);
  });

  test("should correctly calculate Transactions revenue based on volume and take rate", () => {
    const stream: RevenueStream = {
      id: "transactions-1",
      name: "Marketplace",
      type: "generated",
      calculationSource: "drivers",
      modelType: "transactions",
      vatRate: 22,
      paymentTerms: { p0: 100, p30: 0, p60: 0, p90: 0 },
      drivers: {
        model: "transactions",
        monthlyTransactions: 500,
        averageTransactionValue: 100,
        takeRate: 10
      }
    };

    const streams = generateRevenueFromDrivers([stream], 1);
    const result = streams[0];

    expect(result.monthlyRevenue).toBeDefined();
    // Month 0: 500 * 100 = 50000 GMV * 10% = 5000
    expect(result.monthlyRevenue![0]).toBe(5000);
  });

  test("should correctly calculate Clients revenue based on retention and contract value", () => {
    const stream: RevenueStream = {
      id: "clients-1",
      name: "Agency",
      type: "generated",
      calculationSource: "drivers",
      modelType: "clients",
      vatRate: 22,
      paymentTerms: { p0: 100, p30: 0, p60: 0, p90: 0 },
      drivers: {
        model: "clients",
        startingClients: 10,
        newClientsPerMonth: 2,
        retentionRate: 90,
        averageContractValue: 1000
      }
    };

    const streams = generateRevenueFromDrivers([stream], 1);
    const result = streams[0];

    expect(result.monthlyRevenue).toBeDefined();
    // Month 0: 10 * 10% churn = 1 lost = 9 retained + 2 new = 11 clients * 1000 = 11000
    expect(result.monthlyRevenue![0]).toBe(11000);
  });

  test("should correctly calculate Units revenue based on units and price", () => {
    const stream: RevenueStream = {
      id: "units-1",
      name: "Hardware",
      type: "generated",
      calculationSource: "drivers",
      modelType: "units",
      vatRate: 22,
      paymentTerms: { p0: 100, p30: 0, p60: 0, p90: 0 },
      drivers: {
        model: "units",
        unitsSoldPerMonth: 100,
        unitPrice: 200
      }
    };

    const streams = generateRevenueFromDrivers([stream], 1);
    const result = streams[0];

    expect(result.monthlyRevenue).toBeDefined();
    // Month 0: 100 * 200 = 20000
    expect(result.monthlyRevenue![0]).toBe(20000);
  });

  test("should correctly calculate Capacity revenue based on capacity, util, and price", () => {
    const stream: RevenueStream = {
      id: "capacity-1",
      name: "Restaurant",
      type: "generated",
      calculationSource: "drivers",
      modelType: "capacity",
      vatRate: 22,
      paymentTerms: { p0: 100, p30: 0, p60: 0, p90: 0 },
      drivers: {
        model: "capacity",
        capacity: 1000,
        utilizationRate: 50,
        price: 30
      }
    };

    const streams = generateRevenueFromDrivers([stream], 1);
    const result = streams[0];

    expect(result.monthlyRevenue).toBeDefined();
    // Month 0: 1000 * 50% = 500 utilized * 30 = 15000
    expect(result.monthlyRevenue![0]).toBe(15000);
  });

  test("should correctly calculate legacy SaaS revenue based on active users and churn", () => {
    const stream: RevenueStream = {
      id: "legacy-1",
      name: "Legacy SaaS App",
      type: "generated",
      calculationSource: "drivers",
      modelType: "saas",
      vatRate: 22,
      paymentTerms: { p0: 100, p30: 0, p60: 0, p90: 0 },
      drivers: {
        model: "saas",
        monthlyNewUsers: 100,
        churnRate: 10,
        plans: [
          { name: "Basic", price: 10, share: 100 }
        ]
      }
    };

    const streams = generateRevenueFromDrivers([stream], 1);
    const result = streams[0];

    expect(result.monthlyRevenue).toBeDefined();
    expect(result.monthlyRevenue![0]).toBe(1000);
    expect(result.monthlyRevenue![1]).toBe(1900);
    expect(result.monthlyRevenue![2]).toBe(2710);
  });

  test("should correctly calculate legacy Ecommerce revenue based on traffic, conversion, AOV", () => {
    const stream: RevenueStream = {
      id: "legacy-2",
      name: "Legacy Online Store",
      type: "generated",
      calculationSource: "drivers",
      modelType: "ecommerce",
      vatRate: 22,
      paymentTerms: { p0: 100, p30: 0, p60: 0, p90: 0 },
      drivers: {
        model: "ecommerce",
        monthlyTraffic: 1000,
        conversionRate: 5,
        averageOrderValue: 50
      }
    };

    const streams = generateRevenueFromDrivers([stream], 1);
    const result = streams[0];

    expect(result.monthlyRevenue).toBeDefined();
    expect(result.monthlyRevenue![0]).toBe(2500);
  });

  test("should not modify manual streams", () => {
    const stream: RevenueStream = {
      id: "manual-3",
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