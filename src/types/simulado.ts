export type QuestionType = 'certo_errado' | 'multipla_escolha';

export interface PerguntaPayload {
  texto: string;
  texto_base?: string;
  enunciado?: string;
  tipo: QuestionType;
  opcoes: string[];
  dica?: string;
  numero?: number;
  assunto?: string;
  materia?: string;
  finalidade?: string;
  arquivo_origem?: string;
}

export interface FeedbackAnterior {
  acertou: boolean;
  resposta_correta: string;
  explicacao: string;
}

export interface SimuladoQuestion {
  id: string;
  numero: number;
  texto: string;
  texto_base?: string;
  enunciado?: string;
  tipo: QuestionType;
  opcoes: string[];
  resposta_correta: string; // "Certo", "Errado", or "A", "B", "A) ...", etc.
  explicacao: string;
  dica?: string;
  assunto?: string;
  materia?: string;
  finalidade?: string;
  arquivo_origem?: string;
}

export interface RespostaQuestaoJSON {
  status: 'em_andamento';
  progresso: string; // e.g. "1/8"
  pergunta: PerguntaPayload;
  feedback_anterior?: FeedbackAnterior;
  sessionId?: string;
  titulo?: string;
  stats?: {
    acertos: number;
    erros: number;
    puladas?: number;
    respondidas: number;
    total: number;
  };
  updatedProfile?: any;
}

export interface FinalizadoJSON {
  status: 'finalizado';
  resultado: {
    acertos: number;
    total_questoes: number;
    erros: number;
    puladas?: number;
    pontuacao_cebraspe: number; // acertos - erros
    porcentagem: number;
    mensagem: string;
  };
  feedback_anterior?: FeedbackAnterior;
  historico?: Array<{
    numero: number;
    texto: string;
    texto_base?: string;
    tipo: QuestionType;
    materia?: string;
    finalidade?: string;
    sua_resposta: string;
    resposta_correta: string;
    acertou: boolean;
    pulada?: boolean;
    explicacao: string;
  }>;
  updatedProfile?: any;
}

export type BackendResponseJSON = RespostaQuestaoJSON | FinalizadoJSON;

export interface SimuladoPreset {
  id: string;
  titulo: string;
  banca: 'CEBRASPE' | 'FGV' | 'VUNESP' | 'PRF' | 'TRT' | 'Geral';
  disciplina: string;
  totalQuestoes: number;
  tipo: QuestionType;
  descricao: string;
  questoes?: SimuladoQuestion[];
  finalidade?: string;
  arquivo_origem?: string;
  disciplinasDisponiveis?: Array<{ key: string; label: string; count: number }>;
}

export interface ArquivoNoTopico {
  nome: string;
  titulo: string;
  totalQuestoes: number;
  disciplinas: Array<{ key: string; label: string; count: number }>;
}

export interface TopicoBanco {
  finalidade: string; // e.g. "TRT", "PRF ADM"
  totalQuestoes: number;
  arquivos: ArquivoNoTopico[];
}

export interface SimuladoSession {
  id: string;
  titulo: string;
  currentIndex: number;
  questoes: SimuladoQuestion[];
  respostas: Array<{
    numero: number;
    sua_resposta: string;
    acertou: boolean;
    pulada?: boolean;
  } | undefined>;
  acertos: number;
  erros: number;
  puladas?: number;
  iniciadoEm: number;
}
