import React from 'react';
import { Lock } from 'lucide-react';
import { SubscriptionTier } from '../../core/types/subscription';
import { Badge } from './Badge';

interface UpgradePromptProps {
  featureName: string;
  requiredTier: SubscriptionTier;
  description: string;
  compact?: boolean;
}

export function UpgradePrompt({ featureName, requiredTier, description, compact = false }: UpgradePromptProps) {
  if (compact) {
    return (
      <button
        type="button"
        aria-label={`Aggiorna per sbloccare ${featureName}`}
        className="inline-flex items-center gap-2 rounded-full border border-stone-200 bg-stone-50 px-3 py-1 text-xs font-medium text-stone-600 focus:outline-none focus:ring-2 focus:ring-blue-200 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-200"
      >
        <Lock size={12} />
        <span>{featureName}</span>
        <Badge label={requiredTier.toUpperCase()} color="blue" size="sm" />
      </button>
    );
  }

  return (
    <div className="rounded-xl border border-blue-200 bg-blue-50 p-4 dark:border-blue-700 dark:bg-blue-900/20">
      <div className="mb-1 flex items-center gap-2 text-sm font-semibold text-blue-800 dark:text-blue-200">
        <Lock size={14} />
        <span>{featureName}</span>
      </div>
      <p className="mb-3 text-xs text-blue-700 dark:text-blue-300">{description}</p>
      <button
        type="button"
        aria-label={`Aggiorna a ${requiredTier}`}
        className="rounded-lg bg-blue-600 px-3 py-2 text-xs font-semibold text-white hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-200"
      >
        Aggiorna a {requiredTier}
      </button>
    </div>
  );
}
