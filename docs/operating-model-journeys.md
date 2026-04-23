## Operating model journeys – Conta Advisor

This document defines the operating-model dimensions in the app and a detailed, step‑by‑step user journey for each `businessModel` across the 12‑step wizard. It is the reference for UX text, AI prompts and default behaviors.

---

### 1. Operating‑model dimensions

- **Global business frame (shared by all scenarios)**
  - **`business.name`**: Label used in reports and exports.
  - **`business.industry`**: High‑level sector; used mainly for AI context.
  - **`business.businessModel`** (`BUSINESS_MODELS`):
    - Values: `SaaS`, `Ecommerce`, `Servizi`, `Manifattura`, `Ristorante`, `Marketplace`, `Hardware+SW`, `Retail`, `Altro`.
    - Role: main operating model; drives how revenue, costs, team and CAPEX are typically shaped and how AI should advise.
  - **`business.legalForm`** (`LEGAL_FORMS`):
    - Values: `SRL`, `SRLS`, `Ditta Individuale`, `Startup Innovativa`, `SNC`, `SAS`, `SPA`.
    - Role: hints at capital structure and tax nuances but engine is largely generic; used in narratives and AI guidance.
  - **`business.regime`**:
    - Values: `Ordinario`, `Forfettario`.
    - Role: tax regime knob; should influence how we treat IRES/IRAP and thresholds in advice (engine currently uses simple flat tax).
  - **`business.region`**:
    - Values: Italian regions list.
    - Role: context for AI (local ecosystem, wage ranges, incentives); does not currently branch engine logic.
  - **`business.vatStatus`, `business.vatSettlementFrequency`**:
    - Whether the company is VAT registered and pays VAT monthly/quarterly; impacts working‑capital and tax timing assumptions in advice.
  - **Calendar & currency**:
    - `startYear`, `startMonth`, `projectionHorizon`, `currency`.
    - Role: defines modelling horizon and labels; currency is fixed `EUR` in UI.
  - **`business.atecoCode`**:
    - Optional; used for CAPEX coefficients and for AI context on asset categories.
  - **Liquidity & equity seeds**:
    - `business.initialCash`, `business.shareCapital`, `business.sharePremium`.
    - Role: starting cash and nominal equity; engine uses `initialCash` in cashflow and as “capital” in balance sheet.

- **Financial‑regime knobs (global)**
  - **Working capital (`business.workingCapital`)**
    - `ar.defaultPaymentTerms`, `ap.defaultPaymentTerms`: default payment patterns for AR/AP.
    - `inventory.enabled`, `model`, `stockDays`, `inventoryPercentOfCOGS`: inventory model.
    - `vat.settlement`, `paymentDelay`, `creditCarryForward`: VAT timing rules.
  - **Financing & equity (`business.equity`, `business.loans`, `business.grants`)**
    - Equity injections and structure; loans with principal/interest/term; grants with accounting treatment.
    - Currently engine models only equity via `initialCash`; loans/grants are used mainly for context and should be phased into engine later.
  - **Taxes & provisions (`business.taxes`, `business.provisions`, `business.extraordinaryItems`)**
    - `ires`/`irap` or `iresRate`/`irapRate`, `lossCarryForward`, `paymentTiming`.
    - Role: should drive the effective tax rate and timing vs EBITDA; engine currently uses a fixed 24% corporate tax and simplified timing.

- **Scenario‑level dimensions (per scenario)**
  - **`ScenarioData` (base)**
    - `revenueStreams: RevenueStream[]` – how revenue is generated.
    - `purchases: CostItem[]` – COGS / direct purchases.
    - `costs: CostItem[]` – fixed and variable operating costs.
    - `personnel: PersonnelItem[]` – headcount and payroll.
    - `capex: CapexItem[]` – investments and useful life.
  - **`ScenarioExtended` (richer presets)**
    - Adds `assumptions.preset` (`conservative`, `base`, `aggressive`) and extended item types; conceptually, these are scenario‑specific micro‑operating‑models.
  - **Scenarios are variants under one operating model**
    - All scenarios share a single `BusinessConfig` (`business` state in `index.tsx`).
    - Each scenario encodes a “plan” (volume, pricing, costs, team, investments) for that same company frame.

Summary: **operating model = global business frame (`BusinessConfig`) + scenario micro‑models (`ScenarioData`)**, with tax/work‑capital/financing knobs on the global frame, and revenue/cost/personnel/CAPEX on each scenario.

---

### 2. Wizard structure and generic user journey

For all operating models, the 12‑step wizard follows the same macro‑flow:

