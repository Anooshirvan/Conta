import React, { useState } from 'react';
import { Menu } from 'lucide-react';
import { StepNav } from './StepNav';
import { AIPanel } from './AIPanel';
import { StepStatus, WizardData } from './types';

interface WizardShellProps {
  currentStep: number;
  onStepChange: (_step: number) => void;
  data: WizardData;
  stepStatuses: StepStatus[];
  stepTitles: string[];
  children: React.ReactNode;
  warnings?: Array<{
    id: string;
    title: string;
    message: string;
    severity: 'high' | 'medium' | 'low';
    step: number;
    suggestion?: string;
  }>;
}

export function WizardShell({
  currentStep,
  onStepChange,
  data: _data,
  stepStatuses,
  stepTitles,
  children,
  warnings,
}: WizardShellProps) {
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-[240px_minmax(0,1fr)_320px]">
      <div className="md:hidden">
        <button
          type="button"
          aria-label="Apri navigazione passi"
          onClick={() => setMobileNavOpen((prev) => !prev)}
          className="mb-2 inline-flex items-center gap-2 rounded-lg border border-stone-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-100 dark:border-stone-700 dark:text-stone-200"
        >
          <Menu size={16} />
          Passi
        </button>
        {mobileNavOpen && (
          <div className="overflow-x-auto rounded-xl border border-stone-200 p-2 dark:border-stone-700">
            <div className="flex min-w-max gap-2">
              {stepTitles.map((title, index) => (
                <button
                  key={title}
                  type="button"
                  aria-label={`Vai al passo ${index + 1}`}
                  onClick={() => onStepChange(index)}
                  className={`rounded-full px-3 py-1 text-xs ${
                    index === currentStep
                      ? 'bg-blue-100 text-blue-700'
                      : 'bg-stone-100 text-stone-600 dark:bg-stone-800 dark:text-stone-300'
                  }`}
                >
                  {index + 1}. {title}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
      <div className="hidden md:block">
        <StepNav currentStep={currentStep} onStepChange={onStepChange} stepStatuses={stepStatuses} stepTitles={stepTitles} />
      </div>
      <main className="min-w-0">
        <div className="mx-auto max-w-2xl">{children}</div>
      </main>
      <AIPanel warnings={warnings} />
    </div>
  );
}
