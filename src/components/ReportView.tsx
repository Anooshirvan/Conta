
import React, { useState, useMemo } from 'react';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer,
  AreaChart, Area, PieChart, Pie, Cell, ComposedChart, Line
} from 'recharts';
import {
  Printer, Download, TrendingUp, TrendingDown, DollarSign, Users, Building2,
  PieChart as PieIcon, Activity, AlertTriangle, ArrowRight, CheckCircle2
} from 'lucide-react';

// --- Types ---

interface ReportProps {
  business: any;
  scenarios: any;
  output: any;
}

// --- Constants ---

const COLORS = ['#3E2723', '#C5A065', '#2E7D32', '#1565C0', '#D84315', '#6A1B9A'];

// --- Helper Components ---

const SectionTitle = ({ title, subtitle }: { title: string, subtitle?: string }) => (
  <div className="mb-8 border-b-2 border-conta-gold/20 pb-4 print:break-inside-avoid">
    <h2 className="text-2xl font-black text-conta-coffee uppercase tracking-tighter">{title}</h2>
    {subtitle && <p className="text-sm font-bold text-conta-gold uppercase tracking-widest mt-1">{subtitle}</p>}
  </div>
);

const KPICard = ({ label, value, subtext, trend }: { label: string, value: string, subtext?: string, trend?: 'up' | 'down' | 'neutral' }) => (
  <div className="p-6 bg-stone-50 rounded-2xl border border-stone-200 print:border-stone-300">
    <p className="text-[10px] font-black text-stone-400 uppercase tracking-widest mb-2">{label}</p>
    <p className="text-3xl font-black text-conta-coffee mb-1">{value}</p>
    {subtext && (
      <div className="flex items-center space-x-2">
        {trend === 'up' && <TrendingUp size={14} className="text-green-600" />}
        {trend === 'down' && <TrendingDown size={14} className="text-red-600" />}
        <p className="text-xs font-bold text-stone-500">{subtext}</p>
      </div>
    )}
  </div>
);

// --- Sensitivity Analysis Component ---

const SensitivityAnalysis = ({ baseEBITDA, baseRevenue, baseCosts }: { baseEBITDA: number, baseRevenue: number, baseCosts: number }) => {
  const [revenueImpact, setRevenueImpact] = useState(0);
  const [costImpact, setCostImpact] = useState(0);

  const sensitiveRevenue = baseRevenue * (1 + revenueImpact / 100);
  const sensitiveCosts = baseCosts * (1 + costImpact / 100);
  const sensitiveEBITDA = sensitiveRevenue - sensitiveCosts;
  const variance = sensitiveEBITDA - baseEBITDA;
  const variancePercent = (variance / Math.abs(baseEBITDA)) * 100;

  return (
    <div className="bg-white p-8 rounded-[2rem] border border-stone-200 shadow-sm print:shadow-none print:border-stone-300 break-inside-avoid mt-8">
      <h3 className="text-lg font-black text-conta-coffee uppercase tracking-wider mb-6 flex items-center space-x-2">
        <Activity size={20} className="text-conta-gold" />
        <span>Analisi di Sensitività (What-If)</span>
      </h3>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mb-8 print:hidden">
        <div className="space-y-4">
          <div className="flex justify-between text-xs font-bold uppercase tracking-widest">
            <span>Impatto Ricavi</span>
            <span className={revenueImpact > 0 ? 'text-green-600' : revenueImpact < 0 ? 'text-red-600' : 'text-stone-400'}>{revenueImpact > 0 ? '+' : ''}{revenueImpact}%</span>
          </div>
          <input
            type="range" min="-30" max="30" step="5"
            value={revenueImpact} onChange={e => setRevenueImpact(Number(e.target.value))}
            className="w-full h-2 bg-stone-200 rounded-lg appearance-none cursor-pointer accent-conta-gold"
          />
        </div>
        <div className="space-y-4">
          <div className="flex justify-between text-xs font-bold uppercase tracking-widest">
            <span>Impatto Costi</span>
            <span className={costImpact > 0 ? 'text-red-600' : costImpact < 0 ? 'text-green-600' : 'text-stone-400'}>{costImpact > 0 ? '+' : ''}{costImpact}%</span>
          </div>
          <input
            type="range" min="-30" max="30" step="5"
            value={costImpact} onChange={e => setCostImpact(Number(e.target.value))}
            className="w-full h-2 bg-stone-200 rounded-lg appearance-none cursor-pointer accent-conta-gold"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="p-4 bg-stone-50 rounded-xl border border-stone-100">
          <p className="text-[10px] uppercase font-bold text-stone-400 mb-1">Scenario Base (EBITDA)</p>
          <p className="text-xl font-black text-conta-coffee">€{baseEBITDA.toLocaleString('it-IT', {maximumFractionDigits: 0})}</p>
        </div>
        <div className={`p-4 rounded-xl border ${variance >= 0 ? 'bg-green-50 border-green-100' : 'bg-red-50 border-red-100'}`}>
          <p className={`text-[10px] uppercase font-bold mb-1 ${variance >= 0 ? 'text-green-600' : 'text-red-600'}`}>Scenario Stress (EBITDA)</p>
          <p className={`text-xl font-black ${variance >= 0 ? 'text-green-700' : 'text-red-700'}`}>€{sensitiveEBITDA.toLocaleString('it-IT', {maximumFractionDigits: 0})}</p>
        </div>
        <div className="p-4 bg-white rounded-xl border border-stone-100">
          <p className="text-[10px] uppercase font-bold text-stone-400 mb-1">Variazione</p>
          <p className={`text-xl font-black ${variance >= 0 ? 'text-green-600' : 'text-red-600'}`}>
            {variance >= 0 ? '+' : ''}{variancePercent.toFixed(1)}%
          </p>
        </div>
      </div>

      <p className="mt-6 text-xs text-stone-500 leading-relaxed">
        L'analisi mostra come variazioni percentuali nei ricavi e nei costi operativi impattano direttamente sulla marginalità operativa (EBITDA).
        {variance < 0 && " Attenzione: lo scenario di stress evidenzia una contrazione significativa dei margini."}
      </p>
    </div>
  );
};