1. **Identità Aziendale** – Define business frame and operating model.
2. **Setup Scenari** – Configure 1+ scenarios (variants) under that frame.
3. **Modello Entrate** – Define how the business earns money.
4. **Acquisti & Costi Variabili** – Direct costs / COGS and other variable items.
5. **Costi Fissi Operativi** – Overhead / OPEX.
6. **Personale & Payroll** – Team and payroll structure.
7. **CAPEX & Ammortamenti** – Investments and depreciation.
8. **Capitale Circolante** – AR/AP terms, inventory, VAT timing.
9. **Finanziamenti & Equity** – Equity, loans, grants.
10. **Tasse & Voci Statutarie** – IRES/IRAP and statutory items.
11. **Riclassificazione & Mapping** – How outputs map to Excel templates.
12. **Revisione & Export / ReportView** – Final review, engine run, export.

Buttons and actions along the journey:
- **Navigation**: `Indietro`, `Prosegui`, `Genera Analisi`.
- **Scenario ops**: `Nuovo Scenario`, duplicate, rename, delete.
- **Item ops**: `Aggiungi Voce`, per‑row delete, sometimes AI buttons.
- **AI helpers**: `AIMagicButton` for field suggestions, `AIAdvisorPanel` for step advice.

---

### 3. Operating‑model‑specific journeys

Below, for each `businessModel`, we describe how the user should go through each step: what to enter, how to calculate it, which buttons to use, and what data to expect. Where steps behave identically across models, we keep the guidance shared but still scoped under each model.

#### 3.1 SaaS

- **Step 0 – Identità Aziendale**
  - **Goal**: set up a typical Italian SaaS startup (B2B or B2C).
  - **Fields & how to fill**:
    - `Nome`: project/startup name used in exports.
    - `Modello Operativo`: keep `SaaS`.
    - `Forma Giuridica`: usually `SRL` / `Startup Innovativa` for equity‑funded SaaS; `Ditta Individuale` only for very small solo projects.
    - `Regione`, `ATECO`, `Regime Fiscale`: pick correct region and ATECO for software/services; `Regime` typically `Ordinario` once above forfettario thresholds.
    - `Liquidità Iniziale`: sum of founders’ cash, pre‑seed funding and any existing bank cash.
    - `Frequenza Liquidazione IVA`: monthly if volumes and invoices are frequent; quarterly if simpler/smaller.
  - **Buttons & data**:
    - Use `Prosegui` only once basic frame is realistic (not necessarily perfect).

- **Step 1 – Setup Scenari**
  - **Goal**: define at least a `Scenario Base`, optionally `Conservativo` and `Aggressivo`.
  - **Actions**:
    - Keep default `Scenario Base`.
    - Use `Crea Nuovo Scenario` to add variants; immediately rename them with scenario card actions (e.g. “SaaS Conservative”, “SaaS Aggressive”).
  - **Data model**: each scenario will later get its own revenue/cost/team/CAPEX.

- **Step 2 – Modello Entrate**
  - **Goal**: describe subscription revenue (MRR) and any setup/project fees.
  - **What to create**:
    - 1–3 `RevenueStream` rows:
      - Typical: `Abbonamento Mensile Standard`, `Abbonamento Premium`, optional `Setup Fee`.
    - For each:
      - `Prezzo/ARPU`: monthly fee per account/user.
      - `Crescita (%)`: expected **monthly** net growth in customer base (5–15% early‑stage, lower later).
      - `Churn Rate (%)`: monthly churn (3–8% typical) – use `AI` button with role/context if unsure.
      - `VAT`: 22% unless specific reduced VAT applies.
      - `PaymentTerms`: often 100% `p0` (monthly subscription with immediate collection); if significant invoicing at 30/60 days, split into `p30`/`p60`.
  - **Buttons**:
    - `Aggiungi Voce` for separate product tiers or add‑ons.
    - `AIMagicButton` on churn and ARPU to get ranges consistent with SaaS norms.

- **Step 3 – Acquisti & Costi Variabili**
  - **Goal**: model variable COGS (e.g. cloud, payment fees) that scale with revenue/users.
  - **What to enter**:
    - Purchases such as `Cloud Infrastructure`, `Gateway Pagamenti`, `Licenze terze parti`.
    - Use `Importo` as the **average monthly amount at target scale**; refine with multiple rows if needed.
    - `Categoria`: mark as `COGS` (or finer label via AI) to clearly separate from fixed OPEX.
    - `Frequenza`: usually `monthly` for recurring COGS.
    - `PaymentTerms`: often 100% `p0` or some `p30` depending on providers.

- **Step 4 – Costi Fissi Operativi**
  - **Goal**: list overhead (rent, tools, marketing retainers) that do not scale directly with users.
  - **Typical rows**:
    - `Affitto Ufficio`, `Software Tools`, `Marketing Agenzia`, `Consulenze Legali`.
  - **How to estimate**:
    - Use current or planned monthly budgets.
    - Classify via AI if you are unsure (`operational expense category`).

- **Step 5 – Personale & Payroll**
  - **Goal**: define the team over time (founders, devs, sales, support).
  - **For each role**:
    - `Ruolo`: e.g., `CTO`, `Backend Dev`, `Sales Rep`, `Customer Support`.
    - `RAL`: use AI helper for typical Italian ranges; adjust for seniority.
    - `Mese d'Inizio`: when the role starts (1 = first modelling month).
    - `Conteggio`: number of FTEs (can be >1).
  - **Buttons**:
    - Use AI for salaries to keep them realistic per region and role.

