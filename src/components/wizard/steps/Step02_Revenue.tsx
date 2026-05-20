import React, { useMemo, useState } from 'react';
import { Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis, Bar, BarChart } from 'recharts';
import { BusinessConfig, RevenueStream, DriverType, DriverConfig } from '../../../finance/types';
import { generateRevenueFromDrivers } from '../../../finance/driverEngine';
import { Card } from '../../ui/Card';
import { Input } from '../../ui/Input';
import { AIButton } from '../../ui/AIButton';
import { Select } from '../../ui/Select';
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

const DRIVER_TYPE_OPTIONS = [
  { value: 'users', label: 'Utenti / Abbonati' },
  { value: 'traffic', label: 'Traffico → Conversioni' },
  { value: 'transactions', label: 'Transazioni / Volumi' },
  { value: 'clients', label: 'Clienti / Contratti' },
  { value: 'units', label: 'Unità vendute' },
  { value: 'capacity', label: 'Capacità / Utilizzo' },
];

const DEFAULT_DRIVER_MAPPING: Record<string, DriverType> = {
  SaaS: 'users',
  Ecommerce: 'traffic',
  Marketplace: 'transactions',
  Servizi: 'clients',
  Manifattura: 'units',
  Ristorante: 'capacity',
  'Hardware+SW': 'units',
  Retail: 'traffic',
  Altro: 'units',
};

function getDefaultDriverConfig(type: DriverType): DriverConfig {
  switch (type) {
    case 'users': return { model: 'users', monthlyNewUsers: 10, churnRate: 2, pricePerUser: 50 };
    case 'traffic': return { model: 'traffic', monthlyTraffic: 1000, conversionRate: 2, averageOrderValue: 100 };
    case 'transactions': return { model: 'transactions', monthlyTransactions: 500, averageTransactionValue: 50, takeRate: 10 };
    case 'clients': return { model: 'clients', newClientsPerMonth: 2, retentionRate: 90, averageContractValue: 2000 };
    case 'units': return { model: 'units', unitsSoldPerMonth: 100, unitPrice: 50 };
    case 'capacity': return { model: 'capacity', capacity: 100, utilizationRate: 50, price: 30 };
    default: return { model: 'units', unitsSoldPerMonth: 100, unitPrice: 50 };
  }
}

const monthNames = ['Gen', 'Feb', 'Mar', 'Apr', 'Mag', 'Giu', 'Lug', 'Ago', 'Set', 'Ott', 'Nov', 'Dic'];


