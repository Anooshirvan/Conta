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
import {
  DriverModel,
  SaaSDriversExtended,
  EcommerceDriversExtended,
  MarketplaceDriversExtended,
  ServicesDriversExtended,
  ManufacturingDriversExtended,
  RestaurantDriversExtended,
  RevenueStreamExtended
} from './types-extended.js';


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

interface UserCohort {
  startMonth: number;
  users: number;
}

export function calculateSaaSExtendedRevenue(stream: RevenueStreamExtended, projectionYears: number): RevenueStreamExtended {
  if (!stream.drivers || stream.drivers.model !== 'saas') return stream;
  const drivers: SaaSDriversExtended = stream.drivers as SaaSDriversExtended;

  const totalMonths = projectionYears * 12;
  const monthlyRevenue = new Array(totalMonths).fill(0);
  const yearlyRevenue = new Array(projectionYears).fill(0);

  // Track metrics for downstream calculations (e.g. CAC)
  const monthlyNewUsersArr = new Array(totalMonths).fill(0);
  const monthlyActiveUsersArr = new Array(totalMonths).fill(0);

  let currentMonthlyNewUsers = drivers.newUsersPerMonth || 0;
  const annualGrowthRate = (stream.growthRate || 0) / 100;

  const cohorts: UserCohort[] = [];

  // Add initial cohort
  if (drivers.initialUsers > 0) {
    cohorts.push({ startMonth: -1, users: drivers.initialUsers });
  }

  const plans = drivers.planDistribution || [];
  let avgPrice = drivers.subscriptionPrice || 0;

  if (plans.length > 0) {
    avgPrice = plans.reduce((sum, plan) => sum + (plan.price * (plan.share / 100)), 0);
  }

  for (let month = 0; month < totalMonths; month++) {
    let currentMonthRevenue = 0;

    if (month > 0 && month % 12 === 0) {
      currentMonthlyNewUsers = currentMonthlyNewUsers * (1 + annualGrowthRate);
    }

    // Traffic funnel overrides simple new users if defined
    let newUsersThisMonth = currentMonthlyNewUsers;
    if (drivers.traffic && drivers.signupConversion) {
      let traffic = drivers.traffic * Math.pow(1 + annualGrowthRate, Math.floor(month / 12));
      let signups = traffic * (drivers.signupConversion / 100);
      if (drivers.trialConversionRate) {
        newUsersThisMonth = signups * (drivers.trialConversionRate / 100);
      } else {
        newUsersThisMonth = signups;
      }
    }

    // Apply seasonality
    if (drivers.seasonalityMultiplier && drivers.seasonalityMultiplier.length === 12) {
      const monthIndex = month % 12;
      newUsersThisMonth *= drivers.seasonalityMultiplier[monthIndex];
    }

    cohorts.push({ startMonth: month, users: newUsersThisMonth });
    monthlyNewUsersArr[month] = newUsersThisMonth;

    let activeUsersThisMonth = 0;

    for (const cohort of cohorts) {
      let age = month - cohort.startMonth;
      if (cohort.startMonth === -1) {
          age = month; // initial users age
      }

      let retainedUsers = cohort.users;
      if (drivers.retentionCurve && drivers.retentionCurve.length > 0) {
        const retentionIndex = Math.min(age, drivers.retentionCurve.length - 1);
        retainedUsers = cohort.users * drivers.retentionCurve[retentionIndex];
      } else if (drivers.churnRate !== undefined) {
        // Fallback to simple churn
        retainedUsers = cohort.users * Math.pow(1 - (drivers.churnRate / 100), age);
      }
      activeUsersThisMonth += retainedUsers;
    }

    monthlyActiveUsersArr[month] = activeUsersThisMonth;
    currentMonthRevenue = activeUsersThisMonth * avgPrice;

    monthlyRevenue[month] = currentMonthRevenue;
    const yearIndex = Math.floor(month / 12);
    yearlyRevenue[yearIndex] += currentMonthRevenue;
  }

  return { ...stream, monthlyRevenue, yearlyRevenue, metrics: { monthlyNewUsers: monthlyNewUsersArr, monthlyActiveUsers: monthlyActiveUsersArr } } as any;
}