- **Step 6 – CAPEX & Ammortamenti**
  - **Goal**: capture laptops, servers, long‑lived software licenses, fit‑outs.
  - **Data**:
    - For each asset: `Nome`, `Categoria` (Hardware, Software, etc.), `Importo`, `Mese Acquisto`, `Vita Utile`, `Tasso Ammortamento`.
    - Use AI (`analizza asset` and depreciation AI helpers) to align with Italian coefficients.

- **Step 7 – Capitale Circolante**
  - **Goal**: for SaaS, usually simple AR (fast collection) and no inventory.
  - **Settings**:
    - AR: `p0` heavily weighted; small `p30` for B2B invoices if applicable.
    - AP: 30–60 days for providers; adjust per negotiation.
    - Inventory: disabled or 0 (no stock).
    - VAT timing: match `vatSettlementFrequency`, with `paymentDelay` 1 month.

- **Step 8 – Finanziamenti & Equity**
  - **Goal**: encode equity injections, convertible notes or loans.
  - **Data**:
    - Equity: initial injection aligns with `initialCash`; additional injections for future rounds.
    - Loans: if present, specify principal, interest rate and term; engine currently does not simulate schedules but AI uses these for advice.
    - Grants: set amount and month; categorize as `income` or `deferred`.

- **Step 9 – Tasse & Voci Statutarie**
  - **Goal**: choose realistic IRES/IRAP and timing for a `SRL` SaaS.
  - **Inputs**:
    - Use defaults (24% IRES, 3.9% IRAP) unless local variations apply.
    - `Perdite in Compensazione`: enable if you expect multi‑year loss offsets.
    - `Timing Pagamento`: `Accantonamento Mensile` if you want smoother cash impact; `Regolamento Annuale` to show lump‑sum tax hits.

- **Step 10–12 – Mapping, Review & Export**
  - Behave identically across operating models:
    - Confirm outputs will include P&L, balance sheet, cashflow and comparative analysis.
    - Use `Genera Analisi`, inspect KPIs and charts, then download Excel.

#### 3.2 Ecommerce

- **Step 0 – Identità Aziendale**
  - `Modello Operativo`: `Ecommerce`.
  - `Regime`: can be `Forfettario` initially for small solo e‑commerce; switch to `Ordinario` when thresholds reached (AI should warn).
  - `VAT` typically enabled; `vatSettlementFrequency` monthly or quarterly depending on size.

- **Step 2 – Modello Entrate**
  - Define revenue streams by product line or channel: `Shop Online Italia`, `Marketplace Amazon`, `Wholesale`.
  - `Prezzo/ARPU`: average basket value per order.
  - `Crescita (%)`: order volume growth; start with conservative 3–8% monthly.
  - `Churn`: often 0 (orders, not subscriptions).
  - `PaymentTerms`: mostly `p0` (cards, PayPal); B2B wholesale can have 30–60 days.

- **Step 3 – Acquisti & Costi Variabili**
  - Critical for this model:
    - `Acquisto Merci`, `Spedizioni`, `Commissioni Marketplace`, `Resi`.
    - These should reflect % of revenue or expected unit COGS; approximate with monthly amounts proportional to revenue plan.
  - Ensure `Categoria` clearly marks COGS vs logistics vs platform fees for better margin analysis.

- **Step 4–6**
  - Similar to SaaS but with stronger emphasis on:
    - Warehouse or logistics staff in personnel.
    - CAPEX for warehouse fit‑out, shelving, POS hardware (if any).

- **Step 7 – Capitale Circolante**
  - Inventory is central:
    - Set `Giorni di Inventario` consistent with stock policies (e.g. 30–90 days).
    - `inventoryPercentOfCOGS` approximates average stock vs yearly COGS.
  - AR often minimal for direct B2C; AP with suppliers 30–60 days.

Other steps mirror SaaS guidance but with narrative examples adapted to ecommerce (AI side).

#### 3.3 Servizi (professional / consulting services)

- **Key differences vs SaaS**:
  - Revenue often project‑based or hourly, not recurring subscriptions.
  - Payment terms longer; WIP and unbilled time should be approximated via AR days.

- **Step 2 – Modello Entrate**
  - Streams: `Consulenza Strategica`, `Ore Fatturabili`, `Progetti a Forfait`.
  - `Crescita (%)` lower but steadier; no churn field needed for one‑off projects (set to 0).
  - Payment terms: significant `p30`/`p60` common; rarely 100% upfront.

- **Step 5 – Personale**
  - High mix of billable consultants; use AI salary hints per role and seniority.
  - Ensure `Conteggio` aligns with expected utilization.

- **Step 7 – Capitale Circolante**
  - AR assumptions more important than inventory (which is usually 0); use AR payment terms to reflect client mix.

Other steps follow generic journey with examples tailored to services.

