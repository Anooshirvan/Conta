import {
  RevenueStream,
  UsersDrivers,
  TrafficDrivers,
  TransactionsDrivers,
  ClientsDrivers,
  UnitsDrivers,
  CapacityDrivers
} from './types.js';

export function calculateUsers(stream: RevenueStream, projectionYears: number): RevenueStream {
  if (!stream.drivers || stream.drivers.type !== 'users') return stream;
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

export function calculateTraffic(stream: RevenueStream, projectionYears: number): RevenueStream {
  if (!stream.drivers || stream.drivers.type !== 'traffic') return stream;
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

export function calculateTransactions(stream: RevenueStream, projectionYears: number): RevenueStream {
  if (!stream.drivers || stream.drivers.type !== 'transactions') return stream;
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

export function calculateClients(stream: RevenueStream, projectionYears: number): RevenueStream {
  if (!stream.drivers || stream.drivers.type !== 'clients') return stream;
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

export function calculateUnits(stream: RevenueStream, projectionYears: number): RevenueStream {
  if (!stream.drivers || stream.drivers.type !== 'units') return stream;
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

export function calculateCapacity(stream: RevenueStream, projectionYears: number): RevenueStream {
  if (!stream.drivers || stream.drivers.type !== 'capacity') return stream;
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

    switch (stream.drivers.type) {
      case 'users':
        return calculateUsers(stream, projectionYears);
      case 'traffic':
        return calculateTraffic(stream, projectionYears);
      case 'transactions':
        return calculateTransactions(stream, projectionYears);
      case 'clients':
        return calculateClients(stream, projectionYears);
      case 'units':
        return calculateUnits(stream, projectionYears);
      case 'capacity':
        return calculateCapacity(stream, projectionYears);
      default:
        return stream;
    }
  });
}
