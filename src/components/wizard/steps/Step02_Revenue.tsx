import React, { useMemo, useState } from 'react';
import { Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis, Bar, BarChart } from 'recharts';
import { BusinessConfig, RevenueStream } from '../../../finance/types';
import { generateRevenueFromDrivers } from '../../../finance/driverEngine';
import { Card } from '../../ui/Card';
import { Input } from '../../ui/Input';
import { AIButton } from '../../ui/AIButton';
import { SectionDivider } from '../../ui/SectionDivider';
import { UpgradePrompt } from '../../ui/UpgradePrompt';
import { useSubscription } from '../../../contexts/SubscriptionContext';
import { mockAISuggest } from '../../../core/constants/benchmarks';
import { GatedFeature } from '../../ui/GatedFeature';

type StreamVolumeType = NonNullable<RevenueStream['volumeType']>;

interface Step02RevenueProps {
  business: BusinessConfig;
  streams: RevenueStream[];
  onSave: (_streams: RevenueStream[]) => void;
}

const VOLUME_TYPE_OPTIONS: Record<string, Array<{ value: StreamVolumeType; label: string; icon: string }>> = {
  SaaS: [
    { value: 'users', label: 'Abbonamenti', icon: '📋' },
    { value: 'users', label: 'Utenti', icon: '👤' },
  ],
  Ecommerce: [
    { value: 'orders', label: 'Ordini', icon: '📦' },
    { value: 'units', label: 'Unita', icon: '🔢' },
  ],
  Servizi: [
    { value: 'hours', label: 'Ore', icon: '⏱' },
    { value: 'custom', label: 'Progetti', icon: '📁' },
  ],
  Manifattura: [{ value: 'units', label: 'Unita', icon: '🔢' }],
  Ristorante: [{ value: 'covers', label: 'Coperti', icon: '🍽️' }],
  Marketplace: [
    { value: 'gmv', label: 'GMV', icon: '💹' },
    { value: 'orders', label: 'Transazioni', icon: '🔄' },
  ],
  'Hardware+SW': [
    { value: 'units', label: 'Dispositivi', icon: '🔧' },
    { value: 'users', label: 'Licenze SW', icon: '📋' },
  ],
  Retail: [
    { value: 'units', label: 'Unita', icon: '🏪' },
    { value: 'orders', label: 'Scontrini', icon: '🧾' },
  ],
  Altro: [
    { value: 'units', label: 'Unita', icon: '🔢' },
    { value: 'hours', label: 'Ore', icon: '⏱' },
    { value: 'custom', label: 'Progetti', icon: '📁' },
  ],
};

const monthNames = ['Gen', 'Feb', 'Mar', 'Apr', 'Mag', 'Giu', 'Lug', 'Ago', 'Set', 'Ott', 'Nov', 'Dic'];

function getPriceLabel(volumeType: StreamVolumeType) {
  if (volumeType === 'users') return 'Prezzo per abbonamento (€/mese)';
  if (volumeType === 'hours') return 'Tariffa oraria (€/ora)';
  if (volumeType === 'custom') return 'Valore medio progetto (€)';
  if (volumeType === 'covers') return 'Scontrino medio per coperto (€)';
  if (volumeType === 'gmv') return 'Commissione (%)';
  return 'Prezzo medio per unita (€)';
}

function getVolumeLabel(volumeType: StreamVolumeType) {
  if (volumeType === 'users') return 'N. abbonamenti iniziali';
  if (volumeType === 'hours') return 'Ore/mese stimate';
  if (volumeType === 'custom') return 'Progetti/mese';
  if (volumeType === 'covers') return 'Coperti/mese';
  if (volumeType === 'gmv') return 'GMV iniziale mensile (€)';
  if (volumeType === 'orders') return 'Ordini iniziali/mese';
  return 'Unita iniziali/mese';
}

