import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  Upload,
  Sparkles,
  X,
  Filter,
  CheckCircle2,
  Database,
  Download,
  FolderTree,
  FileCode,
  Tag,
  Trash2,
  AlertTriangle,
  RotateCcw,
  FileText,
  Check,
  Play,
  RotateCcw as ResetIcon,
  HelpCircle,
  Award,
  Flame,
  ArrowRight
} from 'lucide-react';
import { MOCK_SIMULADOS } from '../data/mockSimulados';
import { formatDisciplinaLabel } from '../utils/simuladoLogic';
import { UserProfile } from '../types/auth';

interface DocumentUploadModalProps {
  isOpen: boolean;
  onClose: () => void;
  onStartSimulation: (params: {
    presetId?: string;
    bancoId?: string;
    fileId?: string;
    filtroProgresso?: 'todas' | 'apenas_nao_respondidas' | 'apenas_erradas';
    iniciarDoIndice?: number;
    rawText?: string;
    fileBase64?: string;
    fileMimeType?: string;
    customTitle?: string;
    finalidadeOverride?: string;
    disciplinaFilter?: string;
    maxQuestions?: number;
  }) => Promise<void>;
  isLoading: boolean;
  userProfile?: UserProfile | null;
  onOpenAuth?: () => void;
  onRefreshProfile?: () => void;
}

interface TopicoItem {
  finalidade: string;
  totalQuestoes: number;
  arquivos: Array<{
    id: string;
    filename: string;
    arquivo_origem: string;
    title: string;
    totalQuestoes: number;
    disciplinas: Array<{ key: string; label: string; count: number }>;
  }>;
}

