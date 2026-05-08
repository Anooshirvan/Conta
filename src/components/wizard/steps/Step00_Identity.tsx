import React, { useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { BusinessConfig } from '../../../finance/types';
import { BUSINESS_MODELS, ITALY_REGIONS } from '../../../core/constants/benchmarks';
import { Card } from '../../ui/Card';
import { SectionDivider } from '../../ui/SectionDivider';
import { Select } from '../../ui/Select';
import { Input } from '../../ui/Input';
import { GatedFeature } from '../../ui/GatedFeature';

const stageOptions = [
  { value: 'pre-launch', icon: '🌱', title: 'Pre-lancio', desc: 'Idea o piano. Non ho ancora fatturato.' },
  { value: 'early', icon: '🚀', title: 'In avvio', desc: 'Primi ricavi. Meno di 18 mesi di attivita.' },
  { value: 'existing', icon: '🏢', title: 'Gia operativo', desc: 'Business esistente con storico dati.' },
] as const;

const formSchema = z.object({
  businessModel: z.string().min(1, 'Seleziona il modello di business'),
  businessStage: z.enum(['pre-launch', 'early', 'existing']),
  operatingYears: z.string().optional(),
  countryCode: z.string().min(1, 'Seleziona il paese'),
  region: z.string().optional(),
  currencyCode: z.string().min(1),
  vatRateDefault: z.coerce.number().min(0).max(100),
  startMonth: z.coerce.number().min(1).max(12),
  startYear: z.coerce.number().min(2020).max(2100),
  projectionHorizon: z.coerce.number().min(1).max(5),
  initialCash: z.coerce.number().min(0),
  legalForm: z.string().optional(),
  regime: z.string().optional(),
  existingRevenue12m: z.coerce.number().optional(),
});

type FormValues = z.infer<typeof formSchema>;

interface Step00IdentityProps {
  business: BusinessConfig;
  onSave: (_business: BusinessConfig) => void;
}

const LEGAL_FORMS_IT = ['SRL', 'SRLS', 'SPA', 'SNC', 'SAS', 'Ditta individuale', 'Libero professionista'];

export function Step00_Identity({ business, onSave }: Step00IdentityProps) {
  const [showCurrencyEditor, setShowCurrencyEditor] = useState(false);
  const [showVatEditor, setShowVatEditor] = useState(false);
  const { register, watch, setValue, formState } = useForm<FormValues>({
    resolver: zodResolver(formSchema) as any,
    mode: 'onBlur',
    defaultValues: {
      businessModel: business.businessModel,
      businessStage: business.businessStage ?? 'pre-launch',
      countryCode: business.countryCode ?? 'IT',
      region: business.region ?? 'Lombardia',
      currencyCode: business.currencyCode ?? 'EUR',
      vatRateDefault: business.vatRateDefault ?? 22,
      startMonth: business.startMonth ?? 1,
      startYear: business.startYear,
      projectionHorizon: business.projectionHorizon ?? 3,
      initialCash: business.initialCash ?? 0,
      legalForm: business.legalForm ?? 'SRL',
      regime: business.regime ?? 'Ordinario',
      existingRevenue12m: undefined,
    },
  });

  const values = watch();
  React.useEffect(() => {
    onSave({
      ...business,
      businessModel: values.businessModel,
      businessStage: values.businessStage,
      countryCode: values.countryCode,
      region: values.region ?? '',
      currencyCode: values.currencyCode,
      vatRateDefault: Number(values.vatRateDefault),
      startMonth: Number(values.startMonth),
      startYear: Number(values.startYear),
      projectionHorizon: Number(values.projectionHorizon),
      initialCash: Number(values.initialCash),
      legalForm: values.legalForm ?? '',
      regime: values.regime ?? 'Ordinario',
      currency: values.currencyCode,
    });
  }, [values, business, onSave]);

  const selectedModel = useMemo(
    () => BUSINESS_MODELS.find((item) => item.value === values.businessModel),
    [values.businessModel]
  );

  const forfettarioInvalid = values.regime === 'Forfettario' && !['Ditta individuale', 'Libero professionista'].includes(values.legalForm ?? '');
  const forfettarioThreshold = values.regime === 'Forfettario' && (values.existingRevenue12m ?? 0) > 85000;

  return (
    <div className="space-y-6">
      <Card
        title="Raccontaci del tuo progetto"
        subtitle="Queste informazioni personalizzano tutto il modello, dai calcoli fiscali alle stime AI."
        badge={{ label: 'Step 0 di 11', color: 'blue' }}
      >
        <SectionDivider label="Il tuo business" />
        <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {BUSINESS_MODELS.map((model) => {
            const active = values.businessModel === model.value;
            return (
              <button
                key={model.value}
                type="button"
                aria-label={`Seleziona modello ${model.label}`}
                onClick={() => setValue('businessModel', model.value)}
                className={`rounded-xl border p-3 text-left transition ${
                  active
                    ? 'border-blue-300 bg-blue-50 dark:border-blue-700 dark:bg-blue-900/20'
                    : 'border-stone-200 bg-white hover:border-stone-300 dark:border-stone-700 dark:bg-stone-900'
                }`}
              >
                <div className="mb-2 text-3xl">{model.icon}</div>
                <p className="text-sm font-semibold text-stone-900 dark:text-stone-100">{model.label}</p>
                <p className="text-xs text-stone-500 dark:text-stone-400">{model.desc}</p>
              </button>
            );
          })}
        </div>
        {selectedModel && (
          <div className="mt-3 rounded-lg border border-blue-200 bg-blue-50 p-3 text-sm text-blue-800 dark:border-blue-700 dark:bg-blue-900/20 dark:text-blue-200">
            Modello selezionato: <strong>{selectedModel.label}</strong>. Ti guideremo sui passaggi piu importanti per questo tipo di business.
          </div>
        )}

        <SectionDivider label="A che punto sei?" description="Questa scelta modifica benchmark e suggerimenti." />
        <div className="grid gap-3 sm:grid-cols-3">
          {stageOptions.map((stage) => {
            const active = values.businessStage === stage.value;
            return (
              <button
                type="button"
                key={stage.value}
                aria-label={`Stadio ${stage.title}`}
                onClick={() => setValue('businessStage', stage.value)}
                className={`rounded-xl border p-3 text-left ${
                  active
                    ? 'border-blue-300 bg-blue-50 dark:border-blue-700 dark:bg-blue-900/20'
                    : 'border-stone-200 dark:border-stone-700'
                }`}
              >
                <div className="text-2xl">{stage.icon}</div>
                <p className="text-sm font-semibold text-stone-900 dark:text-stone-100">{stage.title}</p>
                <p className="text-xs text-stone-500 dark:text-stone-400">{stage.desc}</p>
              </button>
            );
          })}
        </div>
        {values.businessStage === 'existing' && (
          <Select
            label="Da quanti anni e attivo il business?"
            options={[
              { value: '1-2', label: '1-2 anni' },
              { value: '3-5', label: '3-5 anni' },
              { value: '5+', label: '5+ anni' },
            ]}
            {...register('operatingYears')}
            defaultValue="1-2"
          />
        )}
      </Card>

      <Card>
        <SectionDivider label="Dove operi?" />
        <div className="grid gap-4 md:grid-cols-2">
          <GatedFeature gate="countrySelection" showUpgradeHint>
            <Select
              label="Paese"
              options={[{ value: 'IT', label: '🇮🇹 Italia' }, { value: 'FR', label: '🇫🇷 Francia', disabled: true }]}
              {...register('countryCode')}
              defaultValue={values.countryCode}
              onChange={(event) => {
                setValue('countryCode', event.target.value);
                if (event.target.value === 'IT') {
                  setValue('currencyCode', 'EUR');
                  setValue('vatRateDefault', 22);
                }
              }}
            />
          </GatedFeature>
          {values.countryCode === 'IT' && (
            <Select
              label="Regione"
              hint="La regione puo influenzare il tasso IRAP"
              helpText="L'IRAP ha un'aliquota base del 3,9% ma alcune regioni applicano aliquote diverse."
              options={ITALY_REGIONS.map((region) => ({ value: region, label: region }))}
              {...register('region')}
              defaultValue={values.region}
            />
          )}
          <div>
            <label className="text-sm font-medium text-stone-800 dark:text-stone-200">Valuta</label>
            {!showCurrencyEditor ? (
              <button
                type="button"
                aria-label="Modifica valuta"
                onClick={() => setShowCurrencyEditor(true)}
                className="mt-2 rounded-full border border-stone-200 px-3 py-1 text-sm dark:border-stone-700"
              >
                {values.currencyCode} (tocca per modificare)
              </button>
            ) : (
              <Select
                label="Valuta"
                options={[{ value: 'EUR', label: 'Euro (EUR)' }, { value: 'USD', label: 'US Dollar (USD)' }]}
                {...register('currencyCode')}
                defaultValue={values.currencyCode}
              />
            )}
          </div>
          <div>
            {!showVatEditor ? (
              <button
                type="button"
                aria-label="Modifica IVA standard"
                onClick={() => setShowVatEditor(true)}
                className="mt-7 rounded-lg border border-stone-200 px-3 py-2 text-sm dark:border-stone-700"
              >
                IVA standard: {values.vatRateDefault}%
              </button>
            ) : (
              <Input label="Aliquota IVA standard" suffix="%" type="number" {...register('vatRateDefault')} />
            )}
          </div>
        </div>
      </Card>

      <Card>
        <SectionDivider label="Quando iniziamo?" />
        <div className="grid gap-4 md:grid-cols-2">
          <Select
            label="Mese di inizio"
            hint="Il mese da cui inizia la proiezione finanziaria"
            options={Array.from({ length: 12 }, (_, index) => ({ value: String(index + 1), label: `${index + 1}` }))}
            {...register('startMonth')}
            defaultValue={String(values.startMonth)}
          />
          <Input label="Anno di inizio" type="number" {...register('startYear')} />
          <Select
            label="Orizzonte proiezione"
            hint="36 mesi e il minimo raccomandato per piani d'investimento"
            options={[
              { value: '1', label: '12 mesi' },
              { value: '2', label: '24 mesi' },
              { value: '3', label: '36 mesi' },
              { value: '4', label: '48 mesi' },
              { value: '5', label: '60 mesi' },
            ]}
            {...register('projectionHorizon')}
            defaultValue={String(values.projectionHorizon)}
          />
          <Input
            label="Cassa iniziale"
            prefix="€"
            type="number"
            helpText="I fondi disponibili prima di avviare il progetto. Ci aiuta a capire da dove parte la cassa."
            {...register('initialCash')}
          />
        </div>
      </Card>

      <Card>
        <SectionDivider label="Struttura legale" />
        <div className="grid gap-4 md:grid-cols-2">
          <Select label="Forma giuridica" options={LEGAL_FORMS_IT.map((form) => ({ value: form, label: form }))} {...register('legalForm')} defaultValue={values.legalForm} />
          <div className="space-y-2">
            <p className="text-sm font-medium text-stone-800 dark:text-stone-200">Regime fiscale</p>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {['Ordinario', 'Forfettario'].map((regime) => (
                <button
                  key={regime}
                  type="button"
                  aria-label={`Seleziona regime ${regime}`}
                  onClick={() => setValue('regime', regime)}
                  className={`rounded-xl border p-3 text-left ${
                    values.regime === regime ? 'border-blue-300 bg-blue-50 dark:border-blue-700 dark:bg-blue-900/20' : 'border-stone-200 dark:border-stone-700'
                  }`}
                >
                  <p className="text-sm font-semibold text-stone-900 dark:text-stone-100">Regime {regime}</p>
                  <p className="text-xs text-stone-500 dark:text-stone-400">
                    {regime === 'Ordinario' ? 'IRES 24% + IRAP 3.9% su reddito imponibile' : 'Imposta sostitutiva 15% su base forfettaria'}
                  </p>
                </button>
              ))}
            </div>
          </div>
        </div>
        {values.regime === 'Forfettario' && values.businessStage === 'existing' && (
          <div className="mt-4">
            <Input label="Ricavi ultimi 12 mesi" prefix="€" type="number" {...register('existingRevenue12m')} />
          </div>
        )}
        {forfettarioInvalid && (
          <p className="mt-3 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
            Il regime forfettario e disponibile solo per ditte individuali e liberi professionisti.
          </p>
        )}
        {forfettarioThreshold && (
          <p className="mt-3 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-800">
            I ricavi superano la soglia di 85.000€ per il regime forfettario.
          </p>
        )}
      </Card>

      {Object.keys(formState.errors).length > 0 && (
        <p className="text-sm text-red-600">Completa i campi obbligatori per continuare: modello, stadio, paese e data di inizio.</p>
      )}
    </div>
  );
}
