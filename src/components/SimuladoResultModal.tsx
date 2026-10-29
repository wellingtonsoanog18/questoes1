import React, { useEffect } from 'react';
import confetti from 'canvas-confetti';
import {
  Trophy,
  RotateCcw,
  CheckCircle2,
  XCircle,
  FileText,
  Award,
  ChevronDown,
  ChevronUp,
  Share2,
  FastForward
} from 'lucide-react';
import { FinalizadoJSON } from '../types/simulado';
import { MathText } from './MathText';

interface SimuladoResultModalProps {
  resultado: FinalizadoJSON['resultado'];
  historico?: FinalizadoJSON['historico'];
  titulo: string;
  onRestart: () => void;
  onNewSimulado: () => void;
  onRetryErrors?: () => void;
}

export const SimuladoResultModal: React.FC<SimuladoResultModalProps> = ({
  resultado,
  historico = [],
  titulo,
  onRestart,
  onNewSimulado,
  onRetryErrors
}) => {
  const [expandedIndex, setExpandedIndex] = React.useState<number | null>(null);

  useEffect(() => {
    if (resultado.porcentagem >= 70) {
      confetti({
        particleCount: 80,
        spread: 70,
        origin: { y: 0.6 }
      });
    }
  }, [resultado.porcentagem]);

  const puladasCount = resultado.puladas ?? 0;
  const errosCount = resultado.erros ?? Math.max(0, resultado.total_questoes - resultado.acertos - puladasCount);
  const pontuacaoLiquida = resultado.pontuacao_cebraspe ?? Math.max(0, resultado.acertos - errosCount);

  return (
    <div className="w-full max-w-3xl mx-auto py-4">
      {/* Top Banner */}
      <div className="bg-[#18181b] border border-zinc-800 rounded-2xl p-6 sm:p-8 text-center mb-6 relative overflow-hidden">
        <div className="inline-flex p-3.5 rounded-2xl bg-blue-500/10 text-blue-400 border border-blue-500/20 mb-4">
          <Trophy className="w-8 h-8" />
        </div>

        <h2 className="text-xl sm:text-2xl font-bold text-white mb-2">
          Simulado Finalizado!
        </h2>
        <p className="text-sm text-slate-400 max-w-md mx-auto mb-6">
          {titulo}
        </p>

        {/* Stats Grid */}
        <div className={`grid grid-cols-2 ${puladasCount > 0 ? 'sm:grid-cols-5' : 'sm:grid-cols-4'} gap-3 sm:gap-4 mb-6`}>
          <div className="p-3.5 rounded-xl bg-[#202024] border border-zinc-800">
            <span className="text-xs text-slate-400 block mb-1">Acertos</span>
            <span className="text-2xl font-bold text-emerald-400">
              {resultado.acertos}
            </span>
          </div>

          <div className="p-3.5 rounded-xl bg-[#202024] border border-zinc-800">
            <span className="text-xs text-slate-400 block mb-1">Erros</span>
            <span className="text-2xl font-bold text-rose-400">
              {errosCount}
            </span>
          </div>

          {puladasCount > 0 && (
            <div className="p-3.5 rounded-xl bg-[#202024] border border-zinc-800">
              <span className="text-xs text-slate-400 block mb-1">Puladas</span>
              <span className="text-2xl font-bold text-amber-400">
                {puladasCount}
              </span>
            </div>
          )}

          <div className="p-3.5 rounded-xl bg-[#202024] border border-zinc-800">
            <span className="text-xs text-slate-400 block mb-1">Aproveitamento</span>
            <span className="text-2xl font-bold text-blue-400">
              {resultado.porcentagem}%
            </span>
          </div>

          <div className="p-3.5 rounded-xl bg-[#202024] border border-zinc-800">
            <span className="text-xs text-slate-400 block mb-1">Líquido CEBRASPE</span>
            <span className="text-2xl font-bold text-amber-400" title="Regra CEBRASPE: 1 errada anula 1 certa. Questões em branco não pontuam nem anulam.">
              {pontuacaoLiquida} pts
            </span>
          </div>
        </div>

        {/* Feedback Message */}
        <div className="p-4 rounded-xl bg-blue-950/20 border border-blue-900/30 text-left text-sm text-blue-200">
          <div className="flex items-start gap-2.5">
            <Award className="w-5 h-5 text-blue-400 shrink-0 mt-0.5" />
            <p className="leading-relaxed">{resultado.mensagem}</p>
          </div>
        </div>
      </div>

      {/* Review Section */}
      {historico && historico.length > 0 && (
        <div className="bg-[#18181b] border border-zinc-800 rounded-2xl p-6 mb-6">
          <h3 className="text-base font-semibold text-slate-200 mb-4 flex items-center justify-between">
            <span>Revisão Questão por Questão</span>
            <span className="text-xs font-normal text-slate-400">
              Clique para ver detalhes
            </span>
          </h3>

          <div className="space-y-3">
            {historico.map((item, index) => {
              const isExpanded = expandedIndex === index;
              const isPulada = item.pulada || item.sua_resposta === 'Pulada (Em branco)' || item.sua_resposta === 'PULADA' || item.sua_resposta === 'Não respondida';

              return (
                <div
                  key={index}
                  className="rounded-xl border border-zinc-800/90 bg-[#202024]/70 overflow-hidden"
                >
                  <button
                    onClick={() => setExpandedIndex(isExpanded ? null : index)}
                    className="w-full text-left p-4 flex items-center justify-between gap-3 hover:bg-[#27272c] transition-colors cursor-pointer"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      {isPulada ? (
                        <FastForward className="w-5 h-5 text-amber-400 shrink-0" />
                      ) : item.acertou ? (
                        <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
                      ) : (
                        <XCircle className="w-5 h-5 text-rose-400 shrink-0" />
                      )}
                      <span className="text-sm font-medium text-slate-200 truncate">
                        Questão {item.numero}: {item.texto}
                      </span>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <span
                        className={`text-xs px-2 py-0.5 rounded-full font-medium ${
                          isPulada
                            ? 'bg-amber-950/40 text-amber-300 border border-amber-800/40'
                            : item.acertou
                            ? 'bg-emerald-950/40 text-emerald-300'
                            : 'bg-rose-950/40 text-rose-300'
                        }`}
                      >
                        {isPulada ? 'Pulada (Em branco)' : item.acertou ? 'Correta' : 'Incorreta'}
                      </span>
                      {isExpanded ? (
                        <ChevronUp className="w-4 h-4 text-slate-400" />
                      ) : (
                        <ChevronDown className="w-4 h-4 text-slate-400" />
                      )}
                    </div>
                  </button>

                  {isExpanded && (
                    <div className="p-4 pt-2 border-t border-zinc-800/80 bg-[#18181b]/50 text-xs sm:text-sm space-y-2.5">
                      {item.texto_base && (
                        <div className="p-3 rounded-lg bg-zinc-900 border border-zinc-800 text-slate-300 italic text-xs leading-relaxed">
                          <strong className="text-blue-400 not-italic block mb-0.5">Texto Base:</strong>
                          <MathText text={item.texto_base} />
                        </div>
                      )}
                      <div className="text-slate-300 font-normal">
                        <strong>Enunciado:</strong> <MathText text={item.texto} />
                      </div>
                      <div className="flex flex-wrap gap-4 text-xs">
                        <span className="text-slate-400">
                          Sua resposta: <strong className={item.acertou ? 'text-emerald-400' : 'text-rose-400'}>{item.sua_resposta}</strong>
                        </span>
                        <span className="text-slate-400">
                          Gabarito oficial: <strong className="text-emerald-400">{item.resposta_correta}</strong>
                        </span>
                      </div>
                      <div className="p-3 rounded-lg bg-[#202024] border border-zinc-800/60 text-slate-300 leading-relaxed">
                        <strong className="text-slate-200 block mb-1">Explicação:</strong>
                        <MathText text={item.explicacao} />
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Action Buttons */}
      <div className="flex flex-wrap items-center justify-center gap-3">
        <button
          onClick={onRestart}
          className="px-5 py-2.5 rounded-full text-sm font-medium bg-[#27272a] hover:bg-[#323238] text-slate-200 flex items-center gap-2 transition-colors cursor-pointer"
        >
          <RotateCcw className="w-4 h-4" />
          <span>Refazer Simulado</span>
        </button>

        {errosCount > 0 && onRetryErrors && (
          <button
            onClick={onRetryErrors}
            className="px-5 py-2.5 rounded-full text-sm font-medium bg-rose-950/30 hover:bg-rose-900/40 text-rose-300 border border-rose-800/40 flex items-center gap-2 transition-colors cursor-pointer"
          >
            <XCircle className="w-4 h-4" />
            <span>Treinar Questões Erradas ({errosCount})</span>
          </button>
        )}

        <button
          onClick={onNewSimulado}
          className="px-6 py-2.5 rounded-full text-sm font-medium bg-[#1d4ed8] hover:bg-[#2563eb] text-white flex items-center gap-2 transition-colors cursor-pointer shadow-md shadow-blue-900/30"
        >
          <FileText className="w-4 h-4" />
          <span>Novo Simulado / Enviar Documento</span>
        </button>
      </div>
    </div>
  );
};