#### 3.4 Manifattura

- **Step 0**
  - `Modello Operativo`: `Manifattura`.
  - Often `SRL` or `SPA`, `Ordinario` regime, strong CAPEX and inventory.

- **Step 2–3**
  - Revenue: by product family or line.
  - Purchases: raw materials, subcontracting, packaging; variable with production.

- **Step 4–6**
  - Fixed costs: factories, utilities, quality, maintenance.
  - Personnel: production workers, supervisors, engineers.
  - CAPEX: heavy machinery, plants, industrial equipment; use AI for proper useful life and depreciation rates.

- **Step 7 – Capitale Circolante**
  - Inventory is very important:
    - DIO often 60–120 days.
    - AP terms reflect supplier power; sometimes 60–90 days.

#### 3.5 Ristorante

- **Step 2 – Modello Entrate**
  - Streams by service: `Sala`, `Asporto`, `Delivery`.
  - `Prezzo/ARPU`: average ticket per cover/order.
  - Seasonality (if using extended types) is important; here approximate via growth patterns.

- **Step 3**
  - COGS: food & beverage purchases; aim for food cost 25–35% of revenue.
  - Use AI to suggest typical food cost ratios if needed.

- **Step 5**
  - Personnel: chefs, waiters, bartenders; payroll is a major fixed cost.

- **Step 7**
  - Inventory: short shelf life; DIO small (e.g. 7–15 days) but continuous purchase cycles.

Other steps reuse generic guidance with restaurant‑specific examples (e.g. CAPEX for kitchen equipment).

#### 3.6 Marketplace

- **Core idea**: similar to SaaS (platform) plus ecommerce (GMV vs commission).
  - Revenue streams: splitting `GMV`‑linked commissions and SaaS subscription fees.
  - Variable costs: payment gateway, seller acquisition, customer support scale.
  - Working capital: mostly digital; little or no inventory.

Journey per step mirrors SaaS, with explicit attention in Step 2 to:
- A commission‑based revenue stream (percentage of GMV).
- Optional subscription plans for merchants.

#### 3.7 Hardware+SW

- **Hybrid** of SaaS and manufacturing:
  - Revenue: device sales + recurring software subscriptions.
  - CAPEX: R&D equipment, prototypes, lab gear.
  - Inventory: finished goods and sometimes components.

Steps:
- Step 2: at least two streams: `Vendita Hardware`, `Canone Software`.
- Step 3–4: separate BOM‑linked COGS from support/operational costs.
- Step 6–7: larger CAPEX and meaningful inventory settings.

#### 3.8 Retail

- **Very close to Ecommerce**, but with physical POS:
  - Revenue: in‑store sales by category.
  - COGS and inventory similar to ecommerce.
  - CAPEX: POS systems, store fit‑out.
  - Personnel: frontline staff, store managers.

Use ecommerce guidance, adding physical‑store examples at each step.

#### 3.9 Altro

- **Fallback model** when the business does not fit predefined labels.
  - Use the generic journey:
    - Step 2: 1–3 revenue streams for main activities.
    - Step 3–4: split direct vs overhead costs by intuition.
    - Step 5–7: staff and CAPEX as required.
  - AI helpers will treat this as a neutral model and provide conservative ranges.

---

### 4. Regime‑specific notes (Ordinario vs Forfettario)

- **Forfettario**
  - Suitable for small professional services / very small ecommerce.
  - Engine currently still uses standard tax rates; **AI advice should**:
    - Warn that detailed cost deductions in the model do not mirror forfettario’s forfeit base.
    - Focus more on cashflow and break‑even than on precise post‑tax profit.
  - In the journey:
    - Still fill costs and CAPEX for managerial visibility.
    - Use `Regime Fiscale = Forfettario` in Step 0 so reports and AI narrative reflect the lighter tax frame.

- **Ordinario**
  - Default for most capital‑intensive or larger businesses.
  - Costs and CAPEX are closer to reality of taxable income.
  - Use default IRES/IRAP in Step 9, adjusting only for specific regions/regimes.

---

### 5. Scenario usage patterns across operating models

Across all `businessModel` values:
- Use **Scenario Base** as your “best estimate” plan.
- Add a **Conservative** scenario with:
  - Lower revenue growth, slightly higher churn, higher costs, slower hiring.
- Add an **Aggressive** scenario with:
  - Higher growth, faster hiring, more marketing and CAPEX.

Steps:
1. Configure base scenario completely through Steps 2–9.
2. Duplicate to create variations via `Duplica scenario`.
3. Adjust only the drivers that conceptually change (growth, pricing, marketing, hiring cadence, CAPEX scale).
4. Use the comparative analysis (charts, Excel) to decide between plans.

This ensures that operating‑model journeys are consistent and comparable across scenarios, while each scenario remains a coherent variant of the same underlying business frame.

---

### 6. Canonical step schema (model‑agnostic)

This section defines, per wizard step, the **base fields** that exist in the data model, independent of operating model. Later sections describe how each operating model should use them.