export function Step02_Revenue({ business, streams, onSave }: Step02RevenueProps) {
  const { gates } = useSubscription();
  const [activeStreamId, setActiveStreamId] = useState<string>(streams[0]?.id ?? '');
  const [aiLoadingField, setAiLoadingField] = useState<string | null>(null);
  const [aiResult, setAiResult] = useState<string | null>(null);
  const [benchmarkLoading, setBenchmarkLoading] = useState(false);
  const [benchmarkResult, setBenchmarkResult] = useState<string | null>(null);

  const projectionMonths = (business.projectionHorizon ?? 3) * 12;

  const canAddMore = streams.length < gates.streamCount;
  const options = VOLUME_TYPE_OPTIONS[business.businessModel] ?? VOLUME_TYPE_OPTIONS.Altro;

  const withFallback = streams.length > 0 ? streams : [];

  const chartData = useMemo(() => {
    // Generate the streams to get the populated monthlyRevenue arrays
    const processedStreams = generateRevenueFromDrivers(withFallback, Math.ceil(projectionMonths / 12));
    return Array.from({ length: Math.min(36, projectionMonths) }, (_, i) => {
      const month = i + 1;
      const total = processedStreams.reduce((sum, stream) => {
        // Core framework uses monthlyRevenue natively for projections now
        if (stream.monthlyRevenue && stream.monthlyRevenue.length > i) {
          return sum + stream.monthlyRevenue[i];
        }
        // Fallback for manual legacy models, though the wizard currently uses driver calculation source primarily
        return sum + (Number(stream.basePrice ?? 0) * Number(stream.baseVolume ?? 0));
      }, 0);
      return { month, total: Math.round(total) };
    });
  }, [withFallback, projectionMonths]);

  const metrics = useMemo(() => {
    const year1 = chartData.slice(0, 12).reduce((sum, row) => sum + row.total, 0);
    const year3 = chartData.slice(24, 36).reduce((sum, row) => sum + row.total, 0);
    const growth = year1 > 0 ? ((year3 - year1) / year1) * 100 : 0;
    return { year1, year3, growth };
  }, [chartData]);

  const updateStream = (id: string, updates: Partial<RevenueStream>) => {
    onSave(streams.map((stream) => (stream.id === id ? { ...stream, ...updates } : stream)));
  };

  const addStream = () => {
    if (!canAddMore) return;
    const newStream: RevenueStream = {
      id: `stream-${Date.now()}`,
      name: '',
      type: 'Recurring',
      volumeType: options[0]?.value ?? 'units',
      basePrice: 0,
      baseVolume: 0,
      growthRate: 3,
      churnRate: 0,
      vatRate: business.vatRateDefault ?? 22,
      paymentTerms: { p0: 100, p30: 0, p60: 0, p90: 0 },
      seasonalityIndex: Array.from({ length: 12 }, () => 1),
    };
    const next = [...streams, newStream];
    onSave(next);
    setActiveStreamId(newStream.id);
  };

  const deleteStream = (id: string) => {
    onSave(streams.filter((stream) => stream.id !== id));
  };

  const duplicateStream = (id: string) => {
    const source = streams.find((stream) => stream.id === id);
    if (!source) return;
    const clone = { ...source, id: `stream-${Date.now()}`, name: `${source.name || 'Flusso'} copia` };
    onSave([...streams, clone]);
  };

  const requestFieldSuggestion = async (field: string, id: string) => {
    setAiLoadingField(`${id}-${field}`);
    const result = await mockAISuggest(field);
    setAiResult(result);
    setAiLoadingField(null);
  };

  const runBenchmark = async () => {
    setBenchmarkLoading(true);
    const result = await mockAISuggest('validazione benchmark');
    setBenchmarkResult(result);
    setBenchmarkLoading(false);
  };

  return (
    <div className="space-y-6">
      <Card title="Step 2 — Flussi di Ricavo" subtitle="Definisci da dove arrivano i soldi. Puoi aggiungere piu flussi se il tuo business ha piu fonti di entrata.">
        {streams.map((stream) => {
          const isActive = stream.id === activeStreamId || streams.length === 1;
          const volumeType = (stream.volumeType ?? options[0]?.value ?? 'units') as StreamVolumeType;
          const monthlyRevenue = (Number(stream.basePrice ?? 0) * Number(stream.baseVolume ?? 0)).toFixed(0);
          const showChurn = !['Manifattura', 'Ristorante', 'Retail'].includes(business.businessModel);

          return (
            <Card
              key={stream.id}
              title={stream.name || 'Nuovo flusso'}
              subtitle={`€${monthlyRevenue}/mese · ${stream.growthRate ?? 0}% crescita ${showChurn ? `· ${stream.churnRate ?? 0}% churn` : ''}`}
              collapsible
              defaultCollapsed={!isActive}
              headerAction={
                <div className="flex gap-1">
                  <button type="button" aria-label="Duplica flusso" onClick={() => duplicateStream(stream.id)} className="rounded border border-stone-200 px-2 py-1 text-xs dark:border-stone-700">
                    Duplica
                  </button>
                  <button type="button" aria-label="Elimina flusso" onClick={() => deleteStream(stream.id)} className="rounded border border-red-200 px-2 py-1 text-xs text-red-600">
                    Elimina
                  </button>
                </div>
              }
            >
              <div className="grid gap-4 md:grid-cols-2">
                <Input
                  label="Nome del flusso"
                  value={stream.name}
                  onChange={(event) => updateStream(stream.id, { name: event.target.value })}
                  placeholder="es. Abbonamento mensile"
                />
                <div>
                  <label className="mb-1 block text-sm font-medium text-stone-800 dark:text-stone-200">Tipo di volume</label>
                  <div className="flex flex-wrap gap-2">
                    {options.map((option) => (
                      <button
                        key={option.label + option.value}
                        type="button"
                        aria-label={`Seleziona ${option.label}`}
                        onClick={() => updateStream(stream.id, { volumeType: option.value })}
                        className={`rounded-full border px-3 py-1 text-xs ${
                          volumeType === option.value
                            ? 'border-blue-300 bg-blue-50 text-blue-700 dark:border-blue-700 dark:bg-blue-900/20 dark:text-blue-200'
                            : 'border-stone-200 text-stone-600 dark:border-stone-700 dark:text-stone-300'
                        }`}
                      >
                        {option.icon} {option.label}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <Input
                    label={getPriceLabel(volumeType)}
                    type="number"
                    value={stream.basePrice}
                    onChange={(event) => updateStream(stream.id, { basePrice: Number(event.target.value) })}
                  />
                  <div className="mt-2">
                    <AIButton
                      onPress={() => requestFieldSuggestion('prezzo', stream.id)}
                      isLoading={aiLoadingField === `${stream.id}-prezzo`}
                      result={aiResult ?? undefined}
                      onDismiss={() => setAiResult(null)}
                    />
                  </div>
                </div>
                <div>
                  <Input
                    label={getVolumeLabel(volumeType)}
                    type="number"
                    value={stream.baseVolume}
                    onChange={(event) => updateStream(stream.id, { baseVolume: Number(event.target.value) })}
                  />
                  <div className="mt-2">
                    <AIButton
                      onPress={() => requestFieldSuggestion('volume', stream.id)}
                      isLoading={aiLoadingField === `${stream.id}-volume`}
                    />
                  </div>
                </div>
                <Input
                  label="Crescita mensile attesa"
                  suffix="%"
                  type="number"
                  value={stream.growthRate}
                  onChange={(event) => updateStream(stream.id, { growthRate: Number(event.target.value) })}
                  warning={Number(stream.growthRate ?? 0) > 15 ? 'Valore molto alto per la maggior parte dei modelli' : undefined}
                  rangeIndicator={{ low: 1, high: 8, value: Number(stream.growthRate ?? 0), label: 'Benchmark di riferimento' }}
                />
                {showChurn && (
                  <Input
                    label="Churn rate"
                    suffix="%"
                    helpText="Churn = percentuale di clienti che smettono di pagare ogni mese"
                    type="number"
                    value={stream.churnRate}
                    onChange={(event) => updateStream(stream.id, { churnRate: Number(event.target.value) })}
                    rangeIndicator={{ low: 1, high: 5, value: Number(stream.churnRate ?? 0), label: 'Benchmark churn' }}
                  />
                )}
              </div>
              <SectionDivider label="Opzioni avanzate" />
              <div className="grid gap-4 md:grid-cols-2">
                <Input label="IVA" suffix="%" type="number" value={stream.vatRate} onChange={(event) => updateStream(stream.id, { vatRate: Number(event.target.value) })} />
                <div className="grid grid-cols-2 gap-2">
                  <Input label="Pagamento p0" suffix="%" type="number" value={stream.paymentTerms.p0} onChange={(event) => updateStream(stream.id, { paymentTerms: { ...stream.paymentTerms, p0: Number(event.target.value) } })} />
                  <Input label="Pagamento p30" suffix="%" type="number" value={stream.paymentTerms.p30} onChange={(event) => updateStream(stream.id, { paymentTerms: { ...stream.paymentTerms, p30: Number(event.target.value) } })} />
                  <Input label="Pagamento p60" suffix="%" type="number" value={stream.paymentTerms.p60} onChange={(event) => updateStream(stream.id, { paymentTerms: { ...stream.paymentTerms, p60: Number(event.target.value) } })} />
                  <Input label="Pagamento p90" suffix="%" type="number" value={stream.paymentTerms.p90} onChange={(event) => updateStream(stream.id, { paymentTerms: { ...stream.paymentTerms, p90: Number(event.target.value) } })} />
                </div>

                <GatedFeature
                  gate="seasonalityInputs"
                  fallback={<UpgradePrompt compact featureName="Stagionalita ricavi" requiredTier="pro" description="Sblocca i moltiplicatori mensili per modellare stagionalita reale." />}
                >
                  <div className="space-y-2 md:col-span-2">
                    <p className="text-sm font-medium text-stone-800 dark:text-stone-200">Stagionalita</p>
                    <div className="grid grid-cols-3 gap-2 md:grid-cols-6">
                      {(stream.seasonalityIndex ?? Array.from({ length: 12 }, () => 1)).map((value, index) => (
                        <Input
                          key={`${stream.id}-${monthNames[index]}`}
                          label={monthNames[index]}
                          type="number"
                          value={value}
                          onChange={(event) => {
                            const next = [...(stream.seasonalityIndex ?? Array.from({ length: 12 }, () => 1))];
                            next[index] = Number(event.target.value);
                            updateStream(stream.id, { seasonalityIndex: next });
                          }}
                        />
                      ))}
                    </div>
                    <div className="h-28 rounded-lg border border-stone-200 p-2 dark:border-stone-700">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={(stream.seasonalityIndex ?? Array.from({ length: 12 }, () => 1)).map((v, i) => ({ month: monthNames[i], value: v }))}>
                          <XAxis dataKey="month" />
                          <Tooltip />
                          <Bar dataKey="value" fill="#60a5fa" />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </div>
                </GatedFeature>

                {business.businessStage === 'existing' && (
                  <GatedFeature
                    gate="historicalAnchor"
                    fallback={<UpgradePrompt compact featureName="Ricavi storici" requiredTier="starter" description="Inserisci ricavo mensile attuale come punto di partenza." />}
                  >
                    <Input
                      label="Ricavo mensile attuale"
                      prefix="€"
                      type="number"
                      value={stream.historicalMonthlyRevenue ?? 0}
                      onChange={(event) => updateStream(stream.id, { historicalMonthlyRevenue: Number(event.target.value) })}
                    />
                  </GatedFeature>
                )}
              </div>
            </Card>
          );
        })}

        {!canAddMore ? (
          <UpgradePrompt
            featureName="Flussi di ricavo aggiuntivi"
            requiredTier={gates.streamCount === 2 ? 'starter' : 'pro'}
            description="Con il tuo piano hai raggiunto il limite dei flussi disponibili."
          />
        ) : (
          <button
            type="button"
            aria-label="Aggiungi flusso di ricavo"
            onClick={addStream}
            className="rounded-lg border border-dashed border-stone-300 px-4 py-2 text-sm font-medium text-stone-700 hover:bg-stone-50 dark:border-stone-700 dark:text-stone-200 dark:hover:bg-stone-800"
          >
            + Aggiungi flusso di ricavo
          </button>
        )}

        <div className="mt-4">
          <GatedFeature
            gate="aiBenchmarkValidation"
            fallback={<UpgradePrompt compact featureName="Valida con dati di mercato" requiredTier="pro" description="Confronta i dati inseriti con benchmark di settore." />}
          >
            <AIButton
              label="Valida con dati di mercato"
              onPress={runBenchmark}
              isLoading={benchmarkLoading}
              result={benchmarkResult ?? undefined}
              onDismiss={() => setBenchmarkResult(null)}
            />
          </GatedFeature>
        </div>
      </Card>

      <Card title="Anteprima ricavi · Anno 1–3">
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={chartData}>
              <XAxis dataKey="month" />
              <YAxis />
              <Tooltip />
              <Line type="monotone" dataKey="total" stroke="#2563eb" strokeWidth={2} dot={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>
        <div className="mt-4 grid gap-3 md:grid-cols-3">
          <Card title="Anno 1 totale" subtitle={`€${Math.round(metrics.year1).toLocaleString('it-IT')}`}> </Card>
          <Card title="Anno 3 totale" subtitle={`€${Math.round(metrics.year3).toLocaleString('it-IT')}`}> </Card>
          <Card title="Crescita Y1→Y3" subtitle={`${metrics.growth.toFixed(1)}%`}> </Card>
        </div>
      </Card>
    </div>
  );
}
