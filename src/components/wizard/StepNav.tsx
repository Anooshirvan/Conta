import React from 'react';
import { Lock } from 'lucide-react';
import { ProgressStep } from '../ui/ProgressStep';
import { StepStatus } from './types';

interface StepNavProps {
  currentStep: number;
  onStepChange: (_step: number) => void;
  stepStatuses: StepStatus[];
  stepTitles: string[];
}

export function StepNav({ currentStep, onStepChange, stepStatuses, stepTitles }: StepNavProps) {
  return (
    <aside className="space-y-2">
      {stepTitles.map((title, index) => {
        const status = stepStatuses[index]?.status ?? (index === currentStep ? 'active' : 'incomplete');
        const summary = stepStatuses[index]?.summary;
        const isBlocked = index > currentStep + 1;
        const isClickable = !isBlocked && (index <= currentStep || status === 'complete' || status === 'active');

        return (
          <div key={title} className="relative">
            <ProgressStep
              stepNumber={index}
              title={title}
              subtitle={summary}
              status={index === currentStep ? 'active' : status}
              onClick={isClickable ? () => onStepChange(index) : undefined}
            />
            {isBlocked && <Lock size={12} className="absolute right-3 top-3 text-stone-400" aria-hidden="true" />}
          </div>
        );
      })}
    </aside>
  );
}
