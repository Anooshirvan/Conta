
import React, { useState, useEffect } from 'react';
import {
  Sparkles, Loader2, AlertTriangle, X
} from 'lucide-react';
import { AIService } from '../services/ai';

interface AIAdvisorPanelProps {
  step: number;
  stepName: string;
  businessData: any;
  currentScenario: any;
  onClose?: () => void;
}

export const AIAdvisorPanel: React.FC<AIAdvisorPanelProps> = ({
  step,
  stepName,
  businessData,
  currentScenario,
  onClose
}) => {
  const [advice, setAdvice] = useState<string>("");
  const [loadingAdvice, setLoadingAdvice] = useState(false);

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

      {/* Content */}
      <div className="flex-1 overflow-y-auto p-6 bg-stone-50/50 scrollbar-hide">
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
      </div>

    </div>
  );
};
