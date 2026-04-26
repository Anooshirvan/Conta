
import { GoogleGenerativeAI } from "@google/generative-ai";
import { trackUsage } from "../lib/usage";

// Use environment variable or fallback to the provided key for immediate access
const API_KEY = import.meta.env.VITE_GEMINI_API_KEY || "AIzaSyATADJb6ww22JNwF_RmXYcZaYnaLDFJEgg";
const GROQ_API_KEY = import.meta.env.VITE_GROQ_API_KEY;
const GROQ_MODEL = import.meta.env.VITE_GROQ_MODEL || "llama-3.1-8b-instant";

// Initialize the API client
let genAI: any = null;
let model: any = null;
const GEMINI_MODEL = import.meta.env.VITE_GEMINI_MODEL || "gemini-1.5-flash";
const GEMINI_FALLBACK_MODELS = [GEMINI_MODEL, "gemini-1.5-flash", "gemini-1.5-flash-8b", "gemini-2.0-flash-exp"];
let activeModelName = GEMINI_MODEL;

if (API_KEY) {
  try {
    genAI = new GoogleGenerativeAI(API_KEY);
    model = genAI.getGenerativeModel({ model: GEMINI_MODEL });
    activeModelName = GEMINI_MODEL;
  } catch (e) {
    console.error("Failed to initialize Google Generative AI:", e);
  }
} else {
  console.warn("VITE_GEMINI_API_KEY is missing in .env.local");
}

function isModelNotFoundError(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error);
  return message.includes("is not found") || message.includes("not supported for generateContent") || message.includes("[404");
}

async function generateContentWithFallback(prompt: string): Promise<{ result: any; modelName: string }> {
  if (!genAI && !GROQ_API_KEY) throw new Error("AI service unavailable. Missing Gemini and Groq clients.");

  let lastError: unknown = null;
  const modelsToTry = Array.from(new Set(GEMINI_FALLBACK_MODELS));
  if (genAI) {
    for (const candidateModel of modelsToTry) {
      try {
        const candidate = genAI.getGenerativeModel({ model: candidateModel });
        const result = await candidate.generateContent(prompt);
        model = candidate;
        activeModelName = candidateModel;
        return { result, modelName: candidateModel };
      } catch (error) {
        lastError = error;
        if (!isModelNotFoundError(error)) {
          throw error;
        }
      }
    }
  }

  if (GROQ_API_KEY) {
    const groqText = await callGroqText([{ role: "user", content: prompt }]);
    return {
      result: {
        response: {
          text: () => groqText.text,
          usageMetadata: {
            promptTokenCount: groqText.usage?.prompt_tokens ?? 0,
            candidatesTokenCount: groqText.usage?.completion_tokens ?? 0,
          },
        },
      },
      modelName: `groq:${GROQ_MODEL}`,
    };
  }

  throw lastError ?? new Error("No compatible AI model available for generateContent.");
}

async function callGroqText(messages: Array<{ role: "system" | "user" | "assistant"; content: string }>): Promise<{ text: string; usage?: any }> {
  if (!GROQ_API_KEY) throw new Error("Groq API key missing.");
  const response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${GROQ_API_KEY}`,
    },
    body: JSON.stringify({
      model: GROQ_MODEL,
      messages,
      temperature: 0.3,
    }),
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Groq API error (${response.status}): ${errorText}`);
  }

  const data = await response.json();
  const text = data?.choices?.[0]?.message?.content ?? "";
  return { text, usage: data?.usage };
}


