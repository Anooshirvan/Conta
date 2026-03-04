# Operating Models User Journey - Detailed Blueprint

This document provides a highly granular, step-by-step blueprint for the 9 supported operating models in the Contabile Advisor application. For each of the 12 steps, it details the specific data inputs required, the underlying logic/calculations, and the necessary UI elements (buttons, toggles, etc.) to accurately model the business.

---

## The 12 Steps (Global Structure)

1.  **Identità Aziendale & Impostazioni Contabili:** Core company metadata.
2.  **Setup Scenari:** Scenario management (Base, Pessimistic, Optimistic).
3.  **Configurazione Ricavi (Modello Entrate):** Revenue streams, pricing, volume, and churn.
4.  **Acquisti & Costi Variabili:** COGS, direct materials, shipping.
5.  **Costi Fissi Operativi:** OPEX, rent, software, admin.
6.  **Personale & Payroll:** Headcount, salaries (RAL), hiring timeline.
7.  **CAPEX & Ammortamenti:** Asset purchases and depreciation schedules.
8.  **Capitale Circolante:** Working capital (AR, AP, Inventory).
9.  **Finanziamenti & Equity:** Capital, loans, grants.
10. **Tasse & Voci Statutarie:** IRES, IRAP, provisions.
11. **Riclassificazione & Mapping:** Output preview configuration.
12. **Revisione Finale:** Summary and Excel Generation.

---

## 1. SaaS (Software as a Service)

### Step 1: Identità
*   **Data:** Legal Form (Startup Innovativa, SRL), Start Year, Initial Cash.
*   **UI:** Dropdowns, text inputs.

### Step 2: Scenari
*   **Data:** Scenario Name.
*   **UI:** "Nuovo Scenario", "Duplica", "Elimina" buttons. Active state indicators.

### Step 3: Ricavi
*   **Data (Per Tier):** Tier Name (e.g., Basic, Pro), MRR/Base Price (€), Monthly Growth Rate (%), Churn Rate (%).
*   **Logic:** `Active Users(m) = Active Users(m-1) * (1 + Growth) - (Active Users(m-1) * Churn)`. `Revenue = Active Users * MRR`.
*   **UI:** "Aggiungi Piano Abbonamento" button. Sliders for Churn and Growth. AI suggestion button for "Average SaaS Churn".

### Step 4: Acquisti/Variabili
*   **Data:** Server/Cloud Hosting (€), Payment Gateway Fees (%), API usage costs.
*   **Logic:** Costs should ideally scale with `Active Users` from Step 3.
*   **UI:** "Aggiungi Costo Variabile" button. Linkage dropdown to tie costs to a specific revenue tier.

### Step 5: Costi Fissi
*   **Data:** Marketing budget (fixed vs CAC-driven), office rent, software tools.
*   **Logic:** Straight-line monthly expense.
*   **UI:** "Aggiungi Costo Fisso" button. Recurring (Monthly/Annual) toggle.

### Step 6: Personale
*   **Data:** Developers, QA, Sales reps. RAL, Start Month, Count.
*   **Logic:** Total Payroll = `(RAL / 12 * Count) + INPS + TFR`.
*   **UI:** "Aggiungi Risorsa" button. AI suggestion for "Average Dev Salary Italy".

### Step 7: CAPEX
*   **Data:** Laptops, Capitalized Dev Costs (Spese R&D capitalizzate).
*   **Logic:** Depreciation over 3-5 years.
*   **UI:** "Aggiungi Asset" button. AI Analyze button for depreciation category.

### Step 8: Capitale Circolante
*   **Data:** Accounts Receivable (AR) = 0 days (prepaid). Accounts Payable (AP) = 30 days. Inventory = 0.
*   **Logic:** Immediate cash inflow for revenue. Delayed cash outflow for AP.
*   **UI:** Preset toggle "Applica standard SaaS" which auto-fills 0 AR, 0 Inventory.

---

## 2. Ecommerce

