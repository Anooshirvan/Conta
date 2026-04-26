
import React, { useState, useEffect, useRef } from 'react';
import {
  Send, Sparkles, Loader2, MessageSquare, AlertTriangle, X, ChevronRight
} from 'lucide-react';
import { AIService } from '../services/ai';

interface AIAdvisorPanelProps {
  step: number;
  stepName: string;
  businessData: any;
  currentScenario: any;
  onClose?: () => void;
}

interface ChatMessage {
  role: 'user' | 'ai';
  text: string;
  timestamp: Date;
}

export const AIAdvisorPanel: React.FC<AIAdvisorPanelProps> = ({
  step,
  stepName,
  businessData,
  currentScenario,
  onClose
}) => {
  const [activeTab, setActiveTab] = useState<'advice' | 'chat'>('advice');
  const [advice, setAdvice] = useState<string>("");
  const [loadingAdvice, setLoadingAdvice] = useState(false);

  // Chat state
  const [messages, setMessages] = useState<ChatMessage[]>([
    { role: 'ai', text: 'Ciao! Sono il tuo assistente Contabile AI. Chiedimi pure qualsiasi cosa su questo passaggio.', timestamp: new Date() }
  ]);
  const [input, setInput] = useState("");
  const [loadingChat, setLoadingChat] = useState(false);
  const chatEndRef = useRef<HTMLDivElement>(null);

  // Generate advice when step changes
  useEffect(() => {
    const fetchAdvice = async () => {
      setLoadingAdvice(true);
      try {
        const result = await AIService.generateStepAdvice(stepName, businessData, currentScenario, {
          projectId: businessData?.id,
          stepNumber: step,
          businessModel: businessData?.businessModel,
        });
        setAdvice(result);
      } catch (error) {
        setAdvice("Non sono riuscito a generare consigli al momento.");
      } finally {
        setLoadingAdvice(false);
      }
    };

    fetchAdvice();
  }, [step, stepName]); // Re-run when step changes

  // Auto-scroll chat
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, activeTab]);

  const handleSendMessage = async () => {
    if (!input.trim()) return;

    const userMsg: ChatMessage = { role: 'user', text: input, timestamp: new Date() };
    setMessages(prev => [...prev, userMsg]);
    setInput("");
    setLoadingChat(true);

    try {
      // Convert chat history to AI format
      const history = messages.map(m => ({
        role: m.role === 'user' ? 'user' : 'model',
        parts: [{ text: m.text }]
      }));

      // Add context about current step
      const contextMsg = `[User is currently at step: ${stepName}. Business: ${businessData.name} (${businessData.industry})] ${input}`;

      const response = await AIService.chatWithAI(contextMsg, history, {
        projectId: businessData?.id,
        stepNumber: step,
        businessModel: businessData?.businessModel,
      });

      setMessages(prev => [...prev, { role: 'ai', text: response, timestamp: new Date() }]);
    } catch (error) {
      setMessages(prev => [...prev, { role: 'ai', text: "Scusa, ho avuto un problema di connessione. Riprova.", timestamp: new Date() }]);
    } finally {
      setLoadingChat(false);
    }
  };

  return (
    <div className="bg-white border border-stone-100 rounded-[2.5rem] shadow-conta sticky top-32 overflow-hidden flex flex-col h-[600px] transition-all duration-500">

      {/* Header */}
      <div className="bg-conta-coffee p-6 flex justify-between items-center shrink-0">
        <div className="flex items-center space-x-3">
          <div className="w-10 h-10 p-2 bg-gradient-to-br from-conta-gold to-amber-600 rounded-xl flex items-center justify-center shadow-lg shadow-conta-gold/20">
             <Sparkles className="text-white" size={20} />
          </div>
          <div>
            <h3 className="font-black text-white text-xs uppercase tracking-[0.2em]">Contabile AI</h3>
            <p className="text-[10px] text-white/60 font-medium">Advisor Finanziario</p>
          </div>
        </div>
        {onClose && (
            <button onClick={onClose} className="text-white/40 hover:text-white transition-colors">
                <X size={18} />
            </button>
        )}
      </div>

      {/* Tabs */}
      <div className="flex border-b border-stone-100 shrink-0">
        <button
          onClick={() => setActiveTab('advice')}
          className={`flex-1 py-4 text-xs font-black uppercase tracking-widest transition-colors ${activeTab === 'advice' ? 'text-conta-coffee bg-conta-sand/30 border-b-2 border-conta-coffee' : 'text-stone-400 hover:text-conta-coffee'}`}
        >
          Consigli
        </button>
        <button
          onClick={() => setActiveTab('chat')}
          className={`flex-1 py-4 text-xs font-black uppercase tracking-widest transition-colors ${activeTab === 'chat' ? 'text-conta-coffee bg-conta-sand/30 border-b-2 border-conta-coffee' : 'text-stone-400 hover:text-conta-coffee'}`}
        >
          Chat
        </button>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto p-6 bg-stone-50/50 scrollbar-hide">

        {activeTab === 'advice' && (
          <div className="animate-fade-in space-y-6">
            <div className="bg-white p-6 rounded-2xl border border-stone-100 shadow-sm">
                <h4 className="text-xs font-black text-conta-coffee uppercase tracking-wider mb-4 flex items-center gap-2">
                    <Sparkles size={14} className="text-conta-gold"/>
                    Analisi Step {step + 1}
                </h4>
                {loadingAdvice ? (
                    <div className="flex items-center space-x-2 text-stone-400 text-xs py-4">
                        <Loader2 className="animate-spin" size={14}/>
                        <span>Generazione consigli in corso...</span>
                    </div>
                ) : (
                    <p className="text-sm text-conta-coffee/80 leading-relaxed font-medium">
                        {advice || "Nessun consiglio disponibile per questo step."}
                    </p>
                )}
            </div>

            {/* Static tips fallback or additional info can go here */}
            {step === 6 && (
                <div className="bg-amber-50 p-4 rounded-xl border border-amber-100 flex gap-3">
                    <AlertTriangle className="text-amber-500 shrink-0" size={16} />
                    <p className="text-xs text-amber-800 font-medium leading-relaxed">
                        Ricorda: per i beni strumentali &lt; 516€, puoi applicare l'ammortamento integrale al 100% nel primo anno.
                    </p>
                </div>
            )}
          </div>
        )}

        {activeTab === 'chat' && (
          <div className="flex flex-col h-full">
            <div className="flex-1 space-y-4 mb-4">
              {messages.map((msg, idx) => (
                <div key={idx} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                  <div className={`max-w-[85%] p-4 rounded-2xl text-xs font-medium leading-relaxed shadow-sm ${
                    msg.role === 'user'
                      ? 'bg-conta-coffee text-white rounded-br-none'
                      : 'bg-white text-conta-coffee border border-stone-100 rounded-bl-none'
                  }`}>
                    {msg.text}
                  </div>
                </div>
              ))}
              {loadingChat && (
                 <div className="flex justify-start">
                    <div className="bg-white text-conta-coffee border border-stone-100 p-4 rounded-2xl rounded-bl-none shadow-sm flex items-center space-x-2">
                        <div className="w-1.5 h-1.5 bg-conta-gold rounded-full animate-bounce" style={{animationDelay: '0s'}}></div>
                        <div className="w-1.5 h-1.5 bg-conta-gold rounded-full animate-bounce" style={{animationDelay: '0.2s'}}></div>
                        <div className="w-1.5 h-1.5 bg-conta-gold rounded-full animate-bounce" style={{animationDelay: '0.4s'}}></div>
                    </div>
                 </div>
              )}
              <div ref={chatEndRef} />
            </div>
          </div>
        )}

      </div>

      {/* Chat Input (only visible in chat tab) */}
      {activeTab === 'chat' && (
        <div className="p-4 bg-white border-t border-stone-100 shrink-0">
          <form
            onSubmit={(e) => { e.preventDefault(); handleSendMessage(); }}
            className="flex items-center gap-2 bg-stone-50 p-2 rounded-xl border border-stone-200 focus-within:border-conta-gold focus-within:ring-1 focus-within:ring-conta-gold transition-all"
          >
            <input
              className="flex-1 bg-transparent border-none outline-none text-xs font-medium text-conta-coffee placeholder:text-stone-400 p-2"
              placeholder="Chiedi un consiglio..."
              value={input}
              onChange={(e) => setInput(e.target.value)}
            />
            <button
              type="submit"
              disabled={!input.trim() || loadingChat}
              className="p-2 bg-conta-gold text-conta-coffee rounded-lg hover:bg-conta-gold-light disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              {loadingChat ? <Loader2 size={16} className="animate-spin"/> : <Send size={16} />}
            </button>
          </form>
        </div>
      )}

    </div>
  );
};