export function Step02_Revenue({ business, streams, onSave }: Step02RevenueProps) {
  const { gates } = useSubscription();
  const [activeStreamId, setActiveStreamId] = useState<string>(streams[0]?.id ?? '');
  const [aiLoadingField, setAiLoadingField] = useState<string | null>(null);
  const [aiResult, setAiResult] = useState<string | null>(null);
  const [benchmarkLoading, setBenchmarkLoading] = useState(false);
  const [benchmarkResult, setBenchmarkResult] = useState<string | null>(null);

  const projectionMonths = (business.projectionHorizon ?? 3) * 12;

  const canAddMore = streams.length < gates.streamCount;
  const defaultDriver = DEFAULT_DRIVER_MAPPING[business.businessModel] ?? 'units';

  const withFallback = streams.length > 0 ? streams : [];

  const chartData = useMemo(() => {
    // We use the actual engine logic instead of estimating
    const simulatedStreams = generateRevenueFromDrivers(withFallback, Math.ceil(projectionMonths / 12) || 3);

    return Array.from({ length: Math.min(36, projectionMonths) }, (_, i) => {
      const month = i + 1;
      const total = simulatedStreams.reduce((sum, stream) => {
        const streamMonthlyRevenue = stream.monthlyRevenue?.[i] ?? 0;
        return sum + streamMonthlyRevenue;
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
      type: 'generated',
      calculationSource: 'drivers',
      modelType: defaultDriver,
      drivers: getDefaultDriverConfig(defaultDriver),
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
          const currentDriverType = stream.modelType ?? DEFAULT_DRIVER_MAPPING[business.businessModel] ?? 'units';

          // Calculate an estimated initial monthly revenue for the subtitle
          let estimatedMonthly = 0;
          if (stream.drivers) {
            switch (stream.drivers.model) {
              case 'users': estimatedMonthly = (stream.drivers.startingUsers || 0) * (stream.drivers.pricePerUser || 0); break;
              case 'traffic': estimatedMonthly = (stream.drivers.monthlyTraffic || 0) * ((stream.drivers.conversionRate || 0)/100) * (stream.drivers.averageOrderValue || 0); break;
              case 'transactions': estimatedMonthly = (stream.drivers.monthlyTransactions || 0) * (stream.drivers.averageTransactionValue || 0) * ((stream.drivers.takeRate || 0)/100); break;
              case 'clients': estimatedMonthly = (stream.drivers.startingClients || 0) * (stream.drivers.averageContractValue || 0); break;
              case 'units': estimatedMonthly = (stream.drivers.unitsSoldPerMonth || 0) * (stream.drivers.unitPrice || 0); break;
              case 'capacity': estimatedMonthly = (stream.drivers.capacity || 0) * ((stream.drivers.utilizationRate || 0)/100) * (stream.drivers.price || 0); break;
            }
          }

          return (
            <Card
              key={stream.id}
              title={stream.name || 'Nuovo flusso'}
              subtitle={`Stima iniziale: €${estimatedMonthly.toFixed(0)}/mese`}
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
                  onChange={(event: any) => updateStream(stream.id, { name: event.target.value })}
                  placeholder="es. Abbonamento mensile"
                />

                <Select
                  label="Modello di business per questo flusso"
                  options={DRIVER_TYPE_OPTIONS}
                  value={currentDriverType}
                  onChange={(event) => {
                    const newType = event.target.value as DriverType;
                    const newConfig = getDefaultDriverConfig(newType);
                    updateStream(stream.id, {
                      modelType: newType,
                      calculationSource: 'drivers',
                      drivers: newConfig as any
                    });
                  }}
                />

                <div className="col-span-2 mt-2 p-4 bg-stone-50 rounded-lg border border-stone-200 dark:bg-stone-800/50 dark:border-stone-700">
                  <h4 className="text-sm font-semibold mb-3 text-stone-800 dark:text-stone-200">Parametri del Modello</h4>
                  <div className="grid gap-4 md:grid-cols-2">

                  {currentDriverType === 'users' && stream.drivers?.model === 'users' && (
                    <>
                      <Input label="Utenti attivi iniziali" type="number" value={stream.drivers.startingUsers ?? 0} onChange={(e: any) => updateStream(stream.id, { drivers: { ...stream.drivers, model: 'users', startingUsers: Number(e.target.value) } as any })} />
                      <Input label="Nuovi utenti al mese" type="number" value={stream.drivers.monthlyNewUsers ?? 0} onChange={(e: any) => updateStream(stream.id, { drivers: { ...stream.drivers, model: 'users', monthlyNewUsers: Number(e.target.value) } as any })} />
                      <Input label="Prezzo per utente (€)" type="number" value={stream.drivers.pricePerUser ?? 0} onChange={(e: any) => updateStream(stream.id, { drivers: { ...stream.drivers, model: 'users', pricePerUser: Number(e.target.value) } as any })} />
                      <Input label="Tasso di abbandono mensile (Churn %)" type="number" suffix="%" value={stream.drivers.churnRate ?? 0} onChange={(e: any) => updateStream(stream.id, { drivers: { ...stream.drivers, model: 'users', churnRate: Number(e.target.value) } as any })} />
                      <Input label="Crescita annuale acquisizione (%)" type="number" suffix="%" value={stream.drivers.annualGrowthRate ?? 0} onChange={(e: any) => updateStream(stream.id, { drivers: { ...stream.drivers, model: 'users', annualGrowthRate: Number(e.target.value) } as any })} />
                    </>
                  )}

                  {currentDriverType === 'traffic' && stream.drivers?.model === 'traffic' && (
                    <>
                      <Input label="Traffico mensile iniziale (Visitatori)" type="number" value={stream.drivers.monthlyTraffic ?? 0} onChange={(e: any) => updateStream(stream.id, { drivers: { ...stream.drivers, model: 'traffic', monthlyTraffic: Number(e.target.value) } as any })} />
                      <Input label="Tasso di conversione (%)" type="number" suffix="%" value={stream.drivers.conversionRate ?? 0} onChange={(e: any) => updateStream(stream.id, { drivers: { ...stream.drivers, model: 'traffic', conversionRate: Number(e.target.value) } as any })} />
                      <Input label="Valore medio ordine (AOV in €)" type="number" value={stream.drivers.averageOrderValue ?? 0} onChange={(e: any) => updateStream(stream.id, { drivers: { ...stream.drivers, model: 'traffic', averageOrderValue: Number(e.target.value) } as any })} />
                      <Input label="Crescita annuale traffico (%)" type="number" suffix="%" value={stream.drivers.annualGrowthRate ?? 0} onChange={(e: any) => updateStream(stream.id, { drivers: { ...stream.drivers, model: 'traffic', annualGrowthRate: Number(e.target.value) } as any })} />
                    </>
                  )}

                  {currentDriverType === 'transactions' && stream.drivers?.model === 'transactions' && (
                    <>
                      <Input label="Transazioni mensili" type="number" value={stream.drivers.monthlyTransactions ?? 0} onChange={(e: any) => updateStream(stream.id, { drivers: { ...stream.drivers, model: 'transactions', monthlyTransactions: Number(e.target.value) } as any })} />
                      <Input label="Valore medio transazione (€)" type="number" value={stream.drivers.averageTransactionValue ?? 0} onChange={(e: any) => updateStream(stream.id, { drivers: { ...stream.drivers, model: 'transactions', averageTransactionValue: Number(e.target.value) } as any })} />
                      <Input label="Take Rate (Tasso di trattenuta %)" type="number" suffix="%" value={stream.drivers.takeRate ?? 0} onChange={(e: any) => updateStream(stream.id, { drivers: { ...stream.drivers, model: 'transactions', takeRate: Number(e.target.value) } as any })} />
                      <Input label="Crescita annuale transazioni (%)" type="number" suffix="%" value={stream.drivers.annualGrowthRate ?? 0} onChange={(e: any) => updateStream(stream.id, { drivers: { ...stream.drivers, model: 'transactions', annualGrowthRate: Number(e.target.value) } as any })} />
                    </>
                  )}

                  {currentDriverType === 'clients' && stream.drivers?.model === 'clients' && (
                    <>
                      <Input label="Clienti attivi iniziali" type="number" value={stream.drivers.startingClients ?? 0} onChange={(e: any) => updateStream(stream.id, { drivers: { ...stream.drivers, model: 'clients', startingClients: Number(e.target.value) } as any })} />
                      <Input label="Nuovi clienti al mese" type="number" value={stream.drivers.newClientsPerMonth ?? 0} onChange={(e: any) => updateStream(stream.id, { drivers: { ...stream.drivers, model: 'clients', newClientsPerMonth: Number(e.target.value) } as any })} />
                      <Input label="Tasso di ritenzione mensile (%)" type="number" suffix="%" value={stream.drivers.retentionRate ?? 0} onChange={(e: any) => updateStream(stream.id, { drivers: { ...stream.drivers, model: 'clients', retentionRate: Number(e.target.value) } as any })} />
                      <Input label="Valore medio contratto (€/mese)" type="number" value={stream.drivers.averageContractValue ?? 0} onChange={(e: any) => updateStream(stream.id, { drivers: { ...stream.drivers, model: 'clients', averageContractValue: Number(e.target.value) } as any })} />
                      <Input label="Crescita annuale acquisizione (%)" type="number" suffix="%" value={stream.drivers.annualGrowthRate ?? 0} onChange={(e: any) => updateStream(stream.id, { drivers: { ...stream.drivers, model: 'clients', annualGrowthRate: Number(e.target.value) } as any })} />
                    </>
                  )}

                  {currentDriverType === 'units' && stream.drivers?.model === 'units' && (
                    <>
                      <Input label="Unità vendute al mese" type="number" value={stream.drivers.unitsSoldPerMonth ?? 0} onChange={(e: any) => updateStream(stream.id, { drivers: { ...stream.drivers, model: 'units', unitsSoldPerMonth: Number(e.target.value) } as any })} />
                      <Input label="Prezzo per unità (€)" type="number" value={stream.drivers.unitPrice ?? 0} onChange={(e: any) => updateStream(stream.id, { drivers: { ...stream.drivers, model: 'units', unitPrice: Number(e.target.value) } as any })} />
                      <Input label="Crescita annuale vendite (%)" type="number" suffix="%" value={stream.drivers.annualGrowthRate ?? 0} onChange={(e: any) => updateStream(stream.id, { drivers: { ...stream.drivers, model: 'units', annualGrowthRate: Number(e.target.value) } as any })} />
                    </>
                  )}

                  {currentDriverType === 'capacity' && stream.drivers?.model === 'capacity' && (
                    <>
                      <Input label="Capacità totale mensile (es. posti)" type="number" value={stream.drivers.capacity ?? 0} onChange={(e: any) => updateStream(stream.id, { drivers: { ...stream.drivers, model: 'capacity', capacity: Number(e.target.value) } as any })} />
                      <Input label="Tasso di utilizzo medio (%)" type="number" suffix="%" value={stream.drivers.utilizationRate ?? 0} onChange={(e: any) => updateStream(stream.id, { drivers: { ...stream.drivers, model: 'capacity', utilizationRate: Number(e.target.value) } as any })} />
                      <Input label="Prezzo medio per utilizzo (€)" type="number" value={stream.drivers.price ?? 0} onChange={(e: any) => updateStream(stream.id, { drivers: { ...stream.drivers, model: 'capacity', price: Number(e.target.value) } as any })} />
                      <Input label="Crescita annuale ricavi (%)" type="number" suffix="%" value={stream.drivers.annualGrowthRate ?? 0} onChange={(e: any) => updateStream(stream.id, { drivers: { ...stream.drivers, model: 'capacity', annualGrowthRate: Number(e.target.value) } as any })} />
                    </>
                  )}

                  </div>
                </div>

              </div>
              <SectionDivider label="Opzioni avanzate" />
              <div className="grid gap-4 md:grid-cols-2">
                <Input label="IVA" suffix="%" type="number" value={stream.vatRate} onChange={(event: any) => updateStream(stream.id, { vatRate: Number(event.target.value) })} />
                <div className="grid grid-cols-2 gap-2">
                  <Input label="Pagamento p0" suffix="%" type="number" value={stream.paymentTerms.p0} onChange={(event: any) => updateStream(stream.id, { paymentTerms: { ...stream.paymentTerms, p0: Number(event.target.value) } })} />
                  <Input label="Pagamento p30" suffix="%" type="number" value={stream.paymentTerms.p30} onChange={(event: any) => updateStream(stream.id, { paymentTerms: { ...stream.paymentTerms, p30: Number(event.target.value) } })} />
                  <Input label="Pagamento p60" suffix="%" type="number" value={stream.paymentTerms.p60} onChange={(event: any) => updateStream(stream.id, { paymentTerms: { ...stream.paymentTerms, p60: Number(event.target.value) } })} />
                  <Input label="Pagamento p90" suffix="%" type="number" value={stream.paymentTerms.p90} onChange={(event: any) => updateStream(stream.id, { paymentTerms: { ...stream.paymentTerms, p90: Number(event.target.value) } })} />
                </div>

                <GatedFeature
                  gate="seasonalityInputs"
                  fallback={<UpgradePrompt compact featureName="Stagionalità ricavi" requiredTier="pro" description="Sblocca i moltiplicatori mensili per modellare stagionalità reale." />}
                >
                  <div className="space-y-2 md:col-span-2">
                    <p className="text-sm font-medium text-stone-800 dark:text-stone-200">Stagionalità</p>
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
                      onChange={(event: any) => updateStream(stream.id, { historicalMonthlyRevenue: Number(event.target.value) })}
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