### Step 3: Ricavi
*   **Data:** Product Categories, Average Order Value (AOV, €), Number of Orders/month, Growth rate (%).
*   **Logic:** `Revenue = AOV * Orders`. Seasonality multipliers (e.g., Q4 spike).
*   **UI:** "Aggiungi Categoria Prodotto". Seasonality graph/sliders (months 1-12 multipliers).

### Step 4: Acquisti/Variabili
*   **Data:** COGS (% of Revenue or €/unit), Shipping (€/order), Packaging (€/order), Merchant Fees (%).
*   **Logic:** `Total Variable Cost = (COGS% * Revenue) + (Shipping+Packaging) * Orders`.
*   **UI:** Direct link to Revenue streams to calculate per-unit costs automatically.

### Step 8: Capitale Circolante
*   **Data:** Inventory Days (DIO, e.g., 60 days). AP (e.g., 60 days).
*   **Logic:** Must calculate inventory purchases BEFORE sales happen. Negative cash flow impact up front. `Inventory Value = (COGS * DIO) / 365`.
*   **UI:** "Giorni di Magazzino (DIO)" input. Critical warning if DIO > AP (cash gap).

---

## 3. Servizi (Professional Services / Agency)

### Step 3: Ricavi
*   **Data:** Retainers (MRR), Project-based (One-off €), Hourly Rate (€/h) & Billable Hours.
*   **Logic:** Retainers = recurring. Projects = specific month spikes.
*   **UI:** "Aggiungi Retainer" vs "Aggiungi Progetto Singolo". Date picker for one-off projects.

### Step 4: Acquisti/Variabili
*   **Data:** Freelancers/Subcontractors (€/project or €/h), Travel/Expenses.
*   **Logic:** Tied directly to project revenue delivery.
*   **UI:** Toggle "Costo legato a un progetto specifico".

### Step 6: Personale
*   **Data:** Consultants, Designers. Capacity planning.
*   **Logic:** Check if `Billable Hours sold > Capacity of Personnel`.
*   **UI:** Utilization Rate (%) indicator.

### Step 8: Capitale Circolante
*   **Data:** AR (often 60-90 days due to client payment terms).
*   **Logic:** Revenue recognized in M1, cash received in M3.
*   **UI:** Payment Terms grid (Mese 0: 0%, 30g: 0%, 60g: 50%, 90g: 50%).

---

## 4. Manifattura (Manufacturing)

### Step 4: Acquisti/Variabili
*   **Data:** Raw Materials (BOM - Bill of Materials cost), Direct Labor, Direct Energy.
*   **Logic:** Complex COGS calculation. Must factor in scrap/waste %.
*   **UI:** "Aggiungi Materia Prima". % Waste input.

### Step 7: CAPEX
*   **Data:** Heavy Machinery, Production Lines, Plant fit-out.
*   **Logic:** High initial cost. Often financed by loans (link to Step 9). Long depreciation (10+ years).
*   **UI:** AI Categorization is critical here (Impianti e Macchinari vs Attrezzature).

### Step 8: Capitale Circolante
*   **Data:** Raw Materials DIO, Work in Progress (WIP) DIO, Finished Goods DIO. AR (60-120 days B2B).
*   **Logic:** Massive cash absorption in inventory and receivables.
*   **UI:** Three separate inventory sliders (Raw, WIP, Finished).

### Step 9: Finanziamenti
*   **Data:** Leasing for machinery, Bank Loans (Mutui chirografari), Sabatini subsidies.
*   **Logic:** Calculate interest (Oneri Finanziari) and principal repayment.
*   **UI:** "Aggiungi Mutuo/Leasing". Auto-calculate amortization schedule.

---

## 5. Ristorante (Restaurant / F&B)

### Step 3: Ricavi
*   **Data:** Average Spend/Cover (€), Covers/Day, Days open/month. Or specific categories (Food, Beverage).
*   **Logic:** `Revenue = Covers * Avg Spend * Days Open`.
*   **UI:** "Aggiungi Servizio" (e.g., Pranzo, Cena). Days per week toggle.

