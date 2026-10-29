import React, { useState } from 'react';
import {
  X,
  TrendingUp,
  AlertTriangle,
  CheckCircle2,
  BookOpen,
  RotateCcw,
  LogOut,
  Calendar,
  Layers,
  Award,
  ChevronDown,
  ChevronUp
} from 'lucide-react';
import { UserProfile, DesempenhoMateria } from '../types/auth';
import { generateStudyDiagnosis } from '../utils/authLogic';
import { MathText } from './MathText';

interface UserPerformanceDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  profile: UserProfile;
  onLogout: () => void;
  onStartCadernoErros: () => void;
}

export const UserPerformanceDrawer: React.FC<UserPerformanceDrawerProps> = ({
  isOpen,
  onClose,
  profile,
  onLogout,
  onStartCadernoErros
}) => {
  const [tab, setTab] = useState<'diagnostico' | 'erros' | 'historico'>('diagnostico');
  const [expandedErrorId, setExpandedErrorId] = useState<string | null>(null);

  if (!isOpen) return null;

  const diagnosis = generateStudyDiagnosis(profile);
  const materiasList = Object.values(profile.desempenhoPorMateria);

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex justify-end">
      <div className="bg-[#18181b] border-l border-zinc-800 w-full max-w-xl h-full flex flex-col shadow-2xl animate-in slide-in-from-right duration-200">
        {/* Header */}
        <div className="p-5 border-b border-zinc-800 flex items-center justify-between bg-zinc-900/60">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-blue-600/20 text-blue-400 border border-blue-500/30 flex items-center justify-center font-bold text-base">
              {profile.nome.charAt(0).toUpperCase()}
            </div>
            <div>
              <h2 className="text-base font-bold text-white flex items-center gap-2">
                <span>{profile.nome}</span>
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-blue-500/20 text-blue-300 font-mono">
                  @{profile.username}
                </span>
              </h2>
              <p className="text-xs text-slate-400">
                Painel Pedagógico & Desempenho Acumulado
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              onClick={onLogout}
              className="p-2 text-zinc-400 hover:text-rose-400 rounded-lg hover:bg-white/5 transition-colors cursor-pointer"
              title="Sair da conta"
            >
              <LogOut className="w-4 h-4" />
            </button>
            <button
              onClick={onClose}
              className="p-2 text-zinc-400 hover:text-white rounded-lg hover:bg-white/5 transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Global Key Stats Bar */}
        <div className="grid grid-cols-4 gap-2 p-4 bg-zinc-950 border-b border-zinc-800 text-center">
          <div className="p-2.5 rounded-xl bg-zinc-900/80 border border-zinc-800">
            <span className="text-[10px] text-zinc-400 block mb-0.5">Aproveitamento</span>
            <span className="text-lg font-bold text-blue-400">
              {profile.aproveitamentoGeral}%
            </span>
          </div>

          <div className="p-2.5 rounded-xl bg-zinc-900/80 border border-zinc-800">
            <span className="text-[10px] text-zinc-400 block mb-0.5">Respondidas</span>
            <span className="text-lg font-bold text-slate-200">
              {profile.totalQuestoesRespondidas}
            </span>
          </div>

          <div className="p-2.5 rounded-xl bg-zinc-900/80 border border-zinc-800">
            <span className="text-[10px] text-zinc-400 block mb-0.5">Acertos</span>
            <span className="text-lg font-bold text-emerald-400">
              {profile.totalAcertos}
            </span>
          </div>

          <div className="p-2.5 rounded-xl bg-zinc-900/80 border border-zinc-800">
            <span className="text-[10px] text-zinc-400 block mb-0.5">Erros Gravados</span>
            <span className="text-lg font-bold text-rose-400">
              {profile.cadernoErros.length}
            </span>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex border-b border-zinc-800 px-5 pt-3 gap-6 text-sm bg-[#18181b]">
          <button
            onClick={() => setTab('diagnostico')}
            className={`pb-3 font-medium transition-colors relative cursor-pointer ${
              tab === 'diagnostico' ? 'text-blue-400' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Diagnóstico de Estudos
            {tab === 'diagnostico' && (
              <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-blue-500 rounded-full" />
            )}
          </button>

          <button
            onClick={() => setTab('erros')}
            className={`pb-3 font-medium transition-colors relative cursor-pointer flex items-center gap-1.5 ${
              tab === 'erros' ? 'text-blue-400' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <span>Caderno de Erros</span>
            {profile.cadernoErros.length > 0 && (
              <span className="px-1.5 py-0.2 rounded-full text-[10px] font-bold bg-rose-500/20 text-rose-300">
                {profile.cadernoErros.length}
              </span>
            )}
            {tab === 'erros' && (
              <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-blue-500 rounded-full" />
            )}
          </button>

          <button
            onClick={() => setTab('historico')}
            className={`pb-3 font-medium transition-colors relative cursor-pointer ${
              tab === 'historico' ? 'text-blue-400' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Histórico ({profile.historicoSimulados.length})
            {tab === 'historico' && (
              <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-blue-500 rounded-full" />
            )}
          </button>
        </div>

        {/* Tab Content Area */}
        <div className="p-5 overflow-y-auto space-y-4 flex-1">
          {tab === 'diagnostico' && (
            <div className="space-y-4">
              {/* Pedagogical Guidance Banner */}
              <div className="p-4 rounded-2xl bg-amber-950/20 border border-amber-900/40 text-amber-200 text-xs sm:text-sm flex items-start gap-3">
                <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
                <div>
                  <strong className="block text-amber-300 font-semibold mb-1">
                    Direcionamento de Estudos Personalizado
                  </strong>
                  <p className="leading-relaxed text-amber-200/90 text-xs sm:text-sm">
                    {diagnosis.mensagemDiagnostico}
                  </p>
                </div>
              </div>

              {/* Subject Breakdown List */}
              <div className="space-y-3">
                <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
                  Desempenho por Matéria
                </h3>

                {materiasList.length === 0 ? (
                  <p className="text-xs text-slate-500 italic p-4 text-center">
                    Nenhum simulado concluído ainda. Resolva questões para mapear seu desempenho por disciplina.
                  </p>
                ) : (
                  materiasList.map((m) => {
                    let badgeStyle = 'bg-rose-950/40 text-rose-300 border-rose-800/40';
                    let label = 'Crítico - Estudar Mais';

                    if (m.status === 'excelente') {
                      badgeStyle = 'bg-emerald-950/40 text-emerald-300 border-emerald-800/40';
                      label = 'Excelente Domínio';
                    } else if (m.status === 'bom') {
                      badgeStyle = 'bg-blue-950/40 text-blue-300 border-blue-800/40';
                      label = 'Bom Rendimento';
                    } else if (m.status === 'atencao') {
                      badgeStyle = 'bg-amber-950/40 text-amber-300 border-amber-800/40';
                      label = 'Atenção - Revisar';
                    }

                    return (
                      <div
                        key={m.materia}
                        className="p-3.5 rounded-2xl bg-zinc-900/80 border border-zinc-800 space-y-2"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-semibold text-slate-200">
                            {m.materia}
                          </span>
                          <span className={`text-[11px] px-2 py-0.5 rounded-full font-medium border ${badgeStyle}`}>
                            {label}
                          </span>
                        </div>

                        {/* Progress visual bar */}
                        <div className="space-y-1">
                          <div className="flex justify-between text-xs text-slate-400">
                            <span>{m.acertos} acertos de {m.totalRespondidas} questões</span>
                            <span className="font-semibold text-slate-200">{m.porcentagem}%</span>
                          </div>
                          <div className="w-full h-2 rounded-full bg-zinc-800 overflow-hidden">
                            <div
                              className={`h-full rounded-full transition-all duration-500 ${
                                m.porcentagem >= 75
                                  ? 'bg-emerald-500'
                                  : m.porcentagem >= 60
                                  ? 'bg-amber-500'
                                  : 'bg-rose-500'
                              }`}
                              style={{ width: `${m.porcentagem}%` }}
                            />
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          )}

          {tab === 'erros' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
                    Caderno de Questões Erradas
                  </h3>
                  <p className="text-xs text-slate-500">
                    Todas as questões que você errou nos simulados anteriores
                  </p>
                </div>

                {profile.cadernoErros.length > 0 && (
                  <button
                    onClick={() => {
                      onStartCadernoErros();
                      onClose();
                    }}
                    className="px-3.5 py-1.5 rounded-full bg-rose-600 hover:bg-rose-500 text-white text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer shadow-md shadow-rose-950/40"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Treinar Erros ({profile.cadernoErros.length})</span>
                  </button>
                )}
              </div>

              {profile.cadernoErros.length === 0 ? (
                <div className="p-8 text-center text-slate-400 bg-zinc-900/40 rounded-2xl border border-zinc-800/60">
                  <CheckCircle2 className="w-8 h-8 text-emerald-400 mx-auto mb-2 opacity-80" />
                  <p className="text-sm font-medium text-slate-300">
                    Parabéns! Seu caderno de erros está vazio.
                  </p>
                  <p className="text-xs text-slate-500 mt-1">
                    Conforme você realizar simulados e errar questões, elas ficarão salvas aqui para revisão espaçada.
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {profile.cadernoErros.map((err, idx) => {
                    const isExpanded = expandedErrorId === err.id;

                    return (
                      <div
                        key={err.id || idx}
                        className="rounded-2xl border border-zinc-800 bg-[#202024]/70 overflow-hidden"
                      >
                        <button
                          onClick={() => setExpandedErrorId(isExpanded ? null : err.id)}
                          className="w-full text-left p-3.5 flex items-start justify-between gap-3 hover:bg-zinc-800/50 transition-colors cursor-pointer"
                        >
                          <div className="space-y-1 min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-blue-500/10 text-blue-300 border border-blue-500/20">
                                {err.materia}
                              </span>
                              {err.finalidade && (
                                <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-300 border border-emerald-500/20">
                                  {err.finalidade}
                                </span>
                              )}
                              {err.vezesErrada > 1 && (
                                <span className="text-[10px] px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-300">
                                  Errada {err.vezesErrada}x
                                </span>
                              )}
                            </div>
                            <p className="text-xs sm:text-sm text-slate-200 font-medium line-clamp-2">
                              {err.enunciado}
                            </p>
                          </div>

                          <div className="shrink-0 pt-1 text-slate-400">
                            {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                          </div>
                        </button>

                        {isExpanded && (
                          <div className="p-4 pt-2 border-t border-zinc-800/80 bg-zinc-950/50 text-xs sm:text-sm space-y-2.5">
                            {err.texto_base && (
                              <div className="p-2.5 rounded-lg bg-zinc-900 border border-zinc-800 text-slate-300 italic text-xs leading-relaxed">
                                <strong className="text-blue-400 not-italic block mb-0.5">Texto Base:</strong>
                                <MathText text={err.texto_base} />
                              </div>
                            )}

                            <div className="flex flex-wrap gap-4 text-xs">
                              <span className="text-slate-400">
                                Sua resposta: <strong className="text-rose-400">{err.sua_resposta}</strong>
                              </span>
                              <span className="text-slate-400">
                                Gabarito oficial: <strong className="text-emerald-400">{err.resposta_correta}</strong>
                              </span>
                            </div>

                            <div className="p-3 rounded-xl bg-zinc-900 border border-zinc-800 text-slate-300 leading-relaxed text-xs">
                              <strong className="text-slate-200 block mb-1">Justificativa da Banca:</strong>
                              <MathText text={err.explicacao} />
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {tab === 'historico' && (
            <div className="space-y-3">
              <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
                Simulados Concluídos
              </h3>

              {profile.historicoSimulados.length === 0 ? (
                <p className="text-xs text-slate-500 italic p-4 text-center">
                  Nenhum simulado finalizado registrado.
                </p>
              ) : (
                profile.historicoSimulados.map((hist, idx) => (
                  <div
                    key={hist.id || idx}
                    className="p-3.5 rounded-2xl bg-zinc-900/80 border border-zinc-800 flex items-center justify-between gap-3"
                  >
                    <div>
                      <span className="text-xs font-medium text-slate-400 flex items-center gap-1.5 mb-1">
                        <Calendar className="w-3.5 h-3.5 text-zinc-500" />
                        <span>{new Date(hist.data).toLocaleDateString('pt-BR')}</span>
                        {hist.finalidade && (
                          <span className="px-1.5 py-0.2 rounded bg-zinc-800 text-slate-300 text-[10px]">
                            {hist.finalidade}
                          </span>
                        )}
                      </span>
                      <h4 className="text-sm font-semibold text-slate-200">
                        {hist.titulo}
                      </h4>
                      <p className="text-xs text-slate-400 mt-0.5">
                        {hist.acertos} acertos • {hist.erros} erros • Líquido CEBRASPE: {hist.pontuacaoCebraspe} pts
                      </p>
                    </div>

                    <div className="text-right shrink-0">
                      <span className={`text-base font-bold ${
                        hist.porcentagem >= 75 ? 'text-emerald-400' : hist.porcentagem >= 60 ? 'text-amber-400' : 'text-rose-400'
                      }`}>
                        {hist.porcentagem}%
                      </span>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
