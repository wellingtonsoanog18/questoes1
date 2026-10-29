import React, { useState, useEffect, useCallback } from 'react';
import {
  SimuladoHeader
} from './components/SimuladoHeader';
import {
  QuestionCard
} from './components/QuestionCard';
import {
  PreviousFeedbackBanner
} from './components/PreviousFeedbackBanner';
import {
  SimuladoResultModal
} from './components/SimuladoResultModal';
import {
  DocumentUploadModal
} from './components/DocumentUploadModal';
import {
  JsonProtocolViewer
} from './components/JsonProtocolViewer';
import {
  AuthModal
} from './components/AuthModal';
import {
  UserPerformanceDrawer
} from './components/UserPerformanceDrawer';
import {
  BackendResponseJSON,
  RespostaQuestaoJSON,
  FinalizadoJSON,
  SimuladoQuestion
} from './types/simulado';
import {
  UserProfile
} from './types/auth';
import {
  MOCK_SIMULADOS
} from './data/mockSimulados';
import {
  Check,
  AlertCircle,
  BookOpen,
  FastForward,
  RotateCcw,
  User,
  Sparkles,
  TrendingUp
} from 'lucide-react';

export default function App() {
  const [sessionData, setSessionData] = useState<{
    sessionId: string;
    titulo: string;
    totalQuestoes: number;
  }>({
    sessionId: '',
    titulo: 'Simulado CEBRASPE - Frações e Proporções',
    totalQuestoes: 8
  });

  const [currentResponse, setCurrentResponse] = useState<BackendResponseJSON | null>(null);
  const [currentIndex, setCurrentIndex] = useState<number>(0);
  const [acertos, setAcertos] = useState<number>(0);
  const [erros, setErros] = useState<number>(0);
  const [puladas, setPuladas] = useState<number>(0);
  const [questionResults, setQuestionResults] = useState<Array<boolean | 'pulada' | null>>([]);
  const [selectedOption, setSelectedOption] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [lastUserAnswer, setLastUserAnswer] = useState<string | null>(null);

  // User Authentication & Performance Profile
  const [userProfile, setUserProfile] = useState<UserProfile | null>(() => {
    try {
      const stored = localStorage.getItem('simulado_user_profile');
      return stored ? JSON.parse(stored) : null;
    } catch {
      return null;
    }
  });
  const [authModalOpen, setAuthModalOpen] = useState<boolean>(false);
  const [profileDrawerOpen, setProfileDrawerOpen] = useState<boolean>(false);

  // Modals & toasts
  const [uploadModalOpen, setUploadModalOpen] = useState<boolean>(false);
  const [exitModalOpen, setExitModalOpen] = useState<boolean>(false);
  const [shareToast, setShareToast] = useState<boolean>(false);
  const [pendingReviewModalOpen, setPendingReviewModalOpen] = useState<boolean>(false);
  const [pendingIndices, setPendingIndices] = useState<number[]>([]);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Navigation cache & selected answers map per question index
  const [cachedQuestions, setCachedQuestions] = useState<Record<number, RespostaQuestaoJSON>>({});
  const [userAnswers, setUserAnswers] = useState<Record<number, string>>({});

  // Refresh profile from server
  const refreshUserProfile = useCallback(async (usernameToFetch?: string) => {
    const u = usernameToFetch || userProfile?.username;
    if (!u) return;
    try {
      const res = await fetch(`/api/user/profile?username=${encodeURIComponent(u)}`);
      if (res.ok) {
        const data = await res.json();
        if (data.profile) {
          setUserProfile(data.profile);
          localStorage.setItem('simulado_user_profile', JSON.stringify(data.profile));
        }
      }
    } catch (e) {
      console.warn('Could not refresh user profile:', e);
    }
  }, [userProfile?.username]);

  // Start simulation handler
  const startSimulation = useCallback(
    async (params: {
      presetId?: string;
      bancoId?: string;
      fileId?: string;
      filtroProgresso?: 'todas' | 'apenas_nao_respondidas' | 'apenas_erradas';
      iniciarDoIndice?: number;
      rawText?: string;
      fileBase64?: string;
      fileMimeType?: string;
      customTitle?: string;
      startAtQuestion6?: boolean;
      disciplinaFilter?: string;
      maxQuestions?: number;
    }) => {
      setIsSubmitting(true);
      setErrorMessage(null);

      try {
        const currentStoredUser = (() => {
          try {
            const raw = localStorage.getItem('simulado_user_profile');
            return raw ? JSON.parse(raw)?.username : undefined;
          } catch {
            return undefined;
          }
        })();

        const response = await fetch('/api/simulado/iniciar', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            presetId: params.presetId || (params.bancoId || params.fileId ? undefined : 'cebraspe-fracoes'),
            bancoId: params.bancoId,
            fileId: params.fileId,
            filtroProgresso: params.filtroProgresso,
            iniciarDoIndice: params.iniciarDoIndice,
            rawText: params.rawText,
            fileBase64: params.fileBase64,
            fileMimeType: params.fileMimeType,
            customTitle: params.customTitle,
            disciplinaFilter: params.disciplinaFilter,
            maxQuestions: params.maxQuestions,
            username: currentStoredUser
          })
        });

        if (!response.ok) {
          throw new Error('Falha ao inicializar o simulado no backend');
        }

        let data: RespostaQuestaoJSON = await response.json();
        const total = data.stats?.total || parseInt(data.progresso.split('/')[1], 10) || 8;
        const sId = data.sessionId || '';

        // If requested to jump to Question 6 (as in user's reference screenshot)
        let initialAcertos = 0;
        let initialErros = 0;
        let initialIdx = 0;
        let initialResults: Array<boolean | null> = new Array(total).fill(null);

        if (params.startAtQuestion6 && sId) {
          // Fast forward through questions 1 to 5 to match screenshot (5 acertos, 0 erros, question 6 active)
          const preset = MOCK_SIMULADOS[0];
          if (preset && preset.questoes) {
            for (let i = 0; i < 5; i++) {
              const q = preset.questoes[i];
              if (!q) continue;
              const resp = await fetch('/api/simulado/responder', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  sessionId: sId,
                  resposta: q.resposta_correta,
                  questionIndex: i
                })
              });
              const nextData = await resp.json();
              if (nextData.status === 'em_andamento') {
                data = nextData;
              }
            }
          }
          initialAcertos = 5;
          initialErros = 0;
          initialIdx = 5;
          initialResults = [true, true, true, true, true, null, null, null];
        }

        setSessionData({
          sessionId: sId,
          titulo: data.titulo || params.customTitle || 'Simulado CEBRASPE - Frações e Proporções',
          totalQuestoes: total
        });

        setCurrentResponse(data);
        setCurrentIndex(initialIdx);
        setAcertos(initialAcertos);
        setErros(initialErros);
        setPuladas(0);
        setQuestionResults(initialResults);
        setSelectedOption(null);
        setCachedQuestions({ [initialIdx]: data });
        setUserAnswers({});
        setPendingReviewModalOpen(false);
        setPendingIndices([]);
        setUploadModalOpen(false);
      } catch (err: any) {
        console.error('Error starting simulado:', err);
        setErrorMessage(err.message || 'Erro ao conectar com o backend');
      } finally {
        setIsSubmitting(false);
      }
    },
    []
  );

  // Initial load
  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search);
    const startQ = urlParams.get('q');
    // If user accessed ?q=6, load at question 6 directly
    startSimulation({
      presetId: 'cebraspe-fracoes',
      startAtQuestion6: startQ === '6'
    });
  }, [startSimulation]);

  // Answer question and receive next question or completion
  const handleAvancar = async () => {
    if (!selectedOption || !sessionData.sessionId || isSubmitting) return;

    setIsSubmitting(true);
    setErrorMessage(null);
    setLastUserAnswer(selectedOption);

    try {
      const response = await fetch('/api/simulado/responder', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sessionId: sessionData.sessionId,
          resposta: selectedOption,
          questionIndex: currentIndex
        })
      });

      if (!response.ok) {
        throw new Error('Falha ao avaliar resposta');
      }

      const data: BackendResponseJSON = await response.json();

      // Cache question we just answered
      if (currentResponse && currentResponse.status === 'em_andamento') {
        setCachedQuestions((prev) => ({
          ...prev,
          [currentIndex]: currentResponse
        }));
      }

      // Update hit/error counts and segmented bar for this exact question
      if (data.feedback_anterior) {
        const isCorrect = data.feedback_anterior.acertou;
        setQuestionResults((prev) => {
          const nextResults = [...prev];
          nextResults[currentIndex] = isCorrect;
          return nextResults;
        });
      }

      // Use authoritative stats from backend
      if (data.status === 'em_andamento' && data.stats) {
        setAcertos(data.stats.acertos);
        setErros(data.stats.erros);
        setPuladas(data.stats.puladas ?? 0);
      } else if (data.status === 'finalizado') {
        setAcertos(data.resultado.acertos);
        setErros(data.resultado.erros);
        setPuladas(data.resultado.puladas ?? 0);
      }

      setCurrentResponse(data);

      // Immediately synchronize user stats if returned by backend
      if ((data as any).updatedProfile) {
        setUserProfile((data as any).updatedProfile);
        try {
          localStorage.setItem('simulado_user_profile', JSON.stringify((data as any).updatedProfile));
        } catch {}
      }

      if (data.status === 'em_andamento') {
        const nextIndex = currentIndex + 1;
        setCurrentIndex(nextIndex);
        setCachedQuestions((prev) => ({
          ...prev,
          [nextIndex]: data
        }));
        // Restore user answer for the next question if it was already selected previously
        setSelectedOption(userAnswers[nextIndex] || null);
      } else if (data.status === 'finalizado') {
        // Automatically sync updated stats and missed questions to user profile
        const currentStoredUser = (() => {
          try {
            const raw = localStorage.getItem('simulado_user_profile');
            return raw ? JSON.parse(raw)?.username : undefined;
          } catch {
            return undefined;
          }
        })();
        if (currentStoredUser) {
          setTimeout(() => {
            refreshUserProfile(currentStoredUser);
          }, 300);
        }
      }
    } catch (err: any) {
      console.error('Error answering question:', err);
      setErrorMessage(err.message || 'Erro ao submeter resposta ao backend');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSelectOption = (opt: string) => {
    setSelectedOption(opt);
    setUserAnswers((prev) => ({
      ...prev,
      [currentIndex]: opt
    }));
  };

  // Skip current question to next
  const handlePular = async () => {
    if (!sessionData.sessionId || isSubmitting) return;

    setIsSubmitting(true);
    setErrorMessage(null);

    try {
      // Mark this question as 'pulada' in results if not already answered
      setQuestionResults((prev) => {
        const next = [...prev];
        if (next[currentIndex] !== true && next[currentIndex] !== false) {
          next[currentIndex] = 'pulada';
        }
        return next;
      });

      const response = await fetch('/api/simulado/pular', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sessionId: sessionData.sessionId,
          questionIndex: currentIndex
        })
      });

      if (!response.ok) {
        throw new Error('Falha ao pular questão no servidor');
      }

      const data = await response.json();

      if (data.status === 'em_andamento') {
        const nextIndex = currentIndex + 1;
        setCurrentIndex(nextIndex);
        setCurrentResponse(data);
        if (data.stats) {
          setAcertos(data.stats.acertos);
          setErros(data.stats.erros);
          setPuladas(data.stats.puladas ?? 0);
        }
        setCachedQuestions((prev) => ({
          ...prev,
          [nextIndex]: data
        }));
        setSelectedOption(userAnswers[nextIndex] || null);
      } else if (data.status === 'fim_com_puladas') {
        if (data.puladas !== undefined) setPuladas(data.puladas);
        setPendingIndices(data.indicesPendentes || []);
        setPendingReviewModalOpen(true);
      } else if (data.status === 'finalizado') {
        setCurrentResponse(data);
        if (data.resultado) {
          setAcertos(data.resultado.acertos);
          setErros(data.resultado.erros);
          setPuladas(data.resultado.puladas ?? 0);
        }
      }
    } catch (err: any) {
      console.error('Error skipping question:', err);
      setErrorMessage(err.message || 'Erro ao pular questão');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Direct navigation to any question by clicking in progress bar
  const handleNavigateToQuestion = async (targetIndex: number) => {
    if (targetIndex === currentIndex || isSubmitting) return;
    if (targetIndex < 0 || targetIndex >= sessionData.totalQuestoes) return;

    setIsSubmitting(true);
    try {
      if (cachedQuestions[targetIndex]) {
        setCurrentIndex(targetIndex);
        setCurrentResponse(cachedQuestions[targetIndex]);
        setSelectedOption(userAnswers[targetIndex] || null);
      } else if (sessionData.sessionId) {
        const res = await fetch(`/api/simulado/questao/${sessionData.sessionId}/${targetIndex}`);
        if (res.ok) {
          const data = await res.json();
          setCurrentIndex(targetIndex);
          setCurrentResponse(data);
          setCachedQuestions((prev) => ({ ...prev, [targetIndex]: data }));
          setSelectedOption(userAnswers[targetIndex] || null);
        }
      }
    } catch (e) {
      console.warn('Could not navigate to question:', e);
    } finally {
      setIsSubmitting(false);
    }
  };

  // Finalize simulation with current answered questions
  const handleFinalizarSimulado = async () => {
    if (!sessionData.sessionId || isSubmitting) return;

    setIsSubmitting(true);
    setPendingReviewModalOpen(false);

    try {
      const res = await fetch('/api/simulado/finalizar', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sessionId: sessionData.sessionId })
      });
      if (res.ok) {
        const data = await res.json();
        setCurrentResponse(data);
        if (data.resultado) {
          setAcertos(data.resultado.acertos);
          setErros(data.resultado.erros);
          setPuladas(data.resultado.puladas ?? 0);
        }

        if (data.updatedProfile) {
          setUserProfile(data.updatedProfile);
          try {
            localStorage.setItem('simulado_user_profile', JSON.stringify(data.updatedProfile));
          } catch {}
        }

        const currentStoredUser = (() => {
          try {
            const raw = localStorage.getItem('simulado_user_profile');
            return raw ? JSON.parse(raw)?.username : undefined;
          } catch {
            return undefined;
          }
        })();
        if (currentStoredUser) {
          setTimeout(() => {
            refreshUserProfile(currentStoredUser);
          }, 300);
        }
      }
    } catch (e: any) {
      console.error('Error finalizing simulado:', e);
      setErrorMessage(e.message || 'Erro ao finalizar simulado');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Login & Profile handlers
  const handleLoginSuccess = (profile: UserProfile) => {
    setUserProfile(profile);
    localStorage.setItem('simulado_user_profile', JSON.stringify(profile));
  };

  const handleLogout = () => {
    setUserProfile(null);
    localStorage.removeItem('simulado_user_profile');
    setProfileDrawerOpen(false);
  };

  const handleOpenProfile = () => {
    if (userProfile?.username) {
      refreshUserProfile(userProfile.username);
    }
    setProfileDrawerOpen(true);
  };

  const handleQuickDemoLogin = async () => {
    try {
      const resp = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: 'aluno', password: '123' })
      });
      if (resp.ok) {
        const data = await resp.json();
        if (data.profile) {
          handleLoginSuccess(data.profile);
        }
      }
    } catch (e) {
      console.warn('Demo login failed:', e);
    }
  };

  // Launch training session with questions from user's Caderno de Erros
  const handleStartCadernoErros = async () => {
    if (!userProfile?.username) return;
    setIsSubmitting(true);
    setErrorMessage(null);
    try {
      const resp = await fetch('/api/user/caderno-erros/iniciar', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: userProfile.username })
      });
      if (!resp.ok) {
        const err = await resp.json();
        throw new Error(err.error || 'Falha ao carregar caderno de erros');
      }
      const data: RespostaQuestaoJSON = await resp.json();
      const total = data.stats?.total || parseInt(data.progresso.split('/')[1], 10) || 1;
      setSessionData({
        sessionId: data.sessionId || '',
        titulo: data.titulo || 'Treino do Caderno de Erros',
        totalQuestoes: total
      });
      setCurrentResponse(data);
      setCurrentIndex(0);
      setAcertos(0);
      setErros(0);
      setPuladas(0);
      setQuestionResults(new Array(total).fill(null));
      setSelectedOption(null);
      setCachedQuestions({ 0: data });
      setUserAnswers({});
      setPendingReviewModalOpen(false);
      setPendingIndices([]);
      setProfileDrawerOpen(false);
    } catch (e: any) {
      setErrorMessage(e.message || 'Erro ao carregar caderno de erros');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Voltar handler
  const handleVoltar = async () => {
    if (currentIndex <= 0 || isSubmitting) return;

    const targetIndex = currentIndex - 1;
    setCurrentIndex(targetIndex);

    // If target question is in memory, restore it immediately
    if (cachedQuestions[targetIndex]) {
      setCurrentResponse(cachedQuestions[targetIndex]);
      setSelectedOption(userAnswers[targetIndex] || null);
    } else if (sessionData.sessionId) {
      // Or fetch from server session
      try {
        const res = await fetch(`/api/simulado/questao/${sessionData.sessionId}/${targetIndex}`);
        if (res.ok) {
          const data = await res.json();
          setCurrentResponse(data);
          setCachedQuestions((prev) => ({ ...prev, [targetIndex]: data }));
        }
      } catch (e) {
        console.warn('Could not load previous question:', e);
      }
      setSelectedOption(userAnswers[targetIndex] || null);
    }
  };

  // Keyboard shortcut listener
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (['INPUT', 'TEXTAREA'].includes((e.target as HTMLElement).tagName)) {
        return;
      }

      if (currentResponse && currentResponse.status === 'em_andamento') {
        const opts = currentResponse.pergunta.opcoes;

        // 'P' or 'p' key skips question
        if (e.key === 'p' || e.key === 'P') {
          handlePular();
          return;
        }

        if (opts.length === 2 && opts[0] === 'Certo' && opts[1] === 'Errado') {
          if (e.key === 'c' || e.key === 'C' || e.key === '1') {
            handleSelectOption('Certo');
          } else if (e.key === 'e' || e.key === 'E' || e.key === '2') {
            handleSelectOption('Errado');
          }
        } else {
          const keyUpper = e.key.toUpperCase();
          if (['A', 'B', 'C', 'D', 'E'].includes(keyUpper)) {
            const match = opts.find((o) => o.toUpperCase().startsWith(keyUpper));
            if (match) handleSelectOption(match);
          }
        }

        if (e.key === 'Enter' && selectedOption) {
          handleAvancar();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [currentResponse, selectedOption, currentIndex, handlePular, handleAvancar]);

  const handleShare = () => {
    if (navigator.share) {
      navigator.share({
        title: sessionData.titulo,
        text: `Estou praticando no ${sessionData.titulo}!`,
        url: window.location.href
      }).catch(() => {
        navigator.clipboard.writeText(window.location.href);
        setShareToast(true);
        setTimeout(() => setShareToast(false), 2500);
      });
    } else {
      navigator.clipboard.writeText(window.location.href);
      setShareToast(true);
      setTimeout(() => setShareToast(false), 2500);
    }
  };

  const handleExitOrReset = () => {
    setExitModalOpen(true);
  };

  return (
    <div className="min-h-screen bg-[#121214] text-slate-100 flex flex-col justify-between selection:bg-blue-600/30">
      {/* Toast Notification */}
      {shareToast && (
        <div className="fixed top-5 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-full bg-emerald-600 text-white text-xs font-medium shadow-lg flex items-center gap-2 animate-in fade-in duration-200">
          <Check className="w-4 h-4" />
          <span>Link do simulado copiado para a área de transferência!</span>
        </div>
      )}

      {/* Main Container matching the screenshot */}
      <main className="flex-1 flex flex-col items-center justify-center p-3 sm:p-6 md:p-8">
        <div className="w-full max-w-4xl bg-[#18181b] border border-zinc-800/80 rounded-3xl p-5 sm:p-8 md:p-10 shadow-2xl relative">
          {/* Header */}
          <SimuladoHeader
            titulo={sessionData.titulo}
            currentIndex={currentIndex}
            totalQuestoes={sessionData.totalQuestoes}
            acertos={acertos}
            erros={erros}
            puladas={puladas}
            onShare={handleShare}
            onExit={handleExitOrReset}
            onOpenUpload={() => {
              setUploadModalOpen(true);
              if (userProfile?.username) refreshUserProfile(userProfile.username);
            }}
            questionResults={questionResults}
            onNavigateToQuestion={handleNavigateToQuestion}
            userProfile={userProfile}
            onOpenAuth={() => setAuthModalOpen(true)}
            onOpenProfile={handleOpenProfile}
          />

          {/* Feedback banner for previous question if evaluated */}
          {currentResponse?.status === 'em_andamento' && currentResponse.feedback_anterior && (
            <PreviousFeedbackBanner
              feedback={currentResponse.feedback_anterior}
              previousQuestionNumber={currentIndex}
            />
          )}

          {/* Error alert banner if any */}
          {errorMessage && (
            <div className="my-4 p-3 rounded-xl bg-rose-950/30 border border-rose-800/40 text-rose-300 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* Question View or Final Result View */}
          {currentResponse?.status === 'em_andamento' && (
            <div className="mt-4">
              <QuestionCard
                numero={currentIndex + 1}
                pergunta={currentResponse.pergunta}
                selectedOption={selectedOption}
                onSelectOption={handleSelectOption}
                onVoltar={handleVoltar}
                onAvancar={handleAvancar}
                onPular={handlePular}
                canVoltar={currentIndex > 0}
                isSubmitting={isSubmitting}
              />
            </div>
          )}

          {currentResponse?.status === 'finalizado' && (
            <div className="mt-4">
              <SimuladoResultModal
                resultado={currentResponse.resultado}
                historico={currentResponse.historico}
                titulo={sessionData.titulo}
                onRestart={() => startSimulation({ presetId: 'cebraspe-fracoes' })}
                onNewSimulado={() => setUploadModalOpen(true)}
                onRetryErrors={() => {
                  if (currentResponse.historico) {
                    const errorQuestions = currentResponse.historico.filter((h) => !h.acertou);
                    if (errorQuestions.length > 0) {
                      const text = errorQuestions
                        .map(
                          (q, i) =>
                            `Questão ${i + 1}\n${q.texto}\n${
                              q.tipo === 'certo_errado' ? 'Certo\nErrado' : ''
                            }\nGabarito: ${q.resposta_correta}\nExplicação: ${q.explicacao}`
                        )
                        .join('\n\n');
                      startSimulation({
                        rawText: text,
                        customTitle: `Revisão de Erros - ${sessionData.titulo}`
                      });
                    }
                  }
                }}
              />
            </div>
          )}
        </div>
      </main>

      {/* Footer Info & Presets Switcher Bar */}
      <footer className="w-full border-t border-zinc-900 bg-[#141417]/80 py-3 px-4 text-center text-xs text-slate-500 flex flex-wrap items-center justify-between gap-4 max-w-5xl mx-auto">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2">
            <span className="inline-block w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            <span className="text-slate-400">Backend JSON Estrito Conectado</span>
          </div>

          <button
            onClick={() =>
              startSimulation({
                presetId: 'cebraspe-fracoes',
                startAtQuestion6: true
              })
            }
            className="hover:text-blue-300 text-zinc-400 text-[11px] underline transition-colors cursor-pointer"
            title="Ir diretamente para a Pergunta 6 (como na imagem de referência)"
          >
            Ver Pergunta 6 (Mockup)
          </button>
        </div>

        <div className="flex items-center gap-2 sm:gap-4 flex-wrap">
          <button
            onClick={handleOpenProfile}
            className="hover:text-blue-300 text-slate-300 font-medium transition-colors cursor-pointer flex items-center gap-1.5"
            title="Abrir Diagnóstico de Estudos por Disciplina e Caderno de Erros"
          >
            <TrendingUp className="w-3.5 h-3.5 text-blue-400" />
            <span>
              Diagnóstico de Estudos {userProfile ? `(${userProfile.aproveitamentoGeral}% acertos)` : ''}
            </span>
          </button>

          {!userProfile ? (
            <button
              onClick={() => setAuthModalOpen(true)}
              className="hover:text-blue-300 text-slate-400 font-medium transition-colors cursor-pointer flex items-center gap-1.5"
            >
              <User className="w-3.5 h-3.5 text-zinc-400" />
              <span>Entrar / Cadastrar Aluno</span>
            </button>
          ) : (
            <button
              onClick={handleLogout}
              className="hover:text-rose-400 text-slate-500 font-medium transition-colors cursor-pointer text-xs"
              title="Encerrar sessão deste aluno"
            >
              Sair (@{userProfile.username})
            </button>
          )}

          <button
            onClick={() => {
              setUploadModalOpen(true);
              if (userProfile?.username) refreshUserProfile(userProfile.username);
            }}
            className="hover:text-slate-200 text-blue-400 font-medium transition-colors cursor-pointer flex items-center gap-1"
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span>Mudar Simulado / Carregar Prova</span>
          </button>
        </div>
      </footer>

      {/* Floating JSON Protocol Debug Viewer */}
      <JsonProtocolViewer
        currentJson={currentResponse}
        lastUserAnswer={lastUserAnswer}
      />

      {/* Document Upload & Preset Modal */}
      <DocumentUploadModal
        isOpen={uploadModalOpen}
        onClose={() => setUploadModalOpen(false)}
        onStartSimulation={startSimulation}
        isLoading={isSubmitting}
        userProfile={userProfile}
        onOpenAuth={() => {
          setUploadModalOpen(false);
          setAuthModalOpen(true);
        }}
        onRefreshProfile={() => {
          if (userProfile?.username) {
            refreshUserProfile(userProfile.username);
          }
        }}
      />

      {/* User Authentication Modal */}
      <AuthModal
        isOpen={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        onLoginSuccess={handleLoginSuccess}
      />

      {/* User Performance Drawer & Caderno de Erros */}
      <UserPerformanceDrawer
        isOpen={profileDrawerOpen}
        onClose={() => setProfileDrawerOpen(false)}
        profile={userProfile}
        onLogout={handleLogout}
        onStartCadernoErros={handleStartCadernoErros}
        onOpenAuth={() => setAuthModalOpen(true)}
        onQuickDemoLogin={handleQuickDemoLogin}
      />

      {/* Exit confirmation modal */}
      {exitModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#18181b] border border-zinc-800 rounded-2xl max-w-sm w-full p-6 text-center animate-in fade-in duration-200">
            <h3 className="text-base font-semibold text-white mb-2">
              Deseja reiniciar o simulado?
            </h3>
            <p className="text-xs text-slate-400 mb-6">
              O progresso atual será resetado e você começará novamente a partir da Questão 1.
            </p>
            <div className="flex items-center justify-center gap-3">
              <button
                onClick={() => setExitModalOpen(false)}
                className="px-4 py-2 rounded-full text-xs font-medium bg-[#27272a] hover:bg-[#323238] text-slate-300 transition-colors cursor-pointer"
              >
                Continuar Simulado
              </button>
              <button
                onClick={() => {
                  setExitModalOpen(false);
                  startSimulation({ presetId: 'cebraspe-fracoes' });
                }}
                className="px-4 py-2 rounded-full text-xs font-medium bg-rose-600 hover:bg-rose-500 text-white transition-colors cursor-pointer"
              >
                Reiniciar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Pending questions review modal (when reaching the end with skipped questions) */}
      {pendingReviewModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#18181b] border border-zinc-800 rounded-2xl max-w-md w-full p-6 text-center animate-in fade-in duration-200">
            <div className="w-12 h-12 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-400 flex items-center justify-center mx-auto mb-4">
              <FastForward className="w-6 h-6" />
            </div>
            <h3 className="text-base font-semibold text-white mb-2">
              Você possui {pendingIndices.length} {pendingIndices.length === 1 ? 'questão pendente' : 'questões pendentes'}
            </h3>
            <p className="text-xs text-slate-400 mb-6 leading-relaxed">
              Você chegou à última questão do simulado, mas pulou algumas questões. Deseja retornar para respondê-las ou finalizar e calcular o seu resultado agora?
            </p>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => {
                  setPendingReviewModalOpen(false);
                  if (pendingIndices.length > 0) {
                    handleNavigateToQuestion(pendingIndices[0]);
                  }
                }}
                className="w-full sm:w-auto px-5 py-2.5 rounded-full text-xs font-semibold bg-amber-500 hover:bg-amber-400 text-zinc-950 transition-colors cursor-pointer flex items-center justify-center gap-2"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Revisar Questões Puladas</span>
              </button>
              <button
                type="button"
                onClick={handleFinalizarSimulado}
                className="w-full sm:w-auto px-5 py-2.5 rounded-full text-xs font-medium bg-[#27272a] hover:bg-[#323238] text-slate-300 transition-colors cursor-pointer"
              >
                Finalizar Mesmo Assim
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
