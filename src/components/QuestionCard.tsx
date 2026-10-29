import React, { useState, useEffect } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Lightbulb,
  BookOpen,
  Strikethrough,
  Undo2,
  FastForward
} from 'lucide-react';
import { PerguntaPayload } from '../types/simulado';
import { MathText } from './MathText';

interface QuestionCardProps {
  numero: number;
  pergunta: PerguntaPayload;
  selectedOption: string | null;
  onSelectOption: (option: string) => void;
  onVoltar: () => void;
  onAvancar: () => void;
  onPular: () => void;
  canVoltar: boolean;
  isSubmitting: boolean;
}

export const QuestionCard: React.FC<QuestionCardProps> = ({
  numero,
  pergunta,
  selectedOption,
  onSelectOption,
  onVoltar,
  onAvancar,
  onPular,
  canVoltar,
  isSubmitting
}) => {
  const [dicaAberta, setDicaAberta] = useState(false);
  const [textoBaseAberto, setTextoBaseAberto] = useState(true);

  // Strikethrough options (eliminar / tachar alternativa)
  const [struckOptions, setStruckOptions] = useState<Set<string>>(new Set());

  // Reset strikethrough state when changing question
  useEffect(() => {
    setStruckOptions(new Set());
    setDicaAberta(false);
  }, [numero]);

  const toggleStrikeThrough = (e: React.MouseEvent, opcao: string) => {
    e.stopPropagation(); // Don't trigger radio selection
    setStruckOptions(prev => {
      const next = new Set(prev);
      if (next.has(opcao)) {
        next.delete(opcao);
      } else {
        next.add(opcao);
        // If the option was selected, deselect it
        if (selectedOption === opcao) {
          onSelectOption('');
        }
      }
      return next;
    });
  };

  const handleCardClick = (opcao: string) => {
    if (isSubmitting) return;

    // If it was struck through, unstrike it upon selection
    if (struckOptions.has(opcao)) {
      setStruckOptions(prev => {
        const next = new Set(prev);
        next.delete(opcao);
        return next;
      });
    }
    onSelectOption(opcao);
  };

  const questionPrompt = pergunta.enunciado || pergunta.texto;

  return (
    <div className="w-full flex flex-col justify-between">
      <div>
        {/* Question Header: "Pergunta X" matching screenshot */}
        <div className="mb-4 flex items-center justify-between gap-2.5 flex-wrap">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-sm font-semibold text-slate-300 tracking-tight">
              Pergunta {numero}
            </span>

            {pergunta.finalidade && (
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-500/10 text-emerald-300 border border-emerald-500/20">
                {pergunta.finalidade}
              </span>
            )}

            {(pergunta.materia || pergunta.assunto) && (
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-blue-500/10 text-blue-300 border border-blue-500/20">
                {pergunta.materia || pergunta.assunto}
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            {pergunta.texto_base && (
              <button
                onClick={() => setTextoBaseAberto(!textoBaseAberto)}
                className="text-xs text-slate-400 hover:text-slate-200 transition-colors flex items-center gap-1 cursor-pointer"
              >
                <BookOpen className="w-3.5 h-3.5" />
                <span>{textoBaseAberto ? 'Recolher Texto Base' : 'Ver Texto Base'}</span>
                {textoBaseAberto ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
              </button>
            )}
          </div>
        </div>

        {/* Reading Passage / Texto Base (for Portuguese, Law, Scenarios) */}
        {pergunta.texto_base && textoBaseAberto && (
          <div className="mb-5 p-4 sm:p-5 rounded-2xl bg-zinc-900/90 border border-zinc-800 text-slate-300 text-sm leading-relaxed animate-in fade-in duration-200">
            <div className="flex items-center gap-2 mb-2 text-xs font-semibold text-blue-400 uppercase tracking-wider">
              <BookOpen className="w-3.5 h-3.5" />
              <span>Texto Base</span>
            </div>
            <div className="text-slate-200/90 italic sm:text-[15px] leading-relaxed pl-2 border-l-2 border-blue-500/40">
              <MathText text={pergunta.texto_base} />
            </div>
          </div>
        )}

        {/* Question Enunciado / Text */}
        <div className="text-slate-100 text-base sm:text-[17px] leading-relaxed mb-6 font-normal">
          <MathText text={questionPrompt} />
        </div>

        {/* Options with Strikethrough feature */}
        <div className="space-y-3 mb-6" role="radiogroup" aria-label={`Opções da Pergunta ${numero}`}>
          {pergunta.opcoes.map((opcao, index) => {
            const isSelected = selectedOption === opcao;
            const isStruck = struckOptions.has(opcao);

            let cardStyles = 'bg-[#18181b] border-zinc-800/80 text-slate-200 hover:border-zinc-700 hover:bg-[#202024]';

            if (isSelected) {
              cardStyles = 'bg-[#1e2330] border-blue-500/80 text-white shadow-sm ring-1 ring-blue-500/40';
            } else if (isStruck) {
              cardStyles = 'bg-zinc-950/60 border-zinc-900 text-zinc-500 opacity-60';
            }

            return (
              <div
                key={index}
                className="relative group/opt"
              >
                <button
                  onClick={() => handleCardClick(opcao)}
                  disabled={isSubmitting}
                  role="radio"
                  aria-checked={isSelected}
                  className={`w-full text-left px-5 py-3.5 rounded-2xl border transition-all duration-200 cursor-pointer flex items-center justify-between gap-3 ${cardStyles}`}
                >
                  <div className="flex items-center gap-3 w-full pr-8">
                    <span
                      className={`text-sm sm:text-base font-normal flex-1 transition-all ${
                        isStruck
                          ? 'line-through decoration-rose-500/80 decoration-2 text-zinc-500 select-none'
                          : ''
                      }`}
                    >
                      <MathText text={opcao} />
                    </span>
                  </div>
                </button>

                {/* Strikethrough / Eliminar toggle button */}
                <button
                  type="button"
                  onClick={(e) => toggleStrikeThrough(e, opcao)}
                  title={isStruck ? 'Desfazer corte da alternativa' : 'Cortar / riscar alternativa eliminada (tachado)'}
                  className={`absolute right-3 top-1/2 -translate-y-1/2 p-2 rounded-xl transition-all cursor-pointer z-10 ${
                    isStruck
                      ? 'bg-rose-950/50 text-rose-400 hover:bg-rose-900/60 border border-rose-800/40'
                      : 'text-zinc-500 hover:text-zinc-200 hover:bg-zinc-800/70 opacity-60 group-hover/opt:opacity-100'
                  }`}
                  aria-label={isStruck ? 'Desfazer corte' : 'Riscar alternativa'}
                >
                  {isStruck ? (
                    <Undo2 className="w-4 h-4" />
                  ) : (
                    <Strikethrough className="w-4 h-4" />
                  )}
                </button>
              </div>
            );
          })}
        </div>

        {/* Collapsible Hint ("Dica ⌃") matching reference */}
        {pergunta.dica && (
          <div className="mb-6">
            <button
              onClick={() => setDicaAberta(!dicaAberta)}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium text-slate-300 bg-[#27272a]/70 hover:bg-[#323238] transition-colors cursor-pointer select-none"
              aria-expanded={dicaAberta}
            >
              <span>Dica</span>
              {dicaAberta ? (
                <ChevronUp className="w-3.5 h-3.5 text-slate-400" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
              )}
            </button>

            {dicaAberta && (
              <div className="mt-3 p-4 rounded-xl bg-[#202024]/80 border border-zinc-800 text-xs sm:text-sm text-slate-300 leading-relaxed animate-in fade-in slide-in-from-top-1 duration-200">
                <MathText text={pergunta.dica} />
              </div>
            )}
          </div>
        )}
      </div>

      {/* Navigation Buttons: "Voltar", "Pular Questão" and "Avançar" */}
      <div className="flex items-center justify-between gap-3 pt-4 border-t border-zinc-800/60 mt-4 flex-wrap">
        <div>
          <button
            type="button"
            onClick={onVoltar}
            disabled={!canVoltar || isSubmitting}
            className={`px-5 py-2.5 rounded-full text-sm font-medium transition-all ${
              canVoltar && !isSubmitting
                ? 'bg-[#202024] hover:bg-[#27272a] text-slate-300 cursor-pointer active:scale-[0.98]'
                : 'bg-[#18181b] text-slate-600 cursor-not-allowed opacity-40'
            }`}
          >
            Voltar
          </button>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={onPular}
            disabled={isSubmitting}
            title="Pular esta questão para a próxima (Atalho: P)"
            className="px-4 py-2.5 rounded-full text-sm font-medium bg-[#202024] hover:bg-[#27272d] text-amber-300 hover:text-amber-200 border border-amber-500/30 hover:border-amber-500/50 flex items-center gap-2 transition-all cursor-pointer active:scale-[0.98]"
          >
            <FastForward className="w-4 h-4 text-amber-400" />
            <span>Pular Questão</span>
          </button>

          <button
            type="button"
            onClick={onAvancar}
            disabled={!selectedOption || isSubmitting}
            className={`px-6 py-2.5 rounded-full text-sm font-medium transition-all flex items-center gap-2 ${
              selectedOption && !isSubmitting
                ? 'bg-[#1d4ed8] hover:bg-[#2563eb] text-white cursor-pointer shadow-sm shadow-blue-900/30 active:scale-[0.98]'
                : 'bg-[#1e293b] text-slate-500 cursor-not-allowed opacity-50'
            }`}
          >
            {isSubmitting ? (
              <>
                <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                <span>Avaliando...</span>
              </>
            ) : (
              <span>Avançar</span>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
