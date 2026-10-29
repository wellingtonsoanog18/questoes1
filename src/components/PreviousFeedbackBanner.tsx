import React, { useState } from 'react';
import { CheckCircle2, XCircle, ChevronDown, ChevronUp } from 'lucide-react';
import { FeedbackAnterior } from '../types/simulado';
import { MathText } from './MathText';

interface PreviousFeedbackBannerProps {
  feedback: FeedbackAnterior | null;
  previousQuestionNumber: number;
}

export const PreviousFeedbackBanner: React.FC<PreviousFeedbackBannerProps> = ({
  feedback,
  previousQuestionNumber
}) => {
  const [expandida, setExpandida] = useState(false);

  if (!feedback) return null;

  return (
    <div
      className={`mb-5 rounded-2xl border transition-all ${
        feedback.acertou
          ? 'bg-emerald-950/20 border-emerald-500/30 text-emerald-200'
          : 'bg-rose-950/20 border-rose-500/30 text-rose-200'
      }`}
    >
      <div className="p-3 sm:p-3.5 flex items-center justify-between gap-3 text-xs sm:text-sm">
        <div className="flex items-center gap-2.5 min-w-0">
          {feedback.acertou ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          ) : (
            <XCircle className="w-4 h-4 text-rose-400 shrink-0" />
          )}
          <span className="font-medium truncate">
            {feedback.acertou ? (
              <span>Pergunta {previousQuestionNumber}: Você acertou!</span>
            ) : (
              <span>
                Pergunta {previousQuestionNumber}: Você errou. Resposta correta:{' '}
                <strong>{feedback.resposta_correta}</strong>
              </span>
            )}
          </span>
        </div>

        <button
          onClick={() => setExpandida(!expandida)}
          className="inline-flex items-center gap-1 text-xs px-2.5 py-1 rounded-full bg-black/20 hover:bg-black/30 text-slate-300 transition-colors shrink-0 cursor-pointer"
        >
          <span>{expandida ? 'Ocultar explicação' : 'Ver explicação'}</span>
          {expandida ? (
            <ChevronUp className="w-3.5 h-3.5" />
          ) : (
            <ChevronDown className="w-3.5 h-3.5" />
          )}
        </button>
      </div>

      {expandida && (
        <div className="px-3.5 pb-3.5 pt-1 border-t border-black/10 text-xs text-slate-300 leading-relaxed pl-9">
          <MathText text={feedback.explicacao} />
        </div>
      )}
    </div>
  );
};
