import React from 'react';
import { Share2, X, Check, FileText, User, FastForward, TrendingUp } from 'lucide-react';
import { UserProfile } from '../types/auth';

interface SimuladoHeaderProps {
  titulo: string;
  currentIndex: number; // 0-based
  totalQuestoes: number;
  acertos: number;
  erros: number;
  puladas?: number;
  onShare: () => void;
  onExit: () => void;
  onOpenUpload?: () => void;
  questionResults?: Array<boolean | 'pulada' | null>; // true for hit, false for error, 'pulada' for skipped, null for pending
  onNavigateToQuestion?: (index: number) => void;
  userProfile?: UserProfile | null;
  onOpenAuth?: () => void;
  onOpenProfile?: () => void;
}

export const SimuladoHeader: React.FC<SimuladoHeaderProps> = ({
  titulo,
  currentIndex,
  totalQuestoes,
  acertos,
  erros,
  puladas = 0,
  onShare,
  onExit,
  onOpenUpload,
  questionResults = [],
  onNavigateToQuestion,
  userProfile,
  onOpenAuth,
  onOpenProfile
}) => {
  const currentNumber = Math.min(currentIndex + 1, totalQuestoes);

  return (
    <header className="w-full pb-4 pt-2">
      {/* Top title and actions row */}
      <div className="flex items-center justify-between gap-3 sm:gap-4 mb-5">
        <div className="flex items-center gap-3 min-w-0">
          <h1 className="text-base sm:text-lg font-medium text-slate-100 truncate tracking-tight">
            {titulo}
          </h1>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {/* Dedicated Diagnóstico de Estudos button */}
          <button
            onClick={onOpenProfile}
            aria-label="Diagnóstico de Estudos"
            title="Abrir Diagnóstico de Estudos, Estatísticas e Caderno de Erros"
            className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-full bg-blue-500/10 hover:bg-blue-500/20 border border-blue-500/30 text-xs text-blue-300 font-medium transition-colors cursor-pointer"
          >
            <TrendingUp className="w-3.5 h-3.5 text-blue-400" />
            <span className="font-semibold">Diagnóstico</span>
            {userProfile && (
              <span className="font-bold text-blue-300 bg-blue-950/70 px-1.5 py-0.2 rounded-full border border-blue-800/50 text-[10px]">
                {userProfile.aproveitamentoGeral}%
              </span>
            )}
          </button>

          {/* User profile button or login prompt */}
          {userProfile ? (
            <button
              onClick={onOpenProfile}
              aria-label="Perfil do Aluno"
              title={`Aluno: ${userProfile.nome} (@${userProfile.username})`}
              className="flex items-center gap-1.5 px-2 sm:px-2.5 py-1.5 rounded-full bg-zinc-800/80 hover:bg-zinc-700/80 border border-zinc-700/60 text-xs text-slate-200 font-medium transition-colors cursor-pointer"
            >
              <span className="w-5 h-5 rounded-full bg-blue-600/30 border border-blue-400/40 flex items-center justify-center font-bold text-[11px] text-blue-200">
                {userProfile.nome.charAt(0).toUpperCase()}
              </span>
              <span className="max-w-[70px] sm:max-w-[90px] truncate hidden md:inline">
                {userProfile.nome.split(' ')[0]}
              </span>
            </button>
          ) : (
            <button
              onClick={onOpenAuth}
              aria-label="Entrar na conta"
              title="Entrar ou criar conta para gravar progresso"
              className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-full bg-zinc-800/90 hover:bg-zinc-700 border border-zinc-700/60 text-xs text-slate-200 font-medium transition-colors cursor-pointer"
            >
              <User className="w-3.5 h-3.5 text-blue-400" />
              <span>Entrar</span>
            </button>
          )}

          {onOpenUpload && (
            <button
              onClick={onOpenUpload}
              aria-label="Carregar documento"
              title="Carregar novo documento de questões / Selecionar Tópicos"
              className="p-2 text-slate-400 hover:text-slate-100 hover:bg-white/5 rounded-full transition-colors cursor-pointer"
            >
              <FileText className="w-5 h-5" />
            </button>
          )}

          <button
            onClick={onShare}
            aria-label="Compartilhar simulado"
            title="Compartilhar simulado"
            className="p-2 text-slate-400 hover:text-slate-100 hover:bg-white/5 rounded-full transition-colors cursor-pointer"
          >
            <Share2 className="w-5 h-5" />
          </button>

          <button
            onClick={onExit}
            aria-label="Fechar simulado"
            title="Sair ou reiniciar"
            className="p-2 text-slate-400 hover:text-slate-100 hover:bg-white/5 rounded-full transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Progress row: Interactive segmented bar + Question counter + Badges */}
      <div className="flex items-center gap-3 sm:gap-4">
        {/* Segmented bar */}
        <div className="flex-1 flex items-center gap-1 sm:gap-1.5 h-2 sm:h-2.5">
          {Array.from({ length: totalQuestoes }).map((_, index) => {
            const isCurrent = index === currentIndex;
            const result = questionResults[index];

            let barColor = 'bg-[#27272a] hover:bg-[#323238]';
            let label = `Questão ${index + 1}`;

            if (isCurrent) {
              barColor = 'bg-blue-400 ring-2 ring-blue-500/50 shadow-sm shadow-blue-500/30';
              label = `Questão ${index + 1} (Atual)`;
            } else if (result === true) {
              barColor = 'bg-emerald-500 hover:bg-emerald-400';
              label = `Questão ${index + 1} (Acertou - clique para rever)`;
            } else if (result === false) {
              barColor = 'bg-rose-500 hover:bg-rose-400';
              label = `Questão ${index + 1} (Errou - clique para rever)`;
            } else if (result === 'pulada') {
              barColor = 'bg-amber-400 ring-1 ring-amber-400/60 hover:bg-amber-300';
              label = `Questão ${index + 1} (Pulada - clique para responder)`;
            }

            return (
              <button
                key={index}
                type="button"
                onClick={() => onNavigateToQuestion?.(index)}
                className={`h-full flex-1 rounded-full transition-all duration-200 cursor-pointer ${barColor}`}
                title={label}
                aria-label={label}
              />
            );
          })}
        </div>

        {/* Counter and badges */}
        <div className="flex items-center gap-2 sm:gap-2.5 shrink-0 text-sm">
          <span className="text-slate-300 font-medium tracking-tight">
            {currentNumber} / {totalQuestoes}
          </span>

          {/* Puladas badge (if any) */}
          {puladas > 0 && (
            <div
              className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-500/15 text-amber-300 border border-amber-500/25 select-none"
              title={`${puladas} questão(ões) pulada(s) pendente(s) de resposta`}
            >
              <FastForward className="w-3.5 h-3.5 stroke-[2.5]" />
              <span>{puladas} {puladas === 1 ? 'pulada' : 'puladas'}</span>
            </div>
          )}

          {/* Erros badge */}
          <div
            className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[#e11d48]/15 text-[#fb7185] border border-[#e11d48]/20 select-none"
            title="Total de erros"
          >
            <X className="w-3.5 h-3.5 stroke-[2.5]" />
            <span>{erros}</span>
          </div>

          {/* Acertos badge */}
          <div
            className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[#10b981]/15 text-[#34d399] border border-[#10b981]/20 select-none"
            title="Total de acertos"
          >
            <Check className="w-3.5 h-3.5 stroke-[2.5]" />
            <span>{acertos}</span>
          </div>
        </div>
      </div>
    </header>
  );
};
