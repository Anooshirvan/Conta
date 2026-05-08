
import React, { useState, useEffect, useMemo } from 'react';
import { createRoot } from 'react-dom/client';
import * as XLSX from 'xlsx';
import { 
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, AreaChart, Area, ComposedChart, Line
} from 'recharts';
import { 
  ChevronRight, ChevronLeft, Download, FileSpreadsheet, Building2, TrendingUp, Users, Wallet, 
  Settings2, PieChart, Info, AlertTriangle, CheckCircle2, Loader2, Plus, Trash2, 
  Briefcase, Landmark, Percent, Calendar, ClipboardCheck, ArrowRightLeft, Layers, Eye, Copy, Edit3, X,
  RefreshCw, DollarSign, Receipt, FileText, Activity, Lightbulb, User as UserIcon, LogOut, Save
} from 'lucide-react';
import ReportView from './src/components/ReportView';
import { AuthProvider, useAuth } from './src/contexts/AuthContext';
import { SubscriptionProvider } from './src/contexts/SubscriptionContext';
import { StorageService } from './src/services/storage';
import { AIMagicButton } from './src/components/AIMagicButton';
import { AIService } from './src/services/ai';
import { trackUsage } from './src/lib/usage';
import { EmptyStatePrompt, FieldTooltip, StageBanner, StepHeader } from './src/components/WizardHelpers';
import { Step00_Identity } from './src/components/wizard/steps/Step00_Identity';
import { Step02_Revenue } from './src/components/wizard/steps/Step02_Revenue';
import { WizardShell } from './src/components/wizard/WizardShell';
import { getStep2Defaults } from './src/core/constants/benchmarks';
import { StepStatus } from './src/components/wizard/types';

// --- Types & Interfaces ---

interface PaymentTerms {
  p0: number; // % immediate
  p30: number; // % after 30 days
  p60: number; // % after 60 days
  p90: number; // % after 90 days
}

interface RevenueStream {
  id: string;
  name: string;
  type: string;
  calculationSource?: 'manual' | 'drivers';
  modelType?: any;
  drivers?: any;
  basePrice: number;
  volumeType?: 'users' | 'orders' | 'hours' | 'covers' | 'units' | 'gmv' | 'custom';
  baseVolume?: number;
  growthRate: number;
  churnRate: number;
  historicalMonthlyRevenue?: number;
  vatRate: number;
  paymentTerms: PaymentTerms;
}

interface CostItem {
  id: string;
  name: string;
  amount: number;
  type: 'fixed' | 'variable' | 'purchase';
  frequency: 'monthly' | 'one-time';
  occurrenceMonth?: number;
  category: string;
  vatRate: number;
  paymentTerms: PaymentTerms;
  stockVariation?: number;
}

interface PersonnelItem {
  id: string;
  role: string;
  salary: number;
  count: number;
  startMonth: number;
  has14th: boolean;
  inpsRate: number;
  tfrRate: number;
  employerCostMultiplier?: number;
  bonusMonths?: number;
}

interface CapexItem {
  id: string;
  name: string;
  amount: number;
  usefulLife: number;
  depreciationRate: number;
  purchaseMonth: number;
}

interface ScenarioData {
  name: string;
  revenueStreams: RevenueStream[];
  costs: CostItem[];
  purchases: CostItem[];
  personnel: PersonnelItem[];
  capex: CapexItem[];
}

interface ModelOutput {
  narrative: string;
  engineOutputs?: any;
  sheets: {
    name: string;
    rows: any[][];
  }[];
  kpis: {
    label: string;
    value: string;
    description: string;
    scenarioValues?: Record<string, string>;
  }[];
  chartData: any[]; 
  comparisonData: {
    scenario: string;
    ebitdaY1: number;
    cashY1: number;
    breakEvenMonth: string;
  }[];
}

interface WizardWarning {
  id: string;
  step: number;
  message: string;
}

interface BenchmarkResult {
  query: string;
  marketContext: string;
  sourceNote?: string;
  modelComparison: Array<{
    metric: string;
    modelValue: string;
    benchmarkValue: string;
    gap: string;
  }>;
  positives: string[];
  redFlags: string[];
  nextActions: string[];
  localResources: string[];
}

// --- Constants ---

const BUSINESS_MODELS = ["SaaS", "Ecommerce", "Servizi", "Manifattura", "Ristorante", "Marketplace", "Hardware+SW", "Retail", "Altro"];
const LEGAL_FORMS = ["SRL", "SRLS", "Ditta Individuale", "Startup Innovativa", "SNC", "SAS", "SPA"];
const REGIONS = ["Abruzzo", "Basilicata", "Calabria", "Campania", "Emilia-Romagna", "Friuli Venezia Giulia", "Lazio", "Liguria", "Lombardia", "Marche", "Molise", "Piemonte", "Puglia", "Sardegna", "Sicilia", "Toscana", "Trentino-Alto Adige", "Umbria", "Valle d'Aosta", "Veneto"];

// --- UI Components ---

const StepIndicator = ({
  current,
  total,
  titles,
  warningCounts,
}: {
  current: number;
  total: number;
  titles: string[];
  warningCounts?: Record<number, number>;
}) => (
  <div className="mb-12 px-4">
    <div className="flex items-center justify-between mb-4">
      <span className="text-[10px] font-black text-conta-gold uppercase tracking-[0.2em]">Step {current + 1} di {total}</span>
      <span className="text-[10px] font-black text-conta-coffee-light uppercase tracking-widest">{titles[current]}</span>
    </div>
    <div className="flex space-x-2">
      {Array.from({ length: total }).map((_, i) => (
        <div key={i} className="relative flex-1">
          <div className={`h-1 rounded-full transition-all duration-700 ${i <= current ? 'bg-conta-gold' : 'bg-conta-gold-light/30'}`} />
          {(warningCounts?.[i] ?? 0) > 0 && (
            <span className="absolute -top-4 right-0 min-w-4 h-4 px-1 rounded-full bg-amber-500 text-white text-[9px] font-black leading-4 text-center">
              {warningCounts?.[i]}
            </span>
          )}
        </div>
      ))}
    </div>
  </div>
);

// High-level helper to derive a short, model-aware description per step.
// This is intentionally simple and mirrors the journeys in docs/operating-model-journeys.md.
function getStepDescription(step: number, businessModel: string, regime: string) {
  const baseByStep: Record<number, string> = {
    0: "Dati di base e frame legale/contabile per tutti i calcoli.",
    1: "Definisci scenari base e varianti per il confronto.",
    2: "Configura come l'azienda genera ricavi nel tempo.",
    3: "Imposta acquisti e costi variabili legati al volume.",
    4: "Mappa i costi fissi operativi ricorrenti.",
    5: "Progetta il team e il costo del lavoro.",
    6: "Inserisci investimenti pluriennali e ammortamenti.",
    7: "Regola capitale circolante: incassi, pagamenti, magazzino e IVA.",
    8: "Imposta capitale, prestiti e contributi.",
    9: "Configura tasse e principali voci statutarie.",
    10: "Controlla come i dati verranno mappati nei template Excel.",
    11: "Fai un ultimo check prima di generare il modello.",
  };

  const model = businessModel || "Altro";

  if (step === 2) {
    if (model === "SaaS" || model === "Marketplace") {
      return "Definisci gli stream di ricavo ricorrente (MRR) e le eventuali fee una tantum.";
    }
    if (model === "Ecommerce" || model === "Retail") {
      return "Imposta i ricavi per canale (online, negozio, marketplace) e ticket medio.";
    }
    if (model === "Servizi") {
      return "Descrivi progetti, ore fatturabili e forfait di consulenza.";
    }
    if (model === "Manifattura" || model === "Hardware+SW") {
      return "Definisci i ricavi per linea prodotto o combinazione hardware+software.";
    }
    if (model === "Ristorante") {
      return "Imposta incassi per sala, asporto e delivery, con ticket medio realistico.";
    }
  }

  if (step === 3) {
    if (model === "Ecommerce" || model === "Retail" || model === "Manifattura" || model === "Hardware+SW") {
      return "Inserisci acquisti merci, logistica e altri costi direttamente collegati ai volumi di vendita.";
    }
    if (model === "Ristorante") {
      return "Imposta il food cost (acquisti di materie prime) e altri costi variabili di servizio.";
    }
  }

  if (step === 5 && model === "Servizi") {
    return "Definisci il team di consulenti e staff, con RAL e tempistiche di inserimento.";
  }

  if (step === 7) {
    if (model === "Ecommerce" || model === "Retail" || model === "Manifattura" || model === "Hardware+SW") {
      return "Regola termini di incasso/pagamento e giorni di magazzino per riflettere il ciclo operativo reale.";
    }
    if (model === "SaaS" || model === "Marketplace" || model === "Servizi") {
      return "Imposta termini di incasso clienti e pagamento fornitori, tipicamente con poco o nessun magazzino.";
    }
    if (model === "Ristorante") {
      return "Configura incassi prevalentemente immediati e pochi giorni di magazzino per materie prime.";
    }
  }

  if (step === 9) {
    if (regime === "Forfettario") {
      return "Imposta un quadro semplificato delle imposte tenendo conto del regime forfettario (solo per analisi gestionale).";
    }
    return "Imposta aliquote IRES/IRAP e timing di pagamento coerenti con il regime ordinario.";
  }

  return baseByStep[step] ?? "";
}

const SectionHeader = ({ icon: Icon, title, description, color = "conta-gold" }: any) => (
  <div className="mb-10 text-center md:text-left">
    <div className="inline-flex items-center space-x-3 mb-3 bg-conta-sand px-4 py-2 rounded-full border border-conta-gold-light/20">
      <Icon size={18} className="text-conta-coffee" />
      <h2 className="text-sm font-black text-conta-coffee uppercase tracking-widest">{title}</h2>
    </div>
    <p className="text-sm text-conta-coffee-light font-medium max-w-2xl leading-relaxed">{description}</p>
  </div>
);

const InputGroup = ({ label, children, info }: any) => (
  <div className="space-y-2">
    <div className="flex items-center space-x-2">
      <label className="text-[10px] font-black text-conta-coffee/60 uppercase tracking-widest">{label}</label>
      {info && (
        <div className="group relative cursor-help">
          <Info size={12} className="text-conta-gold" />
          <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 w-56 p-3 bg-conta-coffee text-conta-cream text-xs rounded-xl shadow-xl opacity-0 group-hover:opacity-100 transition-opacity z-50 pointer-events-none border border-conta-gold/20 leading-relaxed font-medium">
            {info}
          </div>
        </div>
      )}
    </div>
    {children}
  </div>
);

const PaymentTermsInput = ({ terms, onChange }: { terms: PaymentTerms, onChange: (t: PaymentTerms) => void }) => (
  <div className="grid grid-cols-4 gap-3 bg-conta-sand/30 p-4 rounded-xl border border-dashed border-conta-coffee/10">
    <InputGroup label="Mese 0 (%)">
      <input type="number" className="w-full text-xs p-2.5 bg-white border border-stone-200 rounded-lg focus:border-conta-gold focus:ring-1 focus:ring-conta-gold outline-none transition-all text-conta-coffee font-medium" value={terms.p0} onChange={e => onChange({...terms, p0: Number(e.target.value)})} />
    </InputGroup>
    <InputGroup label="+30g (%)">
      <input type="number" className="w-full text-xs p-2.5 bg-white border border-stone-200 rounded-lg focus:border-conta-gold focus:ring-1 focus:ring-conta-gold outline-none transition-all text-conta-coffee font-medium" value={terms.p30} onChange={e => onChange({...terms, p30: Number(e.target.value)})} />
    </InputGroup>
    <InputGroup label="+60g (%)">
      <input type="number" className="w-full text-xs p-2.5 bg-white border border-stone-200 rounded-lg focus:border-conta-gold focus:ring-1 focus:ring-conta-gold outline-none transition-all text-conta-coffee font-medium" value={terms.p60} onChange={e => onChange({...terms, p60: Number(e.target.value)})} />
    </InputGroup>
    <InputGroup label="+90g (%)">
      <input type="number" className="w-full text-xs p-2.5 bg-white border border-stone-200 rounded-lg focus:border-conta-gold focus:ring-1 focus:ring-conta-gold outline-none transition-all text-conta-coffee font-medium" value={terms.p90} onChange={e => onChange({...terms, p90: Number(e.target.value)})} />
    </InputGroup>
  </div>
);

// StepAdvisor removed - Replaced by AIAdvisorPanel

// --- Main App ---

const LoginForm = () => {
  const { login, loginWithEmail, loginWithPhone } = useAuth();
  const [activeTab, setActiveTab] = useState<'social' | 'email' | 'phone'>('social');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');

  return (
    <div>
      <div className="flex border-b border-stone-100 mb-6">
        <button onClick={() => setActiveTab('social')} className={`flex-1 py-3 text-xs font-black uppercase tracking-widest ${activeTab === 'social' ? 'text-conta-coffee border-b-2 border-conta-gold' : 'text-stone-300'}`}>Social</button>
        <button onClick={() => setActiveTab('email')} className={`flex-1 py-3 text-xs font-black uppercase tracking-widest ${activeTab === 'email' ? 'text-conta-coffee border-b-2 border-conta-gold' : 'text-stone-300'}`}>Email</button>
        <button onClick={() => setActiveTab('phone')} className={`flex-1 py-3 text-xs font-black uppercase tracking-widest ${activeTab === 'phone' ? 'text-conta-coffee border-b-2 border-conta-gold' : 'text-stone-300'}`}>Telefono</button>
      </div>

      {activeTab === 'social' && (
        <div className="space-y-4">
          <button onClick={login} className="w-full py-4 bg-white border-2 border-stone-100 rounded-xl flex items-center justify-center space-x-3 hover:border-conta-gold transition-colors group">
             <img src="https://www.svgrepo.com/show/475656/google-color.svg" className="w-5 h-5" alt="Google" />
             <span className="text-xs font-bold text-conta-coffee uppercase tracking-wider group-hover:text-conta-gold">Accedi con Google</span>
          </button>
          <div className="text-center text-[10px] text-stone-400 font-medium pt-2">
            Accesso sicuro e veloce senza password.
          </div>
        </div>
      )}

      {activeTab === 'email' && (
        <form onSubmit={(e) => { e.preventDefault(); loginWithEmail(email); }} className="space-y-4">
          <InputGroup label="Email">
            <input type="email" required className="w-full p-3 bg-stone-50 border border-stone-200 rounded-xl text-sm outline-none focus:border-conta-gold" value={email} onChange={e => setEmail(e.target.value)} placeholder="name@example.com"/>
          </InputGroup>
          <InputGroup label="Password">
            <input type="password" required className="w-full p-3 bg-stone-50 border border-stone-200 rounded-xl text-sm outline-none focus:border-conta-gold" value={password} onChange={e => setPassword(e.target.value)} placeholder="••••••••"/>
          </InputGroup>
          <button type="submit" className="w-full py-4 bg-conta-coffee text-white rounded-xl font-bold uppercase text-xs tracking-widest hover:bg-conta-coffee-light transition-all shadow-lg">
            Accedi con Email
          </button>
        </form>
      )}

      {activeTab === 'phone' && (
        <form onSubmit={(e) => { e.preventDefault(); loginWithPhone(phone); }} className="space-y-4">
          <InputGroup label="Numero di Telefono">
            <input type="tel" required className="w-full p-3 bg-stone-50 border border-stone-200 rounded-xl text-sm outline-none focus:border-conta-gold" value={phone} onChange={e => setPhone(e.target.value)} placeholder="+39 333 1234567"/>
          </InputGroup>
          <InputGroup label="Password (OTP)">
            <input type="password" required className="w-full p-3 bg-stone-50 border border-stone-200 rounded-xl text-sm outline-none focus:border-conta-gold" value={password} onChange={e => setPassword(e.target.value)} placeholder="123456"/>
          </InputGroup>
          <button type="submit" className="w-full py-4 bg-conta-coffee text-white rounded-xl font-bold uppercase text-xs tracking-widest hover:bg-conta-coffee-light transition-all shadow-lg">
            Accedi con Telefono
          </button>
        </form>
      )}
    </div>
  );
};

// Error Boundary
class ErrorBoundary extends React.Component<{children: React.ReactNode}, {hasError: boolean, error: Error | null}> {
  constructor(props: {children: React.ReactNode}) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    console.error("Uncaught error:", error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="p-8 text-center">
          <h1 className="text-xl font-bold text-red-600 mb-4">Something went wrong.</h1>
          <pre className="text-left bg-stone-100 p-4 rounded text-xs overflow-auto text-red-800 border border-red-200">
            {this.state.error?.toString()}
            {this.state.error?.stack}
          </pre>
          <button onClick={() => window.location.reload()} className="mt-6 px-4 py-2 bg-stone-800 text-white rounded">
            Reload Page
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}

// Wrapper for AuthProvider
export default function Root() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <SubscriptionProvider>
          <App />
        </SubscriptionProvider>
      </AuthProvider>
    </ErrorBoundary>
  );
}

const DEFAULT_PAYMENT_TERMS: PaymentTerms = { p0: 100, p30: 0, p60: 0, p90: 0 };

