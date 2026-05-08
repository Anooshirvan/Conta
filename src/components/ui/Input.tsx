import React, { useMemo, useState } from 'react';
import { Lock, Sparkles } from 'lucide-react';
import { TierGates } from '../../core/types/subscription';
import { GatedFeature } from './GatedFeature';

type InputProps = {
  label: string;
  hint?: string;
  helpText?: string;
  prefix?: string;
  suffix?: string;
  error?: string;
  warning?: string;
  rangeIndicator?: {
    low: number;
    high: number;
    value: number;
    label?: string;
  };
  aiSuggestionButton?: boolean;
  onAISuggest?: () => void;
  isAILoading?: boolean;
  gated?: keyof TierGates;
} & React.InputHTMLAttributes<any>;

function InputInner({
  label,
  hint,
  helpText,
  prefix,
  suffix,
  error,
  warning,
  rangeIndicator,
  aiSuggestionButton,
  onAISuggest,
  isAILoading = false,
  id,
  ...props
}: Omit<InputProps, 'gated'>) {
  const [showHelp, setShowHelp] = useState(false);
  const inputId = useMemo(() => id ?? `input-${label.replace(/\s+/g, '-').toLowerCase()}`, [id, label]);
  const describedBy = `${inputId}-meta`;

  let dotColor = 'bg-amber-500';
  if (rangeIndicator) {
    if (rangeIndicator.value < rangeIndicator.low) dotColor = 'bg-red-500';
    else if (rangeIndicator.value > rangeIndicator.high) dotColor = 'bg-amber-500';
    else dotColor = 'bg-green-500';
  }

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <label htmlFor={inputId} className="text-sm font-medium text-stone-800 dark:text-stone-200">
          {label}
        </label>
        {aiSuggestionButton && (
          <button
            type="button"
            aria-label={`Suggerisci valore per ${label}`}
            onClick={onAISuggest}
            className="inline-flex items-center gap-1 rounded-md border border-blue-200 px-2 py-1 text-xs text-blue-700 hover:bg-blue-50 focus:outline-none focus:ring-2 focus:ring-blue-100 disabled:opacity-50 dark:border-blue-700 dark:text-blue-300"
            disabled={isAILoading}
          >
            <Sparkles size={12} className={isAILoading ? 'animate-pulse' : ''} />
            ✦
          </button>
        )}
      </div>
      {hint && <p className="text-xs text-stone-500 dark:text-stone-400">{hint}</p>}
      <div
        className={`flex h-11 items-center overflow-hidden rounded-lg border bg-white dark:bg-stone-900 ${
          error ? 'border-red-400' : warning ? 'border-amber-400' : 'border-stone-200 dark:border-stone-700'
        }`}
      >
        {prefix && <span className="border-r border-stone-200 bg-stone-50 px-3 text-sm text-stone-500 dark:border-stone-700 dark:bg-stone-800">{prefix}</span>}
        <input
          id={inputId}
          {...props}
          aria-invalid={Boolean(error)}
          aria-describedby={describedBy}
          className="h-full w-full px-3 text-base text-stone-900 outline-none focus:ring-2 focus:ring-blue-100 dark:bg-stone-900 dark:text-stone-100"
        />
        {suffix && <span className="border-l border-stone-200 bg-stone-50 px-3 text-sm text-stone-500 dark:border-stone-700 dark:bg-stone-800">{suffix}</span>}
      </div>
      <div id={describedBy} className="space-y-1">
        {rangeIndicator && (
          <div className="flex items-center gap-2 text-xs text-stone-600 dark:text-stone-300">
            <span className={`h-2 w-2 rounded-full ${dotColor}`} />
            <span>{rangeIndicator.label ?? `Range: ${rangeIndicator.low} - ${rangeIndicator.high}`}</span>
          </div>
        )}
        {error && <p className="text-xs text-red-600">{error}</p>}
        {!error && warning && <p className="text-xs text-amber-600">{warning}</p>}
        {helpText && (
          <>
            {helpText.length > 120 ? (
              <button
                type="button"
                aria-label={`Mostra spiegazione per ${label}`}
                onClick={() => setShowHelp((prev) => !prev)}
                className="text-xs text-stone-500 underline dark:text-stone-400"
              >
                ? Perche e importante
              </button>
            ) : null}
            {(helpText.length <= 120 || showHelp) && <p className="text-xs text-stone-500 dark:text-stone-400">{helpText}</p>}
          </>
        )}
      </div>
    </div>
  );
}

export function Input(props: InputProps) {
  if (props.gated) {
    return (
      <GatedFeature gate={props.gated} showUpgradeHint>
        <div className="relative">
          <InputInner {...props} />
          <Lock className="pointer-events-none absolute right-3 top-10 text-stone-400" size={14} />
        </div>
      </GatedFeature>
    );
  }

  return <InputInner {...props} />;
}