export const DocumentUploadModal: React.FC<DocumentUploadModalProps> = ({
  isOpen,
  onClose,
  onStartSimulation,
  isLoading,
  userProfile,
  onOpenAuth,
  onRefreshProfile
}) => {
  const [activeTab, setActiveTab] = useState<'topicos' | 'upload' | 'text'>('topicos');
  const [pastedText, setPastedText] = useState('');
  const [customTitle, setCustomTitle] = useState('');
  const [finalidadeInput, setFinalidadeInput] = useState('TRT');
  const [selectedFile, setSelectedFile] = useState<{
    name: string;
    base64: string;
    mimeType: string;
    isJson?: boolean;
    bancoId?: string;
    detectedFinalidade?: string;
    disciplinas?: Array<{ key: string; label: string; count: number }>;
  } | null>(null);

  const [topicosList, setTopicosList] = useState<TopicoItem[]>([]);
  const [selectedFinalidadeFilter, setSelectedFinalidadeFilter] = useState<string>('todas');
  const [maxQuestionsChoice, setMaxQuestionsChoice] = useState<number>(20);
  const [customQuestionsInput, setCustomQuestionsInput] = useState<string>('');
  const [bankSavedSuccess, setBankSavedSuccess] = useState<boolean>(false);
  const [expandedTopico, setExpandedTopico] = useState<string | null>(null);
  const [confirmResetFileId, setConfirmResetFileId] = useState<string | null>(null);

  // File deletion and feedback states
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<{ id: string; filename: string; title?: string } | null>(null);
  const [isDeleting, setIsDeleting] = useState<boolean>(false);
  const [actionFeedback, setActionFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const showFeedback = (type: 'success' | 'error', text: string) => {
    setActionFeedback({ type, text });
    setTimeout(() => {
      setActionFeedback((current) => (current?.text === text ? null : current));
    }, 4000);
  };

  const fetchTopicos = useCallback(() => {
    fetch('/api/topicos')
      .then(res => res.json())
      .then(data => {
        if (data.topicos) {
          setTopicosList(data.topicos);
          if (!expandedTopico && data.topicos.length > 0) {
            setExpandedTopico(data.topicos[0].finalidade);
          }
        }
      })
      .catch(err => {
        console.warn('Could not fetch topicos:', err);
      });
  }, [expandedTopico]);

  useEffect(() => {
    if (isOpen) {
      fetchTopicos();
      setBankSavedSuccess(false);
      setActionFeedback(null);
    }
  }, [isOpen, fetchTopicos]);

  // Delete currently selected file
  const handleDeleteSelectedFile = async () => {
    if (!selectedFile) return;
    setIsDeleting(true);

    try {
      if (selectedFile.bancoId) {
        await fetch(`/api/bancos/${encodeURIComponent(selectedFile.bancoId)}`, {
          method: 'DELETE'
        });
        fetchTopicos();
      }

      setSelectedFile(null);
      setBankSavedSuccess(false);
      setCustomTitle('');
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
      showFeedback('success', 'Arquivo enviado removido com sucesso!');
    } catch (err) {
      console.warn('Erro ao excluir arquivo:', err);
      showFeedback('error', 'Não foi possível excluir o arquivo no servidor.');
    } finally {
      setIsDeleting(false);
    }
  };

  // Delete an uploaded file from the database/list
  const handleDeleteConfirmed = async (id: string) => {
    setIsDeleting(true);
    const targetName = deleteTarget?.filename || id;

    try {
      const res = await fetch(`/api/bancos/${encodeURIComponent(id)}`, {
        method: 'DELETE'
      });
      const data = await res.json();

      if (data.success) {
        // If current selected file matches the deleted one, clear it
        if (selectedFile?.bancoId === id || selectedFile?.name === targetName) {
          setSelectedFile(null);
          setBankSavedSuccess(false);
          if (fileInputRef.current) fileInputRef.current.value = '';
        }

        fetchTopicos();
        showFeedback('success', `Arquivo "${targetName}" excluído com sucesso!`);
      } else {
        showFeedback('error', data.error || 'Erro ao excluir o arquivo.');
      }
    } catch (err: any) {
      console.warn('Erro ao excluir arquivo:', err);
      showFeedback('error', 'Erro ao conectar ao servidor para excluir arquivo.');
    } finally {
      setIsDeleting(false);
      setDeleteTarget(null);
    }
  };

  // Restore default banks
  const handleRestoreDefaults = async () => {
    try {
      const res = await fetch('/api/bancos/restaurar-padroes', { method: 'POST' });
      const data = await res.json();
      if (data.success) {
        fetchTopicos();
        showFeedback('success', 'Bancos padrão (PRF e TRT) restaurados com sucesso!');
      }
    } catch {
      showFeedback('error', 'Erro ao restaurar bancos padrão.');
    }
  };

  // Process and store file into Topicos, then exit the upload tab
  const [isUploading, setIsUploading] = useState<boolean>(false);
  const [isDragging, setIsDragging] = useState<boolean>(false);

  const processAndStoreFile = async (file: File) => {
    setIsUploading(true);
    try {
      const reader = new FileReader();

      reader.onload = async () => {
        try {
          const result = reader.result as string;
          const base64 = result.split(',')[1];
          const titleToUse = customTitle.trim() || file.name.replace(/\.[^/.]+$/, '');
          const finToUse = finalidadeInput.trim().toUpperCase() || 'TRT';

          const resp = await fetch('/api/bancos/upload', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              filename: file.name,
              fileBase64: base64,
              customTitle: titleToUse,
              finalidadeOverride: finToUse,
              username: userProfile?.username
            })
          });

          const parsed = await resp.json();

          if (parsed.success) {
            // 1. Reset upload form completely so user can immediately send another file
            setSelectedFile(null);
            setCustomTitle('');
            setBankSavedSuccess(false);
            if (fileInputRef.current) {
              fileInputRef.current.value = '';
            }

            // 2. Refresh topicos list and expand the topic where it was saved
            fetchTopicos();
            if (parsed.finalidade) {
              setExpandedTopico(parsed.finalidade);
            }

            // 3. Exit the upload tab and go to 'topicos' tab
            setActiveTab('topicos');

            // 4. Show clear feedback message
            showFeedback(
              'success',
              `Arquivo "${file.name}" armazenado com sucesso no Tópico ${parsed.finalidade} (${parsed.totalQuestoes} questões)! A aba de envio foi limpa para você enviar outro arquivo.`
            );
          } else {
            showFeedback('error', parsed.error || 'Erro ao processar e armazenar o arquivo.');
          }
        } catch (err: any) {
          console.error('Error uploading file:', err);
          showFeedback('error', 'Falha ao enviar arquivo para o servidor.');
        } finally {
          setIsUploading(false);
        }
      };

      reader.onerror = () => {
        setIsUploading(false);
        showFeedback('error', 'Falha ao ler o arquivo selecionado.');
      };

      reader.readAsDataURL(file);
    } catch (err: any) {
      setIsUploading(false);
      showFeedback('error', 'Erro ao iniciar o envio do arquivo.');
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    processAndStoreFile(file);
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = () => {
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      processAndStoreFile(file);
    }
  };

  const handleSavePastedText = async () => {
    if (!pastedText.trim()) return;
    setIsUploading(true);

    try {
      const finToUse = finalidadeInput.trim().toUpperCase() || 'TRT';
      const titleToUse = customTitle.trim() || `Banco ${finToUse} (${new Date().toLocaleTimeString('pt-BR')})`;

      const resp = await fetch('/api/bancos/upload', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          jsonText: pastedText,
          customTitle: titleToUse,
          finalidadeOverride: finToUse,
          username: userProfile?.username
        })
      });

      const parsed = await resp.json();

      if (parsed.success) {
        setPastedText('');
        setCustomTitle('');
        fetchTopicos();
        if (parsed.finalidade) {
          setExpandedTopico(parsed.finalidade);
        }
        setActiveTab('topicos');
        showFeedback(
          'success',
          `Questões armazenadas com sucesso no Tópico ${parsed.finalidade} (${parsed.totalQuestoes} questões)!`
        );
      } else {
        showFeedback('error', parsed.error || 'Erro ao armazenar questões coladas.');
      }
    } catch (err: any) {
      showFeedback('error', 'Erro ao salvar questões: ' + (err.message || 'Falha de conexão'));
    } finally {
      setIsUploading(false);
    }
  };

  const getEffectiveMaxQuestions = () => {
    if (customQuestionsInput.trim()) {
      const val = parseInt(customQuestionsInput.trim(), 10);
      if (!isNaN(val) && val > 0) return val;
    }
    return maxQuestionsChoice > 0 ? maxQuestionsChoice : undefined;
  };

  const handleResetFileProgress = async (fileId: string, fileName: string) => {
    if (!userProfile?.username) return;
    try {
      const res = await fetch('/api/user/arquivo-progresso/reset', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: userProfile.username,
          fileId
        })
      });
      const data = await res.json();
      if (data.success) {
        showFeedback('success', `Progresso do arquivo "${fileName}" zerado com sucesso!`);
        if (onRefreshProfile) onRefreshProfile();
      } else {
        showFeedback('error', data.error || 'Erro ao zerar progresso');
      }
    } catch {
      showFeedback('error', 'Falha ao conectar com o servidor para zerar progresso.');
    } finally {
      setConfirmResetFileId(null);
    }
  };

  // Close modal on Escape key
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  const handleStartFromTopico = (finalidade: string) => {
    onClose();
    onStartSimulation({
      presetId: `topico-${finalidade.toLowerCase().replace(/[^a-z0-9_-]/g, '_')}-completo`,
      maxQuestions: getEffectiveMaxQuestions()
    });
  };

  const handleStartFromArquivo = (
    arquivoId: string,
    filtroProgresso?: 'todas' | 'apenas_nao_respondidas' | 'apenas_erradas'
  ) => {
    onClose();
    onStartSimulation({
      presetId: `arquivo-${arquivoId}`,
      fileId: arquivoId,
      filtroProgresso: filtroProgresso || 'todas',
      maxQuestions: getEffectiveMaxQuestions()
    });
  };

  const handleStartFromDisciplina = (arquivoId: string, discKey: string) => {
    onClose();
    onStartSimulation({
      presetId: `disc-${arquivoId}-${discKey}`,
      fileId: arquivoId,
      maxQuestions: getEffectiveMaxQuestions()
    });
  };

  const handleStartCustom = () => {
    onClose();
    if (activeTab === 'upload' && selectedFile) {
      onStartSimulation({
        bancoId: selectedFile.bancoId,
        fileBase64: selectedFile.base64,
        fileMimeType: selectedFile.mimeType,
        customTitle: customTitle || selectedFile.name,
        finalidadeOverride: finalidadeInput,
        maxQuestions: getEffectiveMaxQuestions()
      });
    } else if (activeTab === 'text' && pastedText.trim()) {
      onStartSimulation({
        rawText: pastedText,
        customTitle: customTitle || 'Simulado Personalizado',
        finalidadeOverride: finalidadeInput,
        maxQuestions: getEffectiveMaxQuestions()
      });
    }
  };

  if (!isOpen) {
    return null;
  }

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 cursor-pointer"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="cursor-default bg-[#18181b] border border-zinc-800 rounded-3xl w-full max-w-2xl max-h-[92vh] overflow-hidden flex flex-col shadow-2xl animate-in fade-in zoom-in-95 duration-200"
      >
        {/* Header */}
        <div className="p-5 border-b border-zinc-800 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="p-2.5 rounded-2xl bg-blue-500/10 text-blue-400 border border-blue-500/20">
              <FolderTree className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-white">
                Bancos por Finalidade (TRT, PRF ADM...)
              </h2>
              <p className="text-xs text-slate-400">
                Organizado por Tópico e arquivos separados com suporte a eliminação (tachado)
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <a
              href="/modelo_questoes_por_finalidade.json"
              download="modelo_questoes_por_finalidade.json"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium bg-zinc-800 hover:bg-zinc-700 text-blue-300 border border-zinc-700 transition-colors"
              title="Baixar arquivo modelo com a estrutura oficial"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Modelo JSON</span>
            </a>

            <button
              type="button"
              onClick={onClose}
              className="p-2 text-slate-400 hover:text-white rounded-xl hover:bg-white/10 transition-colors cursor-pointer"
              title="Fechar janela (Esc)"
              aria-label="Fechar"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Tab Switcher */}
        <div className="flex border-b border-zinc-800 px-5 pt-3 gap-6 text-sm">
          <button
            onClick={() => setActiveTab('topicos')}
            className={`pb-3 font-medium transition-colors relative cursor-pointer ${
              activeTab === 'topicos' ? 'text-blue-400' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Tópicos & Arquivos ({topicosList.length})
            {activeTab === 'topicos' && (
              <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-blue-500 rounded-full" />
            )}
          </button>

          <button
            onClick={() => setActiveTab('upload')}
            className={`pb-3 font-medium transition-colors relative cursor-pointer ${
              activeTab === 'upload' ? 'text-blue-400' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Enviar Arquivo com Foco
            {activeTab === 'upload' && (
              <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-blue-500 rounded-full" />
            )}
          </button>

          <button
            onClick={() => setActiveTab('text')}
            className={`pb-3 font-medium transition-colors relative cursor-pointer ${
              activeTab === 'text' ? 'text-blue-400' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Colar Texto / JSON
            {activeTab === 'text' && (
              <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-blue-500 rounded-full" />
            )}
          </button>
        </div>

        {/* Number of questions selector */}
        <div className="px-5 py-2.5 bg-zinc-900/70 border-b border-zinc-800/80 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-300">
          <span className="flex items-center gap-1.5 font-medium shrink-0">
            <Filter className="w-3.5 h-3.5 text-blue-400" />
            <span>Questões por rodada:</span>
          </span>

          <div className="flex flex-wrap items-center gap-1.5">
            {[10, 20, 30, 50, 80, 100, 120, 0].map((num) => (
              <button
                key={num}
                type="button"
                onClick={() => {
                  setMaxQuestionsChoice(num);
                  setCustomQuestionsInput('');
                }}
                className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                  maxQuestionsChoice === num && !customQuestionsInput
                    ? 'bg-blue-600 text-white font-semibold shadow-sm'
                    : 'bg-zinc-800 text-slate-400 hover:text-slate-200'
                }`}
              >
                {num === 0 ? 'Todas' : num}
              </button>
            ))}

            <div className="flex items-center gap-1 pl-1 border-l border-zinc-800">
              <span className="text-[11px] text-zinc-500">Outro:</span>
              <input
                type="number"
                min={1}
                max={1000}
                placeholder="Ex: 45"
                value={customQuestionsInput}
                onChange={(e) => setCustomQuestionsInput(e.target.value)}
                className="w-14 px-1.5 py-1 rounded bg-zinc-800 border border-zinc-700 text-slate-200 text-xs text-center focus:outline-none focus:border-blue-500"
              />
            </div>
          </div>
        </div>

        {/* Content Body */}
        <div className="p-5 overflow-y-auto space-y-4 flex-1">
          {/* Action Feedback Toast / Banner */}
          {actionFeedback && (
            <div
              className={`p-3 rounded-2xl text-xs flex items-center justify-between gap-2.5 animate-in fade-in duration-200 border ${
                actionFeedback.type === 'success'
                  ? 'bg-emerald-950/40 border-emerald-500/40 text-emerald-200'
                  : 'bg-rose-950/40 border-rose-500/40 text-rose-200'
              }`}
            >
              <div className="flex items-center gap-2">
                {actionFeedback.type === 'success' ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                ) : (
                  <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
                )}
                <span>{actionFeedback.text}</span>
              </div>
              <button
                type="button"
                onClick={() => setActionFeedback(null)}
                className="text-slate-400 hover:text-white p-1 rounded-md"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {activeTab === 'topicos' && (
            <div className="space-y-4">
              {/* User login / status banner */}
              {userProfile ? (
                <div className="p-3 rounded-2xl bg-blue-950/30 border border-blue-500/20 flex items-center justify-between gap-3 text-xs">
                  <div className="flex items-center gap-2 text-slate-300">
                    <Award className="w-4 h-4 text-emerald-400 shrink-0" />
                    <span>
                      Conectado como <strong className="text-white">{userProfile.nome || userProfile.username}</strong> • Seu progresso por arquivo é salvo na nuvem e sincronizado entre dispositivos.
                    </span>
                  </div>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 shrink-0">
                    Sincronizado
                  </span>
                </div>
              ) : (
                <div className="p-3 rounded-2xl bg-gradient-to-r from-blue-950/40 via-indigo-950/30 to-purple-950/40 border border-blue-500/20 flex items-center justify-between gap-3 text-xs">
                  <div className="flex items-center gap-2 text-slate-300">
                    <Sparkles className="w-4 h-4 text-amber-400 shrink-0" />
                    <span>
                      Faça login para salvar seu progresso questão por questão, continuar de onde parou e revisar as erradas em qualquer dispositivo!
                    </span>
                  </div>
                  {onOpenAuth && (
                    <button
                      type="button"
                      onClick={onOpenAuth}
                      className="px-3 py-1.5 rounded-xl font-semibold bg-blue-600 hover:bg-blue-500 text-white shrink-0 transition-colors cursor-pointer shadow-sm"
                    >
                      Entrar / Cadastrar
                    </button>
                  )}
                </div>
              )}

              {/* Header inside Topicos tab */}
              <div className="flex items-center justify-between gap-3 pb-1 border-b border-zinc-800/60">
                <span className="text-xs text-slate-400 font-medium">
                  {topicosList.length} tópico(s) com arquivos armazenados:
                </span>
                <button
                  type="button"
                  onClick={() => setActiveTab('upload')}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold bg-blue-600 hover:bg-blue-500 text-white shadow-sm transition-all cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>+ Enviar Outro Arquivo</span>
                </button>
              </div>

              {topicosList.length === 0 ? (
                <div className="p-8 text-center rounded-2xl border border-zinc-800 bg-[#202024]/40 space-y-3">
                  <div className="w-10 h-10 rounded-full bg-zinc-800 text-slate-400 flex items-center justify-center mx-auto">
                    <Database className="w-5 h-5" />
                  </div>
                  <h3 className="text-sm font-semibold text-white">Nenhum banco ou arquivo encontrado</h3>
                  <p className="text-xs text-slate-400 max-w-sm mx-auto">
                    Você excluiu todos os arquivos ou ainda não enviou nenhum. Envie um arquivo na aba "Enviar Arquivo" ou restaure os modelos oficiais.
                  </p>
                  <div className="flex items-center justify-center gap-3 pt-2">
                    <button
                      type="button"
                      onClick={() => setActiveTab('upload')}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-blue-600 hover:bg-blue-500 text-white transition-colors cursor-pointer"
                    >
                      <Upload className="w-3.5 h-3.5" />
                      <span>Enviar Arquivo Agora</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleRestoreDefaults}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-medium bg-zinc-800 hover:bg-zinc-700 text-slate-300 transition-colors cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Restaurar Padrões</span>
                    </button>
                  </div>
                </div>
              ) : (
                topicosList.map((topico) => {
                  return (
                    <div
                      key={topico.finalidade}
                      className="rounded-2xl border border-zinc-800 bg-[#202024]/80 overflow-hidden"
                    >
                      {/* Topico Header */}
                      <div className="p-4 flex items-center justify-between gap-3 bg-zinc-900/70 border-b border-zinc-800">
                        <div className="flex items-center gap-2.5">
                          <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-blue-500/20 text-blue-300 border border-blue-500/30">
                            {topico.finalidade}
                          </span>
                          <span className="text-xs text-slate-400 font-medium">
                            {topico.arquivos.length} arquivo(s) • {topico.totalQuestoes} questões
                          </span>
                        </div>

                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => handleStartFromTopico(topico.finalidade)}
                            className="px-3 py-1.5 rounded-full text-xs font-medium bg-blue-600 hover:bg-blue-500 text-white transition-colors cursor-pointer"
                          >
                            Simulado Geral do Tópico
                          </button>
                        </div>
                      </div>

                      {/* Files inside this Topic */}
                      <div className="p-3 space-y-3">
                        <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider block px-1">
                          Arquivos no Tópico {topico.finalidade}:
                        </span>

                        {topico.arquivos.map((arq) => {
                          const fileProg = userProfile?.progressoArquivos?.[arq.id];
                          const respondidas = fileProg?.questoesRespondidas || 0;
                          const total = arq.totalQuestoes;
                          const pct = Math.min(100, Math.round((respondidas / Math.max(1, total)) * 100));
                          const acertosCount = fileProg?.acertosIndices?.length || 0;
                          const errosCount = fileProg?.errosIndices?.length || 0;
                          const isConcluido = fileProg?.concluido || (respondidas >= total && total > 0);
                          const temQuestoesErradas = errosCount > 0;
                          const temProgressoParcial = respondidas > 0 && !isConcluido;

                          return (
                            <div
                              key={arq.id}
                              className="p-3.5 rounded-xl bg-[#18181b] border border-zinc-800/80 hover:border-zinc-700 transition-all space-y-3"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <div className="flex items-center gap-2 min-w-0">
                                  <FileCode className="w-4 h-4 text-emerald-400 shrink-0" />
                                  <span className="text-xs font-semibold text-slate-100 truncate">
                                    {arq.arquivo_origem}
                                  </span>
                                  <span className="text-[11px] text-slate-400 shrink-0 font-medium">
                                    ({arq.totalQuestoes} questões)
                                  </span>
                                </div>

                                <button
                                  type="button"
                                  onClick={() =>
                                    setDeleteTarget({
                                      id: arq.id,
                                      filename: arq.arquivo_origem,
                                      title: arq.title
                                    })
                                  }
                                  title={`Excluir arquivo ${arq.arquivo_origem}`}
                                  aria-label={`Excluir arquivo ${arq.arquivo_origem}`}
                                  className="p-1.5 text-zinc-500 hover:text-rose-400 hover:bg-rose-500/10 rounded-lg border border-transparent hover:border-rose-500/30 transition-all cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>

                              {/* Progress bar if user has answered questions in this file */}
                              {fileProg && respondidas > 0 && (
                                <div className="bg-zinc-900/90 p-2.5 rounded-xl border border-zinc-800/80 space-y-1.5">
                                  <div className="flex items-center justify-between text-[11px]">
                                    <span className="text-slate-300 font-medium flex items-center gap-1.5">
                                      <Award className="w-3.5 h-3.5 text-blue-400" />
                                      <span>{respondidas} de {total} questões feitas ({pct}%)</span>
                                      {isConcluido && (
                                        <span className="px-1.5 py-0.2 rounded text-[10px] bg-emerald-500/20 text-emerald-300 font-bold border border-emerald-500/30">
                                          Concluído ✓
                                        </span>
                                      )}
                                    </span>
                                    <div className="flex items-center gap-2 text-[11px]">
                                      <span className="text-emerald-400 font-semibold">{acertosCount} acertos</span>
                                      <span className="text-zinc-600">•</span>
                                      <span className="text-rose-400 font-semibold">{errosCount} erros</span>
                                    </div>
                                  </div>

                                  {/* Progress bar visual */}
                                  <div className="w-full bg-zinc-800 h-2 rounded-full overflow-hidden flex">
                                    <div
                                      style={{ width: `${(acertosCount / Math.max(1, total)) * 100}%` }}
                                      className="bg-emerald-500 h-full"
                                      title={`${acertosCount} acertos`}
                                    />
                                    <div
                                      style={{ width: `${(errosCount / Math.max(1, total)) * 100}%` }}
                                      className="bg-rose-500 h-full"
                                      title={`${errosCount} erros`}
                                    />
                                  </div>
                                </div>
                              )}

                              {/* Actions Bar */}
                              <div className="flex flex-wrap items-center gap-2 pt-1">
                                {temProgressoParcial && (
                                  <button
                                    type="button"
                                    onClick={() => handleStartFromArquivo(arq.id, 'apenas_nao_respondidas')}
                                    className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-blue-600 hover:bg-blue-500 text-white transition-all shadow-md shadow-blue-900/20 flex items-center gap-1.5 cursor-pointer"
                                    title="Continua de onde parou removendo as já respondidas"
                                  >
                                    <Play className="w-3.5 h-3.5 fill-current" />
                                    <span>Continuar de onde parei (Questão {(fileProg?.ultimoIndice || 0) + 1})</span>
                                  </button>
                                )}

                                {temQuestoesErradas && (
                                  <button
                                    type="button"
                                    onClick={() => handleStartFromArquivo(arq.id, 'apenas_erradas')}
                                    className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-rose-600 hover:bg-rose-500 text-white transition-all shadow-md shadow-rose-900/20 flex items-center gap-1.5 cursor-pointer"
                                    title="Carrega apenas as questões que você errou neste arquivo para revisar e fixar"
                                  >
                                    <RotateCcw className="w-3.5 h-3.5" />
                                    <span>Revisar apenas as erradas ({errosCount})</span>
                                  </button>
                                )}

                                <button
                                  type="button"
                                  onClick={() => handleStartFromArquivo(arq.id, 'todas')}
                                  className="px-2.5 py-1.5 rounded-lg text-xs font-medium bg-zinc-800 hover:bg-zinc-700 text-slate-300 transition-colors cursor-pointer"
                                  title="Iniciar simulado com todas as questões do arquivo"
                                >
                                  {respondidas > 0 ? 'Iniciar do Começo' : 'Praticar Arquivo'}
                                </button>

                                {respondidas > 0 && (
                                  confirmResetFileId === arq.id ? (
                                    <div className="flex items-center gap-1.5 text-xs bg-rose-950/60 p-1 rounded-lg border border-rose-800/60 animate-in fade-in">
                                      <span className="text-[11px] text-rose-300 px-1 font-medium">Zerar histórico?</span>
                                      <button
                                        type="button"
                                        onClick={() => handleResetFileProgress(arq.id, arq.arquivo_origem)}
                                        className="px-2 py-0.5 rounded bg-rose-600 hover:bg-rose-500 text-white text-[11px] font-semibold cursor-pointer"
                                      >
                                        Sim
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => setConfirmResetFileId(null)}
                                        className="px-2 py-0.5 rounded bg-zinc-800 text-slate-300 text-[11px] cursor-pointer"
                                      >
                                        Não
                                      </button>
                                    </div>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() => setConfirmResetFileId(arq.id)}
                                      className="px-2 py-1.5 rounded-lg text-xs text-zinc-400 hover:text-amber-400 hover:bg-amber-500/10 transition-colors cursor-pointer"
                                      title="Zerar meu progresso gravado neste arquivo"
                                    >
                                      Zerar Progresso
                                    </button>
                                  )
                                )}
                              </div>

                              {/* Disciplines within this file */}
                              {arq.disciplinas.length > 0 && (
                                <div className="flex flex-wrap gap-1.5 pt-2 border-t border-zinc-800/60">
                                  <span className="text-[10px] text-zinc-500 self-center mr-1">Matérias:</span>
                                  {arq.disciplinas.map((d) => (
                                    <button
                                      key={d.key}
                                      onClick={() => handleStartFromDisciplina(arq.id, d.key)}
                                      className="text-[10px] px-2 py-0.5 rounded-md bg-zinc-900 hover:bg-blue-950/40 text-slate-400 hover:text-blue-300 border border-zinc-800 transition-colors cursor-pointer"
                                      title={`Praticar apenas ${d.label}`}
                                    >
                                      {d.label} ({d.count})
                                    </button>
                                  ))}
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })
              )}

              {/* Bottom reset link */}
              {topicosList.length > 0 && (
                <div className="pt-2 text-center">
                  <button
                    type="button"
                    onClick={handleRestoreDefaults}
                    className="inline-flex items-center gap-1.5 text-xs text-slate-500 hover:text-slate-300 transition-colors cursor-pointer"
                    title="Restaura os arquivos oficiais de teste caso tenham sido excluídos"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>Restaurar bancos e arquivos oficiais padrão</span>
                  </button>
                </div>
              )}
            </div>
          )}

          {activeTab === 'upload' && (
            <div className="space-y-4">
              {/* Finalidade input */}
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5 flex items-center gap-1.5">
                  <Tag className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Tópico / Finalidade de Armazenamento</span>
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    placeholder="Ex: TRT, PRF ADM, PF, INSS"
                    value={finalidadeInput}
                    onChange={(e) => setFinalidadeInput(e.target.value.toUpperCase())}
                    className="flex-1 px-3.5 py-2.5 rounded-xl bg-[#202024] border border-zinc-800 text-slate-200 text-sm font-semibold uppercase focus:outline-none focus:border-blue-500 placeholder:text-zinc-600"
                  />
                  <div className="flex items-center gap-1">
                    {['TRT', 'PRF ADM', 'PF'].map((presetFin) => (
                      <button
                        key={presetFin}
                        type="button"
                        onClick={() => setFinalidadeInput(presetFin)}
                        className={`px-2.5 py-2 rounded-lg text-xs font-medium cursor-pointer ${
                          finalidadeInput === presetFin
                            ? 'bg-blue-600 text-white'
                            : 'bg-zinc-800 text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        {presetFin}
                      </button>
                    ))}
                  </div>
                </div>
                <p className="text-[11px] text-slate-400 mt-1">
                  O arquivo enviado será armazenado no tópico <strong>{finalidadeInput}</strong> em Tópicos & Arquivos, e esta aba será liberada para você enviar outros arquivos.
                </p>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5">
                  Título Opcional da Prova / Arquivo
                </label>
                <input
                  type="text"
                  placeholder="Ex: trt_direito_do_trabalho_2026.json (opcional)"
                  value={customTitle}
                  onChange={(e) => setCustomTitle(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#202024] border border-zinc-800 text-slate-200 text-sm focus:outline-none focus:border-blue-500 placeholder:text-zinc-600"
                />
              </div>

              {/* Hidden file input */}
              <input
                type="file"
                ref={fileInputRef}
                id="file-upload"
                accept=".json,.pdf,.png,.jpg,.jpeg,.txt"
                onChange={handleFileChange}
                className="hidden"
              />

              {/* Dropzone with immediate store and tab exit */}
              <div
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                onDrop={handleDrop}
                className={`border-2 border-dashed rounded-2xl p-8 text-center transition-all ${
                  isDragging
                    ? 'border-blue-500 bg-blue-500/10'
                    : 'border-zinc-700 hover:border-zinc-500 bg-[#202024]/50'
                }`}
              >
                {isUploading ? (
                  <div className="flex flex-col items-center justify-center py-4 space-y-3">
                    <div className="w-8 h-8 border-3 border-blue-400/30 border-t-blue-400 rounded-full animate-spin" />
                    <span className="text-sm font-semibold text-slate-100">
                      Armazenando arquivo no tópico {finalidadeInput}...
                    </span>
                    <span className="text-xs text-slate-400">
                      Indexando questões no banco e abrindo Tópicos & Arquivos...
                    </span>
                  </div>
                ) : (
                  <label
                    htmlFor="file-upload"
                    className="cursor-pointer flex flex-col items-center justify-center"
                  >
                    <div className="p-3.5 rounded-full bg-blue-500/10 text-blue-400 mb-3 border border-blue-500/20 shadow-sm">
                      <Upload className="w-6 h-6" />
                    </div>
                    <span className="text-sm font-semibold text-slate-100 hover:text-blue-300 transition-colors">
                      Clique para selecionar ou arraste seu arquivo (.json ou .txt)
                    </span>
                    <span className="text-xs text-slate-400 mt-1 max-w-md">
                      Ao selecionar, o arquivo é armazenado no tópico <strong className="text-blue-300 font-semibold">{finalidadeInput}</strong> e você é direcionado para Tópicos & Arquivos para poder enviar outros arquivos sucessivamente.
                    </span>

                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="mt-4 px-4 py-2 rounded-xl text-xs font-semibold bg-blue-600 hover:bg-blue-500 text-white flex items-center gap-2 shadow-sm transition-all cursor-pointer"
                    >
                      <Upload className="w-3.5 h-3.5" />
                      <span>Selecionar e Armazenar Arquivo</span>
                    </button>
                  </label>
                )}
              </div>
            </div>
          )}

          {activeTab === 'text' && (
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1.5 flex items-center gap-1.5">
                  <Tag className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Tópico / Finalidade de Armazenamento</span>
                </label>
                <input
                  type="text"
                  placeholder="TRT ou PRF ADM"
                  value={finalidadeInput}
                  onChange={(e) => setFinalidadeInput(e.target.value.toUpperCase())}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#202024] border border-zinc-800 text-slate-200 text-sm font-semibold uppercase focus:outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-xs font-medium text-slate-300">
                    Cole o JSON estruturado ou texto de questões
                  </label>
                  {pastedText.trim() && (
                    <button
                      type="button"
                      onClick={() => setPastedText('')}
                      className="text-xs text-rose-400 hover:text-rose-300 flex items-center gap-1 cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" />
                      <span>Limpar texto</span>
                    </button>
                  )}
                </div>
                <textarea
                  rows={8}
                  placeholder={`{
  "finalidade": "TRT",
  "arquivo_origem": "meu_simulado.json",
  "disciplinas": {
    "Direito_do_Trabalho": [ ... ]
  }
}`}
                  value={pastedText}
                  onChange={(e) => setPastedText(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#202024] border border-zinc-800 text-slate-200 text-sm focus:outline-none focus:border-blue-500 placeholder:text-zinc-600 font-mono text-xs"
                />
              </div>

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={handleSavePastedText}
                  disabled={isUploading || !pastedText.trim()}
                  className="px-4 py-2 rounded-xl text-xs font-semibold bg-blue-600 hover:bg-blue-500 text-white flex items-center gap-2 transition-all cursor-pointer disabled:opacity-50"
                >
                  {isUploading ? (
                    <>
                      <div className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                      <span>Armazenando...</span>
                    </>
                  ) : (
                    <>
                      <Database className="w-3.5 h-3.5" />
                      <span>Armazenar nos Tópicos & Arquivos</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-zinc-800 flex items-center justify-between gap-3 bg-[#18181b]">
          <div className="flex items-center gap-2">
            {activeTab !== 'topicos' && (
              <button
                type="button"
                onClick={() => setActiveTab('topicos')}
                className="px-3.5 py-1.5 rounded-full text-xs font-medium text-slate-300 hover:text-white bg-zinc-800 hover:bg-zinc-700 transition-colors cursor-pointer"
              >
                ← Ver Tópicos & Arquivos ({topicosList.length})
              </button>
            )}
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs font-semibold bg-zinc-800 hover:bg-zinc-700 text-slate-200 border border-zinc-700 transition-colors cursor-pointer shadow-sm flex items-center gap-1.5"
            >
              <X className="w-3.5 h-3.5" />
              <span>Fechar Janela</span>
            </button>

            {activeTab === 'upload' && (
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={isUploading}
                className="px-4 py-2 rounded-full text-xs font-semibold bg-blue-600 hover:bg-blue-500 text-white flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>Selecionar Arquivo para Armazenar</span>
              </button>
            )}

            {activeTab === 'text' && (
              <button
                type="button"
                onClick={handleSavePastedText}
                disabled={isUploading || !pastedText.trim()}
                className="px-4 py-2 rounded-full text-xs font-semibold bg-blue-600 hover:bg-blue-500 text-white flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
              >
                <Database className="w-3.5 h-3.5" />
                <span>Armazenar nos Tópicos</span>
              </button>
            )}
          </div>
        </div>

        {/* Delete Confirmation Modal */}
        {deleteTarget && (
          <div className="fixed inset-0 z-60 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4">
            <div className="bg-[#1c1c20] border border-zinc-700/80 rounded-2xl p-5 max-w-sm w-full space-y-4 shadow-2xl animate-in fade-in zoom-in-95 duration-150">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-xl bg-rose-500/15 text-rose-400 border border-rose-500/25">
                  <Trash2 className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-semibold text-white text-sm">Excluir Arquivo Enviado?</h3>
                  <p className="text-[11px] text-slate-400">Esta ação é permanente</p>
                </div>
              </div>

              <p className="text-xs text-slate-300 leading-relaxed">
                Tem certeza que deseja excluir o arquivo <strong className="text-white font-semibold">"{deleteTarget.filename}"</strong>? Todas as questões e matérias deste arquivo serão removidas do tópico.
              </p>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setDeleteTarget(null)}
                  disabled={isDeleting}
                  className="px-3.5 py-1.5 rounded-xl text-xs font-medium text-slate-400 hover:text-white bg-zinc-800 hover:bg-zinc-700 transition-colors cursor-pointer"
                >
                  Cancelar
                </button>

                <button
                  type="button"
                  onClick={() => handleDeleteConfirmed(deleteTarget.id)}
                  disabled={isDeleting}
                  className="px-4 py-1.5 rounded-xl text-xs font-semibold text-white bg-rose-600 hover:bg-rose-500 flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
                >
                  {isDeleting ? (
                    <>
                      <div className="w-3 h-3 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                      <span>Excluindo...</span>
                    </>
                  ) : (
                    <>
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Sim, Excluir Arquivo</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
