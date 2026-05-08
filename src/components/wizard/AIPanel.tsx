import React, { useState } from 'react';
import { ChevronLeft, ChevronRight, CheckCircle2 } from 'lucide-react';
import { Badge } from '../ui/Badge';
import { Card } from '../ui/Card';

type PanelTab = 'advisor' | 'warnings' | 'summary';

interface WizardWarning {
  id: string;
  title: string;
  message: string;
  severity: 'high' | 'medium' | 'low';
  step: number;
  suggestion?: string;
}

interface AIPanelProps {
  warnings?: WizardWarning[];
}

export function AIPanel({ warnings = [] }: AIPanelProps) {
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [tab, setTab] = useState<PanelTab>('advisor');

  return (
    <aside className={`${isCollapsed ? 'w-10' : 'w-full md:w-80'} shrink-0 transition-all duration-200`}>
      <div className="sticky top-6 rounded-xl border border-stone-200 bg-white p-3 dark:border-stone-700 dark:bg-stone-900">
        <button
          type="button"
          aria-label={isCollapsed ? 'Espandi pannello AI' : 'Comprimi pannello AI'}
          onClick={() => setIsCollapsed((prev) => !prev)}
          className="mb-2 inline-flex items-center gap-1 rounded-md border border-stone-200 px-2 py-1 text-xs text-stone-600 focus:outline-none focus:ring-2 focus:ring-blue-100 dark:border-stone-700 dark:text-stone-300"
        >
          {isCollapsed ? <ChevronLeft size={12} /> : <ChevronRight size={12} />}
          {!isCollapsed && 'AI'}
        </button>
        {!isCollapsed && (
          <>
            <div className="mb-3 grid grid-cols-3 gap-1">
              <TabButton active={tab === 'advisor'} onClick={() => setTab('advisor')} label="Advisor" />
              <TabButton active={tab === 'warnings'} onClick={() => setTab('warnings')} label="Avvertenze" />
              <TabButton active={tab === 'summary'} onClick={() => setTab('summary')} label="Riepilogo" />
            </div>
            {tab === 'advisor' && (
              <Card title="Advisor">
                <p className="text-sm text-stone-600 dark:text-stone-300">
                  Inserisci i dati per iniziare. Ti aiutero a capire se i numeri hanno senso.
                </p>
              </Card>
            )}
            {tab === 'warnings' && (
              <div className="space-y-2">
                {warnings.length === 0 ? (
                  <Card>
                    <div className="flex items-center gap-2 text-sm text-green-700 dark:text-green-300">
                      <CheckCircle2 size={16} />
                      <span>Nessun problema rilevato. Buon lavoro!</span>
                    </div>
                  </Card>
                ) : (
                  warnings.map((warning) => (
                    <Card key={warning.id} title={warning.title}>
                      <div className="mb-2">
                        <Badge
                          label={warning.severity === 'high' ? 'Alta' : warning.severity === 'medium' ? 'Media' : 'Bassa'}
                          color={warning.severity === 'high' ? 'red' : warning.severity === 'medium' ? 'amber' : 'blue'}
                          size="sm"
                        />
                      </div>
                      <p className="text-xs text-stone-600 dark:text-stone-300">{warning.message}</p>
                      <p className="mt-1 text-xs text-stone-500 dark:text-stone-400">Step {warning.step + 1}</p>
                    </Card>
                  ))
                )}
              </div>
            )}
            {tab === 'summary' && (
              <Card title="Riepilogo">
                <p className="text-sm text-stone-500 dark:text-stone-400">
                  Il riepilogo sara disponibile dopo aver completato almeno 3 passaggi.
                </p>
              </Card>
            )}
          </>
        )}
      </div>
    </aside>
  );
}

function TabButton({ active, onClick, label }: { active: boolean; onClick: () => void; label: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className={`rounded-md px-2 py-1.5 text-xs font-medium ${
        active
          ? 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300'
          : 'text-stone-600 hover:bg-stone-100 dark:text-stone-300 dark:hover:bg-stone-800'
      }`}
    >
      {label}
    </button>
  );
}
