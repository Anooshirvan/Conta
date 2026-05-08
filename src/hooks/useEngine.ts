import { useEffect, useMemo, useState } from 'react';
import { runEngine } from '../core/engine';
import type { EngineOutput, WizardData } from '../core/types';

export function useEngine(
  data: WizardData,
  scenarioId: string,
): {
  output: EngineOutput | null;
  isComputing: boolean;
  error: string | null;
} {
  const [output, setOutput] = useState<EngineOutput | null>(null);
  const [isComputing, setIsComputing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const inputMemo = useMemo(() => {
    const scenario = data.scenarios.find((s) => s.id === scenarioId);
    return { business: data.business, scenario, scenarioId };
  }, [data.business, data.scenarios, scenarioId]);

  useEffect(() => {
    let active = true;
    setIsComputing(true);
    setError(null);

    const timer = setTimeout(() => {
      try {
        const next = runEngine(data, scenarioId);
        if (active) setOutput(next);
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : 'Unknown engine error');
      } finally {
        if (active) setIsComputing(false);
      }
    }, 0);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [data, scenarioId, inputMemo]);

  return { output, isComputing, error };
}
