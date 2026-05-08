import React from 'react';
import { Check, AlertTriangle, Circle, X } from 'lucide-react';

interface ProgressStepProps {
  stepNumber: number;
  title: string;
  subtitle?: string;
  status: 'complete' | 'active' | 'incomplete' | 'warning' | 'error';
  onClick?: () => void;
}

const statusClasses: Record<ProgressStepProps['status'], string> = {
  complete: 'bg-green-100 text-green-700 border-green-200',
  active: 'bg-blue-100 text-blue-700 border-blue-200',
  incomplete: 'bg-stone-100 text-stone-500 border-stone-200',
  warning: 'bg-amber-100 text-amber-700 border-amber-200',
  error: 'bg-red-100 text-red-700 border-red-200',
};

function StatusIcon({ status }: { status: ProgressStepProps['status'] }) {
  if (status === 'complete') return <Check size={12} />;
  if (status === 'warning') return <AlertTriangle size={12} />;
  if (status === 'error') return <X size={12} />;
  return <Circle size={10} fill="currentColor" />;
}

export function ProgressStep({ stepNumber, title, subtitle, status, onClick }: ProgressStepProps) {
  const Comp = onClick ? 'button' : 'div';
  return (
    <Comp
      {...(onClick ? { onClick, type: 'button', 'aria-label': `Vai al passo ${stepNumber + 1}` } : {})}
      className={`w-full rounded-lg border p-3 text-left ${onClick ? 'hover:bg-stone-50 focus:outline-none focus:ring-2 focus:ring-blue-100 dark:hover:bg-stone-800' : ''} dark:border-stone-700`}
    >
      <div className="flex items-start gap-2">
        <span className={`inline-flex h-6 w-6 items-center justify-center rounded-full border text-xs font-semibold ${statusClasses[status]}`}>
          <StatusIcon status={status} />
        </span>
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-stone-900 dark:text-stone-100">
            {stepNumber + 1}. {title}
          </p>
          {subtitle && <p className="truncate text-xs text-stone-500 dark:text-stone-400">{subtitle}</p>}
        </div>
      </div>
    </Comp>
  );
}
