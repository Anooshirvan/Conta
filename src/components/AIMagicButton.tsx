
import React, { useState } from 'react';
import { Wand2, Loader2, Sparkles } from 'lucide-react';
import { AIService } from '../services/ai';

interface AIMagicButtonProps {
  onSuggestion: (value: string) => void;
  context: string;
  fieldName: string;
  businessModel: string;
  className?: string;
}

export const AIMagicButton: React.FC<AIMagicButtonProps> = ({
  onSuggestion,
  context,
  fieldName,
  businessModel,
  className = ""
}) => {
  const [loading, setLoading] = useState(false);

  const handleMagicClick = async () => {
    if (!context) return;
    setLoading(true);
    try {
      const suggestion = await AIService.suggestFieldValue(fieldName, context, businessModel);
      if (suggestion) {
        onSuggestion(suggestion);
      }
    } catch (error) {
      console.error("Failed to get suggestion", error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <button
      onClick={handleMagicClick}
      disabled={loading || !context}
      className={`p-2 rounded-lg transition-all ${loading ? 'bg-stone-100 cursor-wait' : 'bg-purple-50 text-purple-500 hover:bg-purple-100 hover:text-purple-600'} ${className}`}
      title="Ask AI for a suggestion"
      type="button"
    >
      {loading ? (
        <Loader2 size={14} className="animate-spin text-purple-400" />
      ) : (
        <Wand2 size={14} />
      )}
    </button>
  );
};
