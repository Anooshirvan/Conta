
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
  RefreshCw, DollarSign, Receipt, FileText
} from 'lucide-react';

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
  basePrice: number;
  growthRate: number;
  churnRate: number;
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

// --- Constants ---

const BUSINESS_MODELS = ["SaaS", "Ecommerce", "Servizi", "Manifattura", "Ristorante", "Marketplace", "Hardware+SW", "Retail", "Altro"];
const LEGAL_FORMS = ["SRL", "SRLS", "Ditta Individuale", "Startup Innovativa", "SNC", "SAS", "SPA"];
const REGIONS = ["Abruzzo", "Basilicata", "Calabria", "Campania", "Emilia-Romagna", "Friuli Venezia Giulia", "Lazio", "Liguria", "Lombardia", "Marche", "Molise", "Piemonte", "Puglia", "Sardegna", "Sicilia", "Toscana", "Trentino-Alto Adige", "Umbria", "Valle d'Aosta", "Veneto"];

// --- UI Components ---

const StepIndicator = ({ current, total, titles }: { current: number; total: number; titles: string[] }) => (
  <div className="mb-8">
    <div className="flex items-center justify-between mb-2">
      <span className="text-xs font-bold text-blue-600 uppercase tracking-wider">Step {current + 1} di {total}</span>
      <span className="text-xs font-medium text-gray-400">{titles[current]}</span>
    </div>
    <div className="flex space-x-2">
      {Array.from({ length: total }).map((_, i) => (
        <div key={i} className={`h-1.5 flex-1 rounded-full transition-all duration-500 ${i <= current ? 'bg-blue-600' : 'bg-gray-200'}`} />
      ))}
    </div>
  </div>
);

const SectionHeader = ({ icon: Icon, title, description, color = "blue" }: any) => (
  <div className="mb-6">
    <div className="flex items-center space-x-3 mb-1">
      <div className={`p-2 rounded-lg bg-${color}-50 text-${color}-600`}>
        <Icon size={20} />
      </div>
      <h2 className="text-xl font-bold text-gray-800 tracking-tight">{title}</h2>
    </div>
    <p className="text-sm text-gray-500 ml-11">{description}</p>
  </div>
);

const InputGroup = ({ label, children, info }: any) => (
  <div className="space-y-1">
    <div className="flex items-center space-x-2">
      <label className="text-xs font-bold text-gray-500 uppercase tracking-tight">{label}</label>
      {info && (
        <div className="group relative cursor-help">
          <Info size={12} className="text-gray-300" />
          <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 w-48 p-2 bg-gray-900 text-white text-[10px] rounded-lg opacity-0 group-hover:opacity-100 transition-opacity z-50 pointer-events-none">
            {info}
          </div>
        </div>
      )}
    </div>
    {children}
  </div>
);

const PaymentTermsInput = ({ terms, onChange }: { terms: PaymentTerms, onChange: (t: PaymentTerms) => void }) => (
  <div className="grid grid-cols-4 gap-2">
    <InputGroup label="Mese 0 (%)">
      <input type="number" className="w-full text-xs p-2 border rounded-md" value={terms.p0} onChange={e => onChange({...terms, p0: Number(e.target.value)})} />
    </InputGroup>
    <InputGroup label="+30g (%)">
      <input type="number" className="w-full text-xs p-2 border rounded-md" value={terms.p30} onChange={e => onChange({...terms, p30: Number(e.target.value)})} />
    </InputGroup>
    <InputGroup label="+60g (%)">
      <input type="number" className="w-full text-xs p-2 border rounded-md" value={terms.p60} onChange={e => onChange({...terms, p60: Number(e.target.value)})} />
    </InputGroup>
    <InputGroup label="+90g (%)">
      <input type="number" className="w-full text-xs p-2 border rounded-md" value={terms.p90} onChange={e => onChange({...terms, p90: Number(e.target.value)})} />
    </InputGroup>
  </div>
);

// --- Main App ---