export function calculateEcommerceExtendedRevenue(stream: RevenueStreamExtended, projectionYears: number): RevenueStreamExtended {
  if (!stream.drivers || stream.drivers.model !== 'ecommerce') return stream;
  const drivers: EcommerceDriversExtended = stream.drivers as EcommerceDriversExtended;

  const totalMonths = projectionYears * 12;
  const monthlyRevenue = new Array(totalMonths).fill(0);
  const yearlyRevenue = new Array(projectionYears).fill(0);

  const monthlyOrdersArr = new Array(totalMonths).fill(0);

  let currentTraffic = drivers.traffic || 0;
  const conversionRate = (drivers.conversionRate || 0) / 100;
  const aov = drivers.averageOrderValue || 0;
  const returnRate = (drivers.returnRate || 0) / 100;
  const ordersPerCustomer = drivers.ordersPerCustomer || 1;
  const annualGrowthRate = (stream.growthRate || 0) / 100;

  for (let month = 0; month < totalMonths; month++) {
    if (month > 0 && month % 12 === 0) {
      currentTraffic = currentTraffic * (1 + annualGrowthRate);
    }

    let activeTraffic = currentTraffic;
    if (drivers.seasonalityMultiplier && drivers.seasonalityMultiplier.length === 12) {
      activeTraffic *= drivers.seasonalityMultiplier[month % 12];
    }

    const baseOrders = activeTraffic * conversionRate * ordersPerCustomer;
    const netOrders = baseOrders * (1 - returnRate);
    monthlyOrdersArr[month] = netOrders;

    const revenue = netOrders * aov;

    monthlyRevenue[month] = revenue;
    const yearIndex = Math.floor(month / 12);
    yearlyRevenue[yearIndex] += revenue;
  }

  return { ...stream, monthlyRevenue, yearlyRevenue, metrics: { monthlyOrders: monthlyOrdersArr } } as any;
}

export function calculateMarketplaceRevenue(stream: RevenueStreamExtended, projectionYears: number): RevenueStreamExtended {
  if (!stream.drivers || stream.drivers.model !== 'marketplace') return stream;
  const drivers: MarketplaceDriversExtended = stream.drivers as MarketplaceDriversExtended;

  const totalMonths = projectionYears * 12;
  const monthlyRevenue = new Array(totalMonths).fill(0);
  const yearlyRevenue = new Array(projectionYears).fill(0);

  const monthlyGmvArr = new Array(totalMonths).fill(0);
  const monthlyTransactionsArr = new Array(totalMonths).fill(0);

  let sellerCount = drivers.sellerCount || 0;
  let buyerCount = drivers.buyerCount || 0;
  const transactionsPerUser = drivers.transactionsPerUser || 0;
  const averageTransactionValue = drivers.averageTransactionValue || 0;
  const takeRate = (drivers.takeRate || 0) / 100;
  const annualGrowthRate = (stream.growthRate || 0) / 100;

  for (let month = 0; month < totalMonths; month++) {
    if (month > 0 && month % 12 === 0) {
      sellerCount = sellerCount * (1 + annualGrowthRate);
      buyerCount = buyerCount * (1 + annualGrowthRate);
    }

    let activeBuyers = buyerCount;
    if (drivers.seasonalityMultiplier && drivers.seasonalityMultiplier.length === 12) {
      activeBuyers *= drivers.seasonalityMultiplier[month % 12];
    }

    const transactions = activeBuyers * transactionsPerUser;
    monthlyTransactionsArr[month] = transactions;

    const gmv = transactions * averageTransactionValue;
    monthlyGmvArr[month] = gmv;

    const revenue = gmv * takeRate;

    monthlyRevenue[month] = revenue;
    const yearIndex = Math.floor(month / 12);
    yearlyRevenue[yearIndex] += revenue;
  }

  return { ...stream, monthlyRevenue, yearlyRevenue, metrics: { monthlyGmv: monthlyGmvArr, monthlyTransactions: monthlyTransactionsArr } } as any;
}

export function calculateServicesRevenue(stream: RevenueStreamExtended, projectionYears: number): RevenueStreamExtended {
  if (!stream.drivers || stream.drivers.model !== 'services') return stream;
  const drivers: ServicesDriversExtended = stream.drivers as ServicesDriversExtended;

  const totalMonths = projectionYears * 12;
  const monthlyRevenue = new Array(totalMonths).fill(0);
  const yearlyRevenue = new Array(projectionYears).fill(0);

  let billableHours = drivers.billableHours || 0;
  const utilizationRate = (drivers.utilizationRate || 0) / 100;
  const billableRate = drivers.billableRate || 0;
  const annualGrowthRate = (stream.growthRate || 0) / 100;

  for (let month = 0; month < totalMonths; month++) {
    if (month > 0 && month % 12 === 0) {
      billableHours = billableHours * (1 + annualGrowthRate);
    }

    let activeHours = billableHours;
    if (drivers.seasonalityMultiplier && drivers.seasonalityMultiplier.length === 12) {
      activeHours *= drivers.seasonalityMultiplier[month % 12];
    }

    const revenue = activeHours * utilizationRate * billableRate;

    monthlyRevenue[month] = revenue;
    const yearIndex = Math.floor(month / 12);
    yearlyRevenue[yearIndex] += revenue;
  }

  return { ...stream, monthlyRevenue, yearlyRevenue } as any;
}

