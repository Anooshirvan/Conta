import type { AssetItem } from '../types';

const MONTHS_IN_YEAR = 12;
const ITALIAN_FISCAL_DEPRECIATION_RATES: Record<AssetItem['category'], number> = {
  computer: 0.2, // DM 31/12/1988 ATECO coefficients
  machinery: 0.125, // DM 31/12/1988 ATECO coefficients
  furniture: 0.12, // DM 31/12/1988 ATECO coefficients
  vehicle: 0.2, // DM 31/12/1988 ATECO coefficients
  intangible: 0.5, // DM 31/12/1988 ATECO coefficients
  building: 0.03, // DM 31/12/1988 ATECO coefficients
  other: 0.15, // DM 31/12/1988 ATECO coefficients
};

export interface CapexResult {
  depreciation: number;
  capexCashOut: number;
  nbvByAsset: Map<string, number>;
  apCarriedForward: { p30: number; p60: number; p90: number };
}

export function computeCapex(assets: AssetItem[], month: number): CapexResult {
  let depreciation = 0;
  let capexCashOut = 0;
  let apP30 = 0;
  let apP60 = 0;
  let apP90 = 0;
  const nbvByAsset = new Map<string, number>();

  assets.forEach((asset) => {
    let annualDepreciation = 0;
    if (asset.depreciationMethod === 'straight-line') {
      const depreciableBase = Math.max(0, asset.purchaseCost - asset.residualValue);
      annualDepreciation = depreciableBase / asset.usefulLifeYears;
    } else if (asset.depreciationMethod === 'fiscal-IT') {
      annualDepreciation = asset.purchaseCost * ITALIAN_FISCAL_DEPRECIATION_RATES[asset.category];
    } else {
      annualDepreciation = asset.purchaseCost * (asset.manualAnnualRate ?? 0);
    }
    const monthlyDepreciation = annualDepreciation / MONTHS_IN_YEAR;

    if (month === asset.purchaseMonth) {
      capexCashOut += asset.purchaseCost * asset.paymentTerms.p0;
      apP30 += asset.purchaseCost * asset.paymentTerms.p30;
      apP60 += asset.purchaseCost * asset.paymentTerms.p60;
      apP90 += asset.purchaseCost * asset.paymentTerms.p90;
    }

    const elapsedDepMonths = Math.max(0, month - asset.purchaseMonth);
    const grossDep = elapsedDepMonths * monthlyDepreciation;
    const maxDep = Math.max(0, asset.purchaseCost - asset.residualValue);
    const cappedDep = Math.min(grossDep, maxDep);

    if (month > asset.purchaseMonth && cappedDep < maxDep + Number.EPSILON) {
      depreciation += Math.min(monthlyDepreciation, Math.max(0, maxDep - (elapsedDepMonths - 1) * monthlyDepreciation));
    }

    nbvByAsset.set(asset.id, Math.max(asset.residualValue, asset.purchaseCost - cappedDep));
  });

  return {
    depreciation,
    capexCashOut,
    nbvByAsset,
    apCarriedForward: { p30: apP30, p60: apP60, p90: apP90 },
  };
}
