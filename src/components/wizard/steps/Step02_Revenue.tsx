import React, { useMemo, useState } from 'react';
import { Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis, Bar, BarChart } from 'recharts';
import { BusinessConfig, RevenueStream, DriverType } from '../../../finance/types';
import { generateRevenueFromDrivers } from '../../../finance/driverEngine';
import { Card } from '../../ui/Card';
import { Input } from '../../ui/Input';
import { AIButton } from '../../ui/AIButton';
import { SectionDivider } from '../../ui/SectionDivider';
import { UpgradePrompt } from '../../ui/UpgradePrompt';
import { useSubscription } from '../../../contexts/SubscriptionContext';
import { mockAISuggest } from '../../../core/constants/benchmarks';
import { GatedFeature } from '../../ui/GatedFeature';

interface Step02RevenueProps {
  business: BusinessConfig;
  streams: RevenueStream[];
  onSave: (_streams: RevenueStream[]) => void;
}

const DRIVER_TYPE_OPTIONS: Array<{ value: DriverType; label: string; icon: string }> = [
  { value: 'users', label: 'Users / Customers', icon: '👤' },
  { value: 'traffic', label: 'Traffic & Conversions', icon: '🌐' },
  { value: 'transactions', label: 'Transactions', icon: '🔄' },
  { value: 'clients', label: 'Clients & Contracts', icon: '🤝' },
  { value: 'units', label: 'Units Sold', icon: '📦' },
  { value: 'capacity', label: 'Capacity & Utilization', icon: '🏨' },
];

const monthNames = ['Gen', 'Feb', 'Mar', 'Apr', 'Mag', 'Giu', 'Lug', 'Ago', 'Set', 'Ott', 'Nov', 'Dic'];