export function calculateManufacturingRevenue(stream: RevenueStreamExtended, projectionYears: number): RevenueStreamExtended {
  if (!stream.drivers || stream.drivers.model !== 'manufacturing') return stream;
  const drivers: ManufacturingDriversExtended = stream.drivers as ManufacturingDriversExtended;

  const totalMonths = projectionYears * 12;
  const monthlyRevenue = new Array(totalMonths).fill(0);
  const yearlyRevenue = new Array(projectionYears).fill(0);

  const monthlyUnitsProducedArr = new Array(totalMonths).fill(0);

  let unitsProduced = drivers.unitsProduced || 0;
  let unitsSold = drivers.unitsSold || 0;
  const unitPrice = drivers.unitPrice || 0;
  const annualGrowthRate = (stream.growthRate || 0) / 100;

  // Optional capacity constraints
  const machines = drivers.machines || 0;
  const unitsPerMachine = drivers.unitsPerMachine || 0;
  const hoursPerDay = drivers.hoursPerDay || 0;
  const daysPerMonth = drivers.daysPerMonth || 0;
  const capacityUtilization = (drivers.capacityUtilization || 100) / 100;

  let maxCapacity = Infinity;
  if (machines > 0 && unitsPerMachine > 0 && hoursPerDay > 0 && daysPerMonth > 0) {
     maxCapacity = machines * unitsPerMachine * hoursPerDay * daysPerMonth * capacityUtilization;
  }

  for (let month = 0; month < totalMonths; month++) {
    if (month > 0 && month % 12 === 0) {
      unitsProduced = unitsProduced * (1 + annualGrowthRate);
      unitsSold = unitsSold * (1 + annualGrowthRate);
    }

    let activeUnitsSold = unitsSold;
    if (drivers.seasonalityMultiplier && drivers.seasonalityMultiplier.length === 12) {
      activeUnitsSold *= drivers.seasonalityMultiplier[month % 12];
    }

    const actualUnitsProduced = Math.min(unitsProduced, maxCapacity);
    const actualUnitsSold = Math.min(activeUnitsSold, actualUnitsProduced); // Can't sell more than produced (ignoring inventory for now)

    monthlyUnitsProducedArr[month] = actualUnitsProduced;

    const revenue = actualUnitsSold * unitPrice;

    monthlyRevenue[month] = revenue;
    const yearIndex = Math.floor(month / 12);
    yearlyRevenue[yearIndex] += revenue;
  }

  return { ...stream, monthlyRevenue, yearlyRevenue, metrics: { monthlyUnitsProduced: monthlyUnitsProducedArr } } as any;
}