// --- Main Report Component ---

export default function ReportView({ business, scenarios, output }: ReportProps) {

  const handlePrint = () => {
    window.print();
  };

  const activeScenarioId = Object.keys(scenarios)[0]; // Default to first for detailed breakdown
  const activeScenario = scenarios[activeScenarioId];
  const activeOutput = output.engineOutputs[activeScenarioId];

  // Calculate detailed totals from PL as they might be missing in KPIs
  const monthlyPL = activeOutput.monthlyPL;
  const totals = useMemo(() => ({
    revenue: monthlyPL.reduce((acc: number, m: any) => acc + (m.revenueNet || 0), 0),
    variableCosts: monthlyPL.reduce((acc: number, m: any) => acc + (m.variableCostsNet || 0) + (m.purchasesNet || 0), 0),
    fixedCosts: monthlyPL.reduce((acc: number, m: any) => acc + (m.fixedCostsNet || 0), 0),
    personnelCosts: monthlyPL.reduce((acc: number, m: any) => acc + (m.personnelTotal || 0), 0),
  }), [monthlyPL]);

  // Helper to extract step data
  const renderStepSection = (step: number) => {
    switch(step) {
      case 2: // Revenue
        const revenueData = activeOutput.monthlyPL.slice(0, 12).map((m: any) => ({
          name: m.month,
          Revenue: m.revenueNet
        }));
        return (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 mb-12 break-inside-avoid">
                <div>
                    <h3 className="text-lg font-black text-conta-coffee uppercase tracking-wider mb-4">Strategia Ricavi</h3>
                    <div className="prose prose-sm text-stone-600 mb-6">
                        <p>Il modello di business <strong>{business.businessModel}</strong> si basa su {activeScenario.revenueStreams.length} flussi di ricavo principali.
                        La proiezione mostra una crescita sostenuta guidata da un tasso medio del {activeScenario.revenueStreams[0]?.growthRate || 0}%.</p>
                        <ul className="list-disc list-inside mt-2 space-y-1">
                            {activeScenario.revenueStreams.map((rs: any) => (
                                <li key={rs.id}><strong>{rs.name}</strong>: Base €{rs.basePrice} (Churn: {rs.churnRate}%)</li>
                            ))}
                        </ul>
                    </div>
                </div>
                <div className="h-64">
                    <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={revenueData}>
                            <CartesianGrid strokeDasharray="3 3" vertical={false} />
                            <XAxis dataKey="name" tick={{fontSize: 10}} />
                            <YAxis tick={{fontSize: 10}} />
                            <Tooltip />
                            <Bar dataKey="Revenue" fill="#C5A065" radius={[4, 4, 0, 0]} />
                        </BarChart>
                    </ResponsiveContainer>
                </div>
            </div>
        );
      case 3: // Costs (Combined Var + Fixed)
      case 4:
        if (step === 3) return null; // Skip separate render, combine in step 4

        const costStructure = [
            { name: 'Costi Variabili', value: totals.variableCosts },
            { name: 'Personale', value: totals.personnelCosts },
            { name: 'Costi Fissi', value: totals.fixedCosts },
        ].filter(i => i.value > 0);

        return (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 mb-12 break-inside-avoid">
                 <div className="h-64 order-2 lg:order-1">
                    <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                            <Pie data={costStructure} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={80} label>
                                {costStructure.map((entry, index) => (
                                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                                ))}
                            </Pie>
                            <Tooltip />
                            <Legend />
                        </PieChart>
                    </ResponsiveContainer>
                </div>
                <div className="order-1 lg:order-2">
                    <h3 className="text-lg font-black text-conta-coffee uppercase tracking-wider mb-4">Struttura dei Costi</h3>
                    <div className="prose prose-sm text-stone-600">
                        <p>L'analisi della struttura dei costi evidenzia l'incidenza delle diverse categorie operative.
                        Il totale dei costi operativi (OPEX) è bilanciato rispetto ai ricavi generati.</p>
                        <div className="mt-4 p-4 bg-stone-50 rounded-xl border border-stone-200">
                             <p className="text-xs font-bold text-stone-400 uppercase">Incidenza Costi su Ricavi</p>
                             <p className="text-2xl font-black text-conta-coffee">
                                {totals.revenue > 0 ? ((totals.fixedCosts + totals.variableCosts + totals.personnelCosts) / totals.revenue * 100).toFixed(1) : 0}%
                             </p>
                        </div>
                    </div>
                </div>
            </div>
        );
      case 5: // Personnel
        const personnelData = activeOutput.monthlyPL.map((m: any) => ({
             month: m.month,
             Cost: m.personnelTotal
        }));
        return (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 mb-12 break-inside-avoid">
                 <div>
                    <h3 className="text-lg font-black text-conta-coffee uppercase tracking-wider mb-4">Capitale Umano</h3>
                    <div className="prose prose-sm text-stone-600 mb-6">
                        <p>Il personale rappresenta una componente fondamentale per lo sviluppo. Il piano prevede l'inserimento graduale di <strong>{activeScenario.personnel.reduce((acc: number, p: any) => acc + p.count, 0)}</strong> risorse chiave.</p>
                        <p>Il costo del lavoro include RAL, contributi INPS ({activeScenario.personnel[0]?.inpsRate || 24}%) e TFR.</p>
                    </div>
                </div>
                <div className="h-64">
                    <ResponsiveContainer width="100%" height="100%">
                        <AreaChart data={personnelData}>
                             <CartesianGrid strokeDasharray="3 3" vertical={false} />
                            <XAxis dataKey="month" hide />
                            <YAxis tick={{fontSize: 10}} />
                            <Tooltip />
                            <Area type="monotone" dataKey="Cost" stroke="#D84315" fill="#FFCCBC" />
                        </AreaChart>
                    </ResponsiveContainer>
                </div>
            </div>
        );
      case 7: // Cash
         const cashData = activeOutput.monthlyCashflow.map((m: any) => ({
             month: m.month,
             Cash: m.closingCash,
             Flow: m.netCashflow
         }));
         return (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 mb-12 break-inside-avoid">
                <div className="h-64 order-2 lg:order-1">
                     <ResponsiveContainer width="100%" height="100%">
                        <ComposedChart data={cashData}>
                            <CartesianGrid strokeDasharray="3 3" vertical={false} />
                            <XAxis dataKey="month" hide />
                            <YAxis yAxisId="left" tick={{fontSize: 10}} />
                            <YAxis yAxisId="right" orientation="right" tick={{fontSize: 10}} />
                            <Tooltip />
                            <Bar yAxisId="right" dataKey="Flow" fill="#C5A065" opacity={0.5} barSize={20} />
                            <Line yAxisId="left" type="monotone" dataKey="Cash" stroke="#2E7D32" strokeWidth={2} dot={false} />
                        </ComposedChart>
                    </ResponsiveContainer>
                </div>
                <div className="order-1 lg:order-2">
                    <h3 className="text-lg font-black text-conta-coffee uppercase tracking-wider mb-4">Flussi di Cassa & Circolante</h3>
                    <div className="prose prose-sm text-stone-600">
                        <p>La gestione del capitale circolante è ottimizzata attraverso i termini di pagamento e incasso.
                        Il grafico mostra l'evoluzione della liquidità (linea verde) e i flussi netti mensili (barre).</p>
                        <div className="mt-4 flex space-x-4">
                            <div className="p-3 bg-green-50 rounded-lg border border-green-100 flex-1">
                                <p className="text-[10px] uppercase font-bold text-green-700">Min Cash Point</p>
                                <p className="text-lg font-black text-green-800">€{Math.min(...activeOutput.monthlyCashflow.map((c: any) => c.closingCash)).toLocaleString('it-IT', {maximumFractionDigits: 0})}</p>
                            </div>
                            <div className="p-3 bg-stone-50 rounded-lg border border-stone-200 flex-1">
                                <p className="text-[10px] uppercase font-bold text-stone-400">Cash @ End</p>
                                <p className="text-lg font-black text-conta-coffee">€{activeOutput.kpis.cashAtEnd.toLocaleString('it-IT', {maximumFractionDigits: 0})}</p>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
         );
      default:
        return null;
    }
  }

  return (
    <div className="max-w-5xl mx-auto pb-32 print:p-0 print:m-0 print:max-w-none print:pb-0">

      {/* Controls */}
      <div className="flex justify-between items-center mb-12 print:hidden">
        <h1 className="text-3xl font-black text-conta-coffee tracking-tighter">Report Analitico</h1>
        <button
          onClick={handlePrint}
          className="flex items-center space-x-2 px-6 py-3 bg-conta-coffee text-conta-cream rounded-xl font-bold uppercase text-xs tracking-widest hover:bg-conta-coffee-light transition-all shadow-lg"
        >
          <Printer size={18} /> <span>Stampa / PDF</span>
        </button>
      </div>

      {/* --- PAGE 1: COVER --- */}
      <div className="bg-white p-16 rounded-[3rem] shadow-xl border border-stone-100 mb-12 min-h-[1100px] flex flex-col justify-between relative overflow-hidden print:shadow-none print:border-none print:rounded-none print:h-screen print:mb-0 print:break-after-page">
         {/* Background Elements */}
         <div className="absolute top-0 right-0 w-[500px] h-[500px] bg-conta-gold/5 rounded-full blur-3xl -translate-y-1/2 translate-x-1/2"></div>
         <div className="absolute bottom-0 left-0 w-[600px] h-[600px] bg-conta-coffee/5 rounded-full blur-3xl translate-y-1/2 -translate-x-1/3"></div>

         <div className="relative z-10">
            <div className="mb-20">
                <img src="/logo-full.png" alt="Logo" className="h-24 w-auto object-contain" />
            </div>
            <h1 className="text-6xl md:text-7xl font-black text-conta-coffee tracking-tighter leading-[0.9] mb-8">
              Business Plan <br/>
              <span className="text-conta-gold italic font-serif">& Analisi Strategica</span>
            </h1>
            <div className="w-24 h-2 bg-conta-gold rounded-full mb-12"></div>
            <p className="text-2xl text-stone-500 font-medium max-w-2xl leading-relaxed">
              Analisi finanziaria previsionale, valutazione della sostenibilità economica e pianificazione strategica per <strong className="text-conta-coffee">{business.name}</strong>.
            </p>
         </div>

         <div className="relative z-10 grid grid-cols-2 gap-12 border-t border-conta-gold/20 pt-12">
            <div>
                <p className="text-xs font-black text-conta-gold uppercase tracking-[0.2em] mb-2">Azienda</p>
                <p className="text-xl font-bold text-conta-coffee">{business.name}</p>
                <p className="text-sm text-stone-500">{business.legalForm} • {business.region}</p>
            </div>
            <div>
                <p className="text-xs font-black text-conta-gold uppercase tracking-[0.2em] mb-2">Data Report</p>
                <p className="text-xl font-bold text-conta-coffee">{new Date().toLocaleDateString('it-IT', { year: 'numeric', month: 'long', day: 'numeric' })}</p>
            </div>
         </div>
      </div>

      {/* --- PAGE 2: EXECUTIVE SUMMARY --- */}
      <div className="bg-white p-12 rounded-[3rem] shadow-xl border border-stone-100 mb-12 print:shadow-none print:border-none print:rounded-none print:mb-0 print:break-after-page print:pt-12">
        <SectionTitle title="Executive Summary" subtitle="Performance & KPI" />

        <div className="grid grid-cols-2 md:grid-cols-4 gap-6 mb-12">
            <KPICard label="Ricavi Totali" value={`€${(activeOutput.kpis.totalRevenue / 1000).toFixed(1)}k`} subtext="nel periodo" trend="up" />
            <KPICard label="EBITDA" value={`€${(activeOutput.kpis.totalEBITDA / 1000).toFixed(1)}k`} subtext={`${activeOutput.kpis.ebitdaMargin.toFixed(1)}% margine`} trend="up" />
            <KPICard label="Cash Finale" value={`€${(activeOutput.kpis.cashAtEnd / 1000).toFixed(1)}k`} subtext="liquidità" trend="neutral" />
            <KPICard label="Break Even" value={activeOutput.kpis.breakEvenMonth ? `Mese ${activeOutput.kpis.breakEvenMonth}` : 'N/A'} subtext="punto di pareggio" trend="up" />
        </div>

        <h3 className="text-lg font-black text-conta-coffee uppercase tracking-wider mb-6">Analisi Comparativa Scenari</h3>
        <div className="overflow-x-auto rounded-2xl border border-stone-200 mb-12">
            <table className="w-full text-sm text-left">
                <thead className="bg-conta-sand/30 text-conta-coffee font-black uppercase text-xs tracking-wider">
                    <tr>
                        <th className="px-6 py-4">Scenario</th>
                        <th className="px-6 py-4 text-right">Ricavi</th>
                        <th className="px-6 py-4 text-right">EBITDA</th>
                        <th className="px-6 py-4 text-right">Utile Netto</th>
                        <th className="px-6 py-4 text-right">Cash Flow</th>
                    </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                    {Object.entries(scenarios).map(([id, s]: [string, any]) => {
                        const o = output.engineOutputs[id];
                        return (
                            <tr key={id} className={id === activeScenarioId ? 'bg-conta-sand/10' : ''}>
                                <td className="px-6 py-4 font-bold text-conta-coffee">{s.name}</td>
                                <td className="px-6 py-4 text-right font-mono text-stone-600">€{o.kpis.totalRevenue.toLocaleString('it-IT', {maximumFractionDigits: 0})}</td>
                                <td className="px-6 py-4 text-right font-mono text-stone-600">€{o.kpis.totalEBITDA.toLocaleString('it-IT', {maximumFractionDigits: 0})}</td>
                                <td className="px-6 py-4 text-right font-mono text-stone-600">€{o.kpis.totalNetIncome.toLocaleString('it-IT', {maximumFractionDigits: 0})}</td>
                                <td className="px-6 py-4 text-right font-mono text-stone-600">€{o.kpis.cashAtEnd.toLocaleString('it-IT', {maximumFractionDigits: 0})}</td>
                            </tr>
                        );
                    })}
                </tbody>
            </table>
        </div>

        <SensitivityAnalysis
            baseEBITDA={activeOutput.kpis.totalEBITDA}
            baseRevenue={totals.revenue}
            baseCosts={totals.fixedCosts + totals.variableCosts + totals.personnelCosts}
        />
      </div>

      {/* --- PAGE 3+: DETAILED BREAKDOWN --- */}
      <div className="bg-white p-12 rounded-[3rem] shadow-xl border border-stone-100 print:shadow-none print:border-none print:rounded-none print:pt-12">
        <SectionTitle title="Dettaglio Analisi" subtitle="Approfondimento Step-by-Step" />

        <div className="space-y-12">
            {/* Step 1: Identity */}
            <div className="p-6 bg-stone-50 rounded-2xl border border-stone-100 break-inside-avoid">
                <div className="flex items-start space-x-4">
                    <div className="p-3 bg-white rounded-xl shadow-sm"><Building2 size={24} className="text-conta-coffee"/></div>
                    <div>
                         <h3 className="font-bold text-conta-coffee uppercase text-sm tracking-wider mb-2">Identità & Configurazione</h3>
                         <p className="text-sm text-stone-600 leading-relaxed">
                            L'azienda è configurata come <strong>{business.legalForm}</strong> con regime <strong>{business.regime}</strong>.
                            La sede fiscale è in <strong>{business.region}</strong>, determinando l'aliquota IRAP applicabile.
                            Il capitale iniziale è di €{business.initialCash.toLocaleString()}.
                         </p>
                    </div>
                </div>
            </div>

            {/* Render Charts for relevant steps */}
            {[2, 4, 5, 7].map(step => (
                <div key={step}>
                    {renderStepSection(step)}
                </div>
            ))}
        </div>
      </div>

      {/* Footer for Print */}
      <div className="hidden print:flex justify-between items-center mt-12 pt-6 border-t border-stone-200 text-[10px] font-bold text-stone-400 uppercase tracking-widest">
         <span>{business.name} - Confidential</span>
         <span>Generated by Contabile AI</span>
      </div>

    </div>
  );
}