#### 6.1 Step 0 – Identità Aziendale (`business` frame)

- **Fields**
  - `business.name` (string, required, default `"Nuovo Progetto"`)
    - Human‑readable name of the project/company; used in headers and exports.
  - `business.industry` (string, required, default `"Tecnologia"`)
    - Free text sector label; used as AI context only.
  - `business.businessModel` (`BUSINESS_MODELS` enum, required, default `"SaaS"`)
    - One of: `SaaS`, `Ecommerce`, `Servizi`, `Manifattura`, `Ristorante`, `Marketplace`, `Hardware+SW`, `Retail`, `Altro`.
  - `business.legalForm` (`LEGAL_FORMS` enum, required, default `"SRL"`)
    - Legal form label; currently narrative/AI only.
  - `business.region` (enum, required, default `"Lombardia"`)
    - One of the Italian regions; narrative/AI only.
  - `business.regime` (string enum, required, default `"Ordinario"`)
    - `Ordinario` or `Forfettario`; interpreted with regime notes in §4.
  - `business.vatStatus` (boolean, required, default `true`)
    - VAT registered or not; affects narrative and future VAT handling.
  - `business.startYear` (number, required, default `currentYear`)
    - Fiscal start year for the model.
  - `business.startMonth` (number 1–12, required, default `1`)
    - First month of projections.
  - `business.projectionHorizon` (number, required, default `3`)
    - Years of projection (3 or 5 in current UI).
  - `business.currency` (string, required, default `"EUR"`, read‑only in UI)
  - `business.atecoCode` (string, optional, default `""`)
  - `business.initialCash` (number, required, default `25000`)
  - `business.vatSettlementFrequency` (enum, required, default `"monthly"`)
    - `"monthly"` or `"quarterly"`.
  - `business.monthlyTaxBooking` (boolean, optional, default `false`)
    - Mirrors `taxes.paymentTiming` in an older version; kept for compatibility.

#### 6.2 Step 1 – Setup Scenari (`scenarios` collection)

- **Fields**
  - `scenarios` (record of `ScenarioData`, at least one key–value pair)
    - Each `ScenarioData` has:
      - `name` (string, required).
      - `revenueStreams: RevenueStream[]` (can be empty at this step).
      - `purchases: CostItem[]`.
      - `costs: CostItem[]`.
      - `personnel: PersonnelItem[]`.
      - `capex: CapexItem[]`.
  - `activeScenarioId` (string key into `scenarios`, required).

#### 6.3 Step 2 – Modello Entrate (`ScenarioData.revenueStreams[]`)

- **Fields (per `RevenueStream`)**
  - `id` (string, required, unique per scenario).
  - `name` (string, required).
  - `type` (string, required; free‑form label in current model).
  - `basePrice` (number, required).
  - `growthRate` (number, required; monthly % in this simple model).
  - `churnRate` (number, required; monthly %, can be 0 for non‑subscription).
  - `vatRate` (number, required; %).
  - `paymentTerms: PaymentTerms` (required).
    - `p0`, `p30`, `p60`, `p90` (numbers; % each; sum should be 100 but not enforced yet).

#### 6.4 Step 3 – Acquisti & Costi Variabili (`ScenarioData.purchases[]`)

- **Fields (per `CostItem` in `purchases`)**
  - `id` (string, required).
  - `name` (string, required).
  - `amount` (number, required).
  - `type` (enum, required) – `"fixed" | "variable" | "purchase"`; for purchases it is typically `"purchase"`.
  - `frequency` (enum, required) – `"monthly" | "one-time"`.
  - `occurrenceMonth` (number 1–12, optional; only relevant if `frequency === "one-time"`).
  - `category` (string, required; semantic depends on model).
  - `vatRate` (number, required).
  - `paymentTerms: PaymentTerms` (required).
  - `stockVariation` (number, optional; not currently used heavily).

#### 6.5 Step 4 – Costi Fissi Operativi (`ScenarioData.costs[]`)

- **Fields (per `CostItem` in `costs`)**
  - Same structure as `purchases[]` but `type` typically `"fixed"` or `"variable"`, and `category` describes OPEX area.

#### 6.6 Step 5 – Personale & Payroll (`ScenarioData.personnel[]`)

- **Fields (per `PersonnelItem`)**
  - `id` (string, required).
  - `role` (string, required).
  - `salary` (number, required; annual gross).
  - `count` (number, required; headcount).
  - `startMonth` (number 1–12, required).
  - `has14th` (boolean, required).
  - `inpsRate` (number, required; %).
  - `tfrRate` (number, required; %).

#### 6.7 Step 6 – CAPEX & Ammortamenti (`ScenarioData.capex[]`)

- **Fields (per `CapexItem`)**
  - `id` (string, required).
  - `name` (string, required).
  - `amount` (number, required).
  - `usefulLife` (number, required; years).
  - `depreciationRate` (number, optional; annual %, overrides coefficient).
  - `purchaseMonth` (number 1–12, required).
  - `category` (string, optional; used more strongly in extended types).
  - `atecoCode` (string, optional).