### Step 4: Acquisti/Variabili
*   **Data:** Food Cost (Target 25-35%), Beverage Cost (Target 15-20%), Delivery Commissions (Glovo 30%).
*   **Logic:** Variable costs tied exactly to revenue categories.
*   **UI:** "Target Food Cost %" input.

### Step 6: Personale
*   **Data:** Kitchen staff, Front of house.
*   **Logic:** Often part-time or hourly. Needs precise monthly allocation (seasonality).
*   **UI:** Matrix input for staff count per month.

### Step 7: CAPEX
*   **Data:** Kitchen equipment, furniture, renovations.
*   **Logic:** High upfront. "Ammortamento" rules for catering equipment apply.

---

## 6. Marketplace

### Step 3: Ricavi
*   **Data:** GMV (Gross Merchandise Value), Take Rate/Commission (%).
*   **Logic:** `Net Revenue = GMV * Take Rate`.
*   **UI:** Input for "Total GMV Processed", Slider for "Take Rate %".

### Step 5: Costi Fissi
*   **Data:** Customer Acquisition Cost (CAC) for Buyers AND CAC for Sellers.
*   **Logic:** Marketing budget must be split to balance the two-sided market.
*   **UI:** "Split Budget Marketing" (Acquirenti vs Venditori).

### Step 8: Capitale Circolante
*   **Data:** Holding period for seller funds.
*   **Logic:** If the marketplace holds the money before payout, AP is extremely high (positive cash flow impact temporarily).
*   **UI:** Toggle "Trattenuta fondi prima del payout". Input "Giorni di trattenuta".

---

## 7. Hardware + SW (IoT)

### Step 3: Ricavi
*   **Data:** Hardware Unit Sales, Unit Price (€), SW Subscription Attach Rate (%), SW MRR (€).
*   **Logic:** `HW Rev = Units * Price`. `SW Rev = Units(cumulative) * Attach Rate * MRR`.
*   **UI:** "Aggiungi Hardware" and paired "Aggiungi Servizio SW" linkage.

### Step 4: Acquisti/Variabili
*   **Data:** Hardware Manufacturing Cost (BOM), Shipping, Cloud Hosting (for SW).
*   **Logic:** COGS for HW is upfront. Hosting for SW is ongoing.
*   **UI:** Separation of HW Direct Costs and SW Variable Costs.

---

## 8. Retail (Physical Store)

### Step 3: Ricavi
*   **Data:** Foot traffic conversion, AOV, or Revenue per Square Meter. Seasonality (Christmas/Sales).
*   **Logic:** Highly seasonal.
*   **UI:** Monthly revenue distribution chart (force user to shape the curve).

### Step 5: Costi Fissi
*   **Data:** Rent (high impact), Utilities, POS software.
*   **Logic:** Fixed costs don't scale down in low-revenue months.
*   **UI:** "Affitto Mura" specific input with annual inflation (ISTAT) toggle.

### Step 8: Capitale Circolante
*   **Data:** Inventory DIO.
*   **Logic:** Must buy stock before selling it. High inventory risk.
*   **UI:** "Stagionalità Magazzino" toggle (e.g., buying winter collection in summer).

---

## 9. Altro (Custom)

### All Steps
*   **Data:** Blank canvas.
*   **Logic:** User must manually define growth, costs, and dependencies.
*   **UI:** Maximum flexibility. No assumed connections (e.g., don't assume Cost A scales with Revenue B unless user links them). Heavy reliance on the **AI Advisor Panel** to guide the user based on their free-text inputs.

---

## Global Step UI Elements (Applying to all models)

*   **Step 11 (Riclassificazione):** Needs a mapping interface to link custom categories to the standard Conto Economico and Stato Patrimoniale lines. UI: Drag-and-drop or dropdown mapping.
*   **Step 12 (Revisione Finale):** Needs a "Genera Excel" button. Must show a high-level P&L and Cash flow chart before generating the final heavy file. UI: Recharts area charts, "Scarica Report" primary CTA.
