import {
  RevenueStream,
  SaaSDrivers,
  EcommerceDrivers,
  UsersDrivers,
  TrafficDrivers,
  TransactionsDrivers,
  ClientsDrivers,
  UnitsDrivers,
  CapacityDrivers
} from './types.js';

export function calculateUsersRevenue(stream: RevenueStream, projectionYears: number): RevenueStream {
  if (!stream.drivers || stream.drivers.model !== 'users') return stream;
  const drivers: UsersDrivers = stream.drivers;

  const totalMonths = projectionYears * 12;
  const monthlyRevenue = new Array(totalMonths).fill(0);
  const yearlyRevenue = new Array(projectionYears).fill(0);

  let activeUsers = drivers.startingUsers || 0;
  let currentMonthlyNewUsers = drivers.monthlyNewUsers || 0;
  const churnRate = (drivers.churnRate || 0) / 100;
  const pricePerUser = drivers.pricePerUser || 0;
  const annualGrowthRate = (drivers.annualGrowthRate || 0) / 100;

  for (let month = 0; month < totalMonths; month++) {
    if (month > 0 && month % 12 === 0) {
      currentMonthlyNewUsers = currentMonthlyNewUsers * (1 + annualGrowthRate);
    }

    const churnedUsers = activeUsers * churnRate;
    activeUsers = Math.max(0, activeUsers - churnedUsers);
    activeUsers += currentMonthlyNewUsers;

    const currentMonthRevenue = activeUsers * pricePerUser;

    monthlyRevenue[month] = currentMonthRevenue;
    const yearIndex = Math.floor(month / 12);
    yearlyRevenue[yearIndex] += currentMonthRevenue;
  }

  return { ...stream, monthlyRevenue, yearlyRevenue };
}

export function calculateTrafficRevenue(stream: RevenueStream, projectionYears: number): RevenueStream {
  if (!stream.drivers || stream.drivers.model !== 'traffic') return stream;
  const drivers: TrafficDrivers = stream.drivers;

  const totalMonths = projectionYears * 12;
  const monthlyRevenue = new Array(totalMonths).fill(0);
  const yearlyRevenue = new Array(projectionYears).fill(0);

  let currentTraffic = drivers.monthlyTraffic || 0;
  const conversionRate = (drivers.conversionRate || 0) / 100;
  const aov = drivers.averageOrderValue || 0;
  const annualGrowthRate = (drivers.annualGrowthRate || 0) / 100;

  for (let month = 0; month < totalMonths; month++) {
    if (month > 0 && month % 12 === 0) {
      currentTraffic = currentTraffic * (1 + annualGrowthRate);
    }

    const orders = currentTraffic * conversionRate;
    const revenue = orders * aov;

    monthlyRevenue[month] = revenue;
    const yearIndex = Math.floor(month / 12);
    yearlyRevenue[yearIndex] += revenue;
  }

  return { ...stream, monthlyRevenue, yearlyRevenue };
}

export function calculateTransactionsRevenue(stream: RevenueStream, projectionYears: number): RevenueStream {
  if (!stream.drivers || stream.drivers.model !== 'transactions') return stream;
  const drivers: TransactionsDrivers = stream.drivers;

  const totalMonths = projectionYears * 12;
  const monthlyRevenue = new Array(totalMonths).fill(0);
  const yearlyRevenue = new Array(projectionYears).fill(0);

  let transactions = drivers.monthlyTransactions || 0;
  const averageTransactionValue = drivers.averageTransactionValue || 0;
  const takeRate = (drivers.takeRate || 0) / 100;
  const annualGrowthRate = (drivers.annualGrowthRate || 0) / 100;

  for (let month = 0; month < totalMonths; month++) {
    if (month > 0 && month % 12 === 0) {
      transactions = transactions * (1 + annualGrowthRate);
    }

    const revenue = transactions * averageTransactionValue * takeRate;

    monthlyRevenue[month] = revenue;
    const yearIndex = Math.floor(month / 12);
    yearlyRevenue[yearIndex] += revenue;
  }

  return { ...stream, monthlyRevenue, yearlyRevenue };
}

export function calculateClientsRevenue(stream: RevenueStream, projectionYears: number): RevenueStream {
  if (!stream.drivers || stream.drivers.model !== 'clients') return stream;
  const drivers: ClientsDrivers = stream.drivers;

  const totalMonths = projectionYears * 12;
  const monthlyRevenue = new Array(totalMonths).fill(0);
  const yearlyRevenue = new Array(projectionYears).fill(0);

  let activeClients = drivers.startingClients || 0;
  let newClients = drivers.newClientsPerMonth || 0;
  const retentionRate = (drivers.retentionRate || 0) / 100;
  const averageContractValue = drivers.averageContractValue || 0;
  const annualGrowthRate = (drivers.annualGrowthRate || 0) / 100;

  for (let month = 0; month < totalMonths; month++) {
    if (month > 0 && month % 12 === 0) {
      newClients = newClients * (1 + annualGrowthRate);
    }

    // Retention means: how many of previous month's clients stay?
    const churnRate = 1 - retentionRate;
    const churnedClients = activeClients * churnRate;
    activeClients = Math.max(0, activeClients - churnedClients);
    activeClients += newClients;

    const revenue = activeClients * averageContractValue;

    monthlyRevenue[month] = revenue;
    const yearIndex = Math.floor(month / 12);
    yearlyRevenue[yearIndex] += revenue;
  }

  return { ...stream, monthlyRevenue, yearlyRevenue };
}