#### 6.8 Step 7 – Capitale Circolante (`business` + `ScenarioData` terms)

- **Fields**
  - At `business` level (optional/extended):
    - `business.workingCapital.ar.defaultPaymentTerms` (`PaymentTerms`).
    - `business.workingCapital.ar.badDebtAllowance` (number, optional; %).
    - `business.workingCapital.ap.defaultPaymentTerms` (`PaymentTerms`).
    - `business.workingCapital.inventory.enabled` (boolean).
    - `business.workingCapital.inventory.model` (`"none" | "simple"`).
    - `business.workingCapital.inventory.stockDays` (number, optional).
    - `business.workingCapital.inventory.inventoryPercentOfCOGS` (number, optional; %).
    - `business.workingCapital.vat.settlement` (`"monthly" | "quarterly"`).
    - `business.workingCapital.vat.paymentDelay` (number; months).
    - `business.workingCapital.vat.creditCarryForward` (boolean).
  - At `ScenarioData` level (simplified UI behaviour):
    - The step primarily bulk‑edits `paymentTerms` on revenue streams and purchases/costs, plus `business.inventoryDays` and `business.inventoryPercentOfCOGS`.

#### 6.9 Step 8 – Finanziamenti & Equity (`business.equity`, `business.loans`, `business.grants`)

- **Fields**
  - `business.equity.initialInjection` (number, required).
  - `business.equity.injectionDate` (number; month).
  - `business.equity.additionalInjections[]` (optional, amount + month).
  - `business.equity.shareCapital` (number, optional).
  - `business.equity.sharePremium` (number, optional).
  - `business.loans[]` (array, optional):
    - `id`, `name`, `principal`, `startMonth`, `term`, `interestRate`, `repaymentType`, `fees?`.
  - `business.grants[]` (array, optional):
    - `id`, `name`, `amount`, `month`, `accountingTreatment`.

#### 6.10 Step 9 – Tasse & Voci Statutarie (`business.taxes`)

- **Fields**
  - `business.taxes.ires` or `business.taxes.iresRate` (number; %; required conceptually).
  - `business.taxes.irap` or `business.taxes.irapRate` (number; %).
  - `business.taxes.lossCarryForward` (boolean).
  - `business.taxes.paymentTiming` (`"monthly-accrual" | "annual-settlement"`).

#### 6.11 Step 10 – Riclassificazione & Mapping

- **Fields**
  - Currently no additional user‑editable fields; this step is descriptive and prepares for Excel mapping logic.

#### 6.12 Step 11 – Revisione & Export (pre‑engine review)

- **Fields**
  - No new data model fields; this step surfaces counts and summaries derived from `business` and `scenarios`.

---

### 7. Per‑operating‑model field semantics and priorities

For each step, we now define how the **same fields** should be interpreted for each `businessModel`. Labels:
- **Critical**: must be set thoughtfully; bad values make the model misleading.
- **Recommended**: useful and usually non‑default, but not fatal if approximate.
- **Low priority**: can stay default/generic for that operating model.

To keep this readable, some operating models share the same rules where they are effectively identical; names are always explicit.

#### 7.1 Step 0 – Identity fields by operating model

- **SaaS, Marketplace**
  - `business.businessModel`: **Critical** – must be `SaaS` or `Marketplace`.
  - `business.legalForm`: **Recommended** – `SRL` or `Startup Innovativa`.
  - `business.regime`: **Critical** – usually `Ordinario`; `Forfettario` only for very small solo projects.
  - `business.initialCash`: **Critical** – sum of equity + founder loans + cash on hand.
  - `business.region`, `industry`, `atecoCode`: **Recommended** – used by narrative/AI.
- **Ecommerce, Retail**
  - `business.businessModel`: **Critical** – `Ecommerce` or `Retail`.
  - `business.regime`: **Critical** – can start `Forfettario` for micro‑business, but expect move to `Ordinario`.
  - `business.initialCash`: **Critical** – must cover initial stock + fit‑out + marketing runway.
  - `vatStatus`, `vatSettlementFrequency`: **Critical** – VAT always on; monthly vs quarterly depends on size.
- **Servizi**
  - `business.businessModel`: `Servizi` (**Critical**).
  - `legalForm`: `Ditta Individuale` or `SRL` (**Recommended**).
  - `regime`: `Forfettario` possible early (**Critical** to mark); if so, costs become mainly managerial.
- **Manifattura, Hardware+SW**
  - `business.businessModel`: `Manifattura` or `Hardware+SW` (**Critical**).
  - `legalForm`: `SRL`/`SPA` (**Recommended**).
  - `regime`: `Ordinario` (**Critical**).
  - `initialCash`: **Critical** – must be large enough for heavy CAPEX + inventory.