export default function App() {
  const [step, setStep] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [output, setOutput] = useState<ModelOutput | null>(null);
  const [activeScenarioId, setActiveScenarioId] = useState("s1");

  // Global Config - Extended for 12-step wizard
  const [business, setBusiness] = useState({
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
  });

  // Dynamic Scenarios state
  const [scenarios, setScenarios] = useState<Record<string, ScenarioData>>({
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
  });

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
    setLoading(true);
    setError(null);
    try {
      // Use deterministic financial engine instead of AI (browser-compatible version)
      const { generateMultipleScenarios } = await import('./src/finance/engine-browser.js');
      
      // Generate models for all scenarios
      const engineOutputs = generateMultipleScenarios(scenarios, business, 36);
      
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
      
      // Generate narrative
      const narrative = `Analisi finanziaria deterministica per ${business.name}.
      
Periodo di analisi: ${business.startYear} - ${business.startYear + 2} (36 mesi)
Scenari analizzati: ${scenarioIds.length}

Risultati principali:
${scenarioIds.map(id => {
  const output = engineOutputs[id];
  const scenario = scenarios[id];
  return `- ${scenario.name}: EBITDA totale €${output.kpis.totalEBITDA.toLocaleString('it-IT')}, Cash finale €${output.kpis.cashAtEnd.toLocaleString('it-IT')}`;
}).join('\n')}

I calcoli sono basati su:
- Ricavi con crescita e churn rate
- Costi variabili e fissi con IVA
- Costi del personale con INPS e TFR
- Ammortamenti basati su coefficienti ufficiali italiani
- Cash flow con termini di pagamento
- Tassazione al 24% (regime ordinario)`;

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
    try {
      // Load mapping (still needed for fallback, but comprehensive filling will be used)
      const mappingResponse = await fetch('/mapping.template.json');
      let mapping = { templateVersion: 'v1', workbooks: {} };
      if (mappingResponse.ok) {
        mapping = await mappingResponse.json();
      }
      
      // Import browser-compatible exporter
      const { exportScenariosBrowser, downloadWorkbook } = await import('./src/excel/exporter-browser.js');
      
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
      await downloadWorkbook(workbook, `${business.name}_Financial_Model.xlsx`);
    } catch (error: any) {
      console.error('Error exporting Excel:', error);
      alert(`Errore nell'export Excel: ${error.message || 'Errore sconosciuto'}\n\nNota: I template devono essere nella cartella /public/templates/`);
    } finally {
      setLoading(false);
    }
  };

  const renderStep = () => {
    const isScenarioStep = step > 0 && step < 6;

    return (
      <div className="space-y-10">
        {isScenarioStep && (
          <div className="bg-slate-50 border border-slate-200 p-6 rounded-[2.5rem] shadow-sm">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
              <div className="flex items-center space-x-3">
                <Layers className="text-blue-600" size={20} />
                <h3 className="font-black text-slate-800 uppercase tracking-tighter text-sm">Gestione Scenari</h3>
              </div>
              <button 
                onClick={addNewScenario}
                className="flex items-center space-x-2 text-xs font-bold bg-white border border-blue-100 text-blue-600 px-4 py-2 rounded-xl hover:bg-blue-50 transition-all shadow-sm"
              >
                <Plus size={14} /> <span>Nuovo Scenario</span>
              </button>
            </div>
            <div className="flex flex-wrap gap-2">
              {Object.entries(scenarios).map(([id, s]) => (
                <div 
                  key={id} 
                  className={`group relative flex items-center p-1 rounded-2xl transition-all border-2 ${activeScenarioId === id ? 'bg-blue-600 border-blue-600 shadow-xl shadow-blue-200' : 'bg-white border-slate-100 hover:border-blue-200'}`}
                >
                  <button 
                    onClick={() => setActiveScenarioId(id)}
                    className={`px-4 py-2 text-xs font-black tracking-tight ${activeScenarioId === id ? 'text-white' : 'text-slate-400'}`}
                  >
                    {s.name}
                  </button>
                  <div className={`flex items-center pr-2 ${activeScenarioId === id ? 'text-white/80' : 'text-slate-300'} opacity-0 group-hover:opacity-100 transition-opacity`}>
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

        {step === 0 && (
          <div className="animate-fade-in space-y-8">
            <SectionHeader icon={Building2} title="Identità Aziendale & Impostazioni Contabili" description="Dati di base e frame legale/contabile per tutti i calcoli." />
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <InputGroup label="Nome del Progetto/Azienda">
                <input className="w-full p-3 border-2 border-slate-100 rounded-2xl focus:border-blue-400 outline-none transition-all" 
                  value={business.name} 
                  onChange={e => setBusiness({...business, name: e.target.value})} 
                />
              </InputGroup>
              <InputGroup label="Modello Operativo">
                <select className="w-full p-3 border-2 border-slate-100 rounded-2xl outline-none" 
                  value={business.businessModel} 
                  onChange={e => setBusiness({...business, businessModel: e.target.value})}>
                  {BUSINESS_MODELS.map(m => <option key={m}>{m}</option>)}
                </select>
              </InputGroup>
              <InputGroup label="Forma Giuridica">
                <select className="w-full p-3 border-2 border-slate-100 rounded-2xl outline-none" 
                  value={business.legalForm} 
                  onChange={e => setBusiness({...business, legalForm: e.target.value})}>
                  {LEGAL_FORMS.map(f => <option key={f}>{f}</option>)}
                </select>
              </InputGroup>
              <InputGroup label="Regione">
                <select className="w-full p-3 border-2 border-slate-100 rounded-2xl outline-none" 
                  value={business.region} 
                  onChange={e => setBusiness({...business, region: e.target.value})}>
                  {REGIONS.map(r => <option key={r}>{r}</option>)}
                </select>
              </InputGroup>
              <InputGroup label="Anno di Inizio">
                <input type="number" className="w-full p-3 border-2 border-slate-100 rounded-2xl outline-none" 
                  value={business.startYear} 
                  onChange={e => setBusiness({...business, startYear: Number(e.target.value)})} 
                />
              </InputGroup>
              <InputGroup label="Mese di Inizio">
                <select className="w-full p-3 border-2 border-slate-100 rounded-2xl outline-none" 
                  value={business.startMonth} 
                  onChange={e => setBusiness({...business, startMonth: Number(e.target.value)})}>
                  {Array.from({length: 12}, (_, i) => i + 1).map(m => <option key={m} value={m}>{m}</option>)}
                </select>
              </InputGroup>
              <InputGroup label="Orizzonte Proiezione (anni)">
                <select className="w-full p-3 border-2 border-slate-100 rounded-2xl outline-none" 
                  value={business.projectionHorizon} 
                  onChange={e => setBusiness({...business, projectionHorizon: Number(e.target.value)})}>
                  <option value={3}>3 anni</option>
                  <option value={5}>5 anni</option>
                </select>
              </InputGroup>
              <InputGroup label="Valuta">
                <input className="w-full p-3 border-2 border-slate-100 rounded-2xl outline-none" 
                  value={business.currency} 
                  readOnly 
                />
              </InputGroup>
              <InputGroup label="Partita IVA Registrata">
                <select className="w-full p-3 border-2 border-slate-100 rounded-2xl outline-none" 
                  value={business.vatStatus ? 'yes' : 'no'} 
                  onChange={e => setBusiness({...business, vatStatus: e.target.value === 'yes'})}>
                  <option value="yes">Sì</option>
                  <option value="no">No</option>
                </select>
              </InputGroup>
              <InputGroup label="Regime Fiscale">
                <select className="w-full p-3 border-2 border-slate-100 rounded-2xl outline-none" 
                  value={business.regime} 
                  onChange={e => setBusiness({...business, regime: e.target.value})}>
                  <option value="Ordinario">Ordinario</option>
                  <option value="Forfettario">Forfettario</option>
                </select>
              </InputGroup>
              <InputGroup label="Codice ATECO (consigliato)">
                <input className="w-full p-3 border-2 border-slate-100 rounded-2xl outline-none" 
                  placeholder="es. 62.01.00"
                  value={business.atecoCode || ''} 
                  onChange={e => setBusiness({...business, atecoCode: e.target.value})} 
                />
              </InputGroup>
              <InputGroup label="Liquidità Iniziale (€)">
                <input type="number" className="w-full p-3 border-2 border-slate-100 rounded-2xl outline-none" 
                  value={business.initialCash} 
                  onChange={e => setBusiness({...business, initialCash: Number(e.target.value)})} 
                />
              </InputGroup>
              <InputGroup label="Frequenza Liquidazione IVA">
                <select className="w-full p-3 border-2 border-slate-100 rounded-2xl outline-none" 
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
            <SectionHeader icon={Layers} title="Setup Scenari" description="Definisci scenari base e varianti per il confronto." />
            <div className="space-y-6">
              <div className="p-6 bg-blue-50 rounded-2xl border-2 border-blue-100">
                <p className="text-sm text-blue-800 font-medium mb-4">Scenari Configurati:</p>
                <div className="space-y-3">
                  {Object.entries(scenarios).map(([id, s]) => (
                    <div key={id} className="flex items-center justify-between p-4 bg-white rounded-xl">
                      <div className="flex items-center space-x-3">
                        <input 
                          type="radio" 
                          checked={activeScenarioId === id}
                          onChange={() => setActiveScenarioId(id)}
                          className="w-4 h-4 text-blue-600"
                        />
                        <span className="font-bold text-slate-800">{s.name}</span>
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
                          className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg"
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
                            className="p-2 text-red-600 hover:bg-red-50 rounded-lg"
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
                className="w-full py-4 border-2 border-dashed border-slate-200 rounded-2xl text-slate-400 hover:border-blue-400 hover:text-blue-600 transition-all font-bold uppercase tracking-widest text-xs flex items-center justify-center space-x-2"
              >
                <Plus size={18} /> <span>Crea Nuovo Scenario</span>
              </button>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="animate-fade-in space-y-8">
            <SectionHeader icon={TrendingUp} title="Configurazione Ricavi" color="green" description="Definisci come l'azienda genera valore." />
            {currentScenario.revenueStreams.map((rs, idx) => (
              <div key={rs.id} className="p-8 border-2 border-slate-50 bg-white rounded-[2.5rem] shadow-sm space-y-6 relative group">
                <button onClick={() => updateCurrentScenario({revenueStreams: currentScenario.revenueStreams.filter(r => r.id !== rs.id)})} className="absolute top-6 right-6 text-slate-300 hover:text-red-500 opacity-0 group-hover:opacity-100 transition-opacity"><Trash2 size={18}/></button>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  <InputGroup label="Nome Stream"><input className="w-full p-3 border rounded-xl" value={rs.name} onChange={e => {const n = [...currentScenario.revenueStreams]; n[idx].name = e.target.value; updateCurrentScenario({revenueStreams: n})}} /></InputGroup>
                  <InputGroup label="Prezzo/ARPU (€)"><input type="number" className="w-full p-3 border rounded-xl" value={rs.basePrice} onChange={e => {const n = [...currentScenario.revenueStreams]; n[idx].basePrice = Number(e.target.value); updateCurrentScenario({revenueStreams: n})}} /></InputGroup>
                  <InputGroup label="Crescita (%)"><input type="number" className="w-full p-3 border rounded-xl" value={rs.growthRate} onChange={e => {const n = [...currentScenario.revenueStreams]; n[idx].growthRate = Number(e.target.value); updateCurrentScenario({revenueStreams: n})}} /></InputGroup>
                </div>
                <PaymentTermsInput terms={rs.paymentTerms} onChange={t => {const n = [...currentScenario.revenueStreams]; n[idx].paymentTerms = t; updateCurrentScenario({revenueStreams: n})}} />
              </div>
            ))}
            <button onClick={() => updateCurrentScenario({revenueStreams: [...currentScenario.revenueStreams, { id: Date.now().toString(), name: 'Nuovo Servizio', type: 'Sales', basePrice: 0, growthRate: 0, churnRate: 0, vatRate: 22, paymentTerms: { p0: 100, p30: 0, p60: 0, p90: 0 } }]})} className="w-full py-6 border-2 border-dashed border-slate-200 rounded-[2rem] text-slate-400 hover:border-green-400 hover:text-green-600 transition-all font-bold uppercase tracking-widest text-xs flex items-center justify-center space-x-2">
              <Plus size={18} /> <span>Aggiungi Stream di Ricavo</span>
            </button>
          </div>
        )}

        {step === 3 && (
          <div className="animate-fade-in space-y-8">
            <SectionHeader icon={Wallet} title="Acquisti & Variabili" color="purple" description="Costi diretti, logistica e forniture." />
            {currentScenario.purchases.map((p, idx) => (
              <div key={p.id} className="p-8 border-2 border-slate-50 bg-white rounded-[2.5rem] shadow-sm space-y-6 relative group">
                <button onClick={() => updateCurrentScenario({purchases: currentScenario.purchases.filter(item => item.id !== p.id)})} className="absolute top-6 right-6 text-slate-300 hover:text-red-500 opacity-0 group-hover:opacity-100 transition-opacity"><Trash2 size={18}/></button>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                  <InputGroup label="Voce di Spesa"><input className="w-full p-3 border rounded-xl" value={p.name} onChange={e => {const n = [...currentScenario.purchases]; n[idx].name = e.target.value; updateCurrentScenario({purchases: n})}} /></InputGroup>
                  <InputGroup label="Importo (€)"><input type="number" className="w-full p-3 border rounded-xl" value={p.amount} onChange={e => {const n = [...currentScenario.purchases]; n[idx].amount = Number(e.target.value); updateCurrentScenario({purchases: n})}} /></InputGroup>
                  <InputGroup label="Frequenza">
                    <select className="w-full p-3 border rounded-xl" value={p.frequency} onChange={e => {const n = [...currentScenario.purchases]; n[idx].frequency = e.target.value as any; updateCurrentScenario({purchases: n})}}>
                      <option value="monthly">Mensile</option>
                      <option value="one-time">Singola Occorrenza</option>
                    </select>
                  </InputGroup>
                  {p.frequency === 'one-time' && (
                    <InputGroup label="Mese (1-12)"><input type="number" className="w-full p-3 border rounded-xl" value={p.occurrenceMonth || 1} onChange={e => {const n = [...currentScenario.purchases]; n[idx].occurrenceMonth = Number(e.target.value); updateCurrentScenario({purchases: n})}} /></InputGroup>
                  )}
                </div>
                <PaymentTermsInput terms={p.paymentTerms} onChange={t => {const n = [...currentScenario.purchases]; n[idx].paymentTerms = t; updateCurrentScenario({purchases: n})}} />
              </div>
            ))}
            <button onClick={() => updateCurrentScenario({purchases: [...currentScenario.purchases, { id: Date.now().toString(), name: 'Nuovo Acquisto', amount: 0, type: 'purchase', frequency: 'monthly', category: 'COGS', vatRate: 22, paymentTerms: { p0: 100, p30: 0, p60: 0, p90: 0 } }]})} className="w-full py-6 border-2 border-dashed border-slate-200 rounded-[2rem] text-slate-400 hover:border-purple-400 hover:text-purple-600 transition-all font-bold uppercase tracking-widest text-xs flex items-center justify-center space-x-2">
              <Plus size={18} /> <span>Aggiungi Voce Variabile</span>
            </button>
          </div>
        )}

        {step === 4 && (
          <div className="animate-fade-in space-y-8">
            <SectionHeader icon={ClipboardCheck} title="Costi Fissi" color="orange" description="Spese operative ricorrenti o una tantum." />
            {currentScenario.costs.map((c, idx) => (
              <div key={c.id} className="p-8 border-2 border-slate-50 bg-white rounded-[2.5rem] shadow-sm space-y-6 relative group">
                <button onClick={() => updateCurrentScenario({costs: currentScenario.costs.filter(item => item.id !== c.id)})} className="absolute top-6 right-6 text-slate-300 hover:text-red-500 opacity-0 group-hover:opacity-100 transition-opacity"><Trash2 size={18}/></button>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                  <InputGroup label="Descrizione"><input className="w-full p-3 border rounded-xl" value={c.name} onChange={e => {const n = [...currentScenario.costs]; n[idx].name = e.target.value; updateCurrentScenario({costs: n})}} /></InputGroup>
                  <InputGroup label="Importo (€)"><input type="number" className="w-full p-3 border rounded-xl" value={c.amount} onChange={e => {const n = [...currentScenario.costs]; n[idx].amount = Number(e.target.value); updateCurrentScenario({costs: n})}} /></InputGroup>
                  <InputGroup label="Frequenza">
                    <select className="w-full p-3 border rounded-xl" value={c.frequency} onChange={e => {const n = [...currentScenario.costs]; n[idx].frequency = e.target.value as any; updateCurrentScenario({costs: n})}}>
                      <option value="monthly">Mensile</option>
                      <option value="one-time">Una Tantum</option>
                    </select>
                  </InputGroup>
                  {c.frequency === 'one-time' && (
                    <InputGroup label="Mese"><input type="number" className="w-full p-3 border rounded-xl" value={c.occurrenceMonth || 1} onChange={e => {const n = [...currentScenario.costs]; n[idx].occurrenceMonth = Number(e.target.value); updateCurrentScenario({costs: n})}} /></InputGroup>
                  )}
                </div>
              </div>
            ))}
            <button onClick={() => updateCurrentScenario({costs: [...currentScenario.costs, { id: Date.now().toString(), name: 'Nuovo Costo Fisso', amount: 0, type: 'fixed', frequency: 'monthly', category: 'Admin', vatRate: 22, paymentTerms: { p0: 100, p30: 0, p60: 0, p90: 0 } }]})} className="w-full py-6 border-2 border-dashed border-slate-200 rounded-[2rem] text-slate-400 hover:border-orange-400 hover:text-orange-600 transition-all font-bold uppercase tracking-widest text-xs flex items-center justify-center space-x-2">
              <Plus size={18} /> <span>Aggiungi Costo Fisso</span>
            </button>
          </div>
        )}

        {step === 5 && (
          <div className="animate-fade-in space-y-8">
            <SectionHeader icon={Users} title="Personale & HR" color="pink" description="Assunzioni e costi del lavoro." />
            {currentScenario.personnel.map((p, idx) => (
              <div key={p.id} className="p-8 border-2 border-slate-50 bg-white rounded-[2.5rem] shadow-sm space-y-6 relative group">
                <button onClick={() => updateCurrentScenario({personnel: currentScenario.personnel.filter(item => item.id !== p.id)})} className="absolute top-6 right-6 text-slate-300 hover:text-red-500 opacity-0 group-hover:opacity-100 transition-opacity"><Trash2 size={18}/></button>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                  <InputGroup label="Ruolo"><input className="w-full p-3 border rounded-xl" value={p.role} onChange={e => {const n = [...currentScenario.personnel]; n[idx].role = e.target.value; updateCurrentScenario({personnel: n})}} /></InputGroup>
                  <InputGroup label="RAL (€)"><input type="number" className="w-full p-3 border rounded-xl" value={p.salary} onChange={e => {const n = [...currentScenario.personnel]; n[idx].salary = Number(e.target.value); updateCurrentScenario({personnel: n})}} /></InputGroup>
                  <InputGroup label="Mese d'Inizio"><input type="number" className="w-full p-3 border rounded-xl" value={p.startMonth} onChange={e => {const n = [...currentScenario.personnel]; n[idx].startMonth = Number(e.target.value); updateCurrentScenario({personnel: n})}} /></InputGroup>
                  <InputGroup label="Conteggio"><input type="number" className="w-full p-3 border rounded-xl" value={p.count} onChange={e => {const n = [...currentScenario.personnel]; n[idx].count = Number(e.target.value); updateCurrentScenario({personnel: n})}} /></InputGroup>
                </div>
              </div>
            ))}
            <button onClick={() => updateCurrentScenario({personnel: [...currentScenario.personnel, { id: Date.now().toString(), role: 'Nuova Risorsa', salary: 30000, count: 1, startMonth: 1, has14th: false, inpsRate: 24, tfrRate: 7.41 }]})} className="w-full py-6 border-2 border-dashed border-slate-200 rounded-[2rem] text-slate-400 hover:border-pink-400 hover:text-pink-600 transition-all font-bold uppercase tracking-widest text-xs flex items-center justify-center space-x-2">
              <Plus size={18} /> <span>Aggiungi Personale</span>
            </button>
          </div>
        )}

        {step === 6 && (
          <div className="animate-fade-in space-y-8">
            <SectionHeader icon={Briefcase} title="CAPEX & Ammortamenti" color="indigo" description="Asset pluriennali con coefficienti ufficiali italiani." />
            {currentScenario.capex.map((c, idx) => (
              <div key={c.id} className="p-8 border-2 border-slate-50 bg-white rounded-[2.5rem] shadow-sm space-y-6 relative group">
                <button onClick={() => updateCurrentScenario({capex: currentScenario.capex.filter(item => item.id !== c.id)})} className="absolute top-6 right-6 text-slate-300 hover:text-red-500 opacity-0 group-hover:opacity-100 transition-opacity"><Trash2 size={18}/></button>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  <InputGroup label="Nome Asset"><input className="w-full p-3 border rounded-xl" value={c.name} onChange={e => {const n = [...currentScenario.capex]; n[idx].name = e.target.value; updateCurrentScenario({capex: n})}} /></InputGroup>
                  <InputGroup label="Categoria">
                    <select className="w-full p-3 border rounded-xl" value={(c as any).category || ''} onChange={e => {const n = [...currentScenario.capex]; (n[idx] as any).category = e.target.value; updateCurrentScenario({capex: n})}}>
                      <option value="">Seleziona...</option>
                      <option value="Hardware">Hardware IT</option>
                      <option value="Software">Software</option>
                      <option value="Immobili">Immobili</option>
                      <option value="Impianti e macchinari">Impianti e macchinari</option>
                      <option value="Attrezzature">Attrezzature</option>
                      <option value="Autoveicoli">Autoveicoli</option>
                      <option value="Arredamenti">Arredamenti</option>
                    </select>
                  </InputGroup>
                  <InputGroup label="Importo (€)"><input type="number" className="w-full p-3 border rounded-xl" value={c.amount} onChange={e => {const n = [...currentScenario.capex]; n[idx].amount = Number(e.target.value); updateCurrentScenario({capex: n})}} /></InputGroup>
                  <InputGroup label="Mese Acquisto"><input type="number" className="w-full p-3 border rounded-xl" value={c.purchaseMonth} onChange={e => {const n = [...currentScenario.capex]; n[idx].purchaseMonth = Number(e.target.value); updateCurrentScenario({capex: n})}} /></InputGroup>
                  <InputGroup label="Vita Utile (anni)">
                    <input type="number" className="w-full p-3 border rounded-xl" 
                      value={c.usefulLife} 
                      onChange={e => {const n = [...currentScenario.capex]; n[idx].usefulLife = Number(e.target.value); updateCurrentScenario({capex: n})}} 
                    />
                  </InputGroup>
                  <InputGroup label="Tasso Ammortamento (%)">
                    <input type="number" className="w-full p-3 border rounded-xl" 
                      value={c.depreciationRate || ''} 
                      placeholder="Auto da coefficiente"
                      onChange={e => {const n = [...currentScenario.capex]; n[idx].depreciationRate = Number(e.target.value) || undefined; updateCurrentScenario({capex: n})}} 
                    />
                  </InputGroup>
                </div>
                <div className="text-xs text-slate-500 font-medium">
                  💡 Il tasso di ammortamento verrà calcolato automaticamente dal coefficiente ufficiale se non specificato manualmente.
                </div>
              </div>
            ))}
            <button onClick={() => updateCurrentScenario({capex: [...currentScenario.capex, { id: Date.now().toString(), name: 'Nuovo Asset', amount: 0, usefulLife: 5, depreciationRate: undefined, purchaseMonth: 1 }]})} className="w-full py-6 border-2 border-dashed border-slate-200 rounded-[2rem] text-slate-400 hover:border-indigo-400 hover:text-indigo-600 transition-all font-bold uppercase tracking-widest text-xs flex items-center justify-center space-x-2">
              <Plus size={18} /> <span>Aggiungi Asset</span>
            </button>
          </div>
        )}

        {step === 7 && (
          <div className="animate-fade-in space-y-8">
            <SectionHeader icon={RefreshCw} title="Capitale Circolante" color="teal" description="Gestione crediti, debiti, inventario e IVA." />
            <div className="p-8 bg-white border-2 border-slate-50 rounded-[2.5rem] shadow-sm space-y-6">
              <h3 className="font-black text-slate-800 uppercase text-xs tracking-wider">Crediti Clienti (AR)</h3>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <InputGroup label="Pagamento Immediato (%)">
                  <input type="number" className="w-full p-3 border rounded-xl" 
                    value={currentScenario.revenueStreams[0]?.paymentTerms?.p0 || 0} 
                    onChange={e => {
                      const updated = currentScenario.revenueStreams.map(rs => ({
                        ...rs,
                        paymentTerms: { ...rs.paymentTerms, p0: Number(e.target.value) }
                      }));
                      updateCurrentScenario({ revenueStreams: updated });
                    }}
                  />
                </InputGroup>
                <InputGroup label="30 giorni (%)">
                  <input type="number" className="w-full p-3 border rounded-xl" 
                    value={currentScenario.revenueStreams[0]?.paymentTerms?.p30 || 0} 
                    onChange={e => {
                      const updated = currentScenario.revenueStreams.map(rs => ({
                        ...rs,
                        paymentTerms: { ...rs.paymentTerms, p30: Number(e.target.value) }
                      }));
                      updateCurrentScenario({ revenueStreams: updated });
                    }}
                  />
                </InputGroup>
                <InputGroup label="60 giorni (%)">
                  <input type="number" className="w-full p-3 border rounded-xl" 
                    value={currentScenario.revenueStreams[0]?.paymentTerms?.p60 || 0} 
                    onChange={e => {
                      const updated = currentScenario.revenueStreams.map(rs => ({
                        ...rs,
                        paymentTerms: { ...rs.paymentTerms, p60: Number(e.target.value) }
                      }));
                      updateCurrentScenario({ revenueStreams: updated });
                    }}
                  />
                </InputGroup>
                <InputGroup label="90 giorni (%)">
                  <input type="number" className="w-full p-3 border rounded-xl" 
                    value={currentScenario.revenueStreams[0]?.paymentTerms?.p90 || 0} 
                    onChange={e => {
                      const updated = currentScenario.revenueStreams.map(rs => ({
                        ...rs,
                        paymentTerms: { ...rs.paymentTerms, p90: Number(e.target.value) }
                      }));
                      updateCurrentScenario({ revenueStreams: updated });
                    }}
                  />
                </InputGroup>
              </div>
            </div>
            <div className="p-8 bg-white border-2 border-slate-50 rounded-[2.5rem] shadow-sm space-y-6">
              <h3 className="font-black text-slate-800 uppercase text-xs tracking-wider">Debiti Fornitori (AP)</h3>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <InputGroup label="Pagamento Immediato (%)">
                  <input type="number" className="w-full p-3 border rounded-xl" 
                    value={currentScenario.purchases[0]?.paymentTerms?.p0 || 0} 
                    onChange={e => {
                      const updated = currentScenario.purchases.map(p => ({
                        ...p,
                        paymentTerms: { ...p.paymentTerms, p0: Number(e.target.value) }
                      }));
                      updateCurrentScenario({ purchases: updated });
                    }}
                  />
                </InputGroup>
                <InputGroup label="30 giorni (%)">
                  <input type="number" className="w-full p-3 border rounded-xl" 
                    value={currentScenario.purchases[0]?.paymentTerms?.p30 || 0} 
                    onChange={e => {
                      const updated = currentScenario.purchases.map(p => ({
                        ...p,
                        paymentTerms: { ...p.paymentTerms, p30: Number(e.target.value) }
                      }));
                      updateCurrentScenario({ purchases: updated });
                    }}
                  />
                </InputGroup>
                <InputGroup label="60 giorni (%)">
                  <input type="number" className="w-full p-3 border rounded-xl" 
                    value={currentScenario.purchases[0]?.paymentTerms?.p60 || 0} 
                    onChange={e => {
                      const updated = currentScenario.purchases.map(p => ({
                        ...p,
                        paymentTerms: { ...p.paymentTerms, p60: Number(e.target.value) }
                      }));
                      updateCurrentScenario({ purchases: updated });
                    }}
                  />
                </InputGroup>
                <InputGroup label="90 giorni (%)">
                  <input type="number" className="w-full p-3 border rounded-xl" 
                    value={currentScenario.purchases[0]?.paymentTerms?.p90 || 0} 
                    onChange={e => {
                      const updated = currentScenario.purchases.map(p => ({
                        ...p,
                        paymentTerms: { ...p.paymentTerms, p90: Number(e.target.value) }
                      }));
                      updateCurrentScenario({ purchases: updated });
                    }}
                  />
                </InputGroup>
              </div>
            </div>
            <div className="p-8 bg-white border-2 border-slate-50 rounded-[2.5rem] shadow-sm space-y-6">
              <h3 className="font-black text-slate-800 uppercase text-xs tracking-wider">Inventario</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <InputGroup label="Giorni di Inventario (DIO)">
                  <input type="number" className="w-full p-3 border rounded-xl" 
                    value={(business as any).inventoryDays || 0} 
                    onChange={e => setBusiness({ ...business, inventoryDays: Number(e.target.value) } as any)}
                  />
                </InputGroup>
                <InputGroup label="% su COGS">
                  <input type="number" className="w-full p-3 border rounded-xl" 
                    value={(business as any).inventoryPercentOfCOGS || 0} 
                    onChange={e => setBusiness({ ...business, inventoryPercentOfCOGS: Number(e.target.value) } as any)}
                  />
                </InputGroup>
              </div>
            </div>
          </div>
        )}

        {step === 8 && (
          <div className="animate-fade-in space-y-8">
            <SectionHeader icon={DollarSign} title="Finanziamenti & Equity" color="amber" description="Capitale sociale, prestiti e contributi." />
            <div className="p-8 bg-white border-2 border-slate-50 rounded-[2.5rem] shadow-sm space-y-6">
              <h3 className="font-black text-slate-800 uppercase text-xs tracking-wider">Capitale Sociale</h3>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <InputGroup label="Capitale Iniziale (€)">
                  <input type="number" className="w-full p-3 border rounded-xl" 
                    value={business.initialCash || 0} 
                    onChange={e => setBusiness({ ...business, initialCash: Number(e.target.value) })}
                  />
                </InputGroup>
                <InputGroup label="Capitale Sociale (€)">
                  <input type="number" className="w-full p-3 border rounded-xl" 
                    value={(business as any).shareCapital || 0} 
                    onChange={e => setBusiness({ ...business, shareCapital: Number(e.target.value) } as any)}
                  />
                </InputGroup>
                <InputGroup label="Sovrapprezzo (€)">
                  <input type="number" className="w-full p-3 border rounded-xl" 
                    value={(business as any).sharePremium || 0} 
                    onChange={e => setBusiness({ ...business, sharePremium: Number(e.target.value) } as any)}
                  />
                </InputGroup>
              </div>
            </div>
            <div className="p-8 bg-white border-2 border-slate-50 rounded-[2.5rem] shadow-sm space-y-6">
              <h3 className="font-black text-slate-800 uppercase text-xs tracking-wider">Prestiti</h3>
              <div className="text-sm text-slate-500 mb-4">
                💡 I prestiti verranno gestiti automaticamente nel calcolo del cashflow. Per ora, il sistema supporta prestiti base.
              </div>
            </div>
            <div className="p-8 bg-white border-2 border-slate-50 rounded-[2.5rem] shadow-sm space-y-6">
              <h3 className="font-black text-slate-800 uppercase text-xs tracking-wider">Contributi & Grant</h3>
              <div className="text-sm text-slate-500 mb-4">
                💡 I contributi pubblici possono essere aggiunti come voci straordinarie nel conto economico.
              </div>
            </div>
          </div>
        )}

        {step === 9 && (
          <div className="animate-fade-in space-y-8">
            <SectionHeader icon={Receipt} title="Tasse & Voci Statutarie" color="red" description="IRES, IRAP e altre imposte." />
            <div className="p-8 bg-white border-2 border-slate-50 rounded-[2.5rem] shadow-sm space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <InputGroup label="IRES (%)">
                  <input type="number" className="w-full p-3 border rounded-xl" 
                    value={(business as any).iresRate || 24} 
                    onChange={e => setBusiness({ ...business, iresRate: Number(e.target.value) } as any)}
                    placeholder="24"
                  />
                </InputGroup>
                <InputGroup label="IRAP (%)">
                  <input type="number" className="w-full p-3 border rounded-xl" 
                    value={(business as any).irapRate || 3.9} 
                    onChange={e => setBusiness({ ...business, irapRate: Number(e.target.value) } as any)}
                    placeholder="3.9"
                  />
                </InputGroup>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <InputGroup label="Perdite in Compensazione">
                  <select className="w-full p-3 border rounded-xl" 
                    value={(business as any).lossCarryForward ? 'yes' : 'no'} 
                    onChange={e => setBusiness({ ...business, lossCarryForward: e.target.value === 'yes' } as any)}
                  >
                    <option value="yes">Sì</option>
                    <option value="no">No</option>
                  </select>
                </InputGroup>
                <InputGroup label="Timing Pagamento">
                  <select className="w-full p-3 border rounded-xl" 
                    value={(business as any).taxPaymentTiming || 'annual-settlement'} 
                    onChange={e => setBusiness({ ...business, taxPaymentTiming: e.target.value } as any)}
                  >
                    <option value="monthly-accrual">Accantonamento Mensile</option>
                    <option value="annual-settlement">Regolamento Annuale</option>
                  </select>
                </InputGroup>
              </div>
            </div>
            <div className="p-8 bg-white border-2 border-slate-50 rounded-[2.5rem] shadow-sm space-y-6">
              <h3 className="font-black text-slate-800 uppercase text-xs tracking-wider">Fondo Rischi</h3>
              <div className="text-sm text-slate-500">
                💡 I fondi rischi possono essere aggiunti come voci straordinarie nel conto economico.
              </div>
            </div>
          </div>
        )}

        {step === 10 && (
          <div className="animate-fade-in space-y-8">
            <SectionHeader icon={FileText} title="Riclassificazione & Mapping" color="slate" description="Configurazione per l'export Excel." />
            <div className="p-8 bg-white border-2 border-slate-50 rounded-[2.5rem] shadow-sm space-y-6">
              <div className="text-sm text-slate-600 space-y-4">
                <p className="font-bold">Il sistema utilizzerà automaticamente i template Excel forniti per generare il report finale.</p>
                <p>I dati inseriti verranno mappati alle celle corrette nei template seguendo il file di mapping configurato.</p>
                <div className="bg-blue-50 p-4 rounded-xl border border-blue-200">
                  <p className="text-xs font-bold text-blue-800 uppercase tracking-wider mb-2">📋 Template Disponibili:</p>
                  <ul className="text-xs text-blue-700 space-y-1 list-disc list-inside">
                    <li>Conto economico riclassificato.xlsx</li>
                    <li>Stato patrimoniale e conto economico.xlsx</li>
                    <li>Stato patrimoniale riclassificato.xlsx</li>
                    <li>Indici e margini.xlsx</li>
                  </ul>
                </div>
                <div className="bg-amber-50 p-4 rounded-xl border border-amber-200">
                  <p className="text-xs font-bold text-amber-800 uppercase tracking-wider mb-2">⚠️ Nota Importante:</p>
                  <p className="text-xs text-amber-700">
                    Il mapping delle celle può essere personalizzato modificando il file <code className="bg-amber-100 px-1 rounded">public/mapping.template.json</code>.
                    Per ora, il sistema utilizzerà un mapping di base che può essere completato manualmente.
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}

        {step === 11 && (
          <div className="animate-fade-in space-y-10">
            <SectionHeader icon={Landmark} title="Revisione Finale" description="Verifica i dati prima di generare il report." />
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {Object.entries(scenarios).map(([id, s]) => (
                <div key={id} className="p-8 bg-white border-2 border-slate-100 rounded-[2.5rem] shadow-sm">
                  <div className="flex items-center space-x-2 mb-4">
                    <Layers size={16} className="text-blue-500"/>
                    <h4 className="font-black text-slate-800 uppercase text-xs tracking-wider">{s.name}</h4>
                  </div>
                  <div className="space-y-2">
                    <div className="flex justify-between text-xs font-bold text-slate-400"><span>Entrate:</span> <span className="text-slate-700">{s.revenueStreams.length} voci</span></div>
                    <div className="flex justify-between text-xs font-bold text-slate-400"><span>Costi:</span> <span className="text-slate-700">{s.costs.length + s.purchases.length} voci</span></div>
                    <div className="flex justify-between text-xs font-bold text-slate-400"><span>Team:</span> <span className="text-slate-700">{s.personnel.reduce((acc, p) => acc + p.count, 0)} pax</span></div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {step === 12 && output && (
          <div className="animate-fade-in space-y-10 pb-32">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
              <div>
                <h2 className="text-4xl font-black text-slate-900 tracking-tighter">Analisi Strategica</h2>
                <p className="text-slate-400 font-bold uppercase text-[10px] tracking-widest mt-1">Comparazione Multi-Scenario</p>
              </div>
              <button onClick={downloadXLSX} className="px-8 py-3 bg-blue-600 text-white font-black text-xs uppercase tracking-widest rounded-2xl flex items-center space-x-3 shadow-2xl shadow-blue-200 hover:bg-blue-700 transition-all">
                <FileSpreadsheet size={18} /> <span>Scarica Modello Excel</span>
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
              {output.comparisonData.map((cd, i) => (
                <div key={i} className="p-8 bg-white rounded-[3rem] border-2 border-slate-50 shadow-sm flex flex-col justify-between h-full">
                  <div>
                    <div className="flex items-center space-x-2 mb-6">
                      <div className="w-2 h-2 rounded-full bg-blue-500"></div>
                      <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">{cd.scenario}</span>
                    </div>
                    <p className="text-4xl font-black text-slate-900 mb-2">€{Math.round(cd.ebitdaY1).toLocaleString()}</p>
                    <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">EBITDA Anno 1</p>
                  </div>
                  <div className="mt-8 pt-6 border-t flex justify-between items-center">
                    <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Cash:</span>
                    <span className="text-xs font-black text-blue-600">€{Math.round(cd.cashY1).toLocaleString()}</span>
                  </div>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
              <div className="lg:col-span-2 bg-white p-10 rounded-[3.5rem] shadow-sm border border-slate-50 h-[480px]">
                <h3 className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-8 flex items-center space-x-2">
                  <TrendingUp size={16} /> <span>Confronto Ricavi Proiettati</span>
                </h3>
                <ResponsiveContainer width="100%" height="85%">
                  <AreaChart data={output.chartData}>
                    <defs>
                      {Object.keys(scenarios).map((id, i) => (
                        <linearGradient key={id} id={`grad-${id}`} x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor={["#3b82f6", "#10b981", "#f59e0b", "#ef4444"][i % 4]} stopOpacity={0.1}/>
                          <stop offset="95%" stopColor={["#3b82f6", "#10b981", "#f59e0b", "#ef4444"][i % 4]} stopOpacity={0}/>
                        </linearGradient>
                      ))}
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                    <XAxis dataKey="month" axisLine={false} tickLine={false} tick={{fontSize: 10, fill: '#94a3b8', fontWeight: 700}} />
                    <YAxis axisLine={false} tickLine={false} tick={{fontSize: 10, fill: '#94a3b8', fontWeight: 700}} />
                    <Tooltip contentStyle={{borderRadius: '24px', border: 'none', boxShadow: '0 25px 50px -12px rgba(0,0,0,0.1)'}} />
                    <Legend iconType="circle" />
                    {Object.entries(scenarios).map(([id, s], i) => (
                      <Area 
                        key={id} 
                        type="monotone" 
                        dataKey={`s${i+1}Revenue`} 
                        name={s.name} 
                        stroke={["#3b82f6", "#10b981", "#f59e0b", "#ef4444"][i % 4]} 
                        fill={`url(#grad-${id})`} 
                        strokeWidth={4} 
                      />
                    ))}
                  </AreaChart>
                </ResponsiveContainer>
              </div>

              <div className="bg-slate-900 p-10 rounded-[3.5rem] shadow-2xl flex flex-col justify-center text-white">
                <div className="w-12 h-12 bg-blue-600 rounded-2xl flex items-center justify-center mb-6">
                  <Landmark className="text-white" size={24}/>
                </div>
                <h3 className="text-2xl font-black tracking-tighter mb-4">Report Advisor</h3>
                <p className="text-slate-400 text-sm leading-relaxed font-medium">
                  I calcoli sono stati effettuati basandosi sulle normative fiscali vigenti. Lo scenario migliore per liquidità accumulata nel primo anno è evidenziato nel report Excel scaricabile.
                </p>
                <div className="mt-10 space-y-4">
                  <div className="flex items-center space-x-3 text-xs font-bold text-slate-300">
                    <CheckCircle2 size={16} className="text-blue-500"/>
                    <span>IRES 24% / IRAP 3.9% applicati</span>
                  </div>
                  <div className="flex items-center space-x-3 text-xs font-bold text-slate-300">
                    <CheckCircle2 size={16} className="text-blue-500"/>
                    <span>TFR e Contributi inclusi</span>
                  </div>
                </div>
              </div>
            </div>

            <div className="bg-white p-12 rounded-[4rem] shadow-xl border border-slate-50">
              <div className="flex items-center space-x-3 mb-10 border-b pb-6">
                <Eye className="text-blue-600" size={24}/>
                <h3 className="text-2xl font-black tracking-tighter text-slate-900">Sintesi Strategica AI</h3>
              </div>
              <div className="prose prose-slate max-w-none text-slate-600 text-sm leading-loose whitespace-pre-wrap font-medium">
                {output.narrative}
              </div>
            </div>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-[#fcfdfe] text-slate-900 selection:bg-blue-100 font-sans">
      <nav className="border-b bg-white/80 backdrop-blur-2xl sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-6 h-20 flex items-center justify-between">
          <div className="flex items-center space-x-4">
            <div className="w-12 h-12 bg-gradient-to-br from-blue-600 to-blue-800 rounded-2xl flex items-center justify-center shadow-2xl shadow-blue-200 transform hover:rotate-6 transition-all duration-300">
              <PieChart className="text-white" size={28} />
            </div>
            <div className="flex flex-col">
              <span className="font-black text-2xl tracking-tighter text-slate-800 leading-none">FIN<span className="text-blue-600">HUB</span></span>
              <span className="text-[9px] font-black text-slate-300 uppercase tracking-[0.2em]">Strategy Studio</span>
            </div>
          </div>
          <div className="hidden lg:flex items-center space-x-8">
            <a href="#" className="text-[10px] font-black text-slate-400 uppercase tracking-widest hover:text-blue-600 transition-colors">Modelli</a>
            <a href="#" className="text-[10px] font-black text-slate-400 uppercase tracking-widest hover:text-blue-600 transition-colors">Guide Fiscali</a>
            <div className="h-4 w-px bg-slate-100"></div>
            <div className="px-4 py-1.5 bg-blue-50 rounded-full text-[9px] font-black text-blue-600 uppercase tracking-widest">Premium Engine v3</div>
          </div>
        </div>
      </nav>

      <main className="max-w-7xl mx-auto px-6 py-16">
        {step < 12 && (
          <div className="max-w-3xl mx-auto mb-20 text-center">
            <h1 className="text-6xl md:text-7xl font-black text-slate-900 mb-8 tracking-tighter leading-[0.9]">Progetta. Simula. <span className="text-blue-600 italic">Decidi.</span></h1>
            <p className="text-lg text-slate-400 font-medium max-w-xl mx-auto leading-relaxed">Costruisci scenari illimitati e confronta le proiezioni finanziarie con l'aiuto dell'intelligenza artificiale.</p>
            <div className="mt-16"><StepIndicator current={step} total={steps.length} titles={steps} /></div>
          </div>
        )}

        <div className={`mx-auto transition-all duration-700 ${step === 12 ? 'w-full' : 'max-w-5xl'}`}>
          {error && (
            <div className="mb-12 p-6 bg-red-50 border-l-8 border-red-500 rounded-3xl text-red-700 flex items-center space-x-6 shadow-2xl animate-shake">
              <AlertTriangle size={32} />
              <div className="flex flex-col">
                <span className="font-black text-xs uppercase tracking-widest mb-1">Errore del Sistema</span>
                <span className="font-bold text-sm">{error}</span>
              </div>
            </div>
          )}

          <div className={step < 7 ? "bg-white p-12 md:p-20 rounded-[4rem] shadow-2xl shadow-blue-900/5 border border-white/50 relative overflow-hidden" : ""}>
            {renderStep()}
          </div>

          {step < 12 && (
            <div className="flex justify-between items-center mt-20 mb-32 px-6">
              <button 
                onClick={() => setStep(Math.max(0, step - 1))}
                disabled={step === 0 || loading}
                className="group flex items-center space-x-3 px-10 py-4 rounded-3xl border-2 border-slate-100 text-slate-300 font-black uppercase text-[10px] tracking-widest hover:border-blue-600 hover:text-blue-600 transition-all disabled:opacity-20"
              >
                <ChevronLeft size={16} className="group-hover:-translate-x-1 transition-transform"/>
                <span>Indietro</span>
              </button>
              
              {step < steps.length - 1 ? (
                <button 
                  onClick={() => setStep(step + 1)}
                  className="group flex items-center space-x-3 px-12 py-5 rounded-3xl bg-slate-900 text-white font-black uppercase text-[10px] tracking-widest hover:bg-slate-800 transition-all shadow-2xl shadow-slate-200"
                >
                  <span>Prossimo</span> <ChevronRight size={16} className="group-hover:translate-x-1 transition-transform"/>
                </button>
              ) : (
                <button 
                  onClick={generateModel}
                  disabled={loading}
                  className="px-16 py-6 rounded-[2.5rem] bg-blue-600 text-white font-black uppercase text-xs tracking-[0.2em] flex items-center space-x-5 hover:bg-blue-700 transition-all shadow-[0_30px_60px_-15px_rgba(37,99,235,0.4)] disabled:bg-blue-400"
                >
                  {loading ? (
                    <>
                      <Loader2 className="animate-spin" size={28} />
                      <span>Analisi in Corso...</span>
                    </>
                  ) : (
                    <>
                      <CheckCircle2 size={28} />
                      <span>Esegui Simulazione</span>
                    </>
                  )}
                </button>
              )}
            </div>
          )}
        </div>
      </main>

      <footer className="text-center py-24 text-slate-200 font-black text-[9px] uppercase tracking-[0.5em] border-t border-slate-50 mt-20">
        Professional Simulation Studio — Made for Visionary Founders
      </footer>
    </div>
  );
}

const root = createRoot(document.getElementById('root')!);
root.render(<App />);
