# Operating Models User Journey

This document outlines the detailed user journey for each of the 9 supported operating models in the Contabile Advisor application. The application consists of a 12-step wizard designed to capture the specific financial and operational nuances of different business types.

## The 12 Steps

1.  **Identità Aziendale & Impostazioni Contabili:** Basic company info, legal form, region, and macro settings.
2.  **Setup Scenari:** Scenario management (Base, Pessimistic, Optimistic).
3.  **Configurazione Ricavi (Modello Entrate):** Revenue streams, pricing, growth, churn, and payment terms.
4.  **Acquisti & Costi Variabili:** Direct costs (COGS), inventory purchases, and frequency.
5.  **Costi Fissi Operativi:** OPEX, recurring overheads.
6.  **Personale & Payroll:** HR planning, roles, RAL, and timing.
7.  **CAPEX & Ammortamenti:** Capital expenditures, useful life, and depreciation rates.
8.  **Capitale Circolante:** Working capital (AR, AP, Inventory days).
9.  **Finanziamenti & Equity:** Capital injections, loans, and grants.
10. **Tasse & Voci Statutarie:** Corporate tax rates (IRES, IRAP) and loss carry forward.
11. **Riclassificazione & Mapping:** Review of expected outputs.
12. **Revisione Finale:** Summary view before generating the financial model.

---

## 1. SaaS (Software as a Service)

*   **Focus:** Recurring revenue, customer acquisition cost (CAC), churn, server/cloud costs, and high initial development costs (CAPEX or OPEX).
*   **Step 1 (Identità):** High likelihood of "Startup Innovativa" or "SRL".
*   **Step 3 (Ricavi):** Needs multiple recurring revenue streams (Tiers: Basic, Pro, Enterprise). Churn rate is critical. Payment terms are usually 100% immediate (Mese 0).
*   **Step 4 (Acquisti/Variabili):** Server hosting (AWS/GCP), API usage, payment gateway fees (Stripe). Usually scales with users.
*   **Step 5 (Costi Fissi):** Software subscriptions (GitHub, Jira, Slack), marketing/ads, legal/accounting.
*   **Step 6 (Personale):** Heavy focus on Developers, QA, Product Managers, and Sales/Marketing.
*   **Step 7 (CAPEX):** Laptops/equipment for staff. Capitalized software development costs (if applicable).
*   **Step 8 (Circolante):** Very low AR (mostly prepaid), low AP, zero inventory.

## 2. Ecommerce

*   **Focus:** Inventory management, shipping, payment fees, marketing spend, and seasonality.
*   **Step 1 (Identità):** "SRL" or "Ditta Individuale".
*   **Step 3 (Ricavi):** Average Order Value (AOV) based streams or specific product categories. Payment is immediate.
*   **Step 4 (Acquisti/Variabili):** Product purchasing (COGS), shipping/logistics, packaging, payment fees. High frequency.
*   **Step 5 (Costi Fissi):** Platform fees (Shopify), warehouse rent, digital marketing agency, customer support tools.
*   **Step 6 (Personale):** Warehouse staff, customer service, marketing specialists.
*   **Step 7 (CAPEX):** Warehouse equipment, racking, specialized computers.
*   **Step 8 (Circolante):** Critical. Inventory days (DIO) are high. AP (supplier terms) are key to cash flow. AR is usually zero (B2C) or low (B2B).

## 3. Servizi (Professional Services / Agency)

*   **Focus:** Billable hours, utilization rate, personnel costs, and project-based revenue.
*   **Step 1 (Identità):** "SRL", "SNC", or "Ditta Individuale".
*   **Step 3 (Ricavi):** Retainers (recurring) or one-off projects. High AR (payment terms often 30, 60, or 90 days).
*   **Step 4 (Acquisti/Variabili):** Freelancers/subcontractors, specific project expenses (travel).
*   **Step 5 (Costi Fissi):** Office rent, utilities, software (Adobe, Figma, CRM), insurance.
*   **Step 6 (Personale):** The largest expense. Consultants, designers, account managers. Need to plan capacity carefully.
*   **Step 7 (CAPEX):** Office furniture, IT equipment.
*   **Step 8 (Circolante):** High AR (client payment delays). Low AP. Zero inventory.

## 4. Manifattura (Manufacturing)