- **Ristorante**
  - `business.businessModel`: `Ristorante` (**Critical**).
  - `legalForm`: `SRL`, `SNC` or `Ditta` (**Recommended**).
  - `regime`: `Forfettario` for small; `Ordinario` for larger (**Critical** choice).
  - `region`: **Recommended** – labour costs and grants differ by region.
- **Altro**
  - All identity fields are **Recommended** but none model‑specific; treat as generic SME.

#### 7.2 Step 2 – Revenue fields by operating model

- **Common base**
  - `RevenueStream.name`: **Critical** for clarity in outputs.
  - `basePrice`: **Critical** – interpreted as price per unit/order/month depending on model.
  - `growthRate`: **Critical** – monthly volume/value growth.
  - `churnRate`: **Critical** only for subscription‑like models; set `0` otherwise.
  - `paymentTerms`: **Critical** for cashflow shape.

- **SaaS**
  - Interpretation:
    - Each `RevenueStream` = **subscription tier or recurring service**, sometimes plus a one‑off `Setup` line.
  - Ranges:
    - `growthRate`: typical early 5–15% monthly; later 1–5%.
    - `churnRate`: 3–8% monthly for B2C; 1–5% for B2B.
    - `paymentTerms`: usually `p0 = 100`, others `0`.
  - `type` field:
    - Soft guideline: use values like `"Recurring"` / `"One-time"` / `"Services"`; future hard enums can enforce this.

- **Marketplace**
  - Interpretation:
    - At least one stream is **commission on GMV** (basePrice = % commission × GMV), others may be subscription fees for merchants.
  - Ranges:
    - Commission % (reflected via `basePrice` and units) typically 5–20%.

- **Ecommerce, Retail**
  - Interpretation:
    - Each stream = **sales channel** (online shop, physical store, marketplace) or major product category.
    - `basePrice` = average basket value or average unit price.
    - `churnRate` normally `0`.
  - Ranges:
    - `growthRate`: 1–8% monthly depending on maturity.
    - `paymentTerms`: B2C p0=100; B2B wholesale: mix of p0/p30/p60.

- **Servizi**
  - Interpretation:
    - Streams represent **project types**, **hourly consulting**, and **retainers**.
    - `basePrice` = hourly/day rate, or average project size.
    - `churnRate` = 0 for one‑off projects; for retainers, consider 1–3% monthly.
  - Terms: often `p30`/`p60` heavy; `p0` rarely 100%.

- **Manifattura, Hardware+SW**
  - Interpretation:
    - Streams represent **product lines** (hardware) and, for `Hardware+SW`, at least one recurring **software fee**.
    - `basePrice` = unit selling price for devices; ARPU for SaaS component.
  - Terms: B2B mix 0/30/60 days.

- **Ristorante**
  - Interpretation:
    - Streams represent **channels**: sala, asporto, delivery.
    - `basePrice` = average ticket.
    - `growthRate` approximates occupancy growth and pricing over time.
    - `churnRate` = 0.
  - Terms: p0=100 (cash/card).

- **Altro**
  - Interpretation: user chooses whether a stream is subscription, unit, project or hybrid; AI should prompt with generic language; all ranges are conservative.

#### 7.3 Step 3–4 – Cost and COGS fields by operating model

- **SaaS**
  - `purchases[]`:
    - **Critical**: cloud infra, payment fees, external licenses closely tied to users/traffic.
  - `costs[]`:
    - **Critical**: marketing, general software, admin overhead.

- **Ecommerce, Retail**
  - `purchases[]`:
    - **Critical**: goods for resale, packaging, shipping, marketplace fees.
    - Expected that sum of COGS yields realistic gross margin (e.g. 40–60% for many segments).
  - `costs[]`:
    - Logistics OPEX, marketing, rent, utilities.

- **Servizi**
  - `purchases[]`:
    - Rare (e.g. third‑party tools re‑billed); generally **low priority**.
  - `costs[]`:
    - **Critical**: marketing, generic software, admin; some variable project costs.

- **Manifattura, Hardware+SW**
  - `purchases[]`:
    - **Critical**: raw materials, components, subcontracted production.
  - `costs[]`:
    - Overhead production and SG&A.

- **Ristorante**
  - `purchases[]`:
    - **Critical**: food & beverage buying; aim for 25–35% of F&B revenue.
  - `costs[]`:
    - Other variable costs (packaging, delivery fees) and fixed OPEX.

- **Altro**
  - Split anything clearly volume‑linked into `purchases`, everything else into `costs`.

#### 7.4 Step 5 – Personnel fields by operating model

- **SaaS, Marketplace**
  - `role`: founders, dev, product, sales, CS – **Critical** for story.
  - `salary`: ranges by role/region; AI suggestions should be tailored to tech.
  - `count`: growth of headcount should roughly follow revenue roadmap.

- **Ecommerce, Retail**
  - Mix of warehouse + store staff + manager; ensure total payroll vs revenue is realistic.

- **Servizi**
  - Many billable consultants; **Critical** to check utilisation vs revenue.

- **Manifattura, Hardware+SW**
  - Production line workers, engineers, quality, logistics; labour share in COGS and OPEX significant.