function generateProjectId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${Math.random().toString(36).slice(2)}${Date.now().toString(36)}`;
}

function normalizePersonnel(item: any): PersonnelItem {
  const inpsRate = Number(item?.inpsRate ?? 0);
  const tfrRate = Number(item?.tfrRate ?? 6.86);
  const has14th = Boolean(item?.has14th);
  const employerCostMultiplier = item?.employerCostMultiplier ?? (1 + inpsRate / 100 + tfrRate / 100);
  const bonusMonths = item?.bonusMonths ?? (has14th ? 14 : 13);
  return {
    ...item,
    inpsRate,
    tfrRate,
    has14th,
    employerCostMultiplier,
    bonusMonths,
  };
}

function normalizeRevenueStream(item: any) {
  return {
    ...item,
    volumeType: item?.volumeType ?? 'units',
    baseVolume: item?.baseVolume ?? 0,
    vatRate: item?.vatRate ?? 22,
    paymentTerms: item?.paymentTerms ?? DEFAULT_PAYMENT_TERMS,
  };
}

function normalizeBusiness(input: any) {
  const region = input?.region ?? 'Lombardia';
  const countryCode = 'IT';
  return {
    ...input,
    id: input?.id ?? generateProjectId(),
    businessStage: input?.businessStage ?? 'pre-launch',
    countryCode,
    currencyCode: input?.currencyCode ?? 'EUR',
    vatRateDefault: input?.vatRateDefault ?? 0.22,
    regionOrState: input?.regionOrState ?? region,
    taxes: {
      countryCode,
      corporateTaxRate: input?.taxes?.corporateTaxRate ?? 0.24,
      additionalLevyRate: input?.taxes?.additionalLevyRate ?? 0.039,
      additionalLevyName: input?.taxes?.additionalLevyName ?? 'IRAP',
      forfettarioCoefficient: input?.taxes?.forfettarioCoefficient ?? 0.67,
      forfettarioSubstitutiveRate: input?.taxes?.forfettarioSubstitutiveRate ?? 0.15,
      paymentCalendar: {
        firstPaymentMonth: input?.taxes?.paymentCalendar?.firstPaymentMonth ?? 6,
        secondPaymentMonth: input?.taxes?.paymentCalendar?.secondPaymentMonth ?? 11,
      },
      // preserve old and new aliases
      iresRate: input?.taxes?.iresRate ?? input?.taxes?.ires ?? 24,
      irapRate: input?.taxes?.irapRate ?? input?.taxes?.irap ?? 3.9,
      ires: input?.taxes?.ires ?? input?.taxes?.iresRate ?? 24,
      irap: input?.taxes?.irap ?? input?.taxes?.irapRate ?? 3.9,
      lossCarryForward: input?.taxes?.lossCarryForward ?? true,
      paymentTiming: input?.taxes?.paymentTiming ?? 'annual-settlement',
    },
  };
}

function resolveProjectId(business: any) {
  if (business?.id) return business.id;
  if (business?.name && business?.startYear) {
    return `${business.name}_${business.startYear}_${business.startMonth ?? 1}`;
  }
  return 'unknown_project';
}

function getWizardWarnings(business: any, scenarios: Record<string, ScenarioData>): WizardWarning[] {
  const warnings: WizardWarning[] = [];
  const scenarioList = Object.values(scenarios ?? {});

  if (!business?.name || !business?.industry) {
    warnings.push({ id: 'step0-missing-identity', step: 0, message: 'Completa nome azienda e settore per contestualizzare i suggerimenti AI.' });
  }

  const hasRevenue = scenarioList.some(s => (s.revenueStreams ?? []).length > 0);
  if (!hasRevenue) {
    warnings.push({ id: 'step2-no-revenue-streams', step: 2, message: 'Nessuno stream ricavi configurato: aggiungi almeno una linea di entrata.' });
  }

  const hasPurchases = scenarioList.some(s => (s.purchases ?? []).length > 0);
  if (!hasPurchases) {
    warnings.push({ id: 'step3-no-purchases', step: 3, message: 'Mancano acquisti/costi variabili: il margine lordo potrebbe essere sovrastimato.' });
  }

  const hasFixedCosts = scenarioList.some(s => (s.costs ?? []).length > 0);
  if (!hasFixedCosts) {
    warnings.push({ id: 'step4-no-fixed-costs', step: 4, message: 'Nessun costo fisso impostato: verifica che OPEX ricorrenti siano inclusi.' });
  }

  const hasPersonnel = scenarioList.some(s => (s.personnel ?? []).length > 0);
  if (!hasPersonnel) {
    warnings.push({ id: 'step5-no-personnel', step: 5, message: 'Team non configurato: il costo del personale potrebbe essere incompleto.' });
  }

  const hasCapex = scenarioList.some(s => (s.capex ?? []).length > 0);
  if (!hasCapex) {
    warnings.push({ id: 'step6-no-capex', step: 6, message: 'Nessun investimento CAPEX inserito: valuta asset e setup iniziali.' });
  }

  const hasArTerms = scenarioList.some(s => (s.revenueStreams ?? []).some(rs => (rs.paymentTerms?.p30 ?? 0) + (rs.paymentTerms?.p60 ?? 0) + (rs.paymentTerms?.p90 ?? 0) > 0));
  const hasApTerms = scenarioList.some(s => (s.purchases ?? []).some(p => (p.paymentTerms?.p30 ?? 0) + (p.paymentTerms?.p60 ?? 0) + (p.paymentTerms?.p90 ?? 0) > 0));
  if (!hasArTerms || !hasApTerms) {
    warnings.push({ id: 'step7-working-capital-light', step: 7, message: 'Termini di incasso/pagamento poco dettagliati: il ciclo di cassa può risultare irrealistico.' });
  }

  if (business?.regime === 'Ordinario') {
    if ((business as any).iresRate == null || (business as any).irapRate == null) {
      warnings.push({ id: 'step9-ordinario-tax-rates', step: 9, message: 'Regime ordinario senza IRES/IRAP complete: verifica aliquote fiscali.' });
    }
  } else if ((business as any).forfettarioCoefficient == null || (business as any).forfettarioRate == null) {
    warnings.push({ id: 'step9-forfettario-rates', step: 9, message: 'Regime forfettario senza coefficiente o imposta sostitutiva.' });
  }

  return warnings;
}

function getRevenueStreamSuggestions(businessModel: string): string[] {
  const map: Record<string, string[]> = {
    SaaS: ['Abbonamento Standard', 'Abbonamento Premium', 'Setup Fee (una tantum)', 'Canone Enterprise'],
    Ecommerce: ['Shop online diretto', 'Amazon / Marketplace', 'Wholesale B2B', 'Abbonamenti / box'],
    Servizi: ['Consulenza a giornata', 'Progetto a forfait', 'Retainer mensile', 'Formazione / Workshop'],
    Manifattura: ['Prodotto Linea A', 'Prodotto Linea B', 'Ricambi / parti', 'Servizio post-vendita'],
    Ristorante: ['Sala pranzo', 'Sala cena', 'Asporto', 'Delivery', 'Catering / eventi'],
    Marketplace: ['Commissione su GMV', 'Abbonamento merchant', 'Pubblicità / promoted listing', 'Servizi aggiuntivi merchant'],
    'Hardware+SW': ['Vendita dispositivo', 'Canone software mensile', 'Servizio / supporto'],
    Retail: ['Vendite in negozio', 'Vendite online', 'Click & collect', 'Wholesale'],
    Altro: ['Flusso principale', 'Flusso secondario'],
  };
  return map[businessModel] ?? map['Altro'];
}

type RevenueFieldConfig = {
  volumeTypeDefault: RevenueStream['volumeType'];
  basePriceLabel: string;
  basePriceTooltip: string;
  baseVolumeLabel: string;
  baseVolumeTooltip: string;
  growthRateLabel: string;
  growthRateTooltip: string;
  showChurnRate: boolean;
  churnRateLabel: string;
  churnRateTooltip: string;
  historicalLabel: string;
  historicalTooltip: string;
};

function getRevenueFieldConfig(businessModel: string): RevenueFieldConfig {
  const configs: Record<string, RevenueFieldConfig> = {
    SaaS: {
      volumeTypeDefault: 'users',
      basePriceLabel: 'Prezzo mensile per utente (ARPU, €)',
      basePriceTooltip: 'Quanto paga ogni account o utente al mese. Escludi IVA.',
      baseVolumeLabel: 'Utenti / account attivi oggi',
      baseVolumeTooltip: 'Numero di utenti paganti al primo mese del modello. Inserisci 0 se sei in pre-lancio.',
      growthRateLabel: 'Crescita utenti mensile (%)',
      growthRateTooltip: 'Nuovi utenti acquisiti al netto del churn. Early stage tipico: 5-15%.',
      showChurnRate: true,
      churnRateLabel: 'Churn mensile (%)',
      churnRateTooltip: '% di utenti che cancellano ogni mese. B2C tipico: 3-8%. B2B: 1-4%.',
      historicalLabel: 'MRR medio ultimi 12 mesi (€)',
      historicalTooltip: 'Monthly Recurring Revenue medio degli ultimi 12 mesi. Usato come punto di partenza del modello.',
    },
    Ecommerce: {
      volumeTypeDefault: 'orders',
      basePriceLabel: 'Valore medio del carrello (AOV, €)',
      basePriceTooltip: 'Quanto spende in media un cliente per ordine. Escludi IVA e spedizione.',
      baseVolumeLabel: 'Ordini mensili attuali',
      baseVolumeTooltip: 'Numero medio di ordini al mese oggi. Inserisci 0 se sei in pre-lancio.',
      growthRateLabel: 'Crescita ordini mensile (%)',
      growthRateTooltip: 'Crescita organica tipica: 2-6%. Con marketing attivo: 5-12%.',
      showChurnRate: false,
      churnRateLabel: 'Cancellazioni abbonamento (%)',
      churnRateTooltip: 'Solo per flussi di tipo abbonamento / box.',
      historicalLabel: 'Fatturato mensile medio ultimi 12 mesi (€)',
      historicalTooltip: 'Fatturato netto medio mensile (senza IVA) degli ultimi 12 mesi.',
    },
    Servizi: {
      volumeTypeDefault: 'hours',
      basePriceLabel: 'Tariffa giornaliera media (€/giorno)',
      basePriceTooltip: 'Tariffa media per giornata di consulenza o per ora × 8. Escludi IVA.',
      baseVolumeLabel: 'Giorni fatturabili al mese',
      baseVolumeTooltip: 'Numero di giorni fatturati al mese oggi, per questo flusso.',
      growthRateLabel: 'Crescita volume mensile (%)',
      growthRateTooltip: 'Crescita del numero di giorni o progetti fatturati.',
      showChurnRate: true,
      churnRateLabel: 'Abbandono clienti retainer/mese (%)',
      churnRateTooltip: 'Solo per retainer continuativi. Lascia 0 per progetti una tantum.',
      historicalLabel: 'Fatturato mensile medio ultimi 12 mesi (€)',
      historicalTooltip: 'Fatturato netto medio mensile degli ultimi 12 mesi per questo tipo di servizio.',
    },
    Manifattura: {
      volumeTypeDefault: 'units',
      basePriceLabel: 'Prezzo di vendita per unità (€)',
      basePriceTooltip: 'Prezzo netto per unità venduta, esclusa IVA.',
      baseVolumeLabel: 'Unità prodotte / vendute al mese',
      baseVolumeTooltip: 'Volume mensile attuale. Inserisci 0 se sei in pre-lancio.',
      growthRateLabel: 'Crescita volumi mensile (%)',
      growthRateTooltip: 'Considera i vincoli di capacità produttiva.',
      showChurnRate: false,
      churnRateLabel: '',
      churnRateTooltip: '',
      historicalLabel: 'Fatturato mensile medio ultimi 12 mesi (€)',
      historicalTooltip: 'Fatturato netto medio mensile per questa linea di prodotto.',
    },
    Ristorante: {
      volumeTypeDefault: 'covers',
      basePriceLabel: 'Scontrino medio per coperto (€)',
      basePriceTooltip: 'Quanto spende in media ogni cliente incluse bevande. Escludi IVA.',
      baseVolumeLabel: 'Coperti serviti al giorno (media)',
      baseVolumeTooltip: 'Media giornaliera di coperti per questo canale (sala, asporto, delivery).',
      growthRateLabel: 'Crescita coperti mensile (%)',
      growthRateTooltip: 'Con capienza fissa, la crescita reale viene da prezzi più alti o nuovi canali.',
      showChurnRate: false,
      churnRateLabel: '',
      churnRateTooltip: '',
      historicalLabel: 'Fatturato mensile medio ultimi 12 mesi per questo canale (€)',
      historicalTooltip: 'Usa il fatturato reale per sala, asporto o delivery separatamente.',
    },
    Marketplace: {
      volumeTypeDefault: 'gmv',
      basePriceLabel: 'Commissione media (% sul GMV)',
      basePriceTooltip: 'Percentuale trattenuta su ogni transazione.',
      baseVolumeLabel: 'GMV mensile (€) — valore totale transazioni',
      baseVolumeTooltip: 'Il valore lordo di tutte le transazioni sulla piattaforma al mese.',
      growthRateLabel: 'Crescita GMV mensile (%)',
      growthRateTooltip: 'Crescita del volume totale transato sulla piattaforma.',
      showChurnRate: true,
      churnRateLabel: 'Abbandono seller mensile (%)',
      churnRateTooltip: 'Solo per flussi di abbonamento merchant.',
      historicalLabel: 'GMV mensile medio ultimi 12 mesi (€)',
      historicalTooltip: 'Valore medio mensile delle transazioni sulla piattaforma negli ultimi 12 mesi.',
    },
    'Hardware+SW': {
      volumeTypeDefault: 'units',
      basePriceLabel: 'Prezzo di vendita dispositivo (€) / Canone mensile (€)',
      basePriceTooltip: 'Per hardware: prezzo netto per dispositivo. Per software: canone mensile per licenza.',
      baseVolumeLabel: 'Unità vendute / licenze attive al mese',
      baseVolumeTooltip: 'Per hardware: unità vendute al mese. Per software: dispositivi con licenza attiva.',
      growthRateLabel: 'Crescita mensile (%)',
      growthRateTooltip: 'Per software, la crescita è legata alle unità hardware vendute.',
      showChurnRate: true,
      churnRateLabel: 'Churn licenze mensile (%)',
      churnRateTooltip: 'Solo per il flusso software.',
      historicalLabel: 'Fatturato mensile medio ultimi 12 mesi (€)',
      historicalTooltip: 'Mantieni hardware e software come flussi separati per chiarezza.',
    },
    Retail: {
      volumeTypeDefault: 'orders',
      basePriceLabel: 'Scontrino medio (€)',
      basePriceTooltip: 'Valore medio per transazione in negozio o online. Escludi IVA.',
      baseVolumeLabel: 'Transazioni / mese',
      baseVolumeTooltip: 'Numero medio di transazioni al mese in questo canale.',
      growthRateLabel: 'Crescita transazioni mensile (%)',
      growthRateTooltip: 'Crescita del numero di transazioni.',
      showChurnRate: false,
      churnRateLabel: '',
      churnRateTooltip: '',
      historicalLabel: 'Fatturato mensile medio ultimi 12 mesi (€)',
      historicalTooltip: 'Fatturato netto medio mensile per questo canale di vendita.',
    },
    Altro: {
      volumeTypeDefault: 'units',
      basePriceLabel: 'Prezzo per unità di vendita (€)',
      basePriceTooltip: 'Prezzo unitario del prodotto o servizio principale.',
      baseVolumeLabel: 'Volume mensile attuale',
      baseVolumeTooltip: 'Quantità venduta al mese oggi.',
      growthRateLabel: 'Crescita mensile (%)',
      growthRateTooltip: 'Crescita mensile del volume o del valore.',
      showChurnRate: false,
      churnRateLabel: 'Abbandono clienti (%)',
      churnRateTooltip: 'Solo per modelli con clienti ricorrenti.',
      historicalLabel: 'Fatturato mensile medio ultimi 12 mesi (€)',
      historicalTooltip: 'Inserisci il fatturato reale come base se hai dati storici.',
    },
  };
  return configs[businessModel] ?? configs['Altro'];
}

function normalizeScenarios(input: Record<string, ScenarioData>) {
  const entries = Object.entries(input ?? {});
  if (entries.length === 0) return input;
  return Object.fromEntries(
    entries.map(([id, scenario]) => [
      id,
      {
        ...scenario,
        revenueStreams: (scenario.revenueStreams ?? []).map(normalizeRevenueStream),
        personnel: (scenario.personnel ?? []).map(normalizePersonnel),
      },
    ])
  );
}

function App() {
  const { user, login, logout, consumeCredit, loading: authLoading } = useAuth();
  const [step, setStep] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [output, setOutput] = useState<ModelOutput | null>(null);
  const [activeScenarioId, setActiveScenarioId] = useState("s1");
  const [showDashboard, setShowDashboard] = useState(false);
  const [savedSimulations, setSavedSimulations] = useState<any[]>([]);
  const [dismissedWarningIds, setDismissedWarningIds] = useState<Set<string>>(new Set());
  const [benchmarkQuery, setBenchmarkQuery] = useState('');
  const [benchmarkResult, setBenchmarkResult] = useState<BenchmarkResult | null>(null);
  const [benchmarkLoading, setBenchmarkLoading] = useState(false);
  const [benchmarkError, setBenchmarkError] = useState<string | null>(null);
  const [benchmarkAutoTriggered, setBenchmarkAutoTriggered] = useState(false);

  // Load simulations when entering dashboard
  useEffect(() => {
    if (user && showDashboard) {
        setSavedSimulations(StorageService.getAll(user.id));
    }
  }, [user, showDashboard]);

  // Load a simulation
  const loadSimulation = (sim: any) => {
      setBusiness(normalizeBusiness(sim.business));
      setScenarios(normalizeScenarios(sim.scenarios));
      setStep(0);
      setShowDashboard(false);
      setOutput(null); // Reset output until regenerated
  };

  const saveSimulation = () => {
      if (!user) {
          alert("Devi effettuare il login per salvare.");
          login();
          return;
      }
      const name = prompt("Nome della simulazione:", business.name) || business.name;
      const normalizedBusiness = normalizeBusiness(business);
      setBusiness(normalizedBusiness);
      StorageService.saveSimulation(user.id, {
          id: normalizedBusiness.id,
          name,
          business: normalizedBusiness,
          scenarios: normalizeScenarios(scenarios)
      });
      alert("Simulazione salvata con successo!");
  };

  // Global Config - Extended for 12-step wizard
  const [business, setBusiness] = useState(normalizeBusiness({
    name: "Nuovo Progetto",
    industry: "Tecnologia",
    businessModel: "SaaS",
    legalForm: "SRL",
    regime: "Ordinario",
    region: "Lombardia",
    vatStatus: true,
    initialCash: 25000,
    startYear: new Date().getFullYear(),
    startMonth: 1,
    projectionHorizon: 3, // years
    currency: "EUR",
    atecoCode: "",
    monthlyTaxBooking: false,
    vatSettlementFrequency: "monthly" as 'monthly' | 'quarterly',
    // Working Capital (Step 8)
    workingCapital: {
      ar: {
        defaultPaymentTerms: { p0: 100, p30: 0, p60: 0, p90: 0 },
        badDebtAllowance: 0
      },
      ap: {
        defaultPaymentTerms: { p0: 50, p30: 50, p60: 0, p90: 0 }
      },
      inventory: {
        enabled: false,
        model: 'none' as 'none' | 'simple',
        stockDays: 30,
        inventoryPercentOfCOGS: 0
      },
      vat: {
        settlement: 'monthly' as 'monthly' | 'quarterly',
        paymentDelay: 1,
        creditCarryForward: true
      }
    },
    // Financing & Equity (Step 9)
    equity: {
      initialInjection: 25000,
      injectionDate: 1,
      additionalInjections: []
    },
    loans: [],
    grants: [],
    // Taxes (Step 10)
    taxes: {
      ires: 24,
      irap: 3.9,
      lossCarryForward: true,
      paymentTiming: 'annual-settlement' as 'monthly-accrual' | 'annual-settlement'
    },
    provisions: [],
    extraordinaryItems: []
  }));

  // Dynamic Scenarios state
  const [scenarios, setScenarios] = useState<Record<string, ScenarioData>>(normalizeScenarios({
    "s1": {
      name: "Scenario Base",
      revenueStreams: [{ id: 'r1', name: 'Abbonamento Mensile', type: 'Recurring', basePrice: 49, growthRate: 10, churnRate: 5, vatRate: 22, paymentTerms: { p0: 100, p30: 0, p60: 0, p90: 0 } }],
      costs: [
        { id: 'c1', name: 'Marketing Ads', amount: 1500, type: 'variable', frequency: 'monthly', category: 'S&M', vatRate: 22, paymentTerms: { p0: 100, p30: 0, p60: 0, p90: 0 } },
        { id: 'c2', name: 'Server & Cloud', amount: 300, type: 'variable', frequency: 'monthly', category: 'Ops', vatRate: 22, paymentTerms: { p0: 100, p30: 0, p60: 0, p90: 0 } },
        { id: 'c3', name: 'Affitto Ufficio', amount: 1200, type: 'fixed', frequency: 'monthly', category: 'Admin', vatRate: 22, paymentTerms: { p0: 100, p30: 0, p60: 0, p90: 0 } }
      ],
      purchases: [],
      personnel: [{ id: 'p1', role: 'Sviluppatore', salary: 35000, count: 1, startMonth: 2, has14th: false, inpsRate: 24, tfrRate: 7.41 }],
      capex: [{ id: 'i1', name: 'Laptops', amount: 5000, usefulLife: 3, depreciationRate: 33.3, purchaseMonth: 1 }]
    }
  }));

  const steps = [
    "Identità Aziendale",           // Step 1
    "Setup Scenari",                // Step 2
    "Modello Entrate",              // Step 3
    "Acquisti & Costi Variabili",   // Step 4
    "Costi Fissi Operativi",       // Step 5
    "Personale & Payroll",          // Step 6
    "CAPEX & Ammortamenti",         // Step 7
    "Capitale Circolante",          // Step 8
    "Finanziamenti & Equity",       // Step 9
    "Tasse & Voci Statutarie",      // Step 10
    "Riclassificazione & Mapping",  // Step 11
    "Revisione & Export"            // Step 12
  ];

  const currentScenario = scenarios[activeScenarioId];
  const wizardWarnings = useMemo(() => getWizardWarnings(business, scenarios), [business, scenarios]);
  const visibleWarnings = useMemo(
    () => wizardWarnings.filter((warning) => !dismissedWarningIds.has(warning.id)),
    [wizardWarnings, dismissedWarningIds]
  );
  const warningCountsByStep = useMemo(
    () =>
      visibleWarnings.reduce<Record<number, number>>((acc, warning) => {
        acc[warning.step] = (acc[warning.step] ?? 0) + 1;
        return acc;
      }, {}),
    [visibleWarnings]
  );

  const stepWarnings = visibleWarnings.filter((warning) => warning.step === step);

  const stepStatuses: StepStatus[] = useMemo(
    () =>
      steps.map((_, index) => {
        const warningCount = warningCountsByStep[index] ?? 0;
        if (index === step) return { status: 'active' };
        if (warningCount > 0) return { status: 'warning', summary: `${warningCount} avvertenze` };
        if (index < step) return { status: 'complete' };
        return { status: 'incomplete' };
      }),
    [steps, step, warningCountsByStep]
  );

  const dismissWarning = (warningId: string) => {
    setDismissedWarningIds((prev) => new Set([...prev, warningId]));
  };

  const STEP_COMPONENTS: Partial<Record<number, React.ComponentType<any>>> = {
    0: Step00_Identity,
    2: Step02_Revenue,
  };

  useEffect(() => {
    if (step !== 2) return;
    if (currentScenario.revenueStreams.length > 0) return;
    updateCurrentScenario({
      revenueStreams: [
        {
          id: `r-${Date.now()}`,
          ...getStep2Defaults(business),
        } as RevenueStream,
      ],
    });
  }, [step, currentScenario.revenueStreams.length, business]); // eslint-disable-line react-hooks/exhaustive-deps

  const updateCurrentScenario = (updates: Partial<ScenarioData>) => {
    setScenarios(prev => ({
      ...prev,
      [activeScenarioId]: { ...prev[activeScenarioId], ...updates }
    }));
  };

  const addNewScenario = () => {
    const id = `s${Date.now()}`;
    const base = Object.values(scenarios)[0];
    setScenarios(prev => ({
      ...prev,
      [id]: { ...JSON.parse(JSON.stringify(base)), name: `Nuovo Scenario ${Object.keys(prev).length + 1}` }
    }));
    setActiveScenarioId(id);
  };

  const duplicateScenario = (id: string) => {
    const newId = `s${Date.now()}`;
    setScenarios(prev => ({
      ...prev,
      [newId]: { ...JSON.parse(JSON.stringify(prev[id])), name: `${prev[id].name} (Copia)` }
    }));
    setActiveScenarioId(newId);
  };

  const removeScenario = (id: string) => {
    if (Object.keys(scenarios).length <= 1) return;
    const newScenarios = { ...scenarios };
    delete newScenarios[id];
    setScenarios(newScenarios);
    setActiveScenarioId(Object.keys(newScenarios)[0]);
  };

  const renameScenario = (id: string, newName: string) => {
    setScenarios(prev => ({
      ...prev,
      [id]: { ...prev[id], name: newName }
    }));
  };

  const generateModel = async () => {
    if (!consumeCredit(1)) {
        alert("Crediti insufficienti. Ricarica il tuo account.");
        return;
    }

    setLoading(true);
    setError(null);
    const start = Date.now();
    try {
      // Use deterministic financial engine instead of AI (browser-compatible version)
      const { generateMultipleScenarios } = await import('./src/finance/engine-browser.js');
      
      // Generate models for all scenarios
      const engineOutputs = generateMultipleScenarios(scenarios, business, 36);
      trackUsage('engine_run', {
        projectId: resolveProjectId(business),
        userId: user?.id,
        stepNumber: step,
        businessModel: business.businessModel,
        durationMs: Date.now() - start,
        success: true,
      });
      
      // Convert engine outputs to display format
      const monthNames = ['Gen', 'Feb', 'Mar', 'Apr', 'Mag', 'Giu', 'Lug', 'Ago', 'Set', 'Ott', 'Nov', 'Dic'];
      
      // Build chart data
      const chartData: any[] = [];
      for (let month = 1; month <= 36; month++) {
        const monthIndex = (month - 1) % 12;
        const year = business.startYear + Math.floor((month - 1) / 12);
        const monthName = `${monthNames[monthIndex]} ${year}`;
        
        const row: any = { month: monthName };
        for (const [scenarioId, output] of Object.entries(engineOutputs)) {
          const pl = output.monthlyPL[month - 1];
          row[`${scenarioId}Revenue`] = pl.revenueNet;
          row[`${scenarioId}EBITDA`] = pl.ebitda;
          row[`${scenarioId}Cash`] = output.monthlyCashflow[month - 1].closingCash;
        }
        chartData.push(row);
      }
      
      // Build KPIs
      const kpis: ModelOutput['kpis'] = [];
      const scenarioIds = Object.keys(scenarios);
      
      // Total Revenue
      kpis.push({
        label: 'Ricavi Totali',
        value: Object.values(engineOutputs)[0]?.kpis.totalRevenue.toLocaleString('it-IT', { style: 'currency', currency: 'EUR' }) || '0',
        description: 'Ricavi totali nel periodo',
        scenarioValues: Object.fromEntries(
          scenarioIds.map(id => [id, engineOutputs[id]?.kpis.totalRevenue.toLocaleString('it-IT', { style: 'currency', currency: 'EUR' }) || '0'])
        ),
      });
      
      // EBITDA
      kpis.push({
        label: 'EBITDA',
        value: Object.values(engineOutputs)[0]?.kpis.totalEBITDA.toLocaleString('it-IT', { style: 'currency', currency: 'EUR' }) || '0',
        description: 'Earnings Before Interest, Taxes, Depreciation and Amortization',
        scenarioValues: Object.fromEntries(
          scenarioIds.map(id => [id, engineOutputs[id]?.kpis.totalEBITDA.toLocaleString('it-IT', { style: 'currency', currency: 'EUR' }) || '0'])
        ),
      });
      
      // EBITDA Margin
      kpis.push({
        label: 'Margine EBITDA',
        value: `${Object.values(engineOutputs)[0]?.kpis.ebitdaMargin.toFixed(1) || '0'}%`,
        description: 'Margine EBITDA percentuale',
        scenarioValues: Object.fromEntries(
          scenarioIds.map(id => [id, `${engineOutputs[id]?.kpis.ebitdaMargin.toFixed(1) || '0'}%`])
        ),
      });
      
      // Net Income
      kpis.push({
        label: 'Utile Netto',
        value: Object.values(engineOutputs)[0]?.kpis.totalNetIncome.toLocaleString('it-IT', { style: 'currency', currency: 'EUR' }) || '0',
        description: 'Utile netto dopo tasse',
        scenarioValues: Object.fromEntries(
          scenarioIds.map(id => [id, engineOutputs[id]?.kpis.totalNetIncome.toLocaleString('it-IT', { style: 'currency', currency: 'EUR' }) || '0'])
        ),
      });
      
      // Cash at End
      kpis.push({
        label: 'Cash Finale',
        value: Object.values(engineOutputs)[0]?.kpis.cashAtEnd.toLocaleString('it-IT', { style: 'currency', currency: 'EUR' }) || '0',
        description: 'Disponibilità liquide alla fine del periodo',
        scenarioValues: Object.fromEntries(
          scenarioIds.map(id => [id, engineOutputs[id]?.kpis.cashAtEnd.toLocaleString('it-IT', { style: 'currency', currency: 'EUR' }) || '0'])
        ),
      });
      
      // Break-even Month
      kpis.push({
        label: 'Mese Break-Even',
        value: Object.values(engineOutputs)[0]?.kpis.breakEvenMonth 
          ? `Mese ${Object.values(engineOutputs)[0]?.kpis.breakEvenMonth}`
          : 'Non raggiunto',
        description: 'Mese in cui il cash flow cumulativo diventa positivo',
        scenarioValues: Object.fromEntries(
          scenarioIds.map(id => [id, engineOutputs[id]?.kpis.breakEvenMonth 
            ? `Mese ${engineOutputs[id]?.kpis.breakEvenMonth}`
            : 'Non raggiunto'])
        ),
      });
      
      // Build comparison data
      const comparisonData = scenarioIds.map(id => {
        const output = engineOutputs[id];
        const scenario = scenarios[id];
        return {
          scenario: scenario.name,
          ebitdaY1: output.kpis.totalEBITDA,
          cashY1: output.kpis.cashAtEnd,
          breakEvenMonth: output.kpis.breakEvenMonth 
            ? `Mese ${output.kpis.breakEvenMonth}`
            : 'Non raggiunto',
        };
      });
      
      // Build sheets for Excel export
      const sheets: ModelOutput['sheets'] = [];
      
      // P&L sheet for first scenario
      const firstScenarioId = scenarioIds[0];
      const firstOutput = engineOutputs[firstScenarioId];
      if (firstOutput) {
        const plSheet = {
          name: `Conto Economico - ${scenarios[firstScenarioId].name}`,
          rows: [
            ['Mese', 'Anno', 'Ricavi', 'Costi Variabili', 'Costi Fissi', 'Personale', 'Ammortamenti', 'EBITDA', 'EBIT', 'Tasse', 'Utile Netto'],
            ...firstOutput.monthlyPL.map(pl => [
              pl.month,
              pl.year,
              pl.revenueNet.toFixed(2),
              (pl.variableCostsNet + pl.purchasesNet).toFixed(2),
              pl.fixedCostsNet.toFixed(2),
              pl.personnelTotal.toFixed(2),
              pl.depreciation.toFixed(2),
              pl.ebitda.toFixed(2),
              pl.ebit.toFixed(2),
              pl.taxes.toFixed(2),
              pl.netIncome.toFixed(2),
            ]),
          ],
        };
        sheets.push(plSheet);
      }
      
      // Balance Sheet
      if (firstOutput && firstOutput.annualBalanceSheet.length > 0) {
        const bsSheet = {
          name: 'Stato Patrimoniale',
          rows: [
            ['Anno', 'Attività Correnti', 'Attività Fisse', 'Totale Attività', 'Passività', 'Patrimonio Netto', 'Totale Passività + PN'],
            ...firstOutput.annualBalanceSheet.map(bs => [
              bs.year,
              bs.assets.currentAssets.total.toFixed(2),
              bs.assets.fixedAssets.net.toFixed(2),
              bs.assets.totalAssets.toFixed(2),
              bs.liabilities.totalLiabilities.toFixed(2),
              bs.equity.total.toFixed(2),
              bs.totalLiabilitiesAndEquity.toFixed(2),
            ]),
          ],
        };
        sheets.push(bsSheet);
      }
      
      // Comparative Analysis
      const compSheet = {
        name: 'Analisi Comparativa',
        rows: [
          ['KPI', ...scenarioIds.map(id => scenarios[id].name)],
          ['Ricavi Totali', ...scenarioIds.map(id => engineOutputs[id].kpis.totalRevenue.toFixed(2))],
          ['EBITDA', ...scenarioIds.map(id => engineOutputs[id].kpis.totalEBITDA.toFixed(2))],
          ['EBIT', ...scenarioIds.map(id => engineOutputs[id].kpis.totalEBIT.toFixed(2))],
          ['Utile Netto', ...scenarioIds.map(id => engineOutputs[id].kpis.totalNetIncome.toFixed(2))],
          ['Margine EBITDA %', ...scenarioIds.map(id => engineOutputs[id].kpis.ebitdaMargin.toFixed(1))],
          ['Margine Netto %', ...scenarioIds.map(id => engineOutputs[id].kpis.netMargin.toFixed(1))],
          ['Cash Finale', ...scenarioIds.map(id => engineOutputs[id].kpis.cashAtEnd.toFixed(2))],
          ['Mese Break-Even', ...scenarioIds.map(id => engineOutputs[id].kpis.breakEvenMonth || 'N/A')],
        ],
      };
      sheets.push(compSheet);
      
      // Generate narrative (Use the AI Advisor narrative from the first scenario + summary)
      const primaryOutput = engineOutputs[scenarioIds[0]];
      let narrative = primaryOutput.narrative || '';
      
      // Append comparison if multiple scenarios
      if (scenarioIds.length > 1) {
        narrative += `\n\n## 5. Analisi Comparativa Scenari\n`;
        narrative += scenarioIds.map(id => {
          const output = engineOutputs[id];
          const scenario = scenarios[id];
          return `- **${scenario.name}**: EBITDA €${output.kpis.totalEBITDA.toLocaleString('it-IT', {maximumFractionDigits: 0})} | Cash €${output.kpis.cashAtEnd.toLocaleString('it-IT', {maximumFractionDigits: 0})}`;
        }).join('\n');
      }

      const data: ModelOutput = {
        narrative,
        sheets,
        kpis,
        chartData,
        comparisonData,
        engineOutputs, // Store for Excel export
      };
      
      setOutput(data);
      setStep(steps.length);
    } catch (err: any) {
      trackUsage('engine_run', {
        projectId: resolveProjectId(business),
        userId: user?.id,
        stepNumber: step,
        businessModel: business.businessModel,
        durationMs: Date.now() - start,
        success: false,
        errorType: err instanceof Error ? err.message : String(err),
      });
      console.error('Error generating model:', err);
      setError(`Errore nella generazione del modello: ${err.message || 'Errore sconosciuto'}`);
    } finally {
      setLoading(false);
    }
  };

  const downloadXLSX = async () => {
    if (!output || !output.engineOutputs) {
      alert('Genera prima il modello finanziario');
      return;
    }
    
    setLoading(true);
    const start = Date.now();
    try {
      // Use the new Professional Exporter
      // This will be created in plan step 4, but we'll link it now assuming it will exist
      // If it doesn't exist yet, we'll need to fallback or stub it.
      // For now, let's keep the old one but we will replace this block later in Step 4.
      // Or better, let's stub the import here and implement it later.
      // Actually, I should use the old one for now to avoid compilation errors until Step 4.

      // Load mapping (still needed for fallback, but comprehensive filling will be used)
      const mappingResponse = await fetch('/mapping.template.json');
      let mapping = { templateVersion: 'v1', workbooks: {} };
      if (mappingResponse.ok) {
        mapping = await mappingResponse.json();
      }
      
      // Import browser-compatible exporter
      const { exportScenariosBrowser, downloadWorkbook } = await import('./src/excel/professionalExporter.js');
      
      // Export using comprehensive filling (fills ALL cells with data or "-")
      const workbook = await exportScenariosBrowser(
        scenarios,
        business,
        '/templates/', // Template base URL (templates should be in public folder)
        mapping,
        business.projectionHorizon * 12, // Total months
        true // Use comprehensive filling
      );
      
      // Download the workbook
      await downloadWorkbook(workbook, `${business.name}_CONTA_Report.xlsx`);
      trackUsage('export_excel', {
        projectId: resolveProjectId(business),
        userId: user?.id,
        stepNumber: step,
        businessModel: business.businessModel,
        durationMs: Date.now() - start,
        success: true,
      });
    } catch (error: any) {
      trackUsage('export_excel', {
        projectId: resolveProjectId(business),
        userId: user?.id,
        stepNumber: step,
        businessModel: business.businessModel,
        durationMs: Date.now() - start,
        success: false,
        errorType: error instanceof Error ? error.message : String(error),
      });
      console.error('Error exporting Excel:', error);
      alert(`Errore nell'export Excel: ${error.message || 'Errore sconosciuto'}`);
    } finally {
      setLoading(false);
    }
  };

  const fetchBenchmark = async (queryOverride?: string) => {
    const query = (queryOverride ?? benchmarkQuery).trim();
    if (!query) return;

    setBenchmarkLoading(true);
    setBenchmarkError(null);
    const start = Date.now();
    try {
      const activeOutput = (output as any)?.engineOutputs?.[activeScenarioId];
      const prompt = [
        'Rispondi SOLO con JSON valido.',
        'Obiettivo: benchmark competitivo per PMI italiane.',
        `Business model: ${business.businessModel}`,
        `Regime: ${business.regime}`,
        `Query utente: ${query}`,
        `Ricavi modello (se disponibili): ${activeOutput?.kpis?.totalRevenue ?? 'n/a'}`,
        `EBITDA modello (se disponibile): ${activeOutput?.kpis?.ebitda ?? 'n/a'}`,
        'Formato richiesto:',
        '{"query":"...", "marketContext":"...", "sourceNote":"...", "modelComparison":[{"metric":"...", "modelValue":"...", "benchmarkValue":"...", "gap":"..."}], "positives":["..."], "redFlags":["..."], "nextActions":["..."], "localResources":["..."]}',
      ].join('\n');

      const rawResponse = await AIService.chatWithAI(prompt, [], {
        projectId: resolveProjectId(business),
        userId: user?.id,
        stepNumber: 11,
        businessModel: business.businessModel,
      });

      const cleaned = rawResponse
        .replace(/^```json\s*/i, '')
        .replace(/^```\s*/i, '')
        .replace(/```\s*$/i, '')
        .trim();

      // Handle plain-text service errors gracefully (e.g. "Impossibile...")
      if (!cleaned.startsWith('{') && !cleaned.startsWith('[')) {
        const jsonStart = cleaned.indexOf('{');
        const jsonEnd = cleaned.lastIndexOf('}');
        if (jsonStart >= 0 && jsonEnd > jsonStart) {
          // Recover JSON payload if the model added prose around it.
          const extracted = cleaned.slice(jsonStart, jsonEnd + 1);
          const parsed = JSON.parse(extracted);
          const normalized: BenchmarkResult = {
            query: parsed?.query ?? query,
            marketContext: parsed?.marketContext ?? 'Nessun contesto disponibile.',
            sourceNote: parsed?.sourceNote,
            modelComparison: Array.isArray(parsed?.modelComparison) ? parsed.modelComparison : [],
            positives: Array.isArray(parsed?.positives) ? parsed.positives : [],
            redFlags: Array.isArray(parsed?.redFlags) ? parsed.redFlags : [],
            nextActions: Array.isArray(parsed?.nextActions) ? parsed.nextActions : [],
            localResources: Array.isArray(parsed?.localResources) ? parsed.localResources : [],
          };
          setBenchmarkResult(normalized);
          setBenchmarkQuery(query);
          trackUsage('ai_benchmark_search', {
            projectId: resolveProjectId(business),
            userId: user?.id,
            stepNumber: 11,
            businessModel: business.businessModel,
            durationMs: Date.now() - start,
            success: true,
          });
          return;
        }
        throw new Error('Benchmark momentaneamente non disponibile. Riprova tra poco.');
      }

      const parsed = JSON.parse(cleaned);
      const normalized: BenchmarkResult = {
        query: parsed?.query ?? query,
        marketContext: parsed?.marketContext ?? 'Nessun contesto disponibile.',
        sourceNote: parsed?.sourceNote,
        modelComparison: Array.isArray(parsed?.modelComparison) ? parsed.modelComparison : [],
        positives: Array.isArray(parsed?.positives) ? parsed.positives : [],
        redFlags: Array.isArray(parsed?.redFlags) ? parsed.redFlags : [],
        nextActions: Array.isArray(parsed?.nextActions) ? parsed.nextActions : [],
        localResources: Array.isArray(parsed?.localResources) ? parsed.localResources : [],
      };
      setBenchmarkResult(normalized);
      setBenchmarkQuery(query);
      trackUsage('ai_benchmark_search', {
        projectId: resolveProjectId(business),
        userId: user?.id,
        stepNumber: 11,
        businessModel: business.businessModel,
        durationMs: Date.now() - start,
        success: true,
      });
    } catch (err: any) {
      const errorMessage = err instanceof Error ? err.message : 'Risposta benchmark non valida.';
      setBenchmarkError(errorMessage);
      trackUsage('ai_benchmark_search', {
        projectId: resolveProjectId(business),
        userId: user?.id,
        stepNumber: 11,
        businessModel: business.businessModel,
        durationMs: Date.now() - start,
        success: false,
        errorType: errorMessage,
      });
    } finally {
      setBenchmarkLoading(false);
    }
  };

  useEffect(() => {
    if (step !== 11) return;
    if (benchmarkAutoTriggered) return;
    const fallbackQuery = `${business.businessModel} ${business.region} benchmark margini`;
    setBenchmarkQuery((prev) => prev || fallbackQuery);
    setBenchmarkAutoTriggered(true);
    fetchBenchmark(benchmarkQuery || fallbackQuery);
  }, [step, benchmarkAutoTriggered, business.businessModel, business.region]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (step !== 11 && benchmarkAutoTriggered) {
      setBenchmarkAutoTriggered(false);
    }
  }, [step, benchmarkAutoTriggered]);

  const renderStep = () => {
    const isScenarioStep = step > 0 && step < 6;
    const revenueFieldConfig = getRevenueFieldConfig(business.businessModel);
    const updateRevenueStream = (streamId: string, updates: Partial<RevenueStream>) => {
      const next = currentScenario.revenueStreams.map((stream) => (stream.id === streamId ? { ...stream, ...updates } : stream));
      updateCurrentScenario({ revenueStreams: next });
    };
    const addRevenueStream = () => {
      updateCurrentScenario({
        revenueStreams: [
          ...currentScenario.revenueStreams,
          {
            id: Date.now().toString(),
            name: 'Nuovo Servizio',
            type: 'Sales',
            basePrice: 0,
            baseVolume: 0,
            volumeType: revenueFieldConfig.volumeTypeDefault ?? 'units',
            growthRate: 0,
            churnRate: 0,
            vatRate: 22,
            paymentTerms: { p0: 100, p30: 0, p60: 0, p90: 0 },
          },
        ],
      });
    };
    const updatePersonnel = (personId: string, updates: Partial<PersonnelItem>) => {
      updateCurrentScenario({
        personnel: currentScenario.personnel.map((p) => (p.id === personId ? { ...p, ...updates } : p)),
      });
    };
    const addPersonnel = () => {
      updateCurrentScenario({
        personnel: [
          ...currentScenario.personnel,
          {
            id: Date.now().toString(),
            role: 'Nuova Risorsa',
            salary: 30000,
            count: 1,
            startMonth: 1,
            has14th: false,
            inpsRate: 24,
            tfrRate: 7.41,
            employerCostMultiplier: 1.3,
            bonusMonths: 13,
          },
        ],
      });
    };

    if (step === 0) {
      const StepComponent = STEP_COMPONENTS[0];
      return (
        <StepComponent
          business={business as any}
          onSave={(nextBusiness) => setBusiness((prev) => normalizeBusiness({ ...prev, ...nextBusiness }))}
        />
      );
    }

    if (step === 2) {
      const StepComponent = STEP_COMPONENTS[2];
      return (
        <StepComponent
          business={business as any}
          streams={currentScenario.revenueStreams as any}
          onSave={(revenueStreams) => updateCurrentScenario({ revenueStreams: revenueStreams as any })}
        />
      );
    }

    const content = (
      <div className="space-y-10">
        {isScenarioStep && (
          <div className="bg-conta-sand/40 border border-conta-gold-light/20 p-6 rounded-[2rem] shadow-sm">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
              <div className="flex items-center space-x-3">
                <Layers className="text-conta-coffee" size={20} />
                <h3 className="font-black text-conta-coffee uppercase tracking-tighter text-sm">Gestione Scenari</h3>
              </div>
              <button 
                onClick={addNewScenario}
                className="flex items-center space-x-2 text-xs font-bold bg-white border border-conta-gold-light text-conta-coffee px-4 py-2 rounded-xl hover:bg-conta-sand transition-all shadow-sm"
              >
                <Plus size={14} /> <span>Nuovo Scenario</span>
              </button>
            </div>
            <div className="flex flex-wrap gap-2">
              {Object.entries(scenarios).map(([id, s]) => (
                <div 
                  key={id} 
                  className={`group relative flex items-center p-1 rounded-2xl transition-all border-2 ${activeScenarioId === id ? 'bg-conta-coffee border-conta-coffee shadow-xl shadow-conta-coffee/20' : 'bg-white border-stone-100 hover:border-conta-gold'}`}
                >
                  <button 
                    onClick={() => setActiveScenarioId(id)}
                    className={`px-4 py-2 text-xs font-black tracking-tight ${activeScenarioId === id ? 'text-conta-cream' : 'text-stone-400'}`}
                  >
                    {s.name}
                  </button>
                  <div className={`flex items-center pr-2 ${activeScenarioId === id ? 'text-conta-cream/80' : 'text-stone-300'} opacity-0 group-hover:opacity-100 transition-opacity`}>
                    <button onClick={() => {
                        const newName = prompt("Rinomina scenario:", s.name);
                        if(newName) renameScenario(id, newName);
                      }} className="p-1 hover:bg-white/10 rounded-lg"><Edit3 size={12}/></button>
                    <button onClick={() => duplicateScenario(id)} className="p-1 hover:bg-white/10 rounded-lg"><Copy size={12}/></button>
                    {Object.keys(scenarios).length > 1 && (
                      <button onClick={() => removeScenario(id)} className="p-1 hover:bg-red-400 rounded-lg"><X size={12}/></button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {stepWarnings.length > 0 && (
          <div className="space-y-3">
            {stepWarnings.map((warning) => (
              <div key={warning.id} className="p-4 rounded-xl border border-amber-200 bg-amber-50 flex items-start justify-between gap-4">
                <div className="flex items-start gap-2 text-amber-800">
                  <AlertTriangle size={16} className="mt-0.5 shrink-0" />
                  <p className="text-sm font-medium">{warning.message}</p>
                </div>
                <button
                  type="button"
                  className="text-xs font-bold uppercase tracking-wider text-amber-700 hover:text-amber-900"
                  onClick={() => dismissWarning(warning.id)}
                >
                  Chiudi
                </button>
              </div>
            ))}
          </div>
        )}

        {step === 0 && (
          <div className="animate-fade-in space-y-8">
            <StepHeader
              stepNumber={0}
              title="Identità Aziendale"
              subtitle="Definisci il contesto globale della tua attività: modello operativo, regime fiscale e liquidità iniziale."
              feedsInto="Tutti i passi successivi — questa configurazione è la base del modello."
              businessStage={(business as any).businessStage ?? 'pre-launch'}
              businessModel={business.businessModel}
            />
            <div className="mb-6">
              <label className="block text-sm font-medium text-gray-700 mb-1">
                A che punto sei con questa attività?
                <FieldTooltip text="Questa scelta cambia i valori predefiniti, i consigli AI e le etichette dei campi in tutto il wizard." />
              </label>
              <p className="text-xs text-gray-400 mb-3">Seleziona la fase che descrive meglio la tua situazione attuale.</p>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                {([
                  { value: 'pre-launch', emoji: '🌱', title: 'Pre-lancio', desc: 'Sto pianificando — nessun fatturato ancora. Parto da zero.' },
                  { value: 'early', emoji: '🚀', title: 'Avvio', desc: 'Ho iniziato da meno di 2 anni. Ho qualche dato reale ma sto ancora crescendo.' },
                  { value: 'existing', emoji: '🏢', title: 'Attività esistente', desc: 'Ho già fatturato. Uso dati storici come base per le proiezioni.' },
                ] as const).map((option) => {
                  const selected = (((business as any).businessStage ?? 'pre-launch') === option.value);
                  return (
                    <button
                      key={option.value}
                      type="button"
                      onClick={() => setBusiness((b: any) => ({ ...b, businessStage: option.value }))}
                      className={`text-left p-4 rounded-xl border-2 transition-all ${selected ? 'border-blue-500 bg-blue-50' : 'border-gray-200 bg-white hover:border-gray-300'}`}
                    >
                      <div className="text-2xl mb-2">{option.emoji}</div>
                      <div className={`text-sm font-semibold mb-1 ${selected ? 'text-blue-700' : 'text-gray-800'}`}>{option.title}</div>
                      <div className="text-xs text-gray-500 leading-relaxed">{option.desc}</div>
                    </button>
                  );
                })}
              </div>
            </div>
            <StageBanner
              businessStage={(business as any).businessStage ?? 'pre-launch'}
              message={
                (business as any).businessStage === 'existing'
                  ? "Stai modellando un'attività esistente — nei passi successivi potrai inserire il fatturato storico reale come punto di partenza."
                  : (business as any).businessStage === 'early'
                  ? "Stai modellando un'attività in avvio — usa i dati che hai già e proietta la crescita da lì."
                  : "Stai pianificando da zero — inserisci obiettivi realistici. L'AI ti aiuterà con range di riferimento."
              }
            />
            <SectionHeader
              icon={Building2}
              title="Identità Aziendale & Impostazioni Contabili"
              description={getStepDescription(0, business.businessModel, business.regime)}
            />
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <InputGroup label="Nome del Progetto/Azienda">
                <input className="w-full p-3.5 bg-white border border-stone-200 rounded-xl focus:border-conta-gold focus:ring-1 focus:ring-conta-gold outline-none transition-all text-conta-coffee font-medium"
                  value={business.name} 
                  onChange={e => setBusiness({...business, name: e.target.value})} 
                />
              </InputGroup>
              <InputGroup label="Modello Operativo">
                <select className="w-full p-3.5 bg-white border border-stone-200 rounded-xl focus:border-conta-gold focus:ring-1 focus:ring-conta-gold outline-none text-conta-coffee font-medium"
                  value={business.businessModel} 
                  onChange={e => setBusiness({...business, businessModel: e.target.value})}>
                  {BUSINESS_MODELS.map(m => <option key={m}>{m}</option>)}
                </select>
              </InputGroup>
              <InputGroup label="Forma Giuridica">
                <select className="w-full p-3.5 bg-white border border-stone-200 rounded-xl focus:border-conta-gold focus:ring-1 focus:ring-conta-gold outline-none text-conta-coffee font-medium"
                  value={business.legalForm} 
                  onChange={e => setBusiness({...business, legalForm: e.target.value})}>
                  {LEGAL_FORMS.map(f => <option key={f}>{f}</option>)}
                </select>
              </InputGroup>
              <InputGroup label="Regione">
                <select className="w-full p-3.5 bg-white border border-stone-200 rounded-xl focus:border-conta-gold focus:ring-1 focus:ring-conta-gold outline-none text-conta-coffee font-medium"
                  value={business.region} 
                  onChange={e => setBusiness({...business, region: e.target.value})}>
                  {REGIONS.map(r => <option key={r}>{r}</option>)}
                </select>
              </InputGroup>
              <div className="mb-4 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-900">
                Paese operativo: <strong>Italia</strong> (bloccato in questa versione)
              </div>
              <InputGroup label="Anno di Inizio">
                <input type="number" className="w-full p-3.5 bg-white border border-stone-200 rounded-xl focus:border-conta-gold focus:ring-1 focus:ring-conta-gold outline-none transition-all text-conta-coffee font-medium"
                  value={business.startYear} 
                  onChange={e => setBusiness({...business, startYear: Number(e.target.value)})} 
                />
              </InputGroup>
              <InputGroup label="Mese di Inizio">
                <select className="w-full p-3.5 bg-white border border-stone-200 rounded-xl focus:border-conta-gold focus:ring-1 focus:ring-conta-gold outline-none text-conta-coffee font-medium"
                  value={business.startMonth} 
                  onChange={e => setBusiness({...business, startMonth: Number(e.target.value)})}>
                  {Array.from({length: 12}, (_, i) => i + 1).map(m => <option key={m} value={m}>{m}</option>)}
                </select>
              </InputGroup>
              <InputGroup label="Orizzonte Proiezione (anni)">
                <select className="w-full p-3.5 bg-white border border-stone-200 rounded-xl focus:border-conta-gold focus:ring-1 focus:ring-conta-gold outline-none text-conta-coffee font-medium"
                  value={business.projectionHorizon} 
                  onChange={e => setBusiness({...business, projectionHorizon: Number(e.target.value)})}>
                  <option value={3}>3 anni</option>
                  <option value={5}>5 anni</option>
                </select>
              </InputGroup>
              <InputGroup label="Valuta">
                <input className="w-full p-3.5 bg-white border border-stone-200 rounded-xl outline-none text-stone-400 bg-stone-50"
                  value={business.currency} 
                  readOnly 
                />
              </InputGroup>
              <InputGroup label="Partita IVA Registrata">
                <select className="w-full p-3.5 bg-white border border-stone-200 rounded-xl focus:border-conta-gold focus:ring-1 focus:ring-conta-gold outline-none text-conta-coffee font-medium"
                  value={business.vatStatus ? 'yes' : 'no'} 
                  onChange={e => setBusiness({...business, vatStatus: e.target.value === 'yes'})}>
                  <option value="yes">Sì</option>
                  <option value="no">No</option>
                </select>
              </InputGroup>
              <InputGroup label="Regime Fiscale">
                <select className="w-full p-3.5 bg-white border border-stone-200 rounded-xl focus:border-conta-gold focus:ring-1 focus:ring-conta-gold outline-none text-conta-coffee font-medium"
                  value={business.regime} 
                  onChange={e => setBusiness({...business, regime: e.target.value})}>
                  <option value="Ordinario">Ordinario</option>
                  <option value="Forfettario">Forfettario</option>
                </select>
              </InputGroup>
              <InputGroup label="Codice ATECO (consigliato)">
                <input className="w-full p-3.5 bg-white border border-stone-200 rounded-xl focus:border-conta-gold focus:ring-1 focus:ring-conta-gold outline-none transition-all text-conta-coffee font-medium"
                  placeholder="es. 62.01.00"
                  value={business.atecoCode || ''} 
                  onChange={e => setBusiness({...business, atecoCode: e.target.value})} 
                />
              </InputGroup>
              <InputGroup label="Liquidità Iniziale (€)">
                <input type="number" className="w-full p-3.5 bg-white border border-stone-200 rounded-xl focus:border-conta-gold focus:ring-1 focus:ring-conta-gold outline-none transition-all text-conta-coffee font-medium"
                  value={business.initialCash} 
                  onChange={e => setBusiness({...business, initialCash: Number(e.target.value)})} 
                />
              </InputGroup>
              <InputGroup label="Frequenza Liquidazione IVA">
                <select className="w-full p-3.5 bg-white border border-stone-200 rounded-xl focus:border-conta-gold focus:ring-1 focus:ring-conta-gold outline-none text-conta-coffee font-medium"
                  value={business.vatSettlementFrequency} 
                  onChange={e => setBusiness({...business, vatSettlementFrequency: e.target.value as 'monthly' | 'quarterly'})}>
                  <option value="monthly">Mensile</option>
                  <option value="quarterly">Trimestrale</option>
                </select>
              </InputGroup>
            </div>
          </div>
        )}

        {step === 1 && (
          <div className="animate-fade-in space-y-8">
            <SectionHeader
              icon={Layers}
              title="Setup Scenari"
              description={getStepDescription(1, business.businessModel, business.regime)}
            />
            <div className="space-y-6">
              <div className="p-6 bg-conta-sand/40 rounded-2xl border border-conta-gold-light/30">
                <p className="text-xs text-conta-coffee font-bold mb-4 uppercase tracking-widest">Scenari Configurati:</p>
                <div className="space-y-3">
                  {Object.entries(scenarios).map(([id, s]) => (
                    <div key={id} className="flex items-center justify-between p-4 bg-white rounded-xl shadow-sm border border-stone-100">
                      <div className="flex items-center space-x-3">
                        <input 
                          type="radio" 
                          checked={activeScenarioId === id}
                          onChange={() => setActiveScenarioId(id)}
                          className="w-4 h-4 text-conta-gold accent-conta-coffee"
                        />
                        <span className="font-bold text-conta-coffee">{s.name}</span>
                      </div>
                      <div className="flex items-center space-x-2">
                        <button 
                          onClick={() => {
                            const newId = `s${Date.now()}`;
                            setScenarios(prev => ({
                              ...prev,
                              [newId]: { ...s, name: `${s.name} (Copia)` }
                            }));
                            setActiveScenarioId(newId);
                          }}
                          className="p-2 text-conta-gold hover:bg-conta-sand rounded-lg transition-colors"
                          title="Duplica scenario"
                        >
                          <Copy size={16} />
                        </button>
                        {Object.keys(scenarios).length > 1 && (
                          <button 
                            onClick={() => {
                              const newScenarios = { ...scenarios };
                              delete newScenarios[id];
                              setScenarios(newScenarios);
                              setActiveScenarioId(Object.keys(newScenarios)[0]);
                            }}
                            className="p-2 text-red-500 hover:bg-red-50 rounded-lg transition-colors"
                            title="Elimina scenario"
                          >
                            <Trash2 size={16} />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
              <button 
                onClick={() => {
                  const newId = `s${Date.now()}`;
                  setScenarios(prev => ({
                    ...prev,
                    [newId]: {
                      name: `Scenario ${Object.keys(prev).length + 1}`,
                      revenueStreams: [],
                      costs: [],
                      purchases: [],
                      personnel: [],
                      capex: []
                    }
                  }));
                  setActiveScenarioId(newId);
                }}
                className="w-full py-4 border-2 border-dashed border-stone-200 rounded-2xl text-stone-400 hover:border-conta-gold hover:text-conta-gold transition-all font-bold uppercase tracking-widest text-xs flex items-center justify-center space-x-2"
              >
                <Plus size={18} /> <span>Crea Nuovo Scenario</span>
              </button>
            </div>
          </div>
        )}

        {/* ... Steps 2-10 are mostly input fields, I will update their styles in the loop ... */}
        {[2,3,4,5,6].includes(step) && (
             <div className="animate-fade-in space-y-8">
                {step === 2 && (
                  <>
                    <StepHeader
                      stepNumber={2}
                      title="Modello Entrate"
                      subtitle="Definisci come l'attività genera ricavi: canali, prezzi, volumi e crescita."
                      feedsInto="Conto economico (ricavi), cashflow (incassi per scadenza), e analisi KPI."
                      businessStage={(business as any).businessStage ?? 'pre-launch'}
                      businessModel={business.businessModel}
                    />
                    <StageBanner
                      businessStage={(business as any).businessStage ?? 'pre-launch'}
                      message={
                        (business as any).businessStage === 'existing'
                          ? 'Inserisci il fatturato mensile medio degli ultimi 12 mesi per ogni flusso come punto di partenza, poi applica la crescita attesa.'
                          : (business as any).businessStage === 'early'
                          ? 'Hai già qualche dato reale — usa i numeri attuali come base e proietta la crescita da lì.'
                          : "Stai pianificando da zero — inserisci le tue previsioni di volume e prezzo obiettivo. Usa l'AI per range di riferimento."
                      }
                    />
                    <SectionHeader
                      icon={TrendingUp}
                      title="Configurazione Ricavi"
                      color="green"
                      description={getStepDescription(2, business.businessModel, business.regime)}
                    />
                  </>
                )}
                {step === 3 && (
                  <>
                    <StepHeader
                      stepNumber={3}
                      title="Acquisti & Costi Variabili"
                      subtitle="Inserisci i costi direttamente legati ai volumi: materie prime, logistica, fee variabili."
                      feedsInto="Margine lordo, EBITDA e fabbisogno di cassa operativo."
                      businessStage={(business as any).businessStage ?? 'pre-launch'}
                      businessModel={business.businessModel}
                    />
                    <StageBanner
                      businessStage={(business as any).businessStage ?? 'pre-launch'}
                      message={(business as any).businessStage === 'existing'
                        ? 'Parti dai costi variabili reali attuali e poi aggiungi ottimizzazioni o variazioni attese.'
                        : 'Usa ipotesi prudenziali sui costi variabili per evitare margini troppo ottimistici.'}
                    />
                    <SectionHeader
                      icon={Wallet}
                      title="Acquisti & Variabili"
                      color="purple"
                      description={getStepDescription(3, business.businessModel, business.regime)}
                    />
                  </>
                )}
                {step === 4 && (
                  <>
                    <StepHeader
                      stepNumber={4}
                      title="Costi Fissi Operativi"
                      subtitle="Definisci i costi ricorrenti indipendenti dal volume: affitti, software, amministrazione."
                      feedsInto="OPEX ricorrente, EBITDA e punto di pareggio."
                      businessStage={(business as any).businessStage ?? 'pre-launch'}
                      businessModel={business.businessModel}
                    />
                    <StageBanner
                      businessStage={(business as any).businessStage ?? 'pre-launch'}
                      message={(business as any).businessStage === 'existing'
                        ? 'Verifica i costi fissi correnti e separa eventuali spese straordinarie.'
                        : 'Inserisci tutti i costi minimi necessari per operare, anche se non ancora sostenuti.'}
                    />
                    <SectionHeader
                      icon={ClipboardCheck}
                      title="Costi Fissi"
                      color="orange"
                      description={getStepDescription(4, business.businessModel, business.regime)}
                    />
                  </>
                )}
                {step === 5 && (
                  <>
                    <StepHeader
                      stepNumber={5}
                      title="Personale & Payroll"
                      subtitle="Definisci il team, i ruoli, gli stipendi e il piano di assunzioni."
                      feedsInto="Conto economico (costo del personale), cashflow (uscite mensili) e analisi break-even."
                      businessStage={(business as any).businessStage ?? 'pre-launch'}
                      businessModel={business.businessModel}
                    />
                    <StageBanner
                      businessStage={(business as any).businessStage ?? 'pre-launch'}
                      message={
                        (business as any).businessStage === 'existing'
                          ? "Inserisci prima l'organico attuale, poi aggiungi le assunzioni pianificate nei mesi futuri."
                          : (business as any).businessStage === 'early'
                          ? "Inserisci il team attuale con il mese di inizio reale, poi pianifica le prossime assunzioni."
                          : 'Stai pianificando il team di lancio — indica il mese previsto di assunzione per ogni ruolo.'
                      }
                    />
                    <SectionHeader
                      icon={Users}
                      title="Personale & HR"
                      color="pink"
                      description={getStepDescription(5, business.businessModel, business.regime)}
                    />
                  </>
                )}
                {step === 6 && (
                  <>
                    <StepHeader
                      stepNumber={6}
                      title="CAPEX & Ammortamenti"
                      subtitle="Inserisci investimenti e metodo di ammortamento per ogni asset."
                      feedsInto="Stato patrimoniale, conto economico e cashflow da investimenti."
                      businessStage={(business as any).businessStage ?? 'pre-launch'}
                      businessModel={business.businessModel}
                    />
                    <StageBanner
                      businessStage={(business as any).businessStage ?? 'pre-launch'}
                      message={(business as any).businessStage === 'existing'
                        ? 'Inserisci sia nuovi investimenti sia eventuali rinnovi/sostituzioni asset.'
                        : 'Parti dagli asset essenziali di avvio e distribuisci gli acquisti nei mesi realistici.'}
                    />
                    <SectionHeader
                      icon={Briefcase}
                      title="CAPEX & Ammortamenti"
                      color="indigo"
                      description={getStepDescription(6, business.businessModel, business.regime)}
                    />
                  </>
                )}

                {/* Render Logic for List Items (Generic for simplicity in this rewrite) */}
                {step === 2 && business.businessModel === 'Hardware+SW' && (
                  <div className="mb-4 flex items-start gap-2 text-sm bg-amber-50 border border-amber-200 text-amber-800 px-3 py-2 rounded-lg">
                    <span className="shrink-0 mt-0.5">⚠️</span>
                    <span>
                      Per Hardware+SW sono consigliati almeno due flussi: uno per la <strong>vendita hardware</strong> e uno per il <strong>canone software</strong>. Tienili separati per un'analisi corretta dei margini.
                    </span>
                  </div>
                )}

                {step === 2 && currentScenario.revenueStreams.length === 0 && (
                  <EmptyStatePrompt
                    businessModel={business.businessModel}
                    stepName="flusso di entrate"
                    examples={getRevenueStreamSuggestions(business.businessModel).slice(0, 3)}
                    onAdd={addRevenueStream}
                  />
                )}

                {step === 2 && currentScenario.revenueStreams.map((rs, idx) => {
                    const isDriverMode = rs.calculationSource === 'drivers';
                    const drivers = rs.drivers;

                    return (
                    <div key={rs.id} className="p-8 border border-stone-100 bg-white rounded-[2rem] shadow-conta space-y-6 relative group card-hover">
                        <button onClick={() => updateCurrentScenario({revenueStreams: currentScenario.revenueStreams.filter(r => r.id !== rs.id)})} className="absolute top-6 right-6 text-stone-300 hover:text-red-500 opacity-0 group-hover:opacity-100 transition-opacity"><Trash2 size={18}/></button>

                        <div className="flex items-center justify-between mb-4 border-b border-stone-100 pb-4">
                           <div className="flex gap-4 items-center w-1/2">
                               <InputGroup label="Nome Stream"><input className="w-full p-3 border border-stone-200 rounded-xl focus:border-conta-gold focus:ring-1 focus:ring-conta-gold outline-none" value={rs.name} onChange={e => {const n = [...currentScenario.revenueStreams]; n[idx] = { ...n[idx], name: e.target.value }; updateCurrentScenario({revenueStreams: n})}} /></InputGroup>
                           </div>
                           <div className="flex items-center gap-3 bg-stone-50 p-1.5 rounded-full border border-stone-200">
                               <button
                                   className={`px-4 py-2 rounded-full text-sm font-medium transition-all ${!isDriverMode ? 'bg-white shadow-sm text-stone-800' : 'text-stone-500 hover:text-stone-700'}`}
                                   onClick={() => {
                                       const n = [...currentScenario.revenueStreams];
                                       n[idx] = { ...n[idx], calculationSource: 'manual' };
                                       updateCurrentScenario({revenueStreams: n});
                                   }}
                               >
                                   Manuale
                               </button>
                               <button
                                   className={`px-4 py-2 rounded-full text-sm font-medium transition-all ${isDriverMode ? 'bg-conta-gold/10 text-conta-gold border border-conta-gold/20' : 'text-stone-500 hover:text-stone-700'}`}
                                   onClick={() => {
                                       const n = [...currentScenario.revenueStreams];
                                       n[idx] = {
                                           ...n[idx],
                                           calculationSource: 'drivers',
                                           modelType: n[idx].modelType || 'saas',
                                           drivers: n[idx].drivers || { model: 'saas', monthlyNewUsers: 0, churnRate: 0, plans: [] }
                                       };
                                       updateCurrentScenario({revenueStreams: n});
                                   }}
                               >
                                   Operational Drivers <span className="ml-1 text-[10px] bg-conta-gold text-white px-2 py-0.5 rounded-full">PRO</span>
                               </button>
                           </div>
                        </div>

                        <div className="mb-3">
                          <label className="block text-xs font-medium text-gray-600 mb-1">
                            Tipo di volume
                            <FieldTooltip text="Come si misura il volume che moltiplichi per il prezzo per ottenere i ricavi." />
                          </label>
                          <div className="flex flex-wrap gap-1">
                            {([
                              { value: 'users', label: 'Utenti' },
                              { value: 'orders', label: 'Ordini' },
                              { value: 'hours', label: 'Ore/giorni' },
                              { value: 'covers', label: 'Coperti' },
                              { value: 'units', label: 'Unità' },
                              { value: 'gmv', label: 'GMV' },
                              { value: 'custom', label: 'Altro' },
                            ] as const).map((opt) => (
                              <button
                                key={opt.value}
                                type="button"
                                onClick={() => updateRevenueStream(rs.id, { volumeType: opt.value })}
                                className={`text-xs px-2 py-1 rounded-full border transition-colors ${
                                  ((rs as any).volumeType ?? revenueFieldConfig.volumeTypeDefault) === opt.value
                                    ? 'bg-blue-600 text-white border-blue-600'
                                    : 'bg-white text-gray-600 border-gray-300 hover:border-gray-400'
                                }`}
                              >
                                {opt.label}
                              </button>
                            ))}
                          </div>
                        </div>

                        {!isDriverMode ? (
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                            <InputGroup label={<>{revenueFieldConfig.basePriceLabel}<FieldTooltip text={revenueFieldConfig.basePriceTooltip} /></>}><input type="number" className="w-full p-3 border border-stone-200 rounded-xl focus:border-conta-gold focus:ring-1 focus:ring-conta-gold outline-none" value={rs.basePrice} onChange={e => {const n = [...currentScenario.revenueStreams]; n[idx] = { ...n[idx], basePrice: Number(e.target.value) }; updateCurrentScenario({revenueStreams: n})}} /></InputGroup>
                            <InputGroup label={<>{revenueFieldConfig.baseVolumeLabel}<FieldTooltip text={revenueFieldConfig.baseVolumeTooltip} /></>}><input type="number" className="w-full p-3 border border-stone-200 rounded-xl focus:border-conta-gold focus:ring-1 focus:ring-conta-gold outline-none" value={(rs as any).baseVolume ?? 0} onChange={e => updateRevenueStream(rs.id, { baseVolume: Number(e.target.value) })} /></InputGroup>
                            <InputGroup label={<>{revenueFieldConfig.growthRateLabel}<FieldTooltip text={revenueFieldConfig.growthRateTooltip} /></>}><input type="number" className="w-full p-3 border border-stone-200 rounded-xl focus:border-conta-gold focus:ring-1 focus:ring-conta-gold outline-none" value={rs.growthRate} onChange={e => {const n = [...currentScenario.revenueStreams]; n[idx] = { ...n[idx], growthRate: Number(e.target.value) }; updateCurrentScenario({revenueStreams: n})}} /></InputGroup>
                            {revenueFieldConfig.showChurnRate && (
                            <InputGroup label={<>{revenueFieldConfig.churnRateLabel}<FieldTooltip text={revenueFieldConfig.churnRateTooltip} /></>}>
                                <div className="flex gap-2">
                                  <input type="number" className="w-full p-3 border border-stone-200 rounded-xl focus:border-conta-gold focus:ring-1 focus:ring-conta-gold outline-none" value={rs.churnRate} onChange={e => {const n = [...currentScenario.revenueStreams]; n[idx] = { ...n[idx], churnRate: Number(e.target.value) }; updateCurrentScenario({revenueStreams: n})}} />
                                  <AIMagicButton
                                    context={rs.name || "SaaS Subscription"}
                                    fieldName="monthly churn rate percentage"
                                    businessModel={business.businessModel}
                                    onSuggestion={(val) => {
                                      const n = [...currentScenario.revenueStreams];
                                      n[idx] = { ...n[idx], churnRate: Number(val) };
                                      updateCurrentScenario({revenueStreams: n});
                                    }}
                                  />
                                </div>
                            </InputGroup>
                            )}
                        </div>
                        ) : (
                        <div className="space-y-6 bg-conta-cream/30 p-6 rounded-xl border border-conta-gold/10">
                            <div className="flex items-center gap-4">
                                <label className="text-sm font-medium text-stone-600">Business Model:</label>
                                <select
                                    className="p-2 border border-stone-200 rounded-lg outline-none focus:border-conta-gold bg-white"
                                    value={rs.modelType || 'saas'}
                                    onChange={(e) => {
                                        const type = e.target.value as 'users' | 'traffic' | 'transactions' | 'clients' | 'units' | 'capacity';
                                        const n = [...currentScenario.revenueStreams];

                                        let defaultDrivers;
                                        switch(type) {
                                            case 'users': defaultDrivers = { model: 'users', startingUsers: 0, monthlyNewUsers: 0, churnRate: 0, pricePerUser: 0 }; break;
                                            case 'traffic': defaultDrivers = { model: 'traffic', monthlyTraffic: 0, conversionRate: 0, averageOrderValue: 0 }; break;
                                            case 'transactions': defaultDrivers = { model: 'transactions', monthlyTransactions: 0, averageTransactionValue: 0, takeRate: 0 }; break;
                                            case 'clients': defaultDrivers = { model: 'clients', startingClients: 0, newClientsPerMonth: 0, retentionRate: 100, averageContractValue: 0 }; break;
                                            case 'units': defaultDrivers = { model: 'units', unitsSoldPerMonth: 0, unitPrice: 0 }; break;
                                            case 'capacity': defaultDrivers = { model: 'capacity', capacity: 0, utilizationRate: 0, price: 0 }; break;
                                            default: defaultDrivers = { model: 'users', startingUsers: 0, monthlyNewUsers: 0, churnRate: 0, pricePerUser: 0 };
                                        }

                                        n[idx] = {
                                            ...n[idx],
                                            modelType: type,
                                            drivers: defaultDrivers
                                        };
                                        updateCurrentScenario({revenueStreams: n});
                                    }}
                                >
                                    <option value="users">Users / Customers (SaaS, Subscriptions)</option>
                                    <option value="traffic">Traffic → Conversions (Ecommerce)</option>
                                    <option value="transactions">Transactions / Volume (Marketplaces)</option>
                                    <option value="clients">Clients / Contracts (Consulting, B2B)</option>
                                    <option value="units">Units Sold (Retail, Hardware)</option>
                                    <option value="capacity">Capacity / Utilization (Restaurants, Hotels)</option>
                                    {rs.modelType === 'saas' && <option value="saas">SaaS / Subscription (Legacy)</option>}
                                    {rs.modelType === 'ecommerce' && <option value="ecommerce">Ecommerce / Retail (Legacy)</option>}
                                </select>
                            </div>

                            {rs.modelType === 'users' && drivers?.model === 'users' && (
                                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                                    <InputGroup label="Utenti di Partenza">
                                        <input type="number" className="w-full p-3 border border-stone-200 rounded-xl focus:border-conta-gold focus:ring-1 focus:ring-conta-gold outline-none" value={drivers.startingUsers || 0} onChange={e => {const n = [...currentScenario.revenueStreams]; n[idx] = { ...n[idx], drivers: { ...drivers, startingUsers: Number(e.target.value) } }; updateCurrentScenario({revenueStreams: n})}} />
                                    </InputGroup>
                                    <InputGroup label="Nuovi Utenti Mensili">
                                        <input type="number" className="w-full p-3 border border-stone-200 rounded-xl focus:border-conta-gold focus:ring-1 focus:ring-conta-gold outline-none" value={drivers.monthlyNewUsers} onChange={e => {const n = [...currentScenario.revenueStreams]; n[idx] = { ...n[idx], drivers: { ...drivers, monthlyNewUsers: Number(e.target.value) } }; updateCurrentScenario({revenueStreams: n})}} />
                                    </InputGroup>
                                    <InputGroup label="Churn Rate Mensile (%)">
                                        <input type="number" step="0.1" className="w-full p-3 border border-stone-200 rounded-xl focus:border-conta-gold focus:ring-1 focus:ring-conta-gold outline-none" value={drivers.churnRate} onChange={e => {const n = [...currentScenario.revenueStreams]; n[idx] = { ...n[idx], drivers: { ...drivers, churnRate: Number(e.target.value) } }; updateCurrentScenario({revenueStreams: n})}} />
                                    </InputGroup>
                                    <InputGroup label="Prezzo Mensile per Utente (€)">
                                        <input type="number" step="0.1" className="w-full p-3 border border-stone-200 rounded-xl focus:border-conta-gold focus:ring-1 focus:ring-conta-gold outline-none" value={drivers.pricePerUser} onChange={e => {const n = [...currentScenario.revenueStreams]; n[idx] = { ...n[idx], drivers: { ...drivers, pricePerUser: Number(e.target.value) } }; updateCurrentScenario({revenueStreams: n})}} />
                                    </InputGroup>
                                    <InputGroup label="Crescita Annuale Utenti (%)">
                                        <input type="number" step="0.1" className="w-full p-3 border border-stone-200 rounded-xl focus:border-conta-gold focus:ring-1 focus:ring-conta-gold outline-none" value={drivers.annualGrowthRate || 0} onChange={e => {const n = [...currentScenario.revenueStreams]; n[idx] = { ...n[idx], drivers: { ...drivers, annualGrowthRate: Number(e.target.value) } }; updateCurrentScenario({revenueStreams: n})}} />
                                    </InputGroup>
                                </div>
                            )}

                            {rs.modelType === 'traffic' && drivers?.model === 'traffic' && (
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                    <InputGroup label="Traffico Mensile (Visite)">
                                        <input type="number" className="w-full p-3 border border-stone-200 rounded-xl focus:border-conta-gold focus:ring-1 focus:ring-conta-gold outline-none" value={drivers.monthlyTraffic} onChange={e => {const n = [...currentScenario.revenueStreams]; n[idx] = { ...n[idx], drivers: { ...drivers, monthlyTraffic: Number(e.target.value) } }; updateCurrentScenario({revenueStreams: n})}} />
                                    </InputGroup>
                                    <InputGroup label="Tasso di Conversione (%)">
                                        <input type="number" step="0.1" className="w-full p-3 border border-stone-200 rounded-xl focus:border-conta-gold focus:ring-1 focus:ring-conta-gold outline-none" value={drivers.conversionRate} onChange={e => {const n = [...currentScenario.revenueStreams]; n[idx] = { ...n[idx], drivers: { ...drivers, conversionRate: Number(e.target.value) } }; updateCurrentScenario({revenueStreams: n})}} />
                                    </InputGroup>
                                    <InputGroup label="Valore Ordine Medio (AOV €)">
                                        <input type="number" className="w-full p-3 border border-stone-200 rounded-xl focus:border-conta-gold focus:ring-1 focus:ring-conta-gold outline-none" value={drivers.averageOrderValue} onChange={e => {const n = [...currentScenario.revenueStreams]; n[idx] = { ...n[idx], drivers: { ...drivers, averageOrderValue: Number(e.target.value) } }; updateCurrentScenario({revenueStreams: n})}} />
                                    </InputGroup>
                                    <InputGroup label="Crescita Traffico Annuale (%)">
                                        <input type="number" step="0.1" className="w-full p-3 border border-stone-200 rounded-xl focus:border-conta-gold focus:ring-1 focus:ring-conta-gold outline-none" value={drivers.annualGrowthRate || 0} onChange={e => {const n = [...currentScenario.revenueStreams]; n[idx] = { ...n[idx], drivers: { ...drivers, annualGrowthRate: Number(e.target.value) } }; updateCurrentScenario({revenueStreams: n})}} />
                                    </InputGroup>
                                </div>
                            )}

                            {rs.modelType === 'transactions' && drivers?.model === 'transactions' && (
                                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                                    <InputGroup label="Transazioni Mensili">
                                        <input type="number" className="w-full p-3 border border-stone-200 rounded-xl focus:border-conta-gold focus:ring-1 focus:ring-conta-gold outline-none" value={drivers.monthlyTransactions} onChange={e => {const n = [...currentScenario.revenueStreams]; n[idx] = { ...n[idx], drivers: { ...drivers, monthlyTransactions: Number(e.target.value) } }; updateCurrentScenario({revenueStreams: n})}} />
                                    </InputGroup>
                                    <InputGroup label="Valore Transazione Medio (€)">
                                        <input type="number" step="0.1" className="w-full p-3 border border-stone-200 rounded-xl focus:border-conta-gold focus:ring-1 focus:ring-conta-gold outline-none" value={drivers.averageTransactionValue} onChange={e => {const n = [...currentScenario.revenueStreams]; n[idx] = { ...n[idx], drivers: { ...drivers, averageTransactionValue: Number(e.target.value) } }; updateCurrentScenario({revenueStreams: n})}} />
                                    </InputGroup>
                                    <InputGroup label="Take Rate / Commissione (%)">
                                        <input type="number" step="0.1" className="w-full p-3 border border-stone-200 rounded-xl focus:border-conta-gold focus:ring-1 focus:ring-conta-gold outline-none" value={drivers.takeRate} onChange={e => {const n = [...currentScenario.revenueStreams]; n[idx] = { ...n[idx], drivers: { ...drivers, takeRate: Number(e.target.value) } }; updateCurrentScenario({revenueStreams: n})}} />
                                    </InputGroup>
                                    <InputGroup label="Crescita Transazioni Annuale (%)">
                                        <input type="number" step="0.1" className="w-full p-3 border border-stone-200 rounded-xl focus:border-conta-gold focus:ring-1 focus:ring-conta-gold outline-none" value={drivers.annualGrowthRate || 0} onChange={e => {const n = [...currentScenario.revenueStreams]; n[idx] = { ...n[idx], drivers: { ...drivers, annualGrowthRate: Number(e.target.value) } }; updateCurrentScenario({revenueStreams: n})}} />
                                    </InputGroup>
                                </div>
                            )}

                            {rs.modelType === 'clients' && drivers?.model === 'clients' && (
                                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                                    <InputGroup label="Clienti Iniziali">
                                        <input type="number" className="w-full p-3 border border-stone-200 rounded-xl focus:border-conta-gold focus:ring-1 focus:ring-conta-gold outline-none" value={drivers.startingClients || 0} onChange={e => {const n = [...currentScenario.revenueStreams]; n[idx] = { ...n[idx], drivers: { ...drivers, startingClients: Number(e.target.value) } }; updateCurrentScenario({revenueStreams: n})}} />
                                    </InputGroup>
                                    <InputGroup label="Nuovi Clienti Mensili">
                                        <input type="number" className="w-full p-3 border border-stone-200 rounded-xl focus:border-conta-gold focus:ring-1 focus:ring-conta-gold outline-none" value={drivers.newClientsPerMonth} onChange={e => {const n = [...currentScenario.revenueStreams]; n[idx] = { ...n[idx], drivers: { ...drivers, newClientsPerMonth: Number(e.target.value) } }; updateCurrentScenario({revenueStreams: n})}} />
                                    </InputGroup>
                                    <InputGroup label="Retention Rate Mensile (%)">
                                        <input type="number" step="0.1" className="w-full p-3 border border-stone-200 rounded-xl focus:border-conta-gold focus:ring-1 focus:ring-conta-gold outline-none" value={drivers.retentionRate} onChange={e => {const n = [...currentScenario.revenueStreams]; n[idx] = { ...n[idx], drivers: { ...drivers, retentionRate: Number(e.target.value) } }; updateCurrentScenario({revenueStreams: n})}} />
                                    </InputGroup>
                                    <InputGroup label="Valore Contratto Medio Mensile (€)">
                                        <input type="number" step="0.1" className="w-full p-3 border border-stone-200 rounded-xl focus:border-conta-gold focus:ring-1 focus:ring-conta-gold outline-none" value={drivers.averageContractValue} onChange={e => {const n = [...currentScenario.revenueStreams]; n[idx] = { ...n[idx], drivers: { ...drivers, averageContractValue: Number(e.target.value) } }; updateCurrentScenario({revenueStreams: n})}} />
                                    </InputGroup>
                                    <InputGroup label="Crescita Annuale Nuovi Clienti (%)">
                                        <input type="number" step="0.1" className="w-full p-3 border border-stone-200 rounded-xl focus:border-conta-gold focus:ring-1 focus:ring-conta-gold outline-none" value={drivers.annualGrowthRate || 0} onChange={e => {const n = [...currentScenario.revenueStreams]; n[idx] = { ...n[idx], drivers: { ...drivers, annualGrowthRate: Number(e.target.value) } }; updateCurrentScenario({revenueStreams: n})}} />
                                    </InputGroup>
                                </div>
                            )}

                            {rs.modelType === 'units' && drivers?.model === 'units' && (
                                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                                    <InputGroup label="Unità Vendute Mensilmente">
                                        <input type="number" className="w-full p-3 border border-stone-200 rounded-xl focus:border-conta-gold focus:ring-1 focus:ring-conta-gold outline-none" value={drivers.unitsSoldPerMonth} onChange={e => {const n = [...currentScenario.revenueStreams]; n[idx] = { ...n[idx], drivers: { ...drivers, unitsSoldPerMonth: Number(e.target.value) } }; updateCurrentScenario({revenueStreams: n})}} />
                                    </InputGroup>
                                    <InputGroup label="Prezzo Unitario (€)">
                                        <input type="number" step="0.1" className="w-full p-3 border border-stone-200 rounded-xl focus:border-conta-gold focus:ring-1 focus:ring-conta-gold outline-none" value={drivers.unitPrice} onChange={e => {const n = [...currentScenario.revenueStreams]; n[idx] = { ...n[idx], drivers: { ...drivers, unitPrice: Number(e.target.value) } }; updateCurrentScenario({revenueStreams: n})}} />
                                    </InputGroup>
                                    <InputGroup label="Crescita Unità Annuale (%)">
                                        <input type="number" step="0.1" className="w-full p-3 border border-stone-200 rounded-xl focus:border-conta-gold focus:ring-1 focus:ring-conta-gold outline-none" value={drivers.annualGrowthRate || 0} onChange={e => {const n = [...currentScenario.revenueStreams]; n[idx] = { ...n[idx], drivers: { ...drivers, annualGrowthRate: Number(e.target.value) } }; updateCurrentScenario({revenueStreams: n})}} />
                                    </InputGroup>
                                </div>
                            )}

                            {rs.modelType === 'capacity' && drivers?.model === 'capacity' && (
                                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                                    <InputGroup label="Capacità Totale (es. Posti, Camere)">
                                        <input type="number" className="w-full p-3 border border-stone-200 rounded-xl focus:border-conta-gold focus:ring-1 focus:ring-conta-gold outline-none" value={drivers.capacity} onChange={e => {const n = [...currentScenario.revenueStreams]; n[idx] = { ...n[idx], drivers: { ...drivers, capacity: Number(e.target.value) } }; updateCurrentScenario({revenueStreams: n})}} />
                                    </InputGroup>
                                    <InputGroup label="Tasso di Utilizzo (%)">
                                        <input type="number" step="0.1" className="w-full p-3 border border-stone-200 rounded-xl focus:border-conta-gold focus:ring-1 focus:ring-conta-gold outline-none" value={drivers.utilizationRate} onChange={e => {const n = [...currentScenario.revenueStreams]; n[idx] = { ...n[idx], drivers: { ...drivers, utilizationRate: Number(e.target.value) } }; updateCurrentScenario({revenueStreams: n})}} />
                                    </InputGroup>
                                    <InputGroup label="Prezzo Medio (es. Coperto, Notte) (€)">
                                        <input type="number" step="0.1" className="w-full p-3 border border-stone-200 rounded-xl focus:border-conta-gold focus:ring-1 focus:ring-conta-gold outline-none" value={drivers.price} onChange={e => {const n = [...currentScenario.revenueStreams]; n[idx] = { ...n[idx], drivers: { ...drivers, price: Number(e.target.value) } }; updateCurrentScenario({revenueStreams: n})}} />
                                    </InputGroup>
                                    <InputGroup label="Crescita Annuale Ricavi (%)">
                                        <input type="number" step="0.1" className="w-full p-3 border border-stone-200 rounded-xl focus:border-conta-gold focus:ring-1 focus:ring-conta-gold outline-none" value={drivers.annualGrowthRate || 0} onChange={e => {const n = [...currentScenario.revenueStreams]; n[idx] = { ...n[idx], drivers: { ...drivers, annualGrowthRate: Number(e.target.value) } }; updateCurrentScenario({revenueStreams: n})}} />
                                    </InputGroup>
                                </div>
                            )}

                            {/* Legacy SAAS Display for backwards compatibility */}
                            {rs.modelType === 'saas' && drivers?.model === 'saas' && (
                                <>
                                    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                                        <InputGroup label="Nuovi Utenti Mensili (Legacy)">
                                            <input type="number" className="w-full p-3 border border-stone-200 rounded-xl focus:border-conta-gold focus:ring-1 focus:ring-conta-gold outline-none" value={drivers.monthlyNewUsers} onChange={e => {const n = [...currentScenario.revenueStreams]; n[idx] = { ...n[idx], drivers: { ...drivers, monthlyNewUsers: Number(e.target.value) } }; updateCurrentScenario({revenueStreams: n})}} />
                                        </InputGroup>
                                        <InputGroup label="Churn Rate Mensile (%)">
                                            <input type="number" step="0.1" className="w-full p-3 border border-stone-200 rounded-xl focus:border-conta-gold focus:ring-1 focus:ring-conta-gold outline-none" value={drivers.churnRate} onChange={e => {const n = [...currentScenario.revenueStreams]; n[idx] = { ...n[idx], drivers: { ...drivers, churnRate: Number(e.target.value) } }; updateCurrentScenario({revenueStreams: n})}} />
                                        </InputGroup>
                                        <InputGroup label="Crescita Annuale Utenti (%)">
                                            <input type="number" step="0.1" className="w-full p-3 border border-stone-200 rounded-xl focus:border-conta-gold focus:ring-1 focus:ring-conta-gold outline-none" value={drivers.annualGrowthRate || 0} onChange={e => {const n = [...currentScenario.revenueStreams]; n[idx] = { ...n[idx], drivers: { ...drivers, annualGrowthRate: Number(e.target.value) } }; updateCurrentScenario({revenueStreams: n})}} />
                                        </InputGroup>
                                    </div>
                                    <div className="space-y-3 pt-4 border-t border-stone-100">
                                        <div className="flex justify-between items-center">
                                            <h4 className="text-sm font-semibold text-stone-700">Piani Abbonamento (Legacy)</h4>
                                            <button
                                                className="text-xs text-conta-gold font-medium hover:underline"
                                                onClick={() => {
                                                    const n = [...currentScenario.revenueStreams];
                                                    const currentPlans = drivers.plans || [];
                                                    n[idx] = { ...n[idx], drivers: { ...drivers, plans: [...currentPlans, { name: 'Nuovo Piano', price: 0, share: 0 }] } };
                                                    updateCurrentScenario({revenueStreams: n});
                                                }}
                                            >+ Aggiungi Piano</button>
                                        </div>
                                        {drivers.plans?.map((plan, pIdx) => (
                                            <div key={pIdx} className="flex gap-4 items-end bg-white p-4 rounded-xl shadow-sm border border-stone-100">
                                                <div className="flex-1"><InputGroup label="Nome Piano"><input className="w-full p-2 border border-stone-200 rounded-lg outline-none" value={plan.name} onChange={e => {const n = [...currentScenario.revenueStreams]; const p = [...drivers.plans]; p[pIdx] = {...p[pIdx], name: e.target.value}; n[idx] = { ...n[idx], drivers: { ...drivers, plans: p } }; updateCurrentScenario({revenueStreams: n})}} /></InputGroup></div>
                                                <div className="w-24"><InputGroup label="Prezzo (€)"><input type="number" className="w-full p-2 border border-stone-200 rounded-lg outline-none" value={plan.price} onChange={e => {const n = [...currentScenario.revenueStreams]; const p = [...drivers.plans]; p[pIdx] = {...p[pIdx], price: Number(e.target.value)}; n[idx] = { ...n[idx], drivers: { ...drivers, plans: p } }; updateCurrentScenario({revenueStreams: n})}} /></InputGroup></div>
                                                <div className="w-24"><InputGroup label="Share (%)"><input type="number" className="w-full p-2 border border-stone-200 rounded-lg outline-none" value={plan.share} onChange={e => {const n = [...currentScenario.revenueStreams]; const p = [...drivers.plans]; p[pIdx] = {...p[pIdx], share: Number(e.target.value)}; n[idx] = { ...n[idx], drivers: { ...drivers, plans: p } }; updateCurrentScenario({revenueStreams: n})}} /></InputGroup></div>
                                                <button onClick={() => {const n = [...currentScenario.revenueStreams]; const p = drivers.plans.filter((_, i) => i !== pIdx); n[idx] = { ...n[idx], drivers: { ...drivers, plans: p } }; updateCurrentScenario({revenueStreams: n});}} className="p-2 text-stone-400 hover:text-red-500 mb-1"><Trash2 size={16}/></button>
                                            </div>
                                        ))}
                                    </div>
                                </>
                            )}

                            {/* Legacy ECOMMERCE Display for backwards compatibility */}
                            {rs.modelType === 'ecommerce' && drivers?.model === 'ecommerce' && (
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                    <InputGroup label="Traffico Mensile (Visite) (Legacy)">
                                        <input type="number" className="w-full p-3 border border-stone-200 rounded-xl focus:border-conta-gold focus:ring-1 focus:ring-conta-gold outline-none" value={drivers.monthlyTraffic} onChange={e => {const n = [...currentScenario.revenueStreams]; n[idx] = { ...n[idx], drivers: { ...drivers, monthlyTraffic: Number(e.target.value) } }; updateCurrentScenario({revenueStreams: n})}} />
                                    </InputGroup>
                                    <InputGroup label="Tasso di Conversione (%)">
                                        <input type="number" step="0.1" className="w-full p-3 border border-stone-200 rounded-xl focus:border-conta-gold focus:ring-1 focus:ring-conta-gold outline-none" value={drivers.conversionRate} onChange={e => {const n = [...currentScenario.revenueStreams]; n[idx] = { ...n[idx], drivers: { ...drivers, conversionRate: Number(e.target.value) } }; updateCurrentScenario({revenueStreams: n})}} />
                                    </InputGroup>
                                    <InputGroup label="Valore Ordine Medio (AOV €)">
                                        <input type="number" className="w-full p-3 border border-stone-200 rounded-xl focus:border-conta-gold focus:ring-1 focus:ring-conta-gold outline-none" value={drivers.averageOrderValue} onChange={e => {const n = [...currentScenario.revenueStreams]; n[idx] = { ...n[idx], drivers: { ...drivers, averageOrderValue: Number(e.target.value) } }; updateCurrentScenario({revenueStreams: n})}} />
                                    </InputGroup>
                                    <InputGroup label="Crescita Traffico Annuale (%)">
                                        <input type="number" step="0.1" className="w-full p-3 border border-stone-200 rounded-xl focus:border-conta-gold focus:ring-1 focus:ring-conta-gold outline-none" value={drivers.annualGrowthRate || 0} onChange={e => {const n = [...currentScenario.revenueStreams]; n[idx] = { ...n[idx], drivers: { ...drivers, annualGrowthRate: Number(e.target.value) } }; updateCurrentScenario({revenueStreams: n})}} />
                                    </InputGroup>
                                </div>
                            )}
                        </div>
                        )}
                        {(business as any).businessStage === 'existing' && (
                          <div className="mb-3">
                            <label className="block text-xs font-medium text-gray-600 mb-1">
                              {revenueFieldConfig.historicalLabel}
                              <FieldTooltip text={revenueFieldConfig.historicalTooltip} />
                            </label>
                            <input
                              type="number"
                              min="0"
                              value={(rs as any).historicalMonthlyRevenue ?? ''}
                              onChange={e =>
                                updateRevenueStream(rs.id, {
                                  historicalMonthlyRevenue: e.target.value === '' ? undefined : Number(e.target.value),
                                } as any)
                              }
                              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                              placeholder="es. 8500"
                            />
                            <p className="text-xs text-gray-400 mt-1">Questo valore viene usato come punto di partenza reale del modello al mese 0.</p>
                          </div>
                        )}
                        <div className="flex flex-wrap gap-4 pt-4 border-t border-stone-100 text-sm">
                            <PaymentTermsInput terms={rs.paymentTerms} onChange={t => {const n = [...currentScenario.revenueStreams]; n[idx] = { ...n[idx], paymentTerms: t }; updateCurrentScenario({revenueStreams: n})}} />
                        </div>
                    </div>
                )})}

                {step === 3 && currentScenario.purchases.length === 0 && (
                  <EmptyStatePrompt
                    businessModel={business.businessModel}
                    stepName="acquisto variabile"
                    examples={business.businessModel === 'Ristorante' ? ['Forniture cucina', 'Bevande', 'Packaging delivery'] : ['Materie prime', 'Commissioni transazioni', 'Logistica']}
                    onAdd={() => updateCurrentScenario({purchases: [...currentScenario.purchases, { id: Date.now().toString(), name: 'Nuovo Acquisto', amount: 0, type: 'purchase', frequency: 'monthly', category: 'COGS', vatRate: 22, paymentTerms: { p0: 100, p30: 0, p60: 0, p90: 0 } }]})}
                  />
                )}

                {step === 3 && currentScenario.purchases.map((p, idx) => (
                    <div key={p.id} className="p-8 border border-stone-100 bg-white rounded-[2rem] shadow-conta space-y-6 relative group card-hover">
                         <button onClick={() => updateCurrentScenario({purchases: currentScenario.purchases.filter(item => item.id !== p.id)})} className="absolute top-6 right-6 text-stone-300 hover:text-red-500 opacity-0 group-hover:opacity-100 transition-opacity"><Trash2 size={18}/></button>
                         <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                            <InputGroup label="Voce di Spesa"><input className="w-full p-3 border border-stone-200 rounded-xl focus:border-conta-gold focus:ring-1 focus:ring-conta-gold outline-none" value={p.name} onChange={e => {const n = [...currentScenario.purchases]; n[idx] = { ...n[idx], name: e.target.value }; updateCurrentScenario({purchases: n})}} /></InputGroup>
                            <InputGroup label="Importo (€)"><input type="number" className="w-full p-3 border border-stone-200 rounded-xl focus:border-conta-gold focus:ring-1 focus:ring-conta-gold outline-none" value={p.amount} onChange={e => {const n = [...currentScenario.purchases]; n[idx] = { ...n[idx], amount: Number(e.target.value) }; updateCurrentScenario({purchases: n})}} /></InputGroup>
                            <InputGroup label="Categoria (COGS)">
                                <div className="flex gap-2">
                                  <input className="w-full p-3 border border-stone-200 rounded-xl focus:border-conta-gold focus:ring-1 focus:ring-conta-gold outline-none" value={p.category || 'COGS'} onChange={e => {const n = [...currentScenario.purchases]; n[idx] = { ...n[idx], category: e.target.value }; updateCurrentScenario({purchases: n})}} />
                                  <AIMagicButton
                                    context={p.name}
                                    fieldName="cost category (COGS)"
                                    businessModel={business.businessModel}
                                    onSuggestion={(val) => {
                                      const n = [...currentScenario.purchases];
                                      n[idx].category = val;
                                      updateCurrentScenario({purchases: n});
                                    }}
                                  />
                                </div>
                            </InputGroup>
                            <InputGroup label="Frequenza">
                                <select className="w-full p-3 border border-stone-200 rounded-xl focus:border-conta-gold focus:ring-1 focus:ring-conta-gold outline-none" value={p.frequency} onChange={e => {const n = [...currentScenario.purchases]; n[idx] = { ...n[idx], frequency: e.target.value as any }; updateCurrentScenario({purchases: n})}}>
                                <option value="monthly">Mensile</option>
                                <option value="one-time">Singola Occorrenza</option>
                                </select>
                            </InputGroup>
                            {p.frequency === 'one-time' && (
                                <InputGroup label="Mese (1-12)"><input type="number" className="w-full p-3 border border-stone-200 rounded-xl focus:border-conta-gold focus:ring-1 focus:ring-conta-gold outline-none" value={p.occurrenceMonth || 1} onChange={e => {const n = [...currentScenario.purchases]; n[idx] = { ...n[idx], occurrenceMonth: Number(e.target.value) }; updateCurrentScenario({purchases: n})}} /></InputGroup>
                            )}
                        </div>
                        <PaymentTermsInput terms={p.paymentTerms} onChange={t => {const n = [...currentScenario.purchases]; n[idx] = { ...n[idx], paymentTerms: t }; updateCurrentScenario({purchases: n})}} />
                    </div>
                ))}

                {step === 4 && currentScenario.costs.length === 0 && (
                  <EmptyStatePrompt
                    businessModel={business.businessModel}
                    stepName="costo fisso"
                    examples={['Affitto', 'Software SaaS', 'Commercialista']}
                    onAdd={() => updateCurrentScenario({costs: [...currentScenario.costs, { id: Date.now().toString(), name: 'Nuovo Costo Fisso', amount: 0, type: 'fixed', frequency: 'monthly', category: 'Admin', vatRate: 22, paymentTerms: { p0: 100, p30: 0, p60: 0, p90: 0 } }]})}
                  />
                )}

                {step === 4 && currentScenario.costs.map((c, idx) => (
                    <div key={c.id} className="p-8 border border-stone-100 bg-white rounded-[2rem] shadow-conta space-y-6 relative group card-hover">
                         <button onClick={() => updateCurrentScenario({costs: currentScenario.costs.filter(item => item.id !== c.id)})} className="absolute top-6 right-6 text-stone-300 hover:text-red-500 opacity-0 group-hover:opacity-100 transition-opacity"><Trash2 size={18}/></button>
                         <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                            <InputGroup label="Descrizione"><input className="w-full p-3 border border-stone-200 rounded-xl focus:border-conta-gold focus:ring-1 focus:ring-conta-gold outline-none" value={c.name} onChange={e => {const n = [...currentScenario.costs]; n[idx] = { ...n[idx], name: e.target.value }; updateCurrentScenario({costs: n})}} /></InputGroup>
                            <InputGroup label="Importo (€)"><input type="number" className="w-full p-3 border border-stone-200 rounded-xl focus:border-conta-gold focus:ring-1 focus:ring-conta-gold outline-none" value={c.amount} onChange={e => {const n = [...currentScenario.costs]; n[idx] = { ...n[idx], amount: Number(e.target.value) }; updateCurrentScenario({costs: n})}} /></InputGroup>
                            <InputGroup label="Categoria (OPEX)">
                                <div className="flex gap-2">
                                  <input className="w-full p-3 border border-stone-200 rounded-xl focus:border-conta-gold focus:ring-1 focus:ring-conta-gold outline-none" value={c.category || 'General'} onChange={e => {const n = [...currentScenario.costs]; n[idx] = { ...n[idx], category: e.target.value }; updateCurrentScenario({costs: n})}} />
                                  <AIMagicButton
                                    context={c.name}
                                    fieldName="operational expense category"
                                    businessModel={business.businessModel}
                                    onSuggestion={(val) => {
                                      const n = [...currentScenario.costs];
                                      n[idx].category = val;
                                      updateCurrentScenario({costs: n});
                                    }}
                                  />
                                </div>
                            </InputGroup>
                            <InputGroup label="Frequenza">
                                <select className="w-full p-3 border border-stone-200 rounded-xl focus:border-conta-gold focus:ring-1 focus:ring-conta-gold outline-none" value={c.frequency} onChange={e => {const n = [...currentScenario.costs]; n[idx] = { ...n[idx], frequency: e.target.value as any }; updateCurrentScenario({costs: n})}}>
                                <option value="monthly">Mensile</option>
                                <option value="one-time">Una Tantum</option>
                                </select>
                            </InputGroup>
                            {c.frequency === 'one-time' && (
                                <InputGroup label="Mese"><input type="number" className="w-full p-3 border border-stone-200 rounded-xl focus:border-conta-gold focus:ring-1 focus:ring-conta-gold outline-none" value={c.occurrenceMonth || 1} onChange={e => {const n = [...currentScenario.costs]; n[idx] = { ...n[idx], occurrenceMonth: Number(e.target.value) }; updateCurrentScenario({costs: n})}} /></InputGroup>
                            )}
                        </div>
                    </div>
                ))}

                {step === 5 && currentScenario.personnel.length === 0 && (
                  <EmptyStatePrompt
                    businessModel={business.businessModel}
                    stepName="ruolo"
                    examples={
                      business.businessModel === 'SaaS'
                        ? ['CTO', 'Backend Dev', 'Sales Rep']
                        : business.businessModel === 'Servizi'
                        ? ['Consulente Senior', 'Project Manager', 'Account Manager']
                        : business.businessModel === 'Ristorante'
                        ? ['Chef', 'Cameriere', 'Barista']
                        : business.businessModel === 'Manifattura'
                        ? ['Operaio linea', 'Responsabile qualità', 'Ingegnere']
                        : business.businessModel === 'Ecommerce'
                        ? ['Responsabile magazzino', 'Customer service', 'Marketing manager']
                        : ['Ruolo principale', 'Supporto', 'Manager']
                    }
                    onAdd={addPersonnel}
                  />
                )}
                {step === 5 && currentScenario.personnel.map((p, idx) => (
                    <div key={p.id} className="p-8 border border-stone-100 bg-white rounded-[2rem] shadow-conta space-y-6 relative group card-hover">
                         <button onClick={() => updateCurrentScenario({personnel: currentScenario.personnel.filter(item => item.id !== p.id)})} className="absolute top-6 right-6 text-stone-300 hover:text-red-500 opacity-0 group-hover:opacity-100 transition-opacity"><Trash2 size={18}/></button>
                         <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                            <InputGroup label="Ruolo"><input className="w-full p-3 border border-stone-200 rounded-xl focus:border-conta-gold focus:ring-1 focus:ring-conta-gold outline-none" value={p.role} onChange={e => {const n = [...currentScenario.personnel]; n[idx] = { ...n[idx], role: e.target.value }; updateCurrentScenario({personnel: n})}} /></InputGroup>
                            <InputGroup label="RAL (€)">
                                <div className="flex gap-2">
                                  <input type="number" className="w-full p-3 border border-stone-200 rounded-xl focus:border-conta-gold focus:ring-1 focus:ring-conta-gold outline-none" value={p.salary} onChange={e => {const n = [...currentScenario.personnel]; n[idx] = { ...n[idx], salary: Number(e.target.value) }; updateCurrentScenario({personnel: n})}} />
                                  <AIMagicButton
                                    context={p.role || "Employee"}
                                    fieldName="annual gross salary (RAL) in Italy"
                                    businessModel={business.businessModel}
                                    onSuggestion={(val) => {
                                      const n = [...currentScenario.personnel];
                                      n[idx].salary = Number(val);
                                      updateCurrentScenario({personnel: n});
                                    }}
                                  />
                                </div>
                            </InputGroup>
                            <InputGroup label={<>{(business as any).businessStage === 'existing'
                              ? "Mese di riferimento (1 = inizio modello)"
                              : (business as any).businessStage === 'early'
                              ? "Mese di assunzione (1 = inizio modello)"
                              : "Mese di assunzione pianificato (1 = lancio)"}<FieldTooltip text="Inserisci mesi futuri per pianificare assunzioni. Es. 6 = assunto al 6° mese del modello." /></>}>
                              <input type="number" className="w-full p-3 border border-stone-200 rounded-xl focus:border-conta-gold focus:ring-1 focus:ring-conta-gold outline-none" value={p.startMonth} onChange={e => {const n = [...currentScenario.personnel]; n[idx] = { ...n[idx], startMonth: Number(e.target.value) }; updateCurrentScenario({personnel: n})}} />
                            </InputGroup>
                            <InputGroup label="Conteggio"><input type="number" className="w-full p-3 border border-stone-200 rounded-xl focus:border-conta-gold focus:ring-1 focus:ring-conta-gold outline-none" value={p.count} onChange={e => {const n = [...currentScenario.personnel]; n[idx] = { ...n[idx], count: Number(e.target.value) }; updateCurrentScenario({personnel: n})}} /></InputGroup>
                            <div className="mb-3">
                              <label className="block text-xs font-medium text-gray-600 mb-1">
                                Costo azienda (moltiplicatore)
                                <FieldTooltip text="Il costo totale per l'azienda è lo stipendio lordo × questo fattore. In Italia tipicamente 1.28-1.33." />
                              </label>
                              <input
                                type="number"
                                min="1"
                                max="2"
                                step="0.01"
                                value={(p as any).employerCostMultiplier ?? 1.3}
                                onChange={e => updatePersonnel(p.id, { employerCostMultiplier: Number(e.target.value) } as any)}
                                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                              />
                              <p className="text-xs text-gray-400 mt-1">
                                Costo totale mensile stimato:{' '}
                                <strong>
                                  €{(((p.salary ?? 0) / ((p as any).bonusMonths ?? 13)) * ((p as any).employerCostMultiplier ?? 1.3)).toLocaleString('it-IT', { maximumFractionDigits: 0 })}
                                </strong>
                                /mese
                              </p>
                            </div>
                            <div className="mb-3">
                              <label className="block text-xs font-medium text-gray-600 mb-1">
                                Mensilità contrattuali
                                <FieldTooltip text="In Italia la 13a mensilità è obbligatoria. La 14a dipende dal CCNL." />
                              </label>
                              <select
                                value={(p as any).bonusMonths ?? 13}
                                onChange={e => updatePersonnel(p.id, { bonusMonths: Number(e.target.value) } as any)}
                                className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                              >
                                <option value={12}>12 mensilità</option>
                                <option value={13}>13 mensilità (standard Italia)</option>
                                <option value={14}>14 mensilità (alcuni CCNL)</option>
                              </select>
                            </div>
                            <details className="mb-3">
                              <summary className="text-xs text-gray-400 cursor-pointer hover:text-gray-600 select-none">Impostazioni avanzate (INPS, TFR)</summary>
                              <div className="mt-2 space-y-2 pl-2 border-l border-gray-100">
                                <InputGroup label="INPS (%)">
                                  <input type="number" className="w-full p-3 border border-stone-200 rounded-xl focus:border-conta-gold focus:ring-1 focus:ring-conta-gold outline-none" value={(p as any).inpsRate ?? 24} onChange={e => updatePersonnel(p.id, { inpsRate: Number(e.target.value) } as any)} />
                                </InputGroup>
                                <InputGroup label="TFR (%)">
                                  <input type="number" className="w-full p-3 border border-stone-200 rounded-xl focus:border-conta-gold focus:ring-1 focus:ring-conta-gold outline-none" value={(p as any).tfrRate ?? 7.41} onChange={e => updatePersonnel(p.id, { tfrRate: Number(e.target.value) } as any)} />
                                </InputGroup>
                                <InputGroup label="14a mensilità">
                                  <select className="w-full p-3 border border-stone-200 rounded-xl focus:border-conta-gold focus:ring-1 focus:ring-conta-gold outline-none" value={(p as any).has14th ? 'yes' : 'no'} onChange={e => updatePersonnel(p.id, { has14th: e.target.value === 'yes' } as any)}>
                                    <option value="no">No</option>
                                    <option value="yes">Sì</option>
                                  </select>
                                </InputGroup>
                              </div>
                            </details>
                        </div>
                    </div>
                ))}

                {step === 6 && currentScenario.capex.map((c, idx) => (
                    <div key={c.id} className="p-8 border border-stone-100 bg-white rounded-[2rem] shadow-conta space-y-6 relative group card-hover">
                         <button onClick={() => updateCurrentScenario({capex: currentScenario.capex.filter(item => item.id !== c.id)})} className="absolute top-6 right-6 text-stone-300 hover:text-red-500 opacity-0 group-hover:opacity-100 transition-opacity"><Trash2 size={18}/></button>
                         <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                            <InputGroup label="Nome Asset">
                              <div className="flex gap-2">
                                <input className="w-full p-3 border border-stone-200 rounded-xl focus:border-conta-gold focus:ring-1 focus:ring-conta-gold outline-none" value={c.name} onChange={e => {const n = [...currentScenario.capex]; n[idx] = { ...n[idx], name: e.target.value }; updateCurrentScenario({capex: n})}} />
                                <button
                                  type="button"
                                  onClick={async () => {
                                    if (!c.name) return;
                                    const analysis = await AIService.analyzeAsset(c.name, {
                                      projectId: resolveProjectId(business),
                                      userId: user?.id,
                                      stepNumber: step,
                                      businessModel: business.businessModel,
                                    });
                                    if (analysis) {
                                      const n = [...currentScenario.capex];
                                      n[idx] = {
                                        ...n[idx],
                                        usefulLife: analysis.usefulLife,
                                        depreciationRate: analysis.depreciationRate,
                                        // We also update category if needed, casting to any for flexibility
                                        ...({ category: analysis.category } as any)
                                      };
                                      updateCurrentScenario({ capex: n });
                                    }
                                  }}
                                  className="p-3 bg-purple-50 text-purple-600 rounded-xl hover:bg-purple-100 transition-colors"
                                  title="Analizza con AI"
                                >
                                  <Lightbulb size={18} />
                                </button>
                              </div>
                            </InputGroup>
                            <InputGroup label="Categoria">
                                <div className="flex gap-2">
                                  <select className="w-full p-3 border border-stone-200 rounded-xl focus:border-conta-gold focus:ring-1 focus:ring-conta-gold outline-none" value={(c as any).category || ''} onChange={e => {const n = [...currentScenario.capex]; n[idx] = { ...n[idx] }; (n[idx] as any).category = e.target.value; updateCurrentScenario({capex: n})}}>
                                    <option value="">Seleziona...</option>
                                    <option value="Hardware">Hardware IT</option>
                                    <option value="Software">Software</option>
                                    <option value="Immobili">Immobili</option>
                                    <option value="Impianti e macchinari">Impianti e macchinari</option>
                                    <option value="Attrezzature">Attrezzature</option>
                                    <option value="Autoveicoli">Autoveicoli</option>
                                    <option value="Arredamenti">Arredamenti</option>
                                  </select>
                                  <AIMagicButton
                                    context={c.name}
                                    fieldName="category"
                                    businessModel={business.businessModel}
                                    onSuggestion={(val) => {
                                      const n = [...currentScenario.capex];
                                      (n[idx] as any).category = val;
                                      updateCurrentScenario({capex: n});
                                    }}
                                  />
                                </div>
                            </InputGroup>
                            <InputGroup label="Importo (€)"><input type="number" className="w-full p-3 border border-stone-200 rounded-xl focus:border-conta-gold focus:ring-1 focus:ring-conta-gold outline-none" value={c.amount} onChange={e => {const n = [...currentScenario.capex]; n[idx] = { ...n[idx], amount: Number(e.target.value) }; updateCurrentScenario({capex: n})}} /></InputGroup>
                            <InputGroup label="Mese Acquisto"><input type="number" className="w-full p-3 border border-stone-200 rounded-xl focus:border-conta-gold focus:ring-1 focus:ring-conta-gold outline-none" value={c.purchaseMonth} onChange={e => {const n = [...currentScenario.capex]; n[idx] = { ...n[idx], purchaseMonth: Number(e.target.value) }; updateCurrentScenario({capex: n})}} /></InputGroup>
                            <InputGroup label="Vita Utile (anni)">
                                <div className="flex gap-2">
                                  <input type="number" className="w-full p-3 border border-stone-200 rounded-xl focus:border-conta-gold focus:ring-1 focus:ring-conta-gold outline-none"
                                  value={c.usefulLife}
                                  onChange={e => {const n = [...currentScenario.capex]; n[idx] = { ...n[idx], usefulLife: Number(e.target.value) }; updateCurrentScenario({capex: n})}}
                                  />
                                  <AIMagicButton
                                    context={c.name || (c as any).category}
                                    fieldName="useful life in years"
                                    businessModel={business.businessModel}
                                    onSuggestion={(val) => {
                                      const n = [...currentScenario.capex];
                                      n[idx].usefulLife = Number(val) || 5;
                                      updateCurrentScenario({capex: n});
                                    }}
                                  />
                                </div>
                            </InputGroup>
                            <InputGroup label="Tasso Ammortamento (%)">
                                <div className="flex gap-2">
                                  <input type="number" className="w-full p-3 border border-stone-200 rounded-xl focus:border-conta-gold focus:ring-1 focus:ring-conta-gold outline-none"
                                  value={c.depreciationRate || ''}
                                  placeholder="Auto da coefficiente"
                                  onChange={e => {const n = [...currentScenario.capex]; n[idx] = { ...n[idx], depreciationRate: Number(e.target.value) || undefined }; updateCurrentScenario({capex: n})}}
                                  />
                                  <AIMagicButton
                                    context={c.name || (c as any).category}
                                    fieldName="Italian depreciation rate (percentage)"
                                    businessModel={business.businessModel}
                                    onSuggestion={(val) => {
                                      const n = [...currentScenario.capex];
                                      n[idx].depreciationRate = Number(val);
                                      updateCurrentScenario({capex: n});
                                    }}
                                  />
                                </div>
                            </InputGroup>
                            <InputGroup label="Metodo Ammortamento">
                              <select
                                className="w-full p-3 border border-stone-200 rounded-xl focus:border-conta-gold focus:ring-1 focus:ring-conta-gold outline-none"
                                value={(c as any).depreciationMethod || 'linear'}
                                onChange={e => {const n = [...currentScenario.capex]; n[idx] = { ...(n[idx] as any), depreciationMethod: e.target.value }; updateCurrentScenario({capex: n as any});}}
                              >
                                <option value="linear">Lineare</option>
                                <option value="accelerated">Accelerato</option>
                              </select>
                            </InputGroup>
                        </div>
                        <div className="text-xs text-conta-coffee-light font-medium flex items-center space-x-2">
                           <Info size={12}/> <span>Il tasso di ammortamento verrà calcolato automaticamente dal coefficiente ufficiale se non specificato.</span>
                        </div>
                    </div>
                ))}

                {step === 6 && currentScenario.capex.length === 0 && (
                  <EmptyStatePrompt
                    businessModel={business.businessModel}
                    stepName="investimento CAPEX"
                    examples={['Laptop e hardware', 'Software licenze', 'Arredi ufficio']}
                    onAdd={() => updateCurrentScenario({capex: [...currentScenario.capex, { id: Date.now().toString(), name: 'Nuovo Asset', amount: 0, usefulLife: 5, depreciationRate: undefined as any, purchaseMonth: 1 }]})}
                  />
                )}

                <button onClick={() => {
                    if (step===2) updateCurrentScenario({revenueStreams: [...currentScenario.revenueStreams, { id: Date.now().toString(), name: 'Nuovo Servizio', type: 'Sales', basePrice: 0, growthRate: 0, churnRate: 0, vatRate: 22, paymentTerms: { p0: 100, p30: 0, p60: 0, p90: 0 } }]});
                    if (step===3) updateCurrentScenario({purchases: [...currentScenario.purchases, { id: Date.now().toString(), name: 'Nuovo Acquisto', amount: 0, type: 'purchase', frequency: 'monthly', category: 'COGS', vatRate: 22, paymentTerms: { p0: 100, p30: 0, p60: 0, p90: 0 } }]});
                    if (step===4) updateCurrentScenario({costs: [...currentScenario.costs, { id: Date.now().toString(), name: 'Nuovo Costo Fisso', amount: 0, type: 'fixed', frequency: 'monthly', category: 'Admin', vatRate: 22, paymentTerms: { p0: 100, p30: 0, p60: 0, p90: 0 } }]});
                    if (step===5) updateCurrentScenario({personnel: [...currentScenario.personnel, { id: Date.now().toString(), role: 'Nuova Risorsa', salary: 30000, count: 1, startMonth: 1, has14th: false, inpsRate: 24, tfrRate: 7.41 }]});
                    if (step===6) updateCurrentScenario({capex: [...currentScenario.capex, { id: Date.now().toString(), name: 'Nuovo Asset', amount: 0, usefulLife: 5, depreciationRate: undefined, purchaseMonth: 1 }]});
                }} className="w-full py-6 border-2 border-dashed border-stone-200 rounded-[2rem] text-stone-400 hover:border-conta-gold hover:text-conta-gold transition-all font-bold uppercase tracking-widest text-xs flex items-center justify-center space-x-2">
                    <Plus size={18} /> <span>Aggiungi Voce</span>
                </button>
             </div>
        )}

        {step === 7 && (
          <div className="animate-fade-in space-y-8">
            <StepHeader
              stepNumber={7}
              title="Capitale Circolante"
              subtitle="Configura tempi di incasso/pagamento e impatto magazzino sul ciclo di cassa."
              feedsInto="Cash conversion cycle e fabbisogno finanziario operativo."
              businessStage={(business as any).businessStage ?? 'pre-launch'}
              businessModel={business.businessModel}
            />
            <StageBanner
              businessStage={(business as any).businessStage ?? 'pre-launch'}
              message={(business as any).businessStage === 'existing'
                ? 'Usa i termini medi reali di clienti e fornitori per ottenere un DSO/DPO affidabile.'
                : 'Anche con pochi dati, imposta termini realistici per evitare stime di cassa troppo ottimistiche.'}
            />
            <SectionHeader
              icon={RefreshCw}
              title="Capitale Circolante"
              color="teal"
              description={getStepDescription(7, business.businessModel, business.regime)}
            />
            {(() => {
              const avgDays = (terms: PaymentTerms) => ((terms.p30 ?? 0) * 30 + (terms.p60 ?? 0) * 60 + (terms.p90 ?? 0) * 90) / 100;
              const dso = currentScenario.revenueStreams.length
                ? currentScenario.revenueStreams.reduce((sum, rs) => sum + avgDays(rs.paymentTerms), 0) / currentScenario.revenueStreams.length
                : 0;
              const dpo = currentScenario.purchases.length
                ? currentScenario.purchases.reduce((sum, p) => sum + avgDays(p.paymentTerms), 0) / currentScenario.purchases.length
                : 0;
              const dio = (business as any).inventoryDays ?? 0;
              const ccc = dso + dio - dpo;
              return (
                <div className="p-5 rounded-2xl bg-conta-sand/40 border border-conta-gold-light/20">
                  <p className="text-xs font-black uppercase tracking-widest text-conta-coffee mb-2">Sintesi ciclo circolante</p>
                  <p className="text-sm text-conta-coffee-light font-medium">
                    DSO {dso.toFixed(1)} giorni · DPO {dpo.toFixed(1)} giorni · DIO {Number(dio).toFixed(1)} giorni · <strong>CCC {ccc.toFixed(1)} giorni</strong>
                  </p>
                </div>
              );
            })()}
            {/* Same logic but updated colors */}
            <div className="p-8 bg-white border border-stone-100 rounded-[2.5rem] shadow-conta space-y-6">
              <h3 className="font-black text-conta-coffee uppercase text-xs tracking-wider">Crediti Clienti (AR)</h3>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                 {/* Reusing existing logic but I'll skip detailed rewriting for brevity as it follows the same pattern.
                     I will assume the InputGroup and styles defined above propagate. */}
                <InputGroup label="Pagamento Immediato (%)"><input type="number" className="w-full p-3 border border-stone-200 rounded-xl focus:border-conta-gold focus:ring-1 focus:ring-conta-gold outline-none" value={currentScenario.revenueStreams[0]?.paymentTerms?.p0 || 0} onChange={e => {const updated = currentScenario.revenueStreams.map(rs => ({...rs, paymentTerms: { ...rs.paymentTerms, p0: Number(e.target.value) }})); updateCurrentScenario({ revenueStreams: updated });}} /></InputGroup>
                <InputGroup label="30 giorni (%)"><input type="number" className="w-full p-3 border border-stone-200 rounded-xl focus:border-conta-gold focus:ring-1 focus:ring-conta-gold outline-none" value={currentScenario.revenueStreams[0]?.paymentTerms?.p30 || 0} onChange={e => {const updated = currentScenario.revenueStreams.map(rs => ({...rs, paymentTerms: { ...rs.paymentTerms, p30: Number(e.target.value) }})); updateCurrentScenario({ revenueStreams: updated });}} /></InputGroup>
                <InputGroup label="60 giorni (%)"><input type="number" className="w-full p-3 border border-stone-200 rounded-xl focus:border-conta-gold focus:ring-1 focus:ring-conta-gold outline-none" value={currentScenario.revenueStreams[0]?.paymentTerms?.p60 || 0} onChange={e => {const updated = currentScenario.revenueStreams.map(rs => ({...rs, paymentTerms: { ...rs.paymentTerms, p60: Number(e.target.value) }})); updateCurrentScenario({ revenueStreams: updated });}} /></InputGroup>
                <InputGroup label="90 giorni (%)"><input type="number" className="w-full p-3 border border-stone-200 rounded-xl focus:border-conta-gold focus:ring-1 focus:ring-conta-gold outline-none" value={currentScenario.revenueStreams[0]?.paymentTerms?.p90 || 0} onChange={e => {const updated = currentScenario.revenueStreams.map(rs => ({...rs, paymentTerms: { ...rs.paymentTerms, p90: Number(e.target.value) }})); updateCurrentScenario({ revenueStreams: updated });}} /></InputGroup>
              </div>
            </div>
             <div className="p-8 bg-white border border-stone-100 rounded-[2.5rem] shadow-conta space-y-6">
              <h3 className="font-black text-conta-coffee uppercase text-xs tracking-wider">Debiti Fornitori (AP)</h3>
               <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                 <InputGroup label="Pagamento Immediato (%)"><input type="number" className="w-full p-3 border border-stone-200 rounded-xl focus:border-conta-gold focus:ring-1 focus:ring-conta-gold outline-none" value={currentScenario.purchases[0]?.paymentTerms?.p0 || 0} onChange={e => {const updated = currentScenario.purchases.map(p => ({...p, paymentTerms: { ...p.paymentTerms, p0: Number(e.target.value) }})); updateCurrentScenario({ purchases: updated });}} /></InputGroup>
                 <InputGroup label="30 giorni (%)"><input type="number" className="w-full p-3 border border-stone-200 rounded-xl focus:border-conta-gold focus:ring-1 focus:ring-conta-gold outline-none" value={currentScenario.purchases[0]?.paymentTerms?.p30 || 0} onChange={e => {const updated = currentScenario.purchases.map(p => ({...p, paymentTerms: { ...p.paymentTerms, p30: Number(e.target.value) }})); updateCurrentScenario({ purchases: updated });}} /></InputGroup>
                 <InputGroup label="60 giorni (%)"><input type="number" className="w-full p-3 border border-stone-200 rounded-xl focus:border-conta-gold focus:ring-1 focus:ring-conta-gold outline-none" value={currentScenario.purchases[0]?.paymentTerms?.p60 || 0} onChange={e => {const updated = currentScenario.purchases.map(p => ({...p, paymentTerms: { ...p.paymentTerms, p60: Number(e.target.value) }})); updateCurrentScenario({ purchases: updated });}} /></InputGroup>
                 <InputGroup label="90 giorni (%)"><input type="number" className="w-full p-3 border border-stone-200 rounded-xl focus:border-conta-gold focus:ring-1 focus:ring-conta-gold outline-none" value={currentScenario.purchases[0]?.paymentTerms?.p90 || 0} onChange={e => {const updated = currentScenario.purchases.map(p => ({...p, paymentTerms: { ...p.paymentTerms, p90: Number(e.target.value) }})); updateCurrentScenario({ purchases: updated });}} /></InputGroup>
               </div>
            </div>
             <div className="p-8 bg-white border border-stone-100 rounded-[2.5rem] shadow-conta space-y-6">
              <h3 className="font-black text-conta-coffee uppercase text-xs tracking-wider">Inventario</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <InputGroup label="Giorni di Inventario (DIO)"><input type="number" className="w-full p-3 border border-stone-200 rounded-xl focus:border-conta-gold focus:ring-1 focus:ring-conta-gold outline-none" value={(business as any).inventoryDays || 0} onChange={e => setBusiness({ ...business, inventoryDays: Number(e.target.value) } as any)} /></InputGroup>
                <InputGroup label="% su COGS"><input type="number" className="w-full p-3 border border-stone-200 rounded-xl focus:border-conta-gold focus:ring-1 focus:ring-conta-gold outline-none" value={(business as any).inventoryPercentOfCOGS || 0} onChange={e => setBusiness({ ...business, inventoryPercentOfCOGS: Number(e.target.value) } as any)} /></InputGroup>
              </div>
            </div>
          </div>
        )}

        {step === 8 && (
          <div className="animate-fade-in space-y-8">
            <SectionHeader
              icon={DollarSign}
              title="Finanziamenti & Equity"
              color="amber"
              description={getStepDescription(8, business.businessModel, business.regime)}
            />
            <div className="p-8 bg-white border border-stone-100 rounded-[2.5rem] shadow-conta space-y-6">
              <h3 className="font-black text-conta-coffee uppercase text-xs tracking-wider">Capitale Sociale</h3>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <InputGroup label="Capitale Iniziale (€)"><input type="number" className="w-full p-3 border border-stone-200 rounded-xl focus:border-conta-gold focus:ring-1 focus:ring-conta-gold outline-none" value={business.initialCash || 0} onChange={e => setBusiness({ ...business, initialCash: Number(e.target.value) })} /></InputGroup>
                <InputGroup label="Capitale Sociale (€)"><input type="number" className="w-full p-3 border border-stone-200 rounded-xl focus:border-conta-gold focus:ring-1 focus:ring-conta-gold outline-none" value={(business as any).shareCapital || 0} onChange={e => setBusiness({ ...business, shareCapital: Number(e.target.value) } as any)} /></InputGroup>
                <InputGroup label="Sovrapprezzo (€)"><input type="number" className="w-full p-3 border border-stone-200 rounded-xl focus:border-conta-gold focus:ring-1 focus:ring-conta-gold outline-none" value={(business as any).sharePremium || 0} onChange={e => setBusiness({ ...business, sharePremium: Number(e.target.value) } as any)} /></InputGroup>
              </div>
            </div>
            <div className="p-8 bg-white border border-stone-100 rounded-[2.5rem] shadow-conta space-y-6">
              <div className="flex justify-between items-center">
                <h3 className="font-black text-conta-coffee uppercase text-xs tracking-wider">Prestiti</h3>
                <AIMagicButton
                    context="Prestiti bancari startup"
                    fieldName="tasso interesse medio Italia"
                    businessModel={business.businessModel}
                    onSuggestion={(val) => alert("Tasso suggerito dall'AI: " + val + "% - Verifica il TAEG.")}
                    className="!p-1.5"
                />
              </div>
              <div className="text-sm text-stone-500 mb-4 font-medium">💡 I prestiti verranno gestiti automaticamente nel calcolo del cashflow.</div>
            </div>
             <div className="p-8 bg-white border border-stone-100 rounded-[2.5rem] shadow-conta space-y-6">
               <div className="flex justify-between items-center">
                  <h3 className="font-black text-conta-coffee uppercase text-xs tracking-wider">Contributi & Grant</h3>
                   <AIMagicButton
                    context="Bando Smart & Start o simili"
                    fieldName="percentuale fondo perduto"
                    businessModel={business.businessModel}
                    onSuggestion={(val) => alert("Percentuale tipica a fondo perduto: " + val + "%")}
                    className="!p-1.5"
                />
               </div>
              <div className="text-sm text-stone-500 mb-4 font-medium">💡 I contributi pubblici possono essere aggiunti come voci straordinarie.</div>
            </div>
          </div>
        )}

        {step === 9 && (
          <div className="animate-fade-in space-y-8">
            <SectionHeader
              icon={Receipt}
              title="Tasse & Voci Statutarie"
              color="red"
              description={getStepDescription(9, business.businessModel, business.regime)}
            />
            <div className="p-8 bg-white border border-stone-100 rounded-[2.5rem] shadow-conta space-y-6">
              {business.regime === 'Forfettario' ? (
                <>
                  <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-sm">
                    Regime forfettario attivo: le imposte vengono stimate su base coefficiente di redditivita e aliquota sostitutiva.
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <InputGroup label="Coefficiente redditivita (%)">
                      <input type="number" className="w-full p-3 border border-stone-200 rounded-xl focus:border-conta-gold focus:ring-1 focus:ring-conta-gold outline-none" value={(business as any).forfettarioCoefficient ?? 67} onChange={e => setBusiness({ ...business, forfettarioCoefficient: Number(e.target.value) } as any)} />
                    </InputGroup>
                    <InputGroup label="Aliquota sostitutiva (%)">
                      <input type="number" className="w-full p-3 border border-stone-200 rounded-xl focus:border-conta-gold focus:ring-1 focus:ring-conta-gold outline-none" value={(business as any).forfettarioRate ?? 15} onChange={e => setBusiness({ ...business, forfettarioRate: Number(e.target.value) } as any)} />
                    </InputGroup>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <InputGroup label="Timing Pagamento">
                      <select className="w-full p-3 border border-stone-200 rounded-xl focus:border-conta-gold focus:ring-1 focus:ring-conta-gold outline-none" value={(business as any).taxPaymentTiming || 'annual-settlement'} onChange={e => setBusiness({ ...business, taxPaymentTiming: e.target.value } as any)}>
                        <option value="monthly-accrual">Accantonamento Mensile</option>
                        <option value="annual-settlement">Regolamento Annuale</option>
                      </select>
                    </InputGroup>
                  </div>
                </>
              ) : (
                <>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <InputGroup label="IRES (%)"><input type="number" className="w-full p-3 border border-stone-200 rounded-xl focus:border-conta-gold focus:ring-1 focus:ring-conta-gold outline-none" value={(business as any).iresRate || 24} onChange={e => setBusiness({ ...business, iresRate: Number(e.target.value) } as any)} placeholder="24" /></InputGroup>
                    <InputGroup label="IRAP (%)"><input type="number" className="w-full p-3 border border-stone-200 rounded-xl focus:border-conta-gold focus:ring-1 focus:ring-conta-gold outline-none" value={(business as any).irapRate || 3.9} onChange={e => setBusiness({ ...business, irapRate: Number(e.target.value) } as any)} placeholder="3.9" /></InputGroup>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <InputGroup label="Perdite in Compensazione">
                      <select className="w-full p-3 border border-stone-200 rounded-xl focus:border-conta-gold focus:ring-1 focus:ring-conta-gold outline-none" value={(business as any).lossCarryForward ? 'yes' : 'no'} onChange={e => setBusiness({ ...business, lossCarryForward: e.target.value === 'yes' } as any)}>
                        <option value="yes">Si</option>
                        <option value="no">No</option>
                      </select>
                    </InputGroup>
                    <InputGroup label="Timing Pagamento">
                      <select className="w-full p-3 border border-stone-200 rounded-xl focus:border-conta-gold focus:ring-1 focus:ring-conta-gold outline-none" value={(business as any).taxPaymentTiming || 'annual-settlement'} onChange={e => setBusiness({ ...business, taxPaymentTiming: e.target.value } as any)}>
                        <option value="monthly-accrual">Accantonamento Mensile</option>
                        <option value="annual-settlement">Regolamento Annuale</option>
                      </select>
                    </InputGroup>
                  </div>
                </>
              )}
            </div>
          </div>
        )}

        {step === 10 && (
          <div className="animate-fade-in space-y-8">
            <SectionHeader
              icon={FileText}
              title="Riclassificazione & Mapping"
              color="slate"
              description={getStepDescription(10, business.businessModel, business.regime)}
            />
            <div className="p-8 bg-white border border-stone-100 rounded-[2.5rem] shadow-conta space-y-6">
              <div className="text-sm text-stone-600 space-y-4 font-medium leading-relaxed">
                <p>Il sistema genererà un report professionale completo.</p>
                <div className="bg-conta-sand p-4 rounded-xl border border-conta-gold-light/30">
                  <p className="text-xs font-bold text-conta-coffee uppercase tracking-wider mb-2">📋 Output Generati:</p>
                  <ul className="text-xs text-conta-coffee-light space-y-1 list-disc list-inside">
                    <li>Executive Summary & Advisor Report</li>
                    <li>Conto Economico Mensile/Annuale</li>
                    <li>Stato Patrimoniale</li>
                    <li>Cash Flow Analysis</li>
                  </ul>
                </div>
              </div>
            </div>
          </div>
        )}

        {step === 11 && (
          <div className="animate-fade-in space-y-10">
            <SectionHeader
              icon={Landmark}
              title="Revisione Finale"
              description={getStepDescription(11, business.businessModel, business.regime)}
            />
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {Object.entries(scenarios).map(([id, s]) => (
                <div key={id} className="p-8 bg-white border border-stone-100 rounded-[2.5rem] shadow-conta">
                  <div className="flex items-center space-x-2 mb-4">
                    <Layers size={16} className="text-conta-gold"/>
                    <h4 className="font-black text-conta-coffee uppercase text-xs tracking-wider">{s.name}</h4>
                  </div>
                  <div className="space-y-2">
                    <div className="flex justify-between text-xs font-bold text-stone-400"><span>Entrate:</span> <span className="text-conta-coffee">{s.revenueStreams.length} voci</span></div>
                    <div className="flex justify-between text-xs font-bold text-stone-400"><span>Costi:</span> <span className="text-conta-coffee">{s.costs.length + s.purchases.length} voci</span></div>
                    <div className="flex justify-between text-xs font-bold text-stone-400"><span>Team:</span> <span className="text-conta-coffee">{s.personnel.reduce((acc, p) => acc + p.count, 0)} pax</span></div>
                  </div>
                </div>
              ))}
            </div>
            <div className="p-8 bg-white border border-stone-100 rounded-[2.5rem] shadow-conta space-y-6">
              <div className="flex flex-col md:flex-row gap-3">
                <input
                  type="text"
                  value={benchmarkQuery}
                  onChange={(e) => setBenchmarkQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') fetchBenchmark();
                  }}
                  placeholder="Cerca benchmark: es. SaaS B2B Italia margine EBITDA"
                  className="flex-1 p-3 border border-stone-200 rounded-xl focus:border-conta-gold focus:ring-1 focus:ring-conta-gold outline-none"
                />
                <button
                  type="button"
                  onClick={() => fetchBenchmark()}
                  disabled={benchmarkLoading}
                  className="px-5 py-3 rounded-xl bg-conta-coffee text-conta-cream text-xs font-black uppercase tracking-widest disabled:opacity-50"
                >
                  {benchmarkLoading ? 'Analisi...' : 'Cerca benchmark'}
                </button>
              </div>
              <div className="flex flex-wrap gap-2">
                {[
                  `${business.businessModel} Italia margine lordo`,
                  `${business.businessModel} startup cost structure`,
                  `${business.businessModel} benchmark PMI`,
                ].map((suggestion) => (
                  <button
                    key={suggestion}
                    type="button"
                    onClick={() => {
                      setBenchmarkQuery(suggestion);
                      fetchBenchmark(suggestion);
                    }}
                    className="px-3 py-1.5 rounded-full text-xs font-bold bg-conta-sand text-conta-coffee hover:bg-conta-gold-light/50"
                  >
                    {suggestion}
                  </button>
                ))}
              </div>

              {benchmarkError && (
                <div className="p-4 rounded-xl border border-red-200 bg-red-50 text-sm text-red-700">
                  Errore benchmark: {benchmarkError}
                </div>
              )}

              {benchmarkResult && (
                <div className="space-y-6">
                  <div className="p-4 rounded-xl bg-stone-50 border border-stone-200">
                    <p className="text-xs font-black uppercase tracking-wider text-stone-500 mb-2">Contesto di mercato</p>
                    <p className="text-sm text-conta-coffee">{benchmarkResult.marketContext}</p>
                    {benchmarkResult.sourceNote && (
                      <p className="text-xs text-stone-500 mt-2">{benchmarkResult.sourceNote}</p>
                    )}
                  </div>
                  <div className="overflow-x-auto">
                    <table className="min-w-full text-sm">
                      <thead>
                        <tr className="text-left text-xs uppercase tracking-widest text-stone-500 border-b border-stone-200">
                          <th className="py-2 pr-4">Metrica</th>
                          <th className="py-2 pr-4">Modello</th>
                          <th className="py-2 pr-4">Benchmark</th>
                          <th className="py-2">Gap</th>
                        </tr>
                      </thead>
                      <tbody>
                        {benchmarkResult.modelComparison.map((row, idx) => (
                          <tr key={`${row.metric}-${idx}`} className="border-b border-stone-100">
                            <td className="py-2 pr-4 font-semibold">{row.metric}</td>
                            <td className="py-2 pr-4">{row.modelValue}</td>
                            <td className="py-2 pr-4">{row.benchmarkValue}</td>
                            <td className="py-2">{row.gap}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200">
                      <p className="text-xs font-black uppercase tracking-wider text-emerald-700 mb-2">Punti di forza</p>
                      <ul className="text-sm text-emerald-900 space-y-1">
                        {benchmarkResult.positives.map((item, idx) => <li key={`pos-${idx}`}>• {item}</li>)}
                      </ul>
                    </div>
                    <div className="p-4 rounded-xl bg-amber-50 border border-amber-200">
                      <p className="text-xs font-black uppercase tracking-wider text-amber-700 mb-2">Red flags</p>
                      <ul className="text-sm text-amber-900 space-y-1">
                        {benchmarkResult.redFlags.map((item, idx) => <li key={`risk-${idx}`}>• {item}</li>)}
                      </ul>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="p-4 rounded-xl bg-blue-50 border border-blue-200">
                      <p className="text-xs font-black uppercase tracking-wider text-blue-700 mb-2">Prossime azioni</p>
                      <ul className="text-sm text-blue-900 space-y-1">
                        {benchmarkResult.nextActions.map((item, idx) => <li key={`next-${idx}`}>• {item}</li>)}
                      </ul>
                    </div>
                    <div className="p-4 rounded-xl bg-violet-50 border border-violet-200">
                      <p className="text-xs font-black uppercase tracking-wider text-violet-700 mb-2">Risorse locali</p>
                      <ul className="text-sm text-violet-900 space-y-1">
                        {benchmarkResult.localResources.map((item, idx) => <li key={`res-${idx}`}>• {item}</li>)}
                      </ul>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {step === 12 && output && (
            <div className="animate-fade-in">
                 {/* Excel Download Floating Button for Report View */}
                 <div className="flex justify-end mb-8 print:hidden">
                    <button onClick={downloadXLSX} className="px-6 py-3 bg-white text-conta-coffee border border-conta-coffee/10 font-black text-xs uppercase tracking-widest rounded-xl flex items-center space-x-3 shadow-sm hover:bg-stone-50 transition-all">
                        <FileSpreadsheet size={16} /> <span>Scarica Excel</span>
                    </button>
                 </div>

                 <ReportView business={business} scenarios={scenarios} output={output} />
            </div>
        )}
      </div>
    );

    // Layout Wrapper
    return (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            <div className={`${step === 12 ? 'lg:col-span-3' : 'lg:col-span-2'}`}>
                {content}
            </div>
            {step < 12 && (
              <aside className="hidden lg:block lg:col-span-1">
                <div className="sticky top-32 rounded-[2rem] border border-stone-200 bg-white p-6 shadow-conta">
                  <div className="inline-flex items-center gap-2 rounded-full bg-conta-gold/15 px-3 py-1 text-[10px] font-black uppercase tracking-widest text-conta-coffee mb-4">
                    Widget
                  </div>
                  <h3 className="text-sm font-black uppercase tracking-wider text-conta-coffee mb-2">
                    Contabile AI
                  </h3>
                  <p className="text-sm text-conta-coffee-light leading-relaxed font-medium">
                    Contabile AI will be released soon.
                  </p>
                </div>
              </aside>
            )}
        </div>
    )
  };

  return (
    <div className="min-h-screen bg-conta-cream text-conta-coffee selection:bg-conta-gold/30 font-sans">
      <nav className="border-b border-conta-gold/10 bg-white/80 backdrop-blur-2xl sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-6 h-20 flex items-center justify-between">
          <div className="flex items-center space-x-4 cursor-pointer" onClick={() => { setShowDashboard(false); setStep(0); }}>
             <img src="/logo-full.png" className="h-10 w-auto object-contain" alt="Contabile Logo" />
          </div>
          <div className="flex items-center space-x-6">
            {!authLoading && user ? (
                <>
                    <button onClick={() => setShowDashboard(true)} className="text-[10px] font-black text-stone-400 uppercase tracking-widest hover:text-conta-gold transition-colors">
                        Dashboard
                    </button>
                    <div className="h-4 w-px bg-stone-200"></div>
                    <div className="flex items-center space-x-3">
                        <div className="text-right hidden md:block">
                            <p className="text-[10px] font-black text-conta-coffee uppercase tracking-wider">{user.name}</p>
                            <p className="text-[9px] font-bold text-conta-gold uppercase tracking-wider">{user.credits} Crediti</p>
                        </div>
                        <img src={user.photoURL} className="w-8 h-8 rounded-full border border-stone-200" alt="Avatar" />
                        <button onClick={logout} className="p-2 hover:bg-red-50 text-stone-300 hover:text-red-400 rounded-full transition-colors"><LogOut size={14}/></button>
                    </div>
                </>
            ) : (
                <button onClick={login} className="px-5 py-2 bg-conta-coffee text-conta-cream rounded-full text-[10px] font-black uppercase tracking-widest flex items-center space-x-2 hover:bg-conta-coffee-light transition-all shadow-lg">
                    <UserIcon size={14} /> <span>Accedi con Google</span>
                </button>
            )}
          </div>
        </div>
      </nav>

      <main className="max-w-7xl mx-auto px-6 py-16">
        {!user && !authLoading ? (
            <div className="flex flex-col items-center justify-center min-h-[60vh] text-center space-y-8 animate-fade-in">
                <div className="w-28 h-28 bg-conta-gold/10 rounded-[2rem] flex items-center justify-center mb-4 shadow-xl shadow-conta-gold/20">
                    <img src="/logo-bull-alone.png" className="w-16 h-16 object-contain opacity-80" alt="Logo" />
                </div>
                <h1 className="text-5xl font-black text-conta-coffee tracking-tighter max-w-2xl">
                    Benvenuto in <span className="text-conta-gold">Contabile Advisor</span>
                </h1>
                <p className="text-xl text-stone-500 font-medium max-w-lg leading-relaxed">
                    La piattaforma intelligente per la pianificazione finanziaria e strategica del tuo business.
                </p>
                <div className="w-full max-w-md mt-10 bg-white p-8 rounded-[2rem] shadow-2xl shadow-conta-gold/10 border border-stone-100">
                    <LoginForm />
                </div>
            </div>
        ) : showDashboard && user ? (
            <div className="max-w-4xl mx-auto animate-fade-in">
                <div className="flex justify-between items-center mb-8">
                    <h1 className="text-3xl font-black text-conta-coffee uppercase tracking-tighter">I tuoi Progetti</h1>
                    <button onClick={() => { setShowDashboard(false); setStep(0); }} className="px-6 py-3 bg-conta-gold text-conta-coffee rounded-xl font-bold uppercase text-xs tracking-widest flex items-center space-x-2 shadow-lg hover:bg-conta-gold-light transition-all">
                        <Plus size={16}/> <span>Nuovo Progetto</span>
                    </button>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    {savedSimulations.length === 0 ? (
                        <div className="col-span-2 p-12 text-center border-2 border-dashed border-stone-200 rounded-[2rem]">
                            <p className="text-stone-400 font-bold mb-4">Nessuna simulazione salvata.</p>
                        </div>
                    ) : (
                        savedSimulations.map(sim => (
                            <div key={sim.id} className="bg-white p-6 rounded-[2rem] border border-stone-100 shadow-conta hover:shadow-xl transition-all cursor-pointer group relative" onClick={() => loadSimulation(sim)}>
                                <div className="flex justify-between items-start mb-4">
                                    <div className="p-3 bg-conta-sand rounded-xl"><Building2 size={20} className="text-conta-coffee"/></div>
                                    <p className="text-[10px] font-bold text-stone-400 uppercase tracking-widest">{new Date(sim.updatedAt).toLocaleDateString()}</p>
                                </div>
                                <h3 className="text-xl font-black text-conta-coffee mb-2 group-hover:text-conta-gold transition-colors">{sim.name}</h3>
                                <p className="text-sm text-stone-500 line-clamp-2 mb-4">{sim.business.industry} • {sim.business.region}</p>
                                <div className="flex items-center justify-between pt-4 border-t border-stone-50">
                                    <span className="text-[10px] font-bold text-stone-400 uppercase tracking-wider">{Object.keys(sim.scenarios).length} Scenari</span>
                                    <button
                                        onClick={(e) => { e.stopPropagation(); if(confirm('Eliminare?')) { StorageService.delete(user.id, sim.id); setSavedSimulations(prev => prev.filter(s => s.id !== sim.id)); } }}
                                        className="p-2 hover:bg-red-50 text-stone-300 hover:text-red-400 rounded-lg transition-colors"
                                    >
                                        <Trash2 size={14}/>
                                    </button>
                                </div>
                            </div>
                        ))
                    )}
                </div>
            </div>
        ) : (
        <>
        {step < 12 && (
          <div className="max-w-3xl mx-auto mb-16 text-center">
            <h1 className="text-5xl md:text-6xl font-black text-conta-coffee mb-6 tracking-tighter leading-[0.95]">
              Precisione Finanziaria. <br/><span className="text-conta-gold italic font-serif">Visione Strategica.</span>
            </h1>
            <p className="text-lg text-stone-500 font-medium max-w-xl mx-auto leading-relaxed">
              La suite completa per la pianificazione economica e finanziaria della tua impresa.
            </p>
            <div className="mt-12"><StepIndicator current={step} total={steps.length} titles={steps} warningCounts={warningCountsByStep} /></div>
          </div>
        )}

        <div className={`mx-auto transition-all duration-700 ${step === 12 ? 'w-full' : 'max-w-6xl'}`}>
          {error && (
            <div className="mb-12 p-6 bg-red-50 border-l-4 border-red-500 rounded-2xl text-red-700 flex items-center space-x-6 shadow-xl animate-shake">
              <AlertTriangle size={32} />
              <div className="flex flex-col">
                <span className="font-black text-xs uppercase tracking-widest mb-1">Errore del Sistema</span>
                <span className="font-bold text-sm">{error}</span>
              </div>
            </div>
          )}

          <div className={step < 7 ? "bg-white p-6 md:p-8 rounded-[3rem] shadow-2xl shadow-conta-coffee/5 border border-white/50 relative overflow-hidden" : ""}>
            {step < 12 ? (
              <WizardShell
                currentStep={step}
                onStepChange={setStep}
                data={{ business: business as any, scenarios: scenarios as any, activeScenarioId }}
                stepStatuses={stepStatuses}
                stepTitles={steps}
                warnings={visibleWarnings.map((warning) => ({
                  id: warning.id,
                  title: `Step ${warning.step + 1}`,
                  message: warning.message,
                  severity: 'medium',
                  step: warning.step,
                }))}
              >
                {renderStep()}
              </WizardShell>
            ) : (
              renderStep()
            )}
          </div>

          {step < 12 && (
            <div className="flex justify-between items-center mt-20 mb-32 px-6">
              <div className="flex items-center space-x-4">
                  <button
                    onClick={() => setStep(Math.max(0, step - 1))}
                    disabled={step === 0 || loading}
                    className="group flex items-center space-x-3 px-8 py-4 rounded-full border border-stone-200 text-stone-400 font-black uppercase text-[10px] tracking-widest hover:border-conta-coffee hover:text-conta-coffee transition-all disabled:opacity-20"
                  >
                    <ChevronLeft size={14} className="group-hover:-translate-x-1 transition-transform"/>
                    <span>Indietro</span>
                  </button>
                  {user && (
                      <button
                        onClick={saveSimulation}
                        className="group flex items-center space-x-2 px-6 py-4 rounded-full border border-stone-100 text-stone-400 font-black uppercase text-[10px] tracking-widest hover:bg-stone-50 hover:text-conta-coffee transition-all"
                      >
                        <Save size={14} />
                        <span>Salva Bozza</span>
                      </button>
                  )}
              </div>
              
              {step < steps.length - 1 ? (
                <button 
                  onClick={() => setStep(step + 1)}
                  className="group flex items-center space-x-3 px-10 py-4 rounded-full bg-conta-coffee text-conta-cream font-black uppercase text-[10px] tracking-widest hover:bg-conta-coffee-light transition-all shadow-xl shadow-conta-coffee/20"
                >
                  <span>Prosegui</span> <ChevronRight size={14} className="group-hover:translate-x-1 transition-transform"/>
                </button>
              ) : (
                <button 
                  onClick={generateModel}
                  disabled={loading}
                  className="px-12 py-5 rounded-full bg-conta-gold text-conta-coffee font-black uppercase text-xs tracking-[0.2em] flex items-center space-x-4 hover:bg-conta-gold-light transition-all shadow-xl shadow-conta-gold/30 disabled:opacity-50"
                >
                  {loading ? (
                    <>
                      <Loader2 className="animate-spin" size={24} />
                      <span>Elaborazione...</span>
                    </>
                  ) : (
                    <>
                      <CheckCircle2 size={24} />
                      <span>Genera Analisi</span>
                    </>
                  )}
                </button>
              )}
            </div>
          )}
        </div>
        </>
        )}
      </main>

      <footer className="text-center py-16 text-stone-300 font-bold text-[10px] uppercase tracking-[0.3em] border-t border-stone-100 mt-20">
        &copy; {new Date().getFullYear()} Contabile S.r.l. — Milan, Italy
      </footer>
    </div>
  );
}

const root = createRoot(document.getElementById('root')!);
root.render(<Root />);