*   **Focus:** Machinery, raw materials, direct labor, overhead, and complex inventory (raw, WIP, finished).
*   **Step 1 (Identità):** "SRL", "SPA". Capital intensive.
*   **Step 3 (Ricavi):** Wholesale contracts, B2B sales. Long payment terms (60-90+ days).
*   **Step 4 (Acquisti/Variabili):** Raw materials, packaging, direct energy costs, freight-in.
*   **Step 5 (Costi Fissi):** Factory rent, indirect labor, plant maintenance, insurance.
*   **Step 6 (Personale):** Factory workers (blue-collar, shift work), production managers, QA.
*   **Step 7 (CAPEX):** Very high. Heavy machinery, production lines, vehicles. Depreciation schedules are critical.
*   **Step 8 (Circolante):** Extremely critical. High inventory (all stages). High AR (B2B terms). Needs strong AP negotiation.

## 5. Ristorante (Restaurant / F&B)

*   **Focus:** Food/beverage costs (COGS), labor, rent, and high initial fit-out costs.
*   **Step 1 (Identità):** "SRL", "SNC", or "SAS".
*   **Step 3 (Ricavi):** Food sales, beverage sales. Driven by covers/day and average spend. 100% immediate payment.
*   **Step 4 (Acquisti/Variabili):** Food ingredients, alcohol/beverages, disposable packaging (takeout), delivery app commissions (Glovo/Deliveroo).
*   **Step 5 (Costi Fissi):** High rent (location is key), utilities (gas/electricity), licenses, marketing.
*   **Step 6 (Personale):** Chefs, waitstaff, management. High turnover, often mix of full-time and part-time.
*   **Step 7 (CAPEX):** High initial. Kitchen equipment, furniture, interior design, POS systems.
*   **Step 8 (Circolante):** Low AR. Low inventory (perishable). AP (food suppliers) might be 30 days, providing some cash flow buffer.

## 6. Marketplace

*   **Focus:** GMV (Gross Merchandise Value), take rate (commission), two-sided customer acquisition (buyers & sellers).
*   **Step 1 (Identità):** "Startup Innovativa" or "SRL".
*   **Step 3 (Ricavi):** Commission fees on transactions, subscription fees for sellers, advertising revenue.
*   **Step 4 (Acquisti/Variabili):** Payment processing (often on the full GMV), server costs, background checks.
*   **Step 5 (Costi Fissi):** Heavy marketing on both sides (chicken-and-egg problem), software tools, legal (compliance).
*   **Step 6 (Personale):** Developers, Account Managers (for sellers), Customer Support, Marketing.
*   **Step 7 (CAPEX):** IT equipment. Capitalized dev costs.
*   **Step 8 (Circolante):** Depends on money flow. If they hold funds, AP to sellers is high. If direct, very low AR/AP.

## 7. Hardware + SW (IoT / Connected Devices)

*   **Focus:** Upfront hardware cost (low margin) combined with recurring software subscription (high margin).
*   **Step 1 (Identità):** "Startup Innovativa" or "SRL".
*   **Step 3 (Ricavi):** Two distinct streams: Hardware sales (one-off) and Software subscriptions (recurring).
*   **Step 4 (Acquisti/Variabili):** Manufacturing costs for hardware (COGS), shipping, cloud hosting for SW.
*   **Step 5 (Costi Fissi):** R&D facilities, software tools, marketing, patents/IP.
*   **Step 6 (Personale):** Hardware engineers, software developers, supply chain managers.
*   **Step 7 (CAPEX):** Testing equipment, molds/tooling for manufacturing, IT equipment.
*   **Step 8 (Circolante):** Complex. Needs inventory for hardware. Payment terms vary (immediate for B2C, delayed for B2B).

## 8. Retail (Physical Store)

*   **Focus:** Foot traffic, inventory turnover, rent, and seasonality.
*   **Step 1 (Identità):** "SRL" or "SNC".
*   **Step 3 (Ricavi):** In-store sales. Highly dependent on location and season. Immediate payment.
*   **Step 4 (Acquisti/Variabili):** Wholesale inventory purchases, shopping bags, merchant fees.
*   **Step 5 (Costi Fissi):** High store rent, utilities, visual merchandising, local marketing.
*   **Step 6 (Personale):** Store managers, sales associates (often shift-based).
*   **Step 7 (CAPEX):** Store fit-out, shelving, POS systems, security equipment.
*   **Step 8 (Circolante):** High inventory holding. Zero AR. AP depends on supplier relationships.

## 9. Altro (Other / Custom)

*   **Focus:** Flexibility to adapt to niche models (e.g., franchises, non-profits, holding companies).
*   **Steps 1-12:** The user needs maximum flexibility. The wizard should not force assumptions (e.g., not assuming 0 AR like in SaaS, or high inventory like in Retail). The AI Advisor plays a crucial role here in guiding the user based on their specific text inputs.