- **Ristorante**
  - Kitchen, waiters, bar; for a given seating capacity and hours, there is a typical staffing pattern.

- **Altro**
  - Generic: ensure the main salary buckets that drive P&L are covered; others can be approximated.

#### 7.5 Step 6 – CAPEX fields by operating model

- **SaaS**
  - CAPEX is typically light (laptops, office fit‑out).
- **Ecommerce, Retail**
  - Store fit‑out, POS, warehouse equipment: **Critical** to include at realistic levels.
- **Servizi**
  - Often low; laptops and office fit‑out only.
- **Manifattura, Hardware+SW**
  - Very high CAPEX (machinery, plants, lab gear): **Critical**.
- **Ristorante**
  - Kitchen equipment and furniture: major initial outlay.
- **Altro**
  - Only include assets with life >1 year; rest should be operating expenses.

#### 7.6 Step 7 – Working capital fields by operating model

- **SaaS, Marketplace**
  - `paymentTerms` on revenue: short, mostly p0.
  - `inventory` settings: normally off; if hardware‑heavy marketplace, treat like ecommerce.
- **Ecommerce, Retail**
  - Inventory knobs (`inventoryDays`, `inventoryPercentOfCOGS`): **Critical**.
  - AR small; AP moderate; VAT timing important.
- **Servizi**
  - No inventory; AR DSO is key (30–60d).
- **Manifattura, Hardware+SW**
  - Both AR and inventory crucial; DSO and DIO often high.
- **Ristorante**
  - Inventory DIO low but non‑zero; AR basically 0; AP 30d.
- **Altro**
  - Conservative defaults; adjust if the business is clearly capital‑intensive.

#### 7.7 Steps 8–9 – Financing and taxes by operating model

- **Financing (Step 8)**
  - SaaS/Marketplace: equity‑heavy; loans mostly runway extension.
  - Ecommerce/Retail/Ristorante: mix of equity and bank loans; grants sometimes.
  - Manifattura/Hardware+SW: heavy loans; grants more common.
  - Servizi/Altro: bootstrapped or small loans; grants less frequent.

- **Taxes (Step 9)**
  - For `regime = Forfettario`, tax fields are **managerial only**; emphasise cash rather than statutory correctness.
  - For `regime = Ordinario`, use realistic IRES/IRAP and timing; more important for capital‑intensive and high‑margin models.

---

### 8. QA checklist view (derived)

This section is a compressed QA version of the above; see earlier “QA checklist” message for more prose. High‑level:

- **Identity**: for each operating model, verify that `businessModel`, `regime`, `initialCash`, and `vat` fields can express realistic setups.
- **Revenue**: for each model, confirm you can:
  - Represent its main revenue mechanism (subscription, order, project, commission, ticket).
  - Set growth/churn/terms in sensible ranges with AI nudges.
- **Costs/COGS**: confirm COGS vs OPEX split is possible and yields believable margins.
- **Personnel & CAPEX**: ensure staffing and investments typical of each model are expressible with existing fields.
- **Working capital**: check AR/AP/inventory knobs are sufficient to model the cash cycle for goods‑heavy models and mostly‑cash models.
- **Financing & taxes**: confirm you can encode equity/loans/grants and rough tax parameters for each operating model + regime.

---

### 9. Design map view (per operating model)

At a high level, a **design map** per operating model is:

- **SaaS**: subscription‑centric – strong focus on Step 2 (MRR structure), Step 5 (product + sales team), Step 8 (equity rounds), with light CAPEX and inventory.
- **Marketplace**: hybrid of SaaS and ecommerce – commission revenue + optional SaaS; low inventory; attention to payment terms and scaling support costs.
- **Ecommerce**: basket/order‑centric – strong in Step 3 (COGS/logistics), Step 7 (inventory), Step 5 (logistics + customer service staff), Step 6 (store/warehouse CAPEX).
- **Retail**: ecommerce plus POS – similar to ecommerce with extra emphasis on store personnel and POS CAPEX.
- **Servizi**: project/hourly‑centric – Step 2 emphasises type of engagements and rates; Step 5 is dominated by billable consultants; Step 7 by AR.
- **Manifattura**: production‑centric – Step 3 (raw materials), Step 6 (heavy CAPEX), Step 7 (AR+inventory) are key, with tax/financing also more important.
- **Hardware+SW**: dual – like Manifattura for devices and like SaaS for recurring SW; both CAPEX and recurring revenue must be present.
- **Ristorante**: service F&B – Step 2 (channels, tickets), Step 3 (food COGS), Step 5 (staffing), Step 7 (short‑cycle inventory) define the logic; CAPEX up front.
- **Altro**: generic – uses the same fields but with more neutral defaults and broader tolerances; good starting point for edge‑case business models.

This specification fixes which fields exist per step and how they should be interpreted per operating model, and can now be used as a stable reference for QA, UX, validation rules, presets, and AI prompt tuning.

