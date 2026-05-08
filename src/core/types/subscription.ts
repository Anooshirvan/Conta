export type SubscriptionTier = 'free' | 'starter' | 'pro' | 'business';

export interface TierGates {
  multipleScenarios: boolean;
  countrySelection: boolean;
  streamCount: number;
  seasonalityInputs: boolean;
  historicalAnchor: boolean;
  aiFieldSuggestions: boolean;
  aiBenchmarkValidation: boolean;
  partTimeFTE: boolean;
  fiscalDepreciation: boolean;
  excelExport: boolean;
  scenarioComparison: boolean;
  aiAdvisorChat: boolean;
  advancedValidation: boolean;
}

const proGates: TierGates = {
  multipleScenarios: true,
  countrySelection: true,
  streamCount: Number.POSITIVE_INFINITY,
  seasonalityInputs: true,
  historicalAnchor: true,
  aiFieldSuggestions: true,
  aiBenchmarkValidation: true,
  partTimeFTE: true,
  fiscalDepreciation: true,
  excelExport: true,
  scenarioComparison: true,
  aiAdvisorChat: true,
  advancedValidation: true,
};

export const TIER_GATES: Record<SubscriptionTier, TierGates> = {
  free: {
    multipleScenarios: false,
    countrySelection: false,
    streamCount: 2,
    seasonalityInputs: false,
    historicalAnchor: false,
    aiFieldSuggestions: true,
    aiBenchmarkValidation: false,
    partTimeFTE: false,
    fiscalDepreciation: false,
    excelExport: false,
    scenarioComparison: false,
    aiAdvisorChat: false,
    advancedValidation: false,
  },
  starter: {
    multipleScenarios: true,
    countrySelection: true,
    streamCount: 5,
    seasonalityInputs: false,
    historicalAnchor: true,
    aiFieldSuggestions: true,
    aiBenchmarkValidation: false,
    partTimeFTE: true,
    fiscalDepreciation: true,
    excelExport: true,
    scenarioComparison: false,
    aiAdvisorChat: false,
    advancedValidation: false,
  },
  pro: proGates,
  business: {
    ...proGates,
  },
};
