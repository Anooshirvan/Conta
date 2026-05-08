import React from 'react';
import { Loader2, Sparkles, Check, X, Lock } from 'lucide-react';
import { Badge } from './Badge';

interface AIButtonProps {
  label?: string;
  onPress: () => void;
  isLoading?: boolean;
  result?: string;
  onAccept?: (_value: string) => void;
  onDismiss?: () => void;
  usesRemaining?: number;
  gated?: boolean;
}

export function AIButton({
  label = 'Suggerisci valore',
  onPress,
  isLoading = false,
  result,
  onAccept,
  onDismiss,
  usesRemaining,
  gated = false,
}: AIButtonProps) {
  if (gated) {
    return (
      <button
        type="button"
        aria-label="Funzione AI bloccata"
        className="inline-flex items-center gap-2 rounded-lg border border-stone-200 bg-stone-50 px-3 py-2 text-xs font-semibold text-stone-500 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-300"
      >
        <Lock size={12} />
        <span>Disponibile su Pro</span>
        <Badge label="PRO" color="blue" size="sm" />
      </button>
    );
  }

  return (
    <div className="space-y-2">
      <button
        type="button"
        onClick={onPress}
        aria-label={label}
        disabled={isLoading}
        className="inline-flex items-center gap-2 rounded-lg border border-blue-200 bg-white px-3 py-2 text-xs font-semibold text-blue-700 hover:bg-blue-50 focus:outline-none focus:ring-2 focus:ring-blue-100 disabled:cursor-not-allowed disabled:opacity-60 dark:border-blue-700 dark:bg-stone-900 dark:text-blue-300"
      >
        {isLoading ? <Loader2 size={12} className="animate-spin" /> : <Sparkles size={12} />}
        <span>{isLoading ? 'Sto analizzando...' : label}</span>
        {typeof usesRemaining === 'number' && <span className="text-[10px] opacity-70">({usesRemaining})</span>}
      </button>
      {result && (
        <div className="rounded-lg border border-blue-200 bg-blue-50 p-3 text-sm dark:border-blue-700 dark:bg-blue-900/20">
          <p className="mb-2 text-blue-900 dark:text-blue-100">{result}</p>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => onAccept?.(result)}
              aria-label="Applica suggerimento"
              className="inline-flex items-center gap-1 rounded-md bg-blue-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-100"
            >
              <Check size={12} /> Applica
            </button>
            <button
              type="button"
              onClick={onDismiss}
              aria-label="Ignora suggerimento"
              className="inline-flex items-center gap-1 rounded-md border border-stone-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-stone-600 hover:bg-stone-50 focus:outline-none focus:ring-2 focus:ring-blue-100 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-300"
            >
              <X size={12} /> Ignora
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