export function Step02_Revenue({ business, streams, onSave }: Step02RevenueProps) {
  const { gates } = useSubscription();
  const [activeStreamId, setActiveStreamId] = useState<string>(streams[0]?.id ?? '');
  const [aiLoadingField, setAiLoadingField] = useState<string | null>(null);
  const [aiResult, setAiResult] = useState<string | null>(null);
  const [benchmarkLoading, setBenchmarkLoading] = useState(false);
  const [benchmarkResult, setBenchmarkResult] = useState<string | null>(null);

  const projectionMonths = (business.projectionHorizon ?? 3) * 12;
  const projectionYears = business.projectionHorizon ?? 3;

  const canAddMore = streams.length < gates.streamCount;

  const withFallback = streams.length > 0 ? streams : [];

  const chartData = useMemo(() => {
    // Generate actual projections using the driver engine
    const projectedStreams = generateRevenueFromDrivers(withFallback, projectionYears);

    return Array.from({ length: Math.min(36, projectionMonths) }, (_, i) => {
      const month = i + 1;
      const total = projectedStreams.reduce((sum, stream) => {
        if (stream.monthlyRevenue && stream.monthlyRevenue[i] !== undefined) {
          return sum + stream.monthlyRevenue[i];
        }
        // Fallback to base price if no drivers configured properly
        return sum + (stream.basePrice || 0);
      }, 0);
      return { month, total: Math.round(total) };
    });
  }, [withFallback, projectionYears, projectionMonths]);

  const metrics = useMemo(() => {
    const year1 = chartData.slice(0, 12).reduce((sum, row) => sum + row.total, 0);
    const year3 = chartData.slice(24, 36).reduce((sum, row) => sum + row.total, 0);
    const growth = year1 > 0 ? ((year3 - year1) / year1) * 100 : 0;
    return { year1, year3, growth };
  }, [chartData]);

  const updateStream = (id: string, updates: Partial<RevenueStream>) => {
    onSave(streams.map((stream) => (stream.id === id ? { ...stream, ...updates } : stream)));
  };

  const updateStreamDriver = (id: string, driverUpdates: any) => {
    onSave(streams.map((stream) => {
      if (stream.id === id) {
        return {
          ...stream,
          drivers: {
            ...stream.drivers,
            ...driverUpdates
          }
        } as RevenueStream;
      }
      return stream;
    }));
  };

  const switchDriverType = (id: string, newType: DriverType) => {
    onSave(streams.map((stream) => {
      if (stream.id === id) {
        let newDrivers: any = { model: newType };
        // Initialize default fields based on type
        switch (newType) {
          case 'users':
            newDrivers = { model: 'users', startingUsers: 0, monthlyNewUsers: 10, churnRate: 5, pricePerUser: 10, annualGrowthRate: 0 };
            break;
          case 'traffic':
            newDrivers = { model: 'traffic', monthlyTraffic: 1000, conversionRate: 2, averageOrderValue: 50, annualGrowthRate: 0 };
            break;
          case 'transactions':
            newDrivers = { model: 'transactions', monthlyTransactions: 500, averageTransactionValue: 100, takeRate: 5, annualGrowthRate: 0 };
            break;
          case 'clients':
            newDrivers = { model: 'clients', startingClients: 0, newClientsPerMonth: 2, retentionRate: 90, averageContractValue: 1000, annualGrowthRate: 0 };
            break;
          case 'units':
            newDrivers = { model: 'units', unitsSoldPerMonth: 100, unitPrice: 20, annualGrowthRate: 0 };
            break;
          case 'capacity':
            newDrivers = { model: 'capacity', capacity: 100, utilizationRate: 50, price: 30, annualGrowthRate: 0 };
            break;
        }

        return {
          ...stream,
          calculationSource: 'drivers',
          drivers: newDrivers
        } as RevenueStream;
      }
      return stream;
    }));
  };

  const addStream = () => {
    if (!canAddMore) return;
    const newStream: RevenueStream = {
      id: `stream-${Date.now()}`,
      name: '',
      type: 'Recurring',
      calculationSource: 'drivers',
      drivers: {
        model: 'users',
        startingUsers: 0,
        monthlyNewUsers: 10,
        churnRate: 5,
        pricePerUser: 49,
        annualGrowthRate: 10
      },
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

  // Helper function to render specific inputs based on driver type
  const renderDriverInputs = (stream: RevenueStream) => {
    if (!stream.drivers) return null;
    const model = stream.drivers.model;
    const drivers: any = stream.drivers;

    switch (model) {
      case 'users':
        return (
          <>
            <Input label="Starting Users" type="number" value={drivers.startingUsers || 0} onChange={(e) => updateStreamDriver(stream.id, { startingUsers: Number(e.target.value) })} />
            <Input label="New Users / Month" type="number" value={drivers.monthlyNewUsers || 0} onChange={(e) => updateStreamDriver(stream.id, { monthlyNewUsers: Number(e.target.value) })} />
            <Input label="Churn Rate" suffix="%" type="number" value={drivers.churnRate || 0} onChange={(e) => updateStreamDriver(stream.id, { churnRate: Number(e.target.value) })} />
            <Input label="Price per User" prefix="€" type="number" value={drivers.pricePerUser || 0} onChange={(e) => updateStreamDriver(stream.id, { pricePerUser: Number(e.target.value) })} />
            <Input label="Annual Growth Rate" suffix="%" type="number" value={drivers.annualGrowthRate || 0} onChange={(e) => updateStreamDriver(stream.id, { annualGrowthRate: Number(e.target.value) })} />
          </>
        );
      case 'traffic':
        return (
          <>
            <Input label="Monthly Traffic" type="number" value={drivers.monthlyTraffic || 0} onChange={(e) => updateStreamDriver(stream.id, { monthlyTraffic: Number(e.target.value) })} />
            <Input label="Conversion Rate" suffix="%" type="number" value={drivers.conversionRate || 0} onChange={(e) => updateStreamDriver(stream.id, { conversionRate: Number(e.target.value) })} />
            <Input label="Average Order Value" prefix="€" type="number" value={drivers.averageOrderValue || 0} onChange={(e) => updateStreamDriver(stream.id, { averageOrderValue: Number(e.target.value) })} />
            <Input label="Annual Growth Rate" suffix="%" type="number" value={drivers.annualGrowthRate || 0} onChange={(e) => updateStreamDriver(stream.id, { annualGrowthRate: Number(e.target.value) })} />
          </>
        );
      case 'transactions':
        return (
          <>
            <Input label="Monthly Transactions" type="number" value={drivers.monthlyTransactions || 0} onChange={(e) => updateStreamDriver(stream.id, { monthlyTransactions: Number(e.target.value) })} />
            <Input label="Avg Transaction Value" prefix="€" type="number" value={drivers.averageTransactionValue || 0} onChange={(e) => updateStreamDriver(stream.id, { averageTransactionValue: Number(e.target.value) })} />
            <Input label="Take Rate" suffix="%" type="number" value={drivers.takeRate || 0} onChange={(e) => updateStreamDriver(stream.id, { takeRate: Number(e.target.value) })} />
            <Input label="Annual Growth Rate" suffix="%" type="number" value={drivers.annualGrowthRate || 0} onChange={(e) => updateStreamDriver(stream.id, { annualGrowthRate: Number(e.target.value) })} />
          </>
        );
      case 'clients':
        return (
          <>
            <Input label="Starting Clients" type="number" value={drivers.startingClients || 0} onChange={(e) => updateStreamDriver(stream.id, { startingClients: Number(e.target.value) })} />
            <Input label="New Clients / Month" type="number" value={drivers.newClientsPerMonth || 0} onChange={(e) => updateStreamDriver(stream.id, { newClientsPerMonth: Number(e.target.value) })} />
            <Input label="Retention Rate" suffix="%" type="number" value={drivers.retentionRate || 0} onChange={(e) => updateStreamDriver(stream.id, { retentionRate: Number(e.target.value) })} />
            <Input label="Avg Contract Value" prefix="€" type="number" value={drivers.averageContractValue || 0} onChange={(e) => updateStreamDriver(stream.id, { averageContractValue: Number(e.target.value) })} />
            <Input label="Annual Growth Rate" suffix="%" type="number" value={drivers.annualGrowthRate || 0} onChange={(e) => updateStreamDriver(stream.id, { annualGrowthRate: Number(e.target.value) })} />
          </>
        );
      case 'units':
        return (
          <>
            <Input label="Units Sold / Month" type="number" value={drivers.unitsSoldPerMonth || 0} onChange={(e) => updateStreamDriver(stream.id, { unitsSoldPerMonth: Number(e.target.value) })} />
            <Input label="Unit Price" prefix="€" type="number" value={drivers.unitPrice || 0} onChange={(e) => updateStreamDriver(stream.id, { unitPrice: Number(e.target.value) })} />
            <Input label="Annual Growth Rate" suffix="%" type="number" value={drivers.annualGrowthRate || 0} onChange={(e) => updateStreamDriver(stream.id, { annualGrowthRate: Number(e.target.value) })} />
          </>
        );
      case 'capacity':
        return (
          <>
            <Input label="Total Capacity" type="number" value={drivers.capacity || 0} onChange={(e) => updateStreamDriver(stream.id, { capacity: Number(e.target.value) })} />
            <Input label="Utilization Rate" suffix="%" type="number" value={drivers.utilizationRate || 0} onChange={(e) => updateStreamDriver(stream.id, { utilizationRate: Number(e.target.value) })} />
            <Input label="Price" prefix="€" type="number" value={drivers.price || 0} onChange={(e) => updateStreamDriver(stream.id, { price: Number(e.target.value) })} />
            <Input label="Annual Growth Rate" suffix="%" type="number" value={drivers.annualGrowthRate || 0} onChange={(e) => updateStreamDriver(stream.id, { annualGrowthRate: Number(e.target.value) })} />
          </>
        );
      default:
        return null;
    }
  };

  return (
    <div className="space-y-6">
      <Card title="Step 2 — Flussi di Ricavo" subtitle="Definisci da dove arrivano i soldi. Puoi aggiungere piu flussi se il tuo business ha piu fonti di entrata.">
        {streams.map((stream) => {
          const isActive = stream.id === activeStreamId || streams.length === 1;
          const driverModel = stream.drivers?.model || 'users';

          // Basic estimate for subtitle
          let firstMonthEstimate = 0;
          if (stream.drivers) {
            const tempProjected = generateRevenueFromDrivers([{...stream}], 1);
            if (tempProjected[0] && tempProjected[0].monthlyRevenue && tempProjected[0].monthlyRevenue.length > 0) {
              firstMonthEstimate = tempProjected[0].monthlyRevenue[0];
            }
          }

          return (
            <Card
              key={stream.id}
              title={stream.name || 'Nuovo flusso'}
              subtitle={`€${Math.round(firstMonthEstimate)}/mese iniziale`}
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

                <div className="md:col-span-2">
                  <label className="mb-1 block text-sm font-medium text-stone-800 dark:text-stone-200">Business Driver (Motore di Ricavo)</label>
                  <div className="flex flex-wrap gap-2">
                    {DRIVER_TYPE_OPTIONS.map((option) => (
                      <button
                        key={option.value}
                        type="button"
                        onClick={() => switchDriverType(stream.id, option.value)}
                        className={`rounded-full border px-3 py-1 text-xs ${
                          driverModel === option.value
                            ? 'border-blue-300 bg-blue-50 text-blue-700 dark:border-blue-700 dark:bg-blue-900/20 dark:text-blue-200'
                            : 'border-stone-200 text-stone-600 dark:border-stone-700 dark:text-stone-300'
                        }`}
                      >
                        {option.icon} {option.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="md:col-span-2">
                   <SectionDivider label="Configurazione Driver" />
                </div>

                {renderDriverInputs(stream)}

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