export function calculateUnitsRevenue(stream: RevenueStream, projectionYears: number): RevenueStream {
  if (!stream.drivers || stream.drivers.model !== 'units') return stream;
  const drivers: UnitsDrivers = stream.drivers;

  const totalMonths = projectionYears * 12;
  const monthlyRevenue = new Array(totalMonths).fill(0);
  const yearlyRevenue = new Array(projectionYears).fill(0);

  let units = drivers.unitsSoldPerMonth || 0;
  const unitPrice = drivers.unitPrice || 0;
  const annualGrowthRate = (drivers.annualGrowthRate || 0) / 100;

  for (let month = 0; month < totalMonths; month++) {
    if (month > 0 && month % 12 === 0) {
      units = units * (1 + annualGrowthRate);
    }

    const revenue = units * unitPrice;

    monthlyRevenue[month] = revenue;
    const yearIndex = Math.floor(month / 12);
    yearlyRevenue[yearIndex] += revenue;
  }

  return { ...stream, monthlyRevenue, yearlyRevenue };
}

export function calculateCapacityRevenue(stream: RevenueStream, projectionYears: number): RevenueStream {
  if (!stream.drivers || stream.drivers.model !== 'capacity') return stream;
  const drivers: CapacityDrivers = stream.drivers;

  const totalMonths = projectionYears * 12;
  const monthlyRevenue = new Array(totalMonths).fill(0);
  const yearlyRevenue = new Array(projectionYears).fill(0);

  const capacity = drivers.capacity || 0;
  let utilizationRate = (drivers.utilizationRate || 0) / 100;
  const price = drivers.price || 0;
  const annualGrowthRate = (drivers.annualGrowthRate || 0) / 100;

  for (let month = 0; month < totalMonths; month++) {
    // Applying growth rate to overall revenue generation capability for simplicity
    const currentGrowthMultiplier = Math.pow(1 + annualGrowthRate, Math.floor(month / 12));
    const revenue = capacity * utilizationRate * price * currentGrowthMultiplier;

    monthlyRevenue[month] = revenue;
    const yearIndex = Math.floor(month / 12);
    yearlyRevenue[yearIndex] += revenue;
  }

  return { ...stream, monthlyRevenue, yearlyRevenue };
}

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

  const plans = drivers.plans || [];
  const activeUsersPerPlan = plans.map(() => 0);

  for (let month = 0; month < totalMonths; month++) {
    let currentMonthRevenue = 0;

    if (month > 0 && month % 12 === 0) {
      currentMonthlyNewUsers = currentMonthlyNewUsers * (1 + annualGrowthRate);
    }

    for (let p = 0; p < plans.length; p++) {
      const plan = plans[p];
      const churnedUsers = activeUsersPerPlan[p] * churnRate;
      activeUsersPerPlan[p] = Math.max(0, activeUsersPerPlan[p] - churnedUsers);
      const newUsersForPlan = currentMonthlyNewUsers * (plan.share / 100);
      activeUsersPerPlan[p] += newUsersForPlan;
      currentMonthRevenue += activeUsersPerPlan[p] * plan.price;
    }

    monthlyRevenue[month] = currentMonthRevenue;
    const yearIndex = Math.floor(month / 12);
    yearlyRevenue[yearIndex] += currentMonthRevenue;
  }

  return { ...stream, monthlyRevenue, yearlyRevenue };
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
    if (month > 0 && month % 12 === 0) {
      currentTraffic = currentTraffic * (1 + annualGrowthRate);
    }

    const orders = currentTraffic * conversionRate;
    const revenue = orders * aov;

    monthlyRevenue[month] = revenue;
    const yearIndex = Math.floor(month / 12);
    yearlyRevenue[yearIndex] += revenue;
  }

  return { ...stream, monthlyRevenue, yearlyRevenue };
}

/**
 * Main calculation layer to process all revenue streams.
 */
export function generateRevenueFromDrivers(
  streams: RevenueStream[],
  projectionYears: number
): RevenueStream[] {
  return streams.map(stream => {
    if (stream.calculationSource !== 'drivers' || !stream.drivers) {
      return stream;
    }

    switch (stream.drivers.model) {
      case 'users':
        return calculateUsersRevenue(stream, projectionYears);
      case 'traffic':
        return calculateTrafficRevenue(stream, projectionYears);
      case 'transactions':
        return calculateTransactionsRevenue(stream, projectionYears);
      case 'clients':
        return calculateClientsRevenue(stream, projectionYears);
      case 'units':
        return calculateUnitsRevenue(stream, projectionYears);
      case 'capacity':
        return calculateCapacityRevenue(stream, projectionYears);
      case 'saas':
        return calculateSaaSRevenue(stream, projectionYears);
      case 'ecommerce':
        return calculateEcommerceRevenue(stream, projectionYears);
      default:
        return stream;
    }
  });
}
