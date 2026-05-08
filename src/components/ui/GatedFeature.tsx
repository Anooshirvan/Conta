import React from 'react';
import { Lock } from 'lucide-react';
import { TierGates } from '../../core/types/subscription';
import { useSubscription } from '../../contexts/SubscriptionContext';

interface GatedFeatureProps {
  gate: keyof TierGates;
  children: React.ReactNode;
  fallback?: React.ReactNode;
  showUpgradeHint?: boolean;
}

const tierLabel: Record<string, string> = {
  free: 'Starter',
  starter: 'Pro',
  pro: 'Business',
  business: 'Business',
};

export function GatedFeature({ gate, children, fallback, showUpgradeHint = false }: GatedFeatureProps) {
  const { canAccess, tier } = useSubscription();
  const allowed = canAccess(gate);

  if (allowed) {
    return <>{children}</>;
  }

  if (fallback) {
    return <>{fallback}</>;
  }

  if (!showUpgradeHint) {
    return <>{children}</>;
  }

  return (
    <div className="relative">
      <div className="pointer-events-none opacity-60">{children}</div>
      <div className="absolute right-2 top-2 inline-flex items-center gap-1 rounded-full border border-stone-200 bg-white px-2 py-1 text-[10px] font-semibold text-stone-600 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-300">
        <Lock size={12} aria-hidden="true" />
        <span>Disponibile con {tierLabel[tier]}</span>
      </div>
    </div>
  );
}