export const AIService = {
  resolveProjectId: (context: any): string => {
    if (context?.projectId) return context.projectId;
    if (context?.businessData?.id) return context.businessData.id;
    if (context?.businessData?.name && context?.businessData?.startYear) {
      const startMonth = context?.businessData?.startMonth ?? 1;
      return `${context.businessData.name}_${context.businessData.startYear}_${startMonth}`;
    }
    return "unknown_project";
  },
  /**
   * Generates contextual advice for the current step in the wizard.
   */
  generateStepAdvice: async (stepName: string, businessData: any, currentScenario: any, tracking?: { projectId?: string; userId?: string; stepNumber?: number; businessModel?: string }): Promise<string> => {
    if (!model) return "AI service unavailable. Please check API configuration.";

    // Derive a compact, structured description of the step's goal that mirrors docs/operating-model-journeys.md
    const normalizedStep = stepName.toLowerCase();
    let stepGoal = "";
    if (normalizedStep.includes("identità")) {
      stepGoal = "definire il frame aziendale (modello operativo, forma giuridica, regime fiscale, regione, liquidità iniziale).";
    } else if (normalizedStep.includes("setup scenari")) {
      stepGoal = "impostare uno scenario base e alcune varianti (conservative / aggressive) sotto lo stesso frame aziendale.";
    } else if (normalizedStep.includes("modello entrate") || normalizedStep.includes("ricavi")) {
      if (businessData.businessModel === "SaaS" || businessData.businessModel === "Marketplace") {
        stepGoal = "modellare ricavi ricorrenti (MRR) e fee una tantum tipiche di un business SaaS/Marketplace.";
      } else if (businessData.businessModel === "Ecommerce" || businessData.businessModel === "Retail") {
        stepGoal = "modellare volumi d'ordine, ticket medio e ricavi per canale (online, negozio, marketplace).";
      } else if (businessData.businessModel === "Servizi") {
        stepGoal = "definire progetti e ore fatturabili per un business di servizi professionali.";
      } else if (businessData.businessModel === "Manifattura" || businessData.businessModel === "Hardware+SW") {
        stepGoal = "descrivere ricavi per linea prodotto hardware/software o produzione.";
      } else if (businessData.businessModel === "Ristorante") {
        stepGoal = "impostare ricavi per sala, asporto e delivery, con ticket medio realistico.";
      } else {
        stepGoal = "definire 1-3 stream di ricavo principali in modo semplice e chiaro.";
      }
    } else if (normalizedStep.includes("acquisti") || normalizedStep.includes("variabili")) {
      if (["Ecommerce", "Retail", "Manifattura", "Hardware+SW"].includes(businessData.businessModel)) {
        stepGoal = "modellare COGS, logistica e altri costi direttamente legati ai volumi di vendita.";
      } else if (businessData.businessModel === "Ristorante") {
        stepGoal = "impostare food cost e altri costi variabili di servizio.";
      } else {
        stepGoal = "inserire i costi variabili che crescono con i ricavi.";
      }
    } else if (normalizedStep.includes("costi fissi")) {
      stepGoal = "mappare affitti, software, consulenze e altre spese operative ricorrenti.";
    } else if (normalizedStep.includes("personale")) {
      stepGoal = "definire il team (ruoli, RAL, mesi di ingresso) e il relativo costo del lavoro.";
    } else if (normalizedStep.includes("capex")) {
      stepGoal = "inserire investimenti pluriennali (hardware, arredi, impianti, ecc.) e stimare ammortamenti.";
    } else if (normalizedStep.includes("capitale circolante")) {
      if (["Ecommerce", "Retail", "Manifattura", "Hardware+SW"].includes(businessData.businessModel)) {
        stepGoal = "regolare termini di incasso/pagamento e giorni di magazzino per riflettere il ciclo operativo reale.";
      } else {
        stepGoal = "impostare termini di incasso clienti e pagamento fornitori, con eventuale magazzino minimo.";
      }
    } else if (normalizedStep.includes("finanziamenti")) {
      stepGoal = "definire capitale sociale, prestiti e contributi/grant a supporto del piano.";
    } else if (normalizedStep.includes("tasse")) {
      if (businessData.regime === "Forfettario") {
        stepGoal = "impostare un quadro semplificato delle imposte, tenendo conto del regime forfettario.";
      } else {
        stepGoal = "impostare aliquote IRES/IRAP e timing pagamenti in regime ordinario.";
      }
    } else if (normalizedStep.includes("riclassificazione")) {
      stepGoal = "verificare come i dati verranno mappati nei template Excel professionali.";
    } else if (normalizedStep.includes("revisione")) {
      stepGoal = "fare un controllo finale di coerenza prima di generare il modello completo.";
    }

    try {
      const start = Date.now();
      const prompt = `
        You are an expert financial consultant for Italian startups and SMEs.
        The user is currently configuring: "${stepName}".

        Business Context:
        - Industry: ${businessData.industry}
        - Model: ${businessData.businessModel}
        - Region: ${businessData.region}
        - Cash: €${businessData.initialCash}
        - Legal form: ${businessData.legalForm}
        - Tax regime: ${businessData.regime}

        High-level goal of this step:
        - In this wizard, this step is mainly used to ${stepGoal || "avanzare nel setup del modello finanziario in modo ordinato."}

        Detailed Context (Decisions so far):
        - Revenue Streams: ${JSON.stringify(currentScenario.revenueStreams.map((r: any) => ({ name: r.name, price: r.basePrice, type: r.type })))}
        - Costs: ${JSON.stringify(currentScenario.costs.map((c: any) => ({ name: c.name, amount: c.amount, type: c.type })))}
        - Personnel: ${JSON.stringify(currentScenario.personnel.map((p: any) => ({ role: p.role, count: p.count, salary: p.salary })))}
        - CAPEX: ${JSON.stringify(currentScenario.capex.map((c: any) => ({ name: c.name, amount: c.amount })))}
        - Financials: Loans=${businessData.loans?.length || 0}, Grants=${businessData.grants?.length || 0}

        Provide concise, actionable advice (max 3 sentences) for this specific step ("${stepName}"), taking into account:
        - the step goal described above,
        - the operating model (${businessData.businessModel}),
        - and the user's specific choices.

        Highlight 1–2 common pitfalls or best practices for an Italian ${businessData.businessModel} company in ${businessData.industry}.
        Keep it professional but encouraging. Do not use markdown.
      `;

      const { result, modelName } = await generateContentWithFallback(prompt);
      const response = await result.response;
      const usage = (result as any)?.response?.usageMetadata ?? (response as any)?.usageMetadata;
      const tokens = (usage?.promptTokenCount ?? 0) + (usage?.candidatesTokenCount ?? usage?.outputTokenCount ?? 0);
      trackUsage('ai_advisor_step', {
        projectId: AIService.resolveProjectId({ projectId: tracking?.projectId, businessData }),
        userId: tracking?.userId,
        stepNumber: tracking?.stepNumber,
        businessModel: businessData?.businessModel,
        tokensUsed: tokens || undefined,
        modelUsed: modelName,
        durationMs: Date.now() - start,
        success: true,
      });
      return response.text();
    } catch (error) {
      trackUsage('ai_advisor_step', {
        projectId: AIService.resolveProjectId({ projectId: tracking?.projectId, businessData }),
        userId: tracking?.userId,
        stepNumber: tracking?.stepNumber,
        businessModel: businessData?.businessModel,
        durationMs: 0,
        success: false,
        errorType: error instanceof Error ? error.message : String(error),
      });
      console.error("AI Advice Error:", error);
      return `Impossibile generare consigli al momento. Errore: ${error instanceof Error ? error.message : String(error)}`;
    }
  },

  /**
   * Suggests a single value for a form field based on context.
   */
  suggestFieldValue: async (fieldName: string, context: string, businessModel: string, tracking?: { projectId?: string; userId?: string; stepNumber?: number }): Promise<string> => {
    if (!model) return "";

    // Provide a bit of model-aware guidance in the prompt so the suggestion aligns with the journeys.
    let modelHint = "";
    if (businessModel === "SaaS" || businessModel === "Marketplace") {
      modelHint = "For SaaS/Marketplace, typical monthly churn is 3-8%, gross margins are high, and AR terms are often very short.";
    } else if (businessModel === "Ecommerce" || businessModel === "Retail") {
      modelHint = "For Ecommerce/Retail, COGS as % of revenue and inventory days are key; card payments are usually collected immediately.";
    } else if (businessModel === "Servizi") {
      modelHint = "For professional services, payment terms of 30-60 days and utilization of staff are important.";
    } else if (businessModel === "Manifattura" || businessModel === "Hardware+SW") {
      modelHint = "For manufacturing/hardware, inventory days, supplier payment terms and CAPEX intensity are key.";
    } else if (businessModel === "Ristorante") {
      modelHint = "For restaurants, food cost is often 25-35% of revenue and most payments are collected immediately.";
    }

    try {
      const start = Date.now();
      const prompt = `
        Act as a data entry assistant for a financial model.
        Task: Suggest a value for the field "${fieldName}".
        Context: The user entered "${context}" (or is related to this).
        Business Model: ${businessModel}.

        Domain hint:
        ${modelHint}

        Return ONLY the suggested value.
        - If numeric (e.g. tax rate, churn %), return just the number.
        - If text (e.g. category), return the category name.
        - If no good suggestion exists, return an empty string.
      `;

      const { result, modelName } = await generateContentWithFallback(prompt);
      const response = await result.response;
      const usage = (result as any)?.response?.usageMetadata ?? (response as any)?.usageMetadata;
      const tokens = (usage?.promptTokenCount ?? 0) + (usage?.candidatesTokenCount ?? usage?.outputTokenCount ?? 0);
      trackUsage('ai_field_suggestion', {
        projectId: AIService.resolveProjectId({ projectId: tracking?.projectId }),
        userId: tracking?.userId,
        stepNumber: tracking?.stepNumber,
        businessModel,
        tokensUsed: tokens || undefined,
        modelUsed: modelName,
        durationMs: Date.now() - start,
        success: true,
      });
      return response.text().trim();
    } catch (error) {
      trackUsage('ai_field_suggestion', {
        projectId: AIService.resolveProjectId({ projectId: tracking?.projectId }),
        userId: tracking?.userId,
        stepNumber: tracking?.stepNumber,
        businessModel,
        success: false,
        durationMs: 0,
        errorType: error instanceof Error ? error.message : String(error),
      });
      console.error("AI Suggestion Error:", error);
      return "";
    }
  },

  /**
   * Analyzes an asset name to suggest category, useful life, and depreciation rate.
   * Specific for Italian "Ammortamento" rules.
   */
  analyzeAsset: async (assetName: string, tracking?: { projectId?: string; userId?: string; stepNumber?: number; businessModel?: string }): Promise<{ category: string; usefulLife: number; depreciationRate: number } | null> => {
    if (!model) return null;

    try {
      const start = Date.now();
      const prompt = `
        Analyze the asset "${assetName}" for an Italian company's balance sheet.
        Determine:
        1. Category (Hardware, Software, Arredamento, Impianti, Automezzi, etc.)
        2. Useful Life (years) based on standard durability.
        3. Depreciation Rate (%) based on Italian Ministerial Coefficients (Coefficienti di Ammortamento).

        Return a valid JSON object:
        {
          "category": "string",
          "usefulLife": number,
          "depreciationRate": number
        }
        No markdown, just the JSON.
      `;

      const { result, modelName } = await generateContentWithFallback(prompt);
      const response = await result.response;
      const usage = (result as any)?.response?.usageMetadata ?? (response as any)?.usageMetadata;
      const tokens = (usage?.promptTokenCount ?? 0) + (usage?.candidatesTokenCount ?? usage?.outputTokenCount ?? 0);
      trackUsage('ai_field_suggestion', {
        projectId: AIService.resolveProjectId({ projectId: tracking?.projectId }),
        userId: tracking?.userId,
        stepNumber: tracking?.stepNumber,
        businessModel: tracking?.businessModel,
        tokensUsed: tokens || undefined,
        modelUsed: modelName,
        durationMs: Date.now() - start,
        success: true,
      });
      let text = response.text();
      // Clean up markdown code blocks if present
      text = text.replace(/```json/g, '').replace(/```/g, '').trim();

      return JSON.parse(text);
    } catch (error) {
      trackUsage('ai_field_suggestion', {
        projectId: AIService.resolveProjectId({ projectId: tracking?.projectId }),
        userId: tracking?.userId,
        stepNumber: tracking?.stepNumber,
        businessModel: tracking?.businessModel,
        success: false,
        durationMs: 0,
        errorType: error instanceof Error ? error.message : String(error),
      });
      console.error("AI Asset Analysis Error:", error);
      return null;
    }
  },

  /**
   * Chat interface for general Q&A.
   */
  chatWithAI: async (message: string, history: { role: string; parts: { text: string }[] }[] = [], tracking?: { projectId?: string; userId?: string; stepNumber?: number; businessModel?: string }): Promise<string> => {
    if (!model && !GROQ_API_KEY) return "AI service unavailable.";

    try {
        const start = Date.now();
        let result: any = null;
        let modelNameUsed = activeModelName;
        let lastError: unknown = null;
        if (genAI) {
          for (const candidateModel of Array.from(new Set(GEMINI_FALLBACK_MODELS))) {
            try {
              const candidate = genAI.getGenerativeModel({ model: candidateModel });
              const chat = candidate.startChat({
                history: [
                  {
                    role: "user",
                    parts: [{ text: "You are 'Contabile AI', a smart financial assistant for Italian businesses. Help with business plans, taxes (IRES/IRAP), VAT (IVA), and Excel modeling. Be concise." }],
                  },
                  {
                    role: "model",
                    parts: [{ text: "Understood. I am Contabile AI, ready to assist with Italian financial planning." }],
                  },
                  ...history
                ],
              });
              result = await chat.sendMessage(message);
              model = candidate;
              activeModelName = candidateModel;
              modelNameUsed = candidateModel;
              break;
            } catch (error) {
              lastError = error;
              if (!isModelNotFoundError(error)) {
                throw error;
              }
            }
          }
        }
        let response: any = null;
        let usage: any = null;
        if (!result) {
          if (!GROQ_API_KEY) throw (lastError ?? new Error("No compatible Gemini model available for chat."));
          const groqResponse = await callGroqText([
            {
              role: "system",
              content: "You are 'Contabile AI', a smart financial assistant for Italian businesses. Help with business plans, taxes (IRES/IRAP), VAT (IVA), and Excel modeling. Be concise.",
            },
            ...history.map((h: any) => ({
              role: h.role === "model" ? "assistant" : "user",
              content: h.parts?.[0]?.text ?? "",
            })),
            { role: "user", content: message },
          ]);
          modelNameUsed = `groq:${GROQ_MODEL}`;
          response = { text: () => groqResponse.text };
          usage = {
            promptTokenCount: groqResponse.usage?.prompt_tokens ?? 0,
            candidatesTokenCount: groqResponse.usage?.completion_tokens ?? 0,
          };
        } else {
          response = await result.response;
          usage = (result as any)?.response?.usageMetadata ?? (response as any)?.usageMetadata;
        }
        const tokens = (usage?.promptTokenCount ?? 0) + (usage?.candidatesTokenCount ?? usage?.completionTokenCount ?? usage?.outputTokenCount ?? 0);
        trackUsage('ai_advisor_step', {
          projectId: AIService.resolveProjectId({ projectId: tracking?.projectId }),
          userId: tracking?.userId,
          stepNumber: tracking?.stepNumber,
          businessModel: tracking?.businessModel,
          tokensUsed: tokens || undefined,
          modelUsed: modelNameUsed,
          durationMs: Date.now() - start,
          success: true,
        });
        return response.text();
    } catch (error) {
        trackUsage('ai_advisor_step', {
          projectId: AIService.resolveProjectId({ projectId: tracking?.projectId }),
          userId: tracking?.userId,
          stepNumber: tracking?.stepNumber,
          businessModel: tracking?.businessModel,
          success: false,
          durationMs: 0,
          errorType: error instanceof Error ? error.message : String(error),
        });
        console.error("AI Chat Error:", error);
        return "Impossibile contattare il servizio AI in questo momento. Riprova tra poco.";
    }
  }
};
