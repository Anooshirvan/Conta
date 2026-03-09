import { RevenueStream, SaaSDrivers, EcommerceDrivers } from './types.js';

/**
 * Calculates a standard array of monthly revenues (1 to totalMonths)
 * based on SaaS drivers: monthlyNewUsers, churnRate, and plan distribution.
 */
export function calculateSaaSRevenue(stream: RevenueStream, projectionYears: number): RevenueStream {
  if (!stream.drivers || stream.drivers.model !== 'saas') return stream;
  const drivers: SaaSDrivers = stream.drivers;

  const totalMonths = projectionYears * 12;
  const monthlyRevenue = new Array(totalMonths).fill(0);
  const yearlyRevenue = new Array(projectionYears).fill(0);

  let currentMonthlyNewUsers = drivers.monthlyNewUsers || 0;
  const churnRate = (drivers.churnRate || 0) / 100; // Convert percentage to decimal
  const annualGrowthRate = (drivers.annualGrowthRate || 0) / 100;

  // Create a tracking array for each cohort. A cohort is a group of users joining in a given month.
  // For simplicity in Phase 1, we track total active users in each plan.
  const plans = drivers.plans || [];

  // State: active users per plan
  const activeUsersPerPlan = plans.map(() => 0);

  for (let month = 0; month < totalMonths; month++) {
    let currentMonthRevenue = 0;

    if (month > 0 && month % 12 === 0) {
      currentMonthlyNewUsers = currentMonthlyNewUsers * (1 + annualGrowthRate);
    }

    for (let p = 0; p < plans.length; p++) {
      const plan = plans[p];

      // 1. Churn existing users first
      const churnedUsers = activeUsersPerPlan[p] * churnRate;
      activeUsersPerPlan[p] = Math.max(0, activeUsersPerPlan[p] - churnedUsers);

      // 2. Add new users for this month
      const newUsersForPlan = currentMonthlyNewUsers * (plan.share / 100);
      activeUsersPerPlan[p] += newUsersForPlan;

      // 3. Calculate MRR
      currentMonthRevenue += activeUsersPerPlan[p] * plan.price;
    }

    monthlyRevenue[month] = currentMonthRevenue;

    const yearIndex = Math.floor(month / 12);
    yearlyRevenue[yearIndex] += currentMonthRevenue;
  }

  return {
    ...stream,
    monthlyRevenue,
    yearlyRevenue
  };
}

/**
 * Calculates monthly revenue based on Ecommerce drivers:
 * monthlyTraffic, conversionRate, and averageOrderValue.
 */
export function calculateEcommerceRevenue(stream: RevenueStream, projectionYears: number): RevenueStream {
  if (!stream.drivers || stream.drivers.model !== 'ecommerce') return stream;
  const drivers: EcommerceDrivers = stream.drivers;

  const totalMonths = projectionYears * 12;
  const monthlyRevenue = new Array(totalMonths).fill(0);
  const yearlyRevenue = new Array(projectionYears).fill(0);

  let currentTraffic = drivers.monthlyTraffic || 0;
  const conversionRate = (drivers.conversionRate || 0) / 100;
  const aov = drivers.averageOrderValue || 0;
  const annualGrowthRate = (drivers.annualGrowthRate || 0) / 100;

  for (let month = 0; month < totalMonths; month++) {
    // Increase traffic annually if growth rate is provided
    if (month > 0 && month % 12 === 0) {
      currentTraffic = currentTraffic * (1 + annualGrowthRate);
    }

    const orders = currentTraffic * conversionRate;
    const revenue = orders * aov;

    monthlyRevenue[month] = revenue;

    const yearIndex = Math.floor(month / 12);
    yearlyRevenue[yearIndex] += revenue;
  }

  return {
    ...stream,
    monthlyRevenue,
    yearlyRevenue
  };
}

/**
 * Main calculation layer to process all revenue streams.
 * Leaves "manual" streams untouched (or they are processed by the existing P&L engine).
 * For "generated" driver-based streams, it calculates the monthly/yearly revenue arrays.
 */
export function generateRevenueFromDrivers(
  streams: RevenueStream[],
  projectionYears: number
): RevenueStream[] {
  return streams.map(stream => {
    // If not generated, pass it through completely untouched.
    if (stream.calculationSource !== 'drivers') {
      return stream;
    }

    if (stream.modelType === 'saas') {
      return calculateSaaSRevenue(stream, projectionYears);
    }

    if (stream.modelType === 'ecommerce') {
      return calculateEcommerceRevenue(stream, projectionYears);
    }

    // Fallback if type is not recognized but it was marked as driver
    return stream;
  });
}
