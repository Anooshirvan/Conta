import type { BusinessConfig, ModelOutput, ScenarioData } from './types.js';
import { generateFinancialModel as generateFinancialModelCore } from './engine.js';

// --- Advisor Narrative Generator ---

export function generateAdvisorNarrative(
    output: ModelOutput,
    business: BusinessConfig,
    scenarioName: string
): string {
    const kpi = output.kpis;
    const isProfitable = kpi.totalNetIncome > 0;
    const isCashPositive = kpi.cashAtEnd > business.initialCash;
    const marginStatus = kpi.ebitdaMargin > 20 ? "eccellente" : kpi.ebitdaMargin > 10 ? "buono" : "da monitorare";

    return `
# Report Analisi Strategica - ${business.name}
**Scenario:** ${scenarioName}
**Data Analisi:** ${new Date().toLocaleDateString('it-IT')}

## 1. Sintesi Esecutiva
Il piano industriale proiettato su ${business.projectionHorizon} anni evidenzia una struttura ${isProfitable ? "solida e profittevole" : "che necessita di ottimizzazione"}.
Il fatturato complessivo stimato è di €${kpi.totalRevenue.toLocaleString('it-IT', {maximumFractionDigits: 0})}, con un EBITDA margin del ${kpi.ebitdaMargin.toFixed(1)}% (${marginStatus}).

## 2. Analisi Economica (P&L)
${isProfitable
    ? `L'azienda genera un Utile Netto cumulato di €${kpi.totalNetIncome.toLocaleString('it-IT', {maximumFractionDigits: 0})}. La gestione operativa (EBITDA) è positiva, indicando che il core business è sostenibile.`
    : `L'azienda chiude il periodo con una perdita netta di €${Math.abs(kpi.totalNetIncome).toLocaleString('it-IT', {maximumFractionDigits: 0})}. È necessario rivedere la struttura dei costi fissi o aumentare i prezzi di vendita.`}

## 3. Analisi Finanziaria (Cash Flow)
La posizione finanziaria netta finale è di €${kpi.cashAtEnd.toLocaleString('it-IT', {maximumFractionDigits: 0})}.
${isCashPositive
    ? "Il flusso di cassa generato è sufficiente a coprire gli investimenti e remunerare il capitale."
    : "Attenzione: La liquidità finale è inferiore al capitale iniziale. Potrebbe essere necessario un aumento di capitale o un finanziamento bancario per sostenere il circolante."}

## 4. Raccomandazioni del Consulente
- **Fiscalità:** Considerato un carico fiscale IRES+IRAP stimato, verificare l'applicabilità di crediti d'imposta (es. R&S, Industria 4.0).
- **Break-even:** Il punto di pareggio finanziario ${kpi.breakEvenMonth ? `viene raggiunto al mese ${kpi.breakEvenMonth}` : "non viene raggiunto nel periodo"}. ${!kpi.breakEvenMonth ? "Priorità assoluta: accelerare le vendite nei primi 12 mesi." : ""}
- **Sostenibilità:** Con un ROI/ROE del ${kpi.roe.toFixed(1)}%, il progetto ${kpi.roe > 15 ? "è altamente attrattivo per investitori esterni." : "offre ritorni in linea con il mercato."}
    `.trim();
}

export function generateFinancialModel(
  scenario: ScenarioData,
  business: BusinessConfig,
  totalMonths: number = 36
): ModelOutput {
  const base = generateFinancialModelCore(scenario, business, totalMonths);
  const monthlyPL = base.monthlyPL;
  const cashflow = base.monthlyCashflow;
  const annualBalanceSheet = base.annualBalanceSheet;
  const kpis = base.kpis;
  const depreciationSchedules = base.depreciation;
  const narrative = generateAdvisorNarrative({ monthlyPL, monthlyCashflow: cashflow, annualBalanceSheet, kpis, depreciation: depreciationSchedules } as any, business, scenario.name);

  return {
    ...base,
    narrative,
  };
}

export function generateMultipleScenarios(
  scenarios: Record<string, ScenarioData>,
  business: BusinessConfig,
  totalMonths: number = 36
): Record<string, ModelOutput> {
  const outputs: Record<string, ModelOutput> = {};
  for (const [scenarioId, scenario] of Object.entries(scenarios)) {
    outputs[scenarioId] = generateFinancialModel(scenario, business, totalMonths);
  }
  return outputs;
}
