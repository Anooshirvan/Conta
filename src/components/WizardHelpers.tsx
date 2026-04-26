import React from 'react';

export type BusinessStage = 'pre-launch' | 'early' | 'existing';

export function StepHeader({
  stepNumber,
  title,
  subtitle,
  feedsInto,
  businessStage,
  businessModel,
}: {
  stepNumber: number;
  title: string;
  subtitle: string;
  feedsInto: string;
  businessStage: BusinessStage;
  businessModel: string;
}) {
  const stageConfig = {
    'pre-launch': { label: 'Pre-lancio', emoji: '🌱', color: 'bg-green-50 text-green-700 border-green-200' },
    'early': { label: 'Avvio', emoji: '🚀', color: 'bg-blue-50 text-blue-700 border-blue-200' },
    'existing': { label: 'Esistente', emoji: '🏢', color: 'bg-purple-50 text-purple-700 border-purple-200' },
  };
  const stage = stageConfig[businessStage] ?? stageConfig['pre-launch'];

  return (
    <div className="mb-6">
      <div className="flex items-center gap-2 mb-1">
        <span className="text-xs font-medium text-gray-400 uppercase tracking-wide">Passo {stepNumber + 1} di 12</span>
      </div>
      <h2 className="text-xl font-semibold text-gray-900 mb-1">{title}</h2>
      <p className="text-sm text-gray-500 mb-1">{subtitle}</p>
      <p className="text-xs text-gray-400 mb-3">
        <span className="font-medium">Alimenta:</span> {feedsInto}
      </p>
      <div className="flex items-center gap-2 flex-wrap">
        <span className={`inline-flex items-center gap-1 text-xs font-medium px-2 py-1 rounded-full border ${stage.color}`}>
          {stage.emoji} {stage.label}
        </span>
        <span className="inline-flex items-center text-xs font-medium px-2 py-1 rounded-full border bg-gray-50 text-gray-600 border-gray-200">
          {businessModel}
        </span>
      </div>
      <div className="mt-4 border-b border-gray-100" />
    </div>
  );
}

export function StageBanner({
  businessStage,
  message,
}: {
  businessStage: BusinessStage;
  message: string;
}) {
  const config = {
    'pre-launch': { bg: 'bg-green-50 border-green-200 text-green-800', icon: '🌱' },
    'early': { bg: 'bg-blue-50 border-blue-200 text-blue-800', icon: '🚀' },
    'existing': { bg: 'bg-purple-50 border-purple-200 text-purple-800', icon: '🏢' },
  };
  const c = config[businessStage] ?? config['pre-launch'];
  return (
    <div className={`flex items-start gap-2 text-sm px-3 py-2 rounded-lg border mb-5 ${c.bg}`}>
      <span className="mt-0.5 shrink-0">{c.icon}</span>
      <span>{message}</span>
    </div>
  );
}

export function FieldTooltip({ text }: { text: string }) {
  const [open, setOpen] = React.useState(false);
  return (
    <span className="relative inline-block ml-1">
      <button
        type="button"
        className="w-4 h-4 rounded-full bg-gray-200 text-gray-500 text-xs flex items-center justify-center hover:bg-gray-300 focus:outline-none"
        onMouseEnter={() => setOpen(true)}
        onMouseLeave={() => setOpen(false)}
        onClick={() => setOpen((o) => !o)}
        aria-label="Informazioni"
      >
        ?
      </button>
      {open && (
        <div className="absolute z-50 left-5 top-0 w-56 bg-gray-900 text-white text-xs rounded-lg px-3 py-2 shadow-lg">
          {text}
        </div>
      )}
    </span>
  );
}

export function EmptyStatePrompt({
  businessModel,
  stepName,
  examples,
  onAdd,
}: {
  businessModel: string;
  stepName: string;
  examples: string[];
  onAdd: () => void;
}) {
  return (
    <div className="text-center py-10 px-6 border-2 border-dashed border-gray-200 rounded-xl">
      <p className="text-sm text-gray-500 mb-1">
        Nessun {stepName} ancora per <span className="font-medium">{businessModel}</span>.
      </p>
      <p className="text-xs text-gray-400 mb-4">
        Tipico per questo modello: <span className="italic">{examples.join(', ')}</span>.
      </p>
      <button
        type="button"
        onClick={onAdd}
        className="inline-flex items-center gap-1 text-sm font-medium text-blue-600 hover:text-blue-700 underline"
      >
        + Aggiungi voce
      </button>
    </div>
  );
}
