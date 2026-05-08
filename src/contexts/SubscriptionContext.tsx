import React, { createContext, useContext, useMemo, useState } from 'react';
import { SubscriptionTier, TIER_GATES, TierGates } from '../core/types/subscription';

interface SubscriptionContextValue {
  tier: SubscriptionTier;
  gates: TierGates;
  canAccess: (_gate: keyof TierGates) => boolean;
  remainingAIUses: number;
}

const SubscriptionContext = createContext<SubscriptionContextValue>({
  tier: 'free',
  gates: TIER_GATES.free,
  canAccess: () => true,
  remainingAIUses: 3,
});

export function SubscriptionProvider({ children }: { children: React.ReactNode }) {
  const [tier] = useState<SubscriptionTier>('pro');
  const [remainingAIUses] = useState(3);

  const value = useMemo<SubscriptionContextValue>(() => {
    const gates = TIER_GATES[tier];
    return {
      tier,
      gates,
      canAccess: (gate) => {
        const gateValue = gates[gate];
        if (typeof gateValue === 'number') {
          return gateValue > 0;
        }
        return gateValue;
      },
      remainingAIUses,
    };
  }, [tier, remainingAIUses]);

  return <SubscriptionContext.Provider value={value}>{children}</SubscriptionContext.Provider>;
}

export function useSubscription() {
  return useContext(SubscriptionContext);
}
