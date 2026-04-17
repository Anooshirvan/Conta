
import { GoogleGenerativeAI } from "@google/generative-ai";

// Use environment variable for AI features
const API_KEY = import.meta.env.VITE_GEMINI_API_KEY;
const IS_DEV = import.meta.env.DEV;

// Initialize the API client
let genAI: any = null;
let model: any = null;

if (API_KEY) {
  try {
    genAI = new GoogleGenerativeAI(API_KEY);
    model = genAI.getGenerativeModel({ model: "gemini-1.5-flash-latest" });
  } catch (e) {
    if (IS_DEV) {
      console.warn("AI Service could not be initialized. AI features will be disabled.", e);
    }
  }
} else if (IS_DEV) {
  console.warn("VITE_GEMINI_API_KEY is missing. AI features will be disabled.");
}


export const AIService = {
  /**
   * Generates contextual advice for the current step in the wizard.
   */
  generateStepAdvice: async (stepName: string, businessData: any, currentScenario: any): Promise<string> => {
    if (!model) return "AI service unavailable. Please check API configuration.";

    try {
      const prompt = `
        You are an expert financial consultant for Italian startups and SMEs.
        The user is currently configuring: "${stepName}".

        Business Context:
        - Industry: ${businessData.industry}
        - Model: ${businessData.businessModel}
        - Region: ${businessData.region}
        - Cash: €${businessData.initialCash}

        Detailed Context (Decisions so far):
        - Revenue Streams: ${JSON.stringify(currentScenario.revenueStreams.map((r: any) => ({ name: r.name, price: r.basePrice, type: r.type })))}
        - Costs: ${JSON.stringify(currentScenario.costs.map((c: any) => ({ name: c.name, amount: c.amount, type: c.type })))}
        - Personnel: ${JSON.stringify(currentScenario.personnel.map((p: any) => ({ role: p.role, count: p.count, salary: p.salary })))}
        - CAPEX: ${JSON.stringify(currentScenario.capex.map((c: any) => ({ name: c.name, amount: c.amount })))}
        - Financials: Loans=${businessData.loans?.length || 0}, Grants=${businessData.grants?.length || 0}

        Provide concise, actionable advice (max 3 sentences) for this specific step ("${stepName}"), taking into account the user's specific choices above.
        Highlight common pitfalls or best practices for an Italian ${businessData.businessModel} company in ${businessData.industry}.
        Keep it professional but encouraging. Do not use markdown.
      `;

      const result = await model.generateContent(prompt);
      const response = await result.response;
      return response.text();
    } catch (error) {
      console.error("AI Advice Error:", error);
      return `Impossibile generare consigli al momento. Errore: ${error instanceof Error ? error.message : String(error)}`;
    }
  },

  /**
   * Suggests a single value for a form field based on context.
   */
  suggestFieldValue: async (fieldName: string, context: string, businessModel: string): Promise<string> => {
    if (!model) return "";

    try {
      const prompt = `
        Act as a data entry assistant for a financial model.
        Task: Suggest a value for the field "${fieldName}".
        Context: The user entered "${context}" (or is related to this).
        Business Model: ${businessModel}.

        Return ONLY the suggested value.
        - If numeric (e.g. tax rate, churn %), return just the number.
        - If text (e.g. category), return the category name.
        - If no good suggestion exists, return an empty string.
      `;

      const result = await model.generateContent(prompt);
      const response = await result.response;
      return response.text().trim();
    } catch (error) {
      console.error("AI Suggestion Error:", error);
      return "";
    }
  },

  /**
   * Analyzes an asset name to suggest category, useful life, and depreciation rate.
   * Specific for Italian "Ammortamento" rules.
   */
  analyzeAsset: async (assetName: string): Promise<{ category: string; usefulLife: number; depreciationRate: number } | null> => {
    if (!model) return null;

    try {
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

      const result = await model.generateContent(prompt);
      const response = await result.response;
      let text = response.text();
      // Clean up markdown code blocks if present
      text = text.replace(/```json/g, '').replace(/```/g, '').trim();

      return JSON.parse(text);
    } catch (error) {
      console.error("AI Asset Analysis Error:", error);
      return null;
    }
  },

  /**
   * Chat interface for general Q&A.
   */
  chatWithAI: async (message: string, history: { role: string; parts: { text: string }[] }[] = []): Promise<string> => {
    if (!model) return "AI service unavailable.";

    try {
        const chat = model.startChat({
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

        const result = await chat.sendMessage(message);
        const response = await result.response;
        return response.text();
    } catch (error) {
        console.error("AI Chat Error:", error);
        return "I'm having trouble connecting to my knowledge base right now.";
    }
  }
};
