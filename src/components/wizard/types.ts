import { BusinessConfig, ScenarioData } from '../../finance/types';

export type StepStatusType = 'complete' | 'active' | 'incomplete' | 'warning' | 'error';

export interface StepStatus {
  status: StepStatusType;
  summary?: string;
}

export interface WizardData {
  business: BusinessConfig;
  scenarios: Record<string, ScenarioData>;
  activeScenarioId: string;
}