export function calculateRestaurantRevenue(stream: RevenueStreamExtended, projectionYears: number): RevenueStreamExtended {
  if (!stream.drivers || stream.drivers.model !== 'restaurant') return stream;
  const drivers: RestaurantDriversExtended = stream.drivers as RestaurantDriversExtended;

  const totalMonths = projectionYears * 12;
  const monthlyRevenue = new Array(totalMonths).fill(0);
  const yearlyRevenue = new Array(projectionYears).fill(0);

  const seats = drivers.seats || 0;
  const tableTurnover = drivers.tableTurnover || 0;
  let daysOpen = drivers.daysOpen || 0;
  const averageTicket = drivers.averageTicket || 0;
  let coversPerDay = drivers.coversPerDay || (seats * tableTurnover);
  const annualGrowthRate = (stream.growthRate || 0) / 100;

  const maxCoversPerDay = seats * tableTurnover;

  for (let month = 0; month < totalMonths; month++) {
    if (month > 0 && month % 12 === 0) {
      coversPerDay = coversPerDay * (1 + annualGrowthRate);
    }

    let activeCovers = coversPerDay;
    if (drivers.seasonalityMultiplier && drivers.seasonalityMultiplier.length === 12) {
      activeCovers *= drivers.seasonalityMultiplier[month % 12];
    }

    // Capacity constraint
    activeCovers = Math.min(activeCovers, maxCoversPerDay);

    const revenue = activeCovers * daysOpen * averageTicket;

    monthlyRevenue[month] = revenue;
    const yearIndex = Math.floor(month / 12);
    yearlyRevenue[yearIndex] += revenue;
  }

  return { ...stream, monthlyRevenue, yearlyRevenue } as any;
}
export function generateRevenueFromDrivers(
  streams: RevenueStream[],
  projectionYears: number
): RevenueStream[] {
  return streams.map(stream => {
    if (stream.calculationSource !== 'drivers' && !stream.drivers) {
      return stream;
    }

    const driverModel = stream.drivers?.model;

    switch (driverModel) {
      case 'users':
        return calculateUsersRevenue(stream as RevenueStream, projectionYears);
      case 'traffic':
        return calculateTrafficRevenue(stream as RevenueStream, projectionYears);
      case 'transactions':
        return calculateTransactionsRevenue(stream as RevenueStream, projectionYears);
      case 'clients':
        return calculateClientsRevenue(stream as RevenueStream, projectionYears);
      case 'units':
        return calculateUnitsRevenue(stream as RevenueStream, projectionYears);
      case 'capacity':
        return calculateCapacityRevenue(stream as RevenueStream, projectionYears);
      case 'saas':
        // If it looks like extended drivers
        if ('initialUsers' in stream.drivers!) {
            return calculateSaaSExtendedRevenue(stream as unknown as RevenueStreamExtended, projectionYears) as any;
        }
        return calculateSaaSRevenue(stream as RevenueStream, projectionYears);
      case 'ecommerce':
        if ('traffic' in stream.drivers!) {
            return calculateEcommerceExtendedRevenue(stream as unknown as RevenueStreamExtended, projectionYears) as any;
        }
        return calculateEcommerceRevenue(stream as RevenueStream, projectionYears);
      case 'marketplace':
        return calculateMarketplaceRevenue(stream as unknown as RevenueStreamExtended, projectionYears) as any;
      case 'services':
        return calculateServicesRevenue(stream as unknown as RevenueStreamExtended, projectionYears) as any;
      case 'manufacturing':
        return calculateManufacturingRevenue(stream as unknown as RevenueStreamExtended, projectionYears) as any;
      case 'restaurant':
        return calculateRestaurantRevenue(stream as unknown as RevenueStreamExtended, projectionYears) as any;
      default:
        return stream;
    }
  });
}


export function applyScenarioOverrides(scenario: any): any {
  if (!scenario?.driverOverrides) return scenario;

  const overrides = scenario.driverOverrides;

  // Create a deep copy to avoid mutating original state
  const newScenario = JSON.parse(JSON.stringify(scenario));

  // Apply overrides to revenue streams and drivers
  if (newScenario.revenueStreams) {
      newScenario.revenueStreams = newScenario.revenueStreams.map((stream: any) => {
          let updatedStream = { ...stream };

          if (overrides.growthRate !== undefined && overrides.growthRate !== null) {
             updatedStream.growthRate = overrides.growthRate;
          }

          if (updatedStream.drivers) {
             if (overrides.churnRate !== undefined && overrides.churnRate !== null) {
                 updatedStream.drivers.churnRate = overrides.churnRate;
             }
             if (overrides.traffic !== undefined && overrides.traffic !== null) {
                 updatedStream.drivers.traffic = overrides.traffic;
                 updatedStream.drivers.monthlyTraffic = overrides.traffic; // Legacy
             }
             if (overrides.conversionRate !== undefined && overrides.conversionRate !== null) {
                 updatedStream.drivers.conversionRate = overrides.conversionRate;
                 updatedStream.drivers.signupConversion = overrides.conversionRate;
             }
             if (overrides.price !== undefined && overrides.price !== null) {
                 updatedStream.basePrice = overrides.price;
                 updatedStream.drivers.subscriptionPrice = overrides.price;
                 updatedStream.drivers.pricePerUser = overrides.price;
                 updatedStream.drivers.averageOrderValue = overrides.price;
                 updatedStream.drivers.unitPrice = overrides.price;
             }
          }
          return updatedStream;
      });
  }

  // Apply overrides to marketing costs
  if (newScenario.costs && overrides.marketingSpend !== undefined && overrides.marketingSpend !== null) {
      newScenario.costs = newScenario.costs.map((cost: any) => {
          if (cost.category && cost.category.toLowerCase() === 'marketing' && cost.frequency === 'monthly') {
             return { ...cost, amount: overrides.marketingSpend, unitCost: overrides.marketingSpend };
          }
          return cost;
      });
  }

  return newScenario;
}
